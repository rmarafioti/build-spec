// Entry point for `npm run check:sync`: compares the files that must stay identical between the
// backend and the frontend (CLAUDE.md → Documentation Sync, the identical tier) and prints any
// difference. /doc-sync runs it first, so each sync starts from the facts. What is compared is
// listed in sync.config.json:
//   - mode "mono" (one repo): both paths of each pair are read from this working tree. Shared files
//     (docs/process.md, the guard hook, the API Contract) exist once at the root, so the list is
//     usually empty and it prints "nothing to compare".
//   - mode "split" (two repos, docs/splitting.md): `here` is read from this working tree and
//     `there` from the other repo's origin/main, with `git show` after a fetch, so the other
//     repo's working tree is never read or touched.
// A pair's optional `section` is a heading line: only the part from that heading up to, not
// including, the next line that is exactly `---` is compared, so each side keeps its own intro.
// Read-only: it edits nothing in either repo. Exits 1 when anything differs or is missing.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_FILE = path.join(ROOT_DIR, 'sync.config.json');

function git(dir, args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
}

// Reads and checks sync.config.json, so a typo stops the run instead of comparing nothing.
function readConfig(file) {
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!['mono', 'split'].includes(config.mode)) {
    throw new Error(`${file}: mode must be "mono" or "split".`);
  }
  if (!Array.isArray(config.pairs)) throw new Error(`${file}: pairs must be a list.`);
  for (const pair of config.pairs) {
    if (!pair.name || !pair.here || !pair.there) {
      throw new Error(`${file}: every pair needs a name, here and there.`);
    }
  }
  if (config.mode === 'split' && (!config.otherRepo?.dir || !config.otherRepo?.remote)) {
    throw new Error(`${file}: split mode needs otherRepo.dir and otherRepo.remote.`);
  }
  return config;
}

// The part of `markdown` from the line that is exactly `heading` up to, not including, the next
// line that is exactly `---`, or to the end. Null when the heading is missing.
function sectionOf(markdown, heading) {
  const lines = markdown.split('\n');
  const start = lines.indexOf(heading);
  if (start === -1) return null;
  const end = lines.indexOf('---', start);
  return lines.slice(start, end === -1 ? undefined : end).join('\n');
}

// Compares the two sides of one pair. A null side is a missing file (or section). The diff comes
// from `git diff --no-index`, which shows an inserted line as one line rather than every line after
// it as changed.
function compareTexts(name, hereText, thereText) {
  if (hereText === null || thereText === null) return { status: 'missing' };
  if (hereText === thereText) return { status: 'identical' };

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-sync-'));
  try {
    fs.writeFileSync(path.join(dir, 'here'), hereText);
    fs.writeFileSync(path.join(dir, 'there'), thereText);
    let diff = '';
    try {
      // Run inside the temp folder, so the headers read a/here and b/there.
      execFileSync('git', ['diff', '--no-index', '--no-color', 'here', 'there'], {
        cwd: dir,
        encoding: 'utf8',
      });
    } catch (err) {
      // git diff exits 1 when the files differ; the diff is on stdout.
      if (err.status !== 1) throw err;
      diff = err.stdout;
    }
    return { status: 'differs', diff: `${name}\n${diff}` };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function readWorkingFile(dir, file) {
  const full = path.join(dir, file);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}

function readMainFile(dir, file) {
  try {
    return execFileSync('git', ['-C', dir, 'show', `origin/main:${file}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

// Returns a function that reads a `there` path: from this working tree (mono), or from the other
// repo's origin/main after checking it is the repo the config names (split).
function openOtherSide(config) {
  if (config.mode === 'mono') {
    console.log('One repo: both sides read from this working tree.\n');
    return (file) => readWorkingFile(ROOT_DIR, file);
  }
  const dir = path.resolve(ROOT_DIR, process.env.OTHER_REPO_DIR ?? config.otherRepo.dir);
  const origin = git(dir, ['remote', 'get-url', 'origin']).trim();
  const remote = config.otherRepo.remote.replace(/\.git$/, '');
  if (!origin.replace(/\.git$/, '').endsWith(remote)) {
    throw new Error(`${dir} isn't the ${remote} repo. Set OTHER_REPO_DIR.`);
  }
  git(dir, ['fetch', '--quiet', 'origin', 'main']);
  console.log(`Here: this working tree. There: ${dir} at origin/main.\n`);
  return (file) => readMainFile(dir, file);
}

function checkSync(config) {
  const readThere = openOtherSide(config);
  if (!config.pairs.length) {
    console.log('nothing to compare: no pairs in sync.config.json.');
    return true;
  }

  let isClean = true;
  for (const pair of config.pairs) {
    const cut = (text) => (pair.section ? sectionOf(text, pair.section) : text);
    const hereFile = readWorkingFile(ROOT_DIR, pair.here);
    const thereFile = readThere(pair.there);
    const hereText = hereFile === null ? null : cut(hereFile);
    const thereText = thereFile === null ? null : cut(thereFile);
    const result = compareTexts(pair.name, hereText, thereText);

    if (result.status === 'identical') {
      console.log(`identical: ${pair.name}`);
      continue;
    }
    isClean = false;
    if (result.status === 'missing') {
      const sides = [
        hereText === null && `here ${pair.here}`,
        thereText === null && `there ${pair.there}`,
      ].filter(Boolean);
      console.log(`missing: ${pair.name} (${sides.join(', ')})`);
      continue;
    }
    console.log(`differs: ${pair.name} (- here ${pair.here}, + there ${pair.there})`);
    console.log(result.diff);
  }
  return isClean;
}

if (require.main === module) {
  try {
    process.exit(checkSync(readConfig(CONFIG_FILE)) ? 0 : 1);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { readConfig, sectionOf, compareTexts };
