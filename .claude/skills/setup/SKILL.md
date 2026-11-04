---
name: setup
description: The first session in a project made from the build-spec template. Interviews the user and tailors the repo with them: the owner, one repo or two, GitHub settings, the GitHub token for Claude Code, then every FILL marker, one file at a time. The user decides each step and does every step that needs their accounts.
disable-model-invocation: true
---

# /setup

The first session in a project made from this template. The root `CLAUDE.md` tells Claude to offer it while `FILL:` markers remain. The person who cloned the template leads it: Claude asks, explains the choice and its default, and waits for an answer at each step. Nothing is assumed about their accounts, hosts or stack.

## Hard rules

- **The user does everything that touches their accounts:** creating the GitHub repo, its settings, the token, any host. Claude gives the steps as numbered clicks with what they should see, one at a time, and waits for "done".
- **Claude never sees a secret.** The token is pasted by the user into `gh auth login` in their own terminal, never into the chat. If one is pasted into the chat anyway, tell the user to delete it and make a new one.
- **One step at a time,** each confirmed before the next. The user can skip a step; note it in Current progress → Pending notes so it isn't lost.
- Edits are made on a branch (step 2), and committed only when the user says so (`docs/process.md` → Issue Workflow step 6). The guard hook and `.claude/settings.json` apply from the start.

## Steps

### 1. The owner

Ask who the owner is: the person whose GitHub issues are instructions, who approves plans, merges and releases. Their name and GitHub login go into the marker at the top of `docs/process.md`. If several people will work in the repo, the owner is still one person; the others are named in `docs/security.md` → Access later.

### 2. The repo

1. Check `git remote -v`. If there is no `origin`, the user creates an empty GitHub repo (no README, `.gitignore` or license) and adds it as `origin`.
2. `npm install`, then `npm test`: the guard hook's and the scripts' tests must pass before anything else.
3. A branch for the setup, `chore/setup`, from `main`. If the repo has no `main` yet, the user pushes the template's first commit to `main` themselves.

### 3. One repo or two

Explain the choice (`docs/splitting.md` → When): one repo is less upkeep; two repos give separate access and release cadence. The default is one repo, with `sync.config.json` as it ships. If they choose two, follow `docs/splitting.md` now, before any marker is filled, since it moves files.

### 4. GitHub settings

The user does each in GitHub's settings, one at a time, and says "done":

1. Branch protection on `main`: changes only through a pull request, the CI `check` job required.
2. A `production` branch (`git push origin main:production`, run by the user), protected against force pushes and deletion.
3. A tag ruleset on `release-*` blocking deletes and updates.
4. Dependabot alerts and secret scanning, with push protection.
5. "Automatically delete head branches" on.

### 5. The token for Claude Code

Claude Code uses the `gh` CLI to read issues and open PRs. Ask whether the user wants that, and explain the default:

- A **fine-grained personal access token** limited to this project's repo (or two), with **Issues: read and write**, **Pull requests: read and write**, **Contents: read-only**, nothing else, and an expiry (90 days is a good default).
- Read-only contents means the token can't push, tag or merge: pushes go through git with the user's own credentials, and merging stays with the owner.
- Its name and expiry date go into Current progress → Pending notes, and its row into `docs/security.md` → Access. The value goes only into `gh auth login` (paste a token) in the user's terminal and their password manager.

If `gh` is already signed in with a token for other projects, ask how they want to keep the two apart (a separate account, or switching tokens per project); don't widen an existing token to this repo.

The user may decline: then Claude reads issues the user pastes and gives PR descriptions for the user to open, and that choice is written into `docs/process.md` → Issue Workflow.

### 6. Fill the markers

`grep -rn --exclude-dir=node_modules --exclude=README.md 'FILL:' .` lists them. Interview the user and fill them one file at a time, showing each file's changes before moving on, in this order:

1. The root `CLAUDE.md`: overview, roles, tech stack, Current progress (as of today, "nothing built yet" is a fine Now).
2. `docs/api-contract.md`: keep or change each default convention, then the first shapes, endpoints and messages they already know. Unknown ones wait for the first issue.
3. `backend/CLAUDE.md` and `backend/docs/`, then `frontend/CLAUDE.md` and `frontend/docs/`.
4. Every other file the grep lists: `docs/scaling.md`, `docs/security.md`, `docs/deploy.md`, the two skills, `scripts/release.js`, `.github/workflows/ci.yml`, `.env.example`.

Delete a section only when the project will never need it. Leave each `LATER:` marker: it is filled when its moment comes (the first control built, launch, the first backup).

### 7. Done

- `grep … 'FILL:'` prints nothing, and `npm test`, `npm run lint` and `npm run format:check` pass.
- The setup is reported: what was chosen at each step, what was skipped (and noted), and the `LATER:` markers left.
- On the user's word: commit, then the user pushes `chore/setup` and opens the PR (or Claude does, if step 5 gave it a token). Then they write the first issue.
