// Entry point for `npm run release`: releases production from main (docs/deploy.md → Every
// deploy). The owner runs it once staging looks right; CI never does. It releases origin/main,
// never the local working tree. The layout comes from sync.config.json:
//   - mode "mono" (one repo): one push of main to production deploys both sides; one tag.
//   - mode "split" (two repos): this repo is the backend. The backend goes first, then the
//     frontend (otherRepo), so the backend already accepts what the new frontend sends
//     (docs/scaling.md §4). It stops before the frontend if the backend fails.
// Steps: check main has passed CI and staging, ask about new migrations, push main to the
// production branch, wait until production is live, then tag each repo that went live with this
// run's release tag (an annotated tag with the release notes, pushed with git). Release tags are
// release-YYYY-MM-DD (UTC), -2, -3… for a later release that day, the same name in both repos
// (docs/process.md → Releases). Uses `git`, and `gh` (signed in to GitHub) to read CI results; no
// .env, no database. --dry-run checks and prints every step, the tag messages included, without
// pushing or tagging.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline/promises');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'sync.config.json'), 'utf8'));
// The backend's migrations folder, for the migration warning and the tag notes.
// FILL: the ORM's migrations path, e.g. backend/prisma/migrations (one repo).
const MIGRATIONS_DIR = CONFIG.mode === 'mono' ? 'backend/migrations' : 'migrations';
// The CI job's name in .github/workflows/ci.yml whose result gates a release.
const CI_CHECK = 'check';
const POLL_MS = 15 * 1000;
const TIMEOUT_MS = 20 * 60 * 1000;
const DRY_RUN = process.argv.includes('--dry-run');

function git(dir, args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
}

function gh(apiPath) {
  return JSON.parse(execFileSync('gh', ['api', apiPath], { encoding: 'utf8' }));
}

// Release tags sort by date, then by their -N suffix as a number (so -10 comes after -9).
function parseReleaseTag(tag) {
  const match = /^release-(\d{4}-\d{2}-\d{2})(?:-(\d+))?$/.exec(tag);
  return match ? { date: match[1], n: Number(match[2] ?? 1) } : null;
}

// This run's tag: release-<UTC date>, or the first free -2, -3… among every repo's tags, so one
// run has one name.
function nextReleaseTag(now, tags) {
  const date = now.toISOString().slice(0, 10);
  const taken = new Set(tags);
  let tag = `release-${date}`;
  for (let n = 2; taken.has(tag); n++) tag = `release-${date}-${n}`;
  return tag;
}

// A repo's newest release tag, or null before its first.
function latestReleaseTag(tags) {
  const releases = tags.map((tag) => ({ tag, ...parseReleaseTag(tag) })).filter((r) => r.date);
  releases.sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n);
  return releases.at(-1)?.tag ?? null;
}

// The top of a release's notes: when split, what the other repo's production runs (the pairing a
// rollback reads), and, for a release carrying the backend, its migrations (a backend rollback
// can't cross one). `other` is { name, outcome: 'released' | 'unchanged' | 'stopped',
// previousTag }, or absent in one repo.
function releaseNotesHeader({ tag, other, migrations }) {
  const lines = [];
  if (other) {
    const previous = other.previousTag ?? 'untagged';
    lines.push(
      {
        released: `${other.name}: released in this run as ${tag}.`,
        unchanged: `${other.name}: unchanged, still ${previous}.`,
        stopped: `${other.name}: its release stopped; production still runs ${previous}.`,
      }[other.outcome],
    );
  }
  if (migrations) {
    lines.push(
      migrations.length
        ? `Migrations:\n${migrations.map((file) => `- ${file}`).join('\n')}`
        : 'Migrations: none.',
    );
  }
  return lines.join('\n\n');
}

// The PRs a release carries, from the subjects of the merge commits GitHub makes
// ("Merge pull request #48 from owner/chore/version-control"), oldest first. Two-repo work shares
// a branch name, so the branch shows which PRs in the two repos went out together.
function pullRequestLines(subjects) {
  return subjects
    .map((subject) => /^Merge pull request (#\d+) from [^/\s]+\/(\S+)/.exec(subject))
    .filter(Boolean)
    .map(([, number, branch]) => `- ${number} ${branch}`)
    .reverse();
}

// The annotated tag's message: the tag, the header, then the PRs since the previous release.
function releaseTagMessage({ tag, header, pullRequests }) {
  const prs = pullRequests.length ? pullRequests.join('\n') : '- none';
  return [tag, header, `Pull requests:\n${prs}`].filter(Boolean).join('\n\n');
}

// owner/repo from a GitHub remote URL (https or ssh), or null.
function repoSlug(remoteUrl) {
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(\.git)?$/.exec(remoteUrl.trim());
  return match ? match[1] : null;
}

// The repo's release tags, fetched from GitHub so a tag made on another machine counts.
function readReleaseTags(dir) {
  git(dir, ['fetch', '--quiet', '--tags', 'origin']);
  return git(dir, ['tag', '--list', 'release-*']).split('\n').filter(Boolean);
}

function short(sha) {
  return sha.slice(0, 7);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// A release stops with a message, never a stack trace.
class ReleaseStopped extends Error {}

// Fetches the repo and returns its GitHub slug and its origin/main and origin/production commits.
function readRepo(dir, name) {
  git(dir, ['fetch', '--quiet', 'origin']);
  const slug = repoSlug(git(dir, ['remote', 'get-url', 'origin']));
  if (!slug) throw new ReleaseStopped(`${dir}'s origin isn't a GitHub repo.`);
  return {
    dir,
    name,
    slug,
    main: git(dir, ['rev-parse', 'origin/main']),
    production: git(dir, ['rev-parse', 'origin/production']),
  };
}

// The CI check's result on a commit: 'success', 'failure' (any other finished conclusion), or
// null while it hasn't finished.
function ciResult(slug, sha) {
  const { check_runs: runs } = gh(`repos/${slug}/commits/${sha}/check-runs?check_name=${CI_CHECK}`);
  const finished = runs.filter((run) => run.status === 'completed');
  if (!finished.length) return null;
  return finished.every((run) => run.conclusion === 'success') ? 'success' : 'failure';
}

// Polls `check` until it returns a value, or throws ReleaseStopped after the timeout.
async function waitFor(what, check) {
  const deadline = Date.now() + TIMEOUT_MS;
  for (;;) {
    const result = check();
    if (result) return result;
    if (Date.now() > deadline) throw new ReleaseStopped(`Timed out waiting for ${what}.`);
    await sleep(POLL_MS);
  }
}

async function confirm(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`${question} (y/N) `);
  rl.close();
  return answer.trim().toLowerCase() === 'y';
}

// Before anything is pushed: main has passed CI, and runs on staging.
// FILL: replace the question with the host's own report of the staging deploy (most hosts post a
// GitHub Deployment or commit status per deploy, readable with gh), so a commit staging hasn't run
// can't be released.
async function assertOnStaging(repo) {
  if (ciResult(repo.slug, repo.main) !== 'success') {
    throw new ReleaseStopped(`${repo.name}: CI hasn't passed on main (${short(repo.main)}).`);
  }
  if (DRY_RUN) return;
  const isChecked = await confirm(
    `  ${repo.name}: has staging been checked on ${short(repo.main)}?`,
  );
  if (!isChecked) throw new ReleaseStopped('Check staging first. Nothing was pushed.');
}

// After the push: waits for CI on the production branch, then for production to be live.
// FILL: replace the question with the host's own report of the production deploy, and stop with
// ReleaseStopped when the deploy fails.
async function waitForProductionLive(repo) {
  console.log('  pushed; waiting for CI on production');
  const result = await waitFor(`CI on ${repo.name}'s production`, () =>
    ciResult(repo.slug, repo.main),
  );
  if (result !== 'success') {
    throw new ReleaseStopped(`CI failed on ${repo.name}'s production. Nothing was deployed.`);
  }
  const isLive = await confirm(`  ${repo.name}: is production live on ${short(repo.main)}?`);
  if (!isLive) throw new ReleaseStopped(`${repo.name}'s deploy isn't live. Check the host.`);
}

// The migrations added since production, asked about before anything is pushed.
async function checkMigrations(repo) {
  const migrations = git(repo.dir, [
    'diff',
    '--name-only',
    '--diff-filter=A',
    `${repo.production}..${repo.main}`,
    '--',
    MIGRATIONS_DIR,
  ])
    .split('\n')
    .filter(Boolean);
  if (!migrations.length) return migrations;
  console.log(`  new migrations:\n${migrations.map((file) => `    ${file}`).join('\n')}`);
  const goOn = await confirm(
    '  If any of these drops or rewrites data, take a backup first (docs/scaling.md §8). Continue?',
  );
  if (!goOn) throw new ReleaseStopped('Stopped before releasing. Nothing was pushed.');
  return migrations;
}

// Pushes main to the repo's production branch and waits until it is live. The branch is protected
// against force pushes, so this only ever fast-forwards it to main. Returns true once live.
async function deploy(repo) {
  if (DRY_RUN) {
    console.log(`  [dry run] would push ${short(repo.main)} to production`);
    return true;
  }
  git(repo.dir, ['push', '--quiet', 'origin', `${repo.main}:refs/heads/production`]);
  await waitForProductionLive(repo);
  console.log('  live');
  return true;
}

// Tags the commit that went live with an annotated tag and pushes it. Production is already live
// by then, so a failure here only prints the commands to run by hand.
function tagRelease({ repo, tag, header }) {
  // Everything inside the try: this runs in a finally, so a throw here would hide the error that
  // stopped the release.
  try {
    const range = repo.previousTag ? `${repo.previousTag}..${repo.main}` : repo.main;
    const subjects = git(repo.dir, ['log', '--merges', '--first-parent', '--format=%s', range]);
    const pullRequests = pullRequestLines(subjects.split('\n'));
    const message = releaseTagMessage({ tag, header, pullRequests });
    if (DRY_RUN) {
      return console.log(`  [dry run] would tag ${repo.slug} ${short(repo.main)}:\n${message}`);
    }
    git(repo.dir, ['tag', '--annotate', tag, repo.main, '--message', message]);
    git(repo.dir, ['push', '--quiet', 'origin', `refs/tags/${tag}`]);
    console.log(`  tagged ${repo.slug} ${short(repo.main)} as ${tag}`);
  } catch (err) {
    console.error(`  Couldn't tag ${repo.slug}: ${err.message.split('\n')[0]}`);
    console.error(
      `  Production is live. In ${repo.dir}, create the tag if it's missing (git tag --annotate ${tag} ${repo.main}), then: git push origin refs/tags/${tag}`,
    );
  }
}

// One repo: one push deploys both sides, one tag. Returns whether anything was released.
async function releaseMono() {
  const repo = readRepo(ROOT_DIR, 'Project');
  console.log(`main is ${short(repo.main)}, production is ${short(repo.production)}.`);
  if (repo.production === repo.main) return false;
  await assertOnStaging(repo);
  const migrations = await checkMigrations(repo);
  const tags = readReleaseTags(repo.dir);
  const tag = nextReleaseTag(new Date(), tags);
  repo.previousTag = latestReleaseTag(tags);
  console.log(`Release tag: ${tag}`);
  await deploy(repo);
  console.log('Tagging:');
  tagRelease({ repo, tag, header: releaseNotesHeader({ tag, migrations }) });
  return true;
}

// Two repos: the backend first, then the frontend; each that went live is tagged, after a stop
// too, so a backend that went live before the frontend failed is still tagged. Returns whether
// anything was released.
async function releaseSplit() {
  const otherDir = path.resolve(ROOT_DIR, process.env.OTHER_REPO_DIR ?? CONFIG.otherRepo.dir);
  const backend = readRepo(ROOT_DIR, 'Backend');
  const frontend = readRepo(otherDir, 'Frontend');
  if (frontend.slug !== CONFIG.otherRepo.remote) {
    throw new ReleaseStopped(`${otherDir} isn't ${CONFIG.otherRepo.remote}. Set OTHER_REPO_DIR.`);
  }
  for (const repo of [backend, frontend]) {
    console.log(
      `${repo.name}: main is ${short(repo.main)}, production is ${short(repo.production)}.`,
    );
    // outcome: 'released' once live, 'unchanged' when production already had main, 'stopped'
    // when a release was due but didn't go live.
    repo.outcome = repo.production === repo.main ? 'unchanged' : 'stopped';
    if (repo.outcome === 'stopped') await assertOnStaging(repo);
  }
  const backendTags = readReleaseTags(backend.dir);
  const frontendTags = readReleaseTags(frontend.dir);
  const tag = nextReleaseTag(new Date(), [...backendTags, ...frontendTags]);
  backend.previousTag = latestReleaseTag(backendTags);
  frontend.previousTag = latestReleaseTag(frontendTags);
  console.log(`Release tag: ${tag}`);

  let migrations = [];
  try {
    for (const repo of [backend, frontend]) {
      console.log(`${repo.name}:`);
      if (repo.outcome === 'unchanged') {
        console.log('  production already has this commit');
        continue;
      }
      if (repo === backend) migrations = await checkMigrations(repo);
      await deploy(repo);
      repo.outcome = 'released';
    }
  } finally {
    const released = [backend, frontend].filter((repo) => repo.outcome === 'released');
    if (released.length) console.log('Release tags:');
    for (const repo of released) {
      const other = repo === backend ? frontend : backend;
      const header = releaseNotesHeader({
        tag,
        other: { name: other.name, outcome: other.outcome, previousTag: other.previousTag },
        migrations: repo === backend ? migrations : undefined,
      });
      tagRelease({ repo, tag, header });
    }
  }
  return backend.outcome === 'released' || frontend.outcome === 'released';
}

async function release() {
  if (DRY_RUN) console.log('Dry run: nothing is pushed or tagged.\n');
  const hasReleased = await (CONFIG.mode === 'split' ? releaseSplit() : releaseMono());
  if (!hasReleased) return console.log('\nProduction already has main: nothing to release.');
  console.log(DRY_RUN ? '\nDry run done.' : '\nReleased. Check production.');
}

if (require.main === module) {
  release().catch((err) => {
    console.error(`\n${err instanceof ReleaseStopped ? err.message : err.stack}`);
    process.exit(1);
  });
}

module.exports = {
  nextReleaseTag,
  latestReleaseTag,
  releaseNotesHeader,
  pullRequestLines,
  releaseTagMessage,
  repoSlug,
};
