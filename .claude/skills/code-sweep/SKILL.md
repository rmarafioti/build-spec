---
name: code-sweep
description: Read-only code review against the root CLAUDE.md → Code Review → Checklist, reported as findings in its Output format, with a row for the Code Sweep Tracker. `full` reviews the whole Scope, `<sha>` the code changed since that commit, `diff` only the current branch (the per-step self-review).
argument-hint: full | <last swept commit> | diff
disable-model-invocation: true
---

# /code-sweep

The procedure for the root `CLAUDE.md` → Code Review. `CLAUDE.md` holds the Checklist, imported every session so its rules also guide writing code; this file is the only copy of the review's Scope and Output, and holds how to check each item, step by step, so every run is the same. A change to the Checklist changes both files in the same PR.

Arguments: `$ARGUMENTS`

## 1. Purpose and when

A sweep finds what per-step reviews miss: dead code, style drift, stale comments and docs that no longer match the code, which build up between files because each self-review sees only its own diff. It produces findings; it never fixes them.

Run it:

- **every 2 weeks**, from the "Code sweep" reminder issue (`.github/workflows/reminders.yml`), with the commit the reminder names;
- **once a quarter, in full**: the first sweep in January, April, July and October (the reminder says `/code-sweep full`);
- **`diff` at the end of every piece of work**, as the Workflow Checklist's self-review. Claude reads this file and follows its `diff` mode there, since it can't type the command itself.

Don't run it to fix something, in the middle of other work, or on a branch with uncommitted work you mean to keep separate from the review.

## 2. Arguments

| Argument | Mode        | Files reviewed in steps 1–5 and 8                                                                                   |
| -------- | ----------- | ------------------------------------------------------------------------------------------------------------------- |
| `full`   | full        | every file in the Scope                                                                                             |
| `<sha>`  | incremental | the Scope files changed in `<sha>..origin/main`                                                                     |
| `diff`   | diff        | the Scope files changed in `origin/main...HEAD`, plus uncommitted                                                   |
| none     | —           | ask the owner for the end commit of the last row in the Code Sweep Tracker (or `full`), then stop until they answer |

The first sweep ever is `full`. Steps 6, 7 and 9 always cover the whole repo, whatever the mode: they are cheap, and they catch the drift between files that a diff can't show. In every mode, a changed file also brings in what it duplicates or makes dead elsewhere (a removed export's last caller, a copied helper's original).

## 3. Preconditions, checked first

Check each in order. If one fails, stop and tell the owner which, and how to fix it. Never work around it.

1. **Branch.** `full` and `<sha>`: `git fetch origin`, then `git status` shows `main`, up to date with `origin/main`, and a clean working tree. `diff`: a feature branch, not `main`.
2. **The commit** (`<sha>` only): `git cat-file -e <sha>^{commit}` succeeds and `git merge-base --is-ancestor <sha> origin/main` succeeds. Otherwise ask the owner for the right commit.
3. **What the tests need** is running. <!-- FILL: e.g. the local database: `docker compose ps` lists the `db` service as running; if not, ask the owner to run `docker compose up -d`. -->
4. **The dev server's port is free** for step 9's health check. <!-- FILL: e.g. `lsof -i :4000` prints nothing. If a dev server is already running, use it instead of starting another. -->

Record the review's end commit now: `git rev-parse --short origin/main` (for `diff`, `git rev-parse --short HEAD`). The tracker row uses it.

## 4. Scope

Covered: every tracked file, on both sides and at the root, code, tests, config, workflows and docs alike.

Left out: generated files (<!-- FILL: e.g. backend/prisma/migrations/, which are also append-only -->), `node_modules/`, `.claude/settings.local.json` (personal), `.env` (never read).

The files for steps 1–5 and 8 (see Arguments):

```
git diff --name-only <sha>..origin/main        # incremental
git diff --name-only origin/main...HEAD        # diff, plus: git status --short
git ls-files                                   # full
```

Keep only the files under the Scope. If the list is empty in incremental or diff mode, steps 1–5 and 8 have nothing to review: say so and run steps 6, 7 and 9.

## 5. Steps

Read each file in the list whole before judging it, test files included: a test file is code, and its names and structure are checked like any other (root `CLAUDE.md` → Unit Tests → The pattern every test follows). In a `full` sweep with too many test files to read whole in one session, read every test file in the folders the other steps raised findings in, check the rest with these greps, and say in What was checked which test files were only grepped:

```
grep -rn -E '^\s*it\(' --include='*.test.js' --exclude-dir=node_modules .      # read every name as a sentence
grep -rln 'snapshot' --include='*.test.js' --exclude-dir=node_modules .
head -3 <each test file>                                                         # the header comment
```

Each step names what counts as a finding; anything else is not one.

Commands: quote globs (`--include='*.js'`), since the shell may be zsh. The guard hook reads a command whole, so a `grep` whose search text spells out a forbidden command (a push to `production`, a force push, a `.env` path) is refused like the command itself: search for a shorter, distinctive part of the phrase instead.

### Step 1: Style is consistent (Checklist 1)

For each file, against its side's Code Style (`backend/CLAUDE.md`, `frontend/CLAUDE.md`; the root's scripts and hook follow the backend's): file shape, function style, naming, how input is validated and errors thrown, user-facing strings.

- Comment lines within the formatter's width. The formatter wraps code but never comments, so the format check doesn't catch them. Count characters, not bytes:

  ```
  node -e "for (const f of process.argv.slice(1)) require('node:fs').readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (l.length > 100 && l.trim().startsWith('//')) console.log(f + ':' + (i + 1)); })" $(git ls-files '*.js')
  ```

<!-- FILL: the side's concrete checks, each as a grep where one fits, e.g. Node built-ins required as `node:x`, no em dashes in user-facing strings, raw SQL only as a tagged template with a comment. -->

Finding: a file that breaks a written rule, or two files doing the same thing two ways where no rule decides it (a **decision**: the rule gets written first).

### Step 2: No dead code (Checklist 2)

- Each export in a reviewed file has a caller: `grep -rn '<name>' --include='*.js' --exclude-dir=node_modules .` (a caller only in tests counts as dead, unless the export exists for its test, like `scripts/release.js`'s pure helpers).
- Unused imports and variables (lint reports most; read for the rest).
- Fields selected but never returned or read.
- Env vars: `grep -rhoE 'process\.env\.[A-Z0-9_]+' --include='*.js' --exclude-dir=node_modules . | sort -u` against the names in `.env.example`. `OTHER_REPO_DIR` (a per-command override for `scripts/`, in `README.md`) is expected. A name in `.env.example` that nothing reads, or read but missing from it, is a finding.
- Unreachable branches, commented-out code (a tailoring marker's example isn't code), middleware or routes nothing mounts.

Finding: each one, with the decision delete it or find out why it isn't used (a missing wire-up is a **bug**).

### Step 3: Explicit, then DRY (Checklist 3)

Logic appearing a third time, or twice with a real risk of drift (ownership checks, the error envelope, validation helpers). Search for the distinctive line of each candidate across the repo. Finding: the copies, and where the shared piece belongs. Not a finding: an abstraction for a case that doesn't exist yet.

### Step 4: Reads top to bottom (Checklist 4)

A helper used far above where it is defined without reason, a constant declared far from its only use, a block that depends on something introduced later. Finding: the move that fixes it.

### Step 5: Comments are necessary and true (Checklist 5)

Every comment in a reviewed file, against the code next to it, and each file's header against what the file does now. Finding: a comment that is untrue, restates the code, or is missing on a file header or a non-obvious block.

### Step 6: Docs match code — whole repo (Checklist 6)

- **Architecture trees:** every path in the root `CLAUDE.md` → Project Architecture and in each side's tree exists (`git ls-files`), and every tracked file or folder the tree's level of detail would list is in it, with a true description.
- **Routes:** each route in the backend's code has a row in `docs/api-contract.md` → Endpoints, and each row has a route. <!-- FILL: the grep that lists the routes, e.g. `grep -rn -E "router\.(get|post|patch|delete)\(" backend/api --exclude='*.test.js'`, with the mount paths. -->
- **Middleware Stack:** the order in the app matches `backend/docs/endpoints.md` → Middleware Stack, and the per-router guards match.
- **Env:** the config check's required variables and the env vars from step 2 match `.env.example` and `docs/deploy.md` → Environment variables.
- **Schema:** the ORM's schema matches `backend/docs/setup.md` → Schema (tables, columns, enums, indexes).
- **Error messages:** every thrown message appears word for word in `docs/api-contract.md`, and every message in "Error messages the frontend displays" is thrown somewhere. <!-- FILL: the grep, e.g. `grep -rn -A1 'new ServerError(' backend --include='*.js' --exclude='*.test.js'`. -->
- **Scripts:** each script in every `package.json` is named in `README.md`, a `CLAUDE.md` or `docs/`. npm's own lifecycle hooks (`postinstall`, `pretest`) are exempt.
- **Progress:** the root `CLAUDE.md` → Current progress (Now, Next, Pending notes) is true of `main`. The local database baseline isn't queried (a sweep doesn't read the database or `.env`): the owner confirms it when a finding depends on it.
- **Identical tier:** `npm run check:sync`; any `differs` or `missing` is a finding.

Finding: whichever side is wrong. If the spec is right and the code differs, a **bug**; otherwise a **doc**.

### Step 7: Architecture rules still hold — whole repo (Checklist 7)

One check per rule in `backend/CLAUDE.md` (Role Ownership Check Rule, Anti-Patterns, Patterns) and `frontend/CLAUDE.md` → Rules. The defaults:

- Account from the session: no route reads an account or role id from `req.body`, `req.query` or `req.params` (`grep -rn -E 'req\.(body|query|params)\.(accountId|userId|role)' .`); ownership through the shared checks.
- "Not yours" is `404`: every ownership failure throws the same 404 message as not found.
- Secret columns selected only in their one place each: grep each column name and read each hit.
- Nothing logs a secret or headers: read every `console.` call (`grep -rn 'console\.' --include='*.js' --exclude='*.test.js' --exclude-dir=node_modules .`) for keys, secrets, tokens, `headers`, `authorization` or a database URL.
- The session token only in `Set-Cookie`: no token in any response body.
- The CSRF check mounted before the routers.
- Multi-row writes in one transaction, each with its audit event written inside it, and every mutating route writes one.
- Outbound calls (webhooks, emails) after the response, never awaited.
- No hard deletes outside the child rows an edit replaces.
- CORS origin from its env var, never `*`.
- Rate limits mounted where `backend/docs/endpoints.md` says.

<!-- FILL: the project's own rules, each with its grep. -->

Finding: each break, as a **bug**.

### Step 8: Every endpoint handles every outcome (Checklist 8)

For each route in a reviewed file: success, the validation `400` with `fields`, `401`, `403`, `404`, `409` where it applies, `413`, `429` where it is rate limited, and the generic `500`, each with the status and message `docs/api-contract.md` gives, and a request test for each. Finding: a missing outcome or a missing test for one.

### Step 9: Tooling is clean — whole repo (Checklist 9)

Run each, at the root and on each side that has code, and keep its output:

```
npm run lint
npm run format:check
npm audit --omit=dev --audit-level=high
npm test
```

<!-- FILL: starting each side and its health check, e.g. `npm run dev` in backend/ in the background, then `curl -s localhost:4000/api/health` returns `{ "data": { "ok": true } }`; and the frontend's build. -->

Stop any dev server afterwards. Also run `npm audit` (dev included) and list moderate or worse advisories; the monthly reminder covers them, so they are reported as **cleanup**, not blocking. Finding: each failure, as a **bug**.

## 6. Hard rules

- Read-only: no edits, no commits, no branches, no `npm audit fix`. The sweep's output is its report, and the fixes issue once the owner approves its draft (After).
- Never edit another repo.
- Never read or print `.env` or `.env.*`.
- Nothing against staging or production, read or write.
- Never comment on, edit or close an issue: the owner closes the reminder. The one issue the sweep opens is the fixes issue, after the owner's yes.
- The guard hook (`.claude/hooks/guard.js`) and `.claude/settings.json` still apply; a refused command is reported, not worked around.

## 7. When a step fails

- Tests or lint fail: report each failure as a **bug** finding and go on with the other steps.
- A side doesn't start or its health check fails: a **bug** finding; go on.
- `npm run check:sync` can't find the other repo (split): report it and go on (it is a Documentation Sync matter, not this sweep's).
- A precondition fails (section 3): stop.
- A file in the list was deleted in the range: skip it, but check step 2 for callers it left behind.

## 8. Output

Findings are a list, most important first. A finding's type is **bug** (behaviour is wrong), **cleanup** (behaviour-neutral) or **doc** (docs or comments only); one that needs the owner to make a style or spec decision is a **decision**, with no fix proposed until they do. `/doc-sync` reports in the same format. Exactly:

1. **Findings**, most important first (bugs, then decisions, then cleanups, then docs). Each one:
   - **file:line**
   - **Checklist item** (1–9)
   - **What's wrong**
   - **Proposed fix** (none for a **decision**)
   - **Type:** bug, cleanup, doc or decision
   - For a **decision**: the question for the owner.
2. **What was checked:** the mode, the commit range, the number of files reviewed in steps 1–5 and 8, and each step's result in one line. A sweep with no findings still reports this.
3. **The tracker row**, for `full`, `<sha>` and `diff` alike (`diff` only when the owner asks for it to be tracked), tab-separated in a code block so it pastes into the columns of the Code Sweep Tracker:

```
<repo>	<YYYY-MM-DD>	<range>	<N>: <type> <item> <file:line>; <type> <item> <file:line>; …
```

`<range>` is `<sha>..<end>` (incremental), `full@<end>` (full) or `<branch>@<end>` (diff), with 7-character commits. `<N>` is the number of findings; `0` when none.

## 9. After

- The owner decides each finding: fix it, leave it, or (for a **decision**) the rule to write.
- **The fixes issue** (`full` and `<sha>` only): once every finding is decided, offer to open one GitHub issue that folds all the fixes together, so one branch and one PR carry them. A finding big enough to need its own plan (a contract or schema change, a security fix, anything that touches both sides) gets its own issue and branch instead. Draft it in the session first, then open it with `gh issue create` only once the owner says yes:
  - **Title:** `Code sweep fixes, <YYYY-MM-DD>` (or the one finding's own title).
  - **Body:** a link to the reminder issue (`#<n>`), the sweep's commit range, then each fix to make, grouped by type (bug, cleanup, doc), with its file:line, what's wrong and the fix the owner agreed. Each decision the owner made is written in as a rule to add. Findings the owner chose to leave are listed under "Left as is" with the reason, so the next sweep can tell they were seen. End with a "done when" checklist.
  - `gh` signs in as the owner, so the issue shows them as its author, and the Issue Workflow treats their issues as instructions: that is why it is only opened once the owner has read the draft.
  - In `diff` mode there is no fixes issue: the findings are fixed on the branch being reviewed, once the owner answers (Workflow Checklist).
- The owner pastes the tracker row into the Code Sweep Tracker. Its end commit is where the next incremental sweep starts.
- The owner closes the reminder issue once the findings are settled.
- Every few sweeps, the owner and Claude read the tracker for a checklist item that keeps producing findings, and propose a change to the root `CLAUDE.md` → Code Review or this file so it stops recurring. That change goes through a PR. The aim is fewer findings per sweep over time.

## 10. Done when

- [ ] Every precondition checked, and the end commit recorded
- [ ] The file list built for the mode
- [ ] Steps 1–9 each run, with steps 6, 7 and 9 over the whole repo
- [ ] Findings reported in the Output format, with a question for each decision
- [ ] What was checked reported, even with no findings
- [ ] The tracker row printed
- [ ] Every finding decided, and the fixes issue drafted and, on the owner's yes, opened
