---
name: doc-sync
description: The Documentation Sync from the root CLAUDE.md, step by step. Checks the backend's docs against its code, then the frontend's docs and any consumer repos against the backend, the source of truth, and reports findings with a handoff for each side or repo.
disable-model-invocation: true
---

# /doc-sync

The procedure for the root `CLAUDE.md` → Documentation Sync. `CLAUDE.md` holds the rules (when to sync, the tiers); this file holds the steps, so every run is the same. A change to Documentation Sync, or to the Code Review check step 2 reuses, changes both files in the same PR.

## 1. Purpose and when

The backend (the source of truth), the frontend, and any outside consumers that copy part of the contract describe the same system. The sync keeps them from drifting. It finds differences; fixes are made on a branch here, or, for another repo, by that repo's own session.

Run it:

- every 2 weeks, from the "Documentation Sync" reminder issue (`.github/workflows/reminders.yml`);
- after a change to the API contract, the schema or a flow, once it is merged on both sides, whatever the date;
- before a production deploy;
- whenever the owner asks.

Not in the middle of other work, and not on a branch with changes not yet on `main` (the sync compares `main`).

## 2. Arguments

None.

## 3. Preconditions, checked first

Check each in order. If one fails, stop and tell the owner which, and how to fix it. Never work around it.

1. **Sessions open** (only for other repos: the frontend when split, and each consumer repo). `ListAgents` lists a Claude Code session in each. Fixes are handed to them, so if one is missing, ask the owner to open it and stop. Where sessions can't list or message each other, the owner confirms they are open and pastes each handoff in. In one repo with no consumers, skip this.
2. **This repo:** `git fetch origin`, then `git status` shows `main`, up to date with `origin/main`, and a clean tree.
3. **Other repos:** each sibling folder's origin is the repo named in `sync.config.json` (or in Consumers, below) (`git -C <dir> remote get-url origin`), then `git -C <dir> fetch origin`. Each is read only at `origin/main` with `git show origin/main:<path>`, so its working tree and branch don't matter.

## 4. Scope

- **Backend (the truth):** the root `CLAUDE.md`, `backend/CLAUDE.md`, every file in `docs/` and `backend/docs/`, `README.md`, `.env.example`.
- **Frontend:** `frontend/CLAUDE.md` and every file in `frontend/docs/` (split: the frontend repo's `CLAUDE.md`, `README.md` and `docs/`, listed with `git -C <dir> ls-tree --name-only origin/main docs/`).
- **Consumers:** <!-- FILL: each consumer repo, its folder, and the files to read (e.g. a client website's guide in docs/client-website.md); or "none". -->

## 5. Steps

Each step names what counts as a finding. A difference in wording that changes no fact is not one, except in the identical tier.

### Step 1: Sessions

Done in Preconditions. Note each session's name for the handoffs.

### Step 2: The truth first

The backend's docs must match its code before anything is compared, or the sync copies drift onward. Run `/code-sweep`'s step 6 (Docs match code) as written in `.claude/skills/code-sweep/SKILL.md`, over the whole repo, fresh on every run: never reuse an earlier sweep's or sync's results, even from the same session, since the files may have changed since. Each mismatch is a finding (**doc**, or **bug** where the code is wrong). Go on with the docs as they are, and say in the handoffs which backend facts are about to change.

### Step 3: Identical tier

`npm run check:sync`. It compares what `sync.config.json` lists. Each `differs` or `missing` is a finding, with the diff it printed. "nothing to compare" (one repo, shared files at the root) is a pass.

### Step 4: Frontend docs

The frontend's docs point to the shared and backend rules rather than restating them. Check:

- **Backend facts:** each backend fact they state (a route, a status code, a message, a limit, a field, a cookie or CSRF rule, an environment or release step) is still true. Don't audit their UI content.
- **Pointers:** a rule restated rather than pointed to (Features, Planned Later, the workflow) is a finding, since the copy will drift.
- **Split only:** its Features list matches the backend's one by one, and its Current progress doesn't contradict the backend's Now and Next.

Finding: a stale backend fact, a Feature missing or different, or a restated rule that belongs in a pointer.

### Step 5: Consumers

<!-- FILL: for each consumer, the backend sources its files must agree with, e.g. a client website's guide against docs/api-contract.md's public routes and errors, the webhook body, and any rendering rules. -->

Finding: a contradiction, or a public feature the backend serves that the consumer's docs don't describe yet.

### Step 6: Copies

<!-- FILL: if consumer repos copy a guide from one pilot repo by hand, list here which of its files this sync's findings will change, so the owner copies them on; or delete this step. -->

## 6. Hard rules

- Read-only everywhere until the owner decides the findings. Fixes here then go on a branch, as usual.
- Never edit another repo. Its fixes go to its session as a handoff, sent with `SendMessage` only once the owner agrees to the findings.
- Never read or print `.env` or `.env.*` in any repo.
- Nothing against staging or production.
- Never comment on, edit or close an issue: the owner closes the reminder.
- The guard hook (`.claude/hooks/guard.js`) and `.claude/settings.json` still apply; a refused command is reported, not worked around.

## 7. When a step fails

- A session isn't open, a sibling folder is missing or isn't the right repo, or `git fetch` fails: stop (Preconditions).
- `npm run check:sync` exits 1: each difference is a finding; go on.
- A file listed in Scope is missing: a finding (**decision**: is it gone on purpose?); go on.

## 8. Output

1. **Findings** in the `/code-sweep` Output format, most important first: **file:line** (with the repo or side), the **tier** (identical, frontend docs, consumers) in place of the checklist item, **what differs**, the **proposed fix**, and its **type** (bug, cleanup, doc or decision). Where the other side is right and the backend is wrong or missing something, the finding is a **decision** for the owner, never a plan to overwrite the other side.
2. **A handoff for each other repo with findings**, in `docs/process.md` → Cross-Repo Handoff's form, for a reader with no context: what changed in the backend and on which branch, each fix to make with the backend text to match, and a "done when" checklist. Shown to the owner first; sent with `SendMessage` (or pasted by the owner) once they agree.
3. **Copies** to make (step 6), or "none".
4. **What was checked:** each step and its result in one line, with the commits read (`origin/main` of each repo). A sync with no findings still reports this.

## 9. After

- The owner decides each finding.
- Fixes here: a branch (a docs fix rides on the next real branch where one is open).
- The handoffs go to the other repos' sessions; each fixes its own docs on its own branch.
- The owner closes the reminder issue once all of that is done.

## 10. Done when

- [ ] Every precondition checked
- [ ] Step 2 run, with the backend's drift reported
- [ ] `npm run check:sync` run
- [ ] Every check of step 4 and every consumer of step 5 compared
- [ ] Findings, handoffs and what was checked reported
