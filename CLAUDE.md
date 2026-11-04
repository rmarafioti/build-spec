# CLAUDE.md

@docs/process.md
@docs/api-contract.md
@docs/scaling.md
@docs/security.md
@docs/deploy.md

`backend/CLAUDE.md` and `frontend/CLAUDE.md` hold each side's own rules (stack, folders, code style). Claude Code loads one when it works on files in that folder; read it before planning work on that side.

**First session:** while `grep -rn --exclude-dir=node_modules --exclude=README.md 'FILL:' .` finds markers, the project hasn't been set up yet. Before any other work, offer the user `/setup` (`.claude/skills/setup/SKILL.md`; if they say yes rather than typing it, read the skill file and follow it), which they lead: the owner, one repo or two, GitHub settings, the token for Claude Code, then the markers. Don't start work from an issue until it is done, unless the user says to skip it. Once no marker is left, delete this paragraph.

<!-- This file came from the build-spec template. The sections without a marker are rules that carry over as they are: change them only on purpose, through a PR like any code. -->

## Project Overview

<!-- FILL: what the project is and who it is for, in a paragraph. Then each role and what it can do, one bullet each, e.g.:
- The Administrator creates accounts and sees a summary of every account.
- A Member creates, edits and deletes their own recipes, and sets each to draft or published.
- A Visitor browses published recipes without signing in.
Then where production runs (the API's and the frontend's URLs) and anything the hosting forces, such as a shared parent domain for the session cookie. -->

## Tech Stack Summary

<!-- FILL: one line per concern, e.g.:
- Backend: Node.js 24 / Express 5 / zod / Prisma / PostgreSQL
- Frontend: Next.js / React
- Auth: Google sign-in, a JWT in an httpOnly cookie, a CSRF header on every write
- Hosting: <API host>, <frontend host>; error alerts: <service>
Each side's detail goes in its own CLAUDE.md. -->

## Project Architecture

```
root
├── backend/                  *the API; its own CLAUDE.md and docs/ (endpoints detail, schema)
├── frontend/                 *the app; its own CLAUDE.md and docs/ (design, UI flows)
├── docs/                     *shared reference docs, imported above unless marked
│   ├── process.md            *issues, branches, handoffs, version control, releases, reminders
│   ├── api-contract.md       *the API Contract: the one agreement between the two sides
│   ├── scaling.md            *rules for changing the schema, API and flows after launch
│   ├── security.md           *controls, audit log, secrets, access, incident response
│   ├── deploy.md             *hosting, environments, env vars, every deploy, rollback
│   ├── launch-checklist.md   *the first production deploy, phase by phase (not imported)
│   └── splitting.md          *how to split into two repos (not imported)
├── scripts/
│   ├── checkSync.js          *npm run check:sync: what must be identical between the sides
│   └── release.js            *npm run release: production from main, then the release tags
├── .claude/
│   ├── settings.json         *the guard hook and deny rules: merging and releasing denied
│   ├── hooks/guard.js        *PreToolUse guard: denies or asks before destructive commands
│   └── skills/               *project skills, run only when the owner types them
│       ├── code-sweep/       */code-sweep: the Code Review procedure (full, since a commit, or a diff)
│       ├── doc-sync/         */doc-sync: the Documentation Sync procedure
│       └── setup/            */setup: the first session, led by the user (deletable once done)
├── .github/
│   ├── workflows/ci.yml      *lint, format, npm audit and tests on every PR and push to main or production
│   ├── workflows/reminders.yml *scheduled reminder issues (Reminders)
│   └── reminders/            *the reminder issue bodies, and open.sh
├── sync.config.json          *the layout (one repo or split) and the pairs check:sync compares
├── package.json              *the root's scripts and dev tools
├── .nvmrc, .prettierrc, eslint.config.js, .env.example, .gitignore
├── CLAUDE.md                 *this file, loaded every session
└── README.md                 *human-facing overview and local setup
```

Keep this tree true: a new file or folder at this level of detail is added here in the same change (Code Review → Checklist 6). Each side's tree is in its own `CLAUDE.md`.

## Current progress (as of <!-- FILL: date -->)

- **Now:** <!-- FILL: what is live and what is in progress, short bullets. -->
- **Next:** <!-- FILL: a numbered list of what comes next. -->
- **Local database baseline:** <!-- FILL: the rows a fresh local database holds after the seed and setup, so a manual test can put it back. -->
- **Pending notes:** <!-- FILL: things to remember that belong nowhere else yet, such as a token's expiry date. -->

One entry per merged piece of work, newest first, in one or two sentences: the PR holds the decisions and why. Only the last five stay here; when one drops out, move it to the top of `docs/history.md` → Progress (create the file with the first one). Add an entry on every branch, and update Now, Next, the baseline and Pending notes to match (Workflow Checklist → Step rhythm).

<!-- Entries go here, e.g.:
- **2026-01-15** `feat/recipe-status` (issue #12): recipes are draft or published; only published ones are public. 140 tests. -->

## Features

New work after the first build, one branch → plan → approval → build → verify → PR each (`docs/scaling.md` §9). Once production has launched, a breaking or data-changing change goes through expand → migrate → contract (`docs/scaling.md` §0, §3). One line each: the rules in force are in `docs/`, the decisions in each PR.

<!-- FILL: a numbered list, e.g.:
1. **Recipe status** (`feat/recipe-status`, issue #12): draft / published. -->

## Planned Later

Ideas the owner has chosen for later. Not scheduled and not to be built yet. Each becomes a numbered Feature when it starts. This is the only copy: each item holds its frontend and backend detail together.

<!-- FILL: one bullet per idea, with enough detail to plan it cold. -->

## Code Review

A review is read-only. It produces findings; it never edits code. Once the owner has decided a sweep's findings, the fixes are folded into one issue that Claude drafts and opens on the owner's yes, with anything big enough for its own plan split into its own issue (`/code-sweep` → After). Fixes are their own task: plan in plan mode, the owner approves, build, verify, PR. Every fix must preserve behaviour unless the finding is a bug.

### Checklist

These rules guide writing code as well as reviewing it. The `/code-sweep` skill holds the concrete check behind each item.

1. **Style is consistent.** The code matches its side's Code Style (`backend/CLAUDE.md`, `frontend/CLAUDE.md`). If two files do the same thing two ways, pick the documented way. If no way is documented, raise it so the rule gets written down before anything is changed.
2. **No dead code.** Unused imports, variables, exports, files, routes, fields selected but never returned or read, env vars nothing reads, unreachable branches and commented-out code. For each one, decide: delete it, or find out why it isn't used. Unused code is sometimes a sign of a missing wire-up, not junk. The best code is code that was never written.
3. **Explicit, then DRY.** Readability wins over cleverness. But when the same logic appears a **third** time, or twice with a real risk of the copies drifting (an ownership check, the error envelope, a validation helper), extract it into a shared module. Don't abstract for a case that doesn't exist yet. A shared piece must be simpler to read than the copies it replaces.
4. **Reads top to bottom as a story.** Each block builds on what came before it: no forward references to helpers defined far below without reason, and no constant declared far from where it's used. A reader new to the file should be able to follow it in one pass. Names carry the meaning, so comments don't have to.
5. **Comments are necessary and true.** A misleading comment costs more than a missing one: it sends the next developer, or agent, chasing behaviour that isn't there. For every comment: is it still true of the code next to it? Does it explain _why_ rather than restate _what_? Delete it if not. Every file keeps its header comment, and the header must match what the file does now.
6. **Docs match code.** Every `CLAUDE.md` (architecture trees, Current progress), every file in `docs/`, `README.md` and `.env.example` describe what is actually in the repo. Fix whichever side is wrong; if the spec is right and the code differs, that's a bug finding. `npm run check:sync` is clean.
7. **Architecture rules still hold.** The rules in `backend/CLAUDE.md` (ownership from the session, the anti-patterns, the patterns) and `frontend/CLAUDE.md` are true of the code.
8. **Every endpoint handles every outcome.** Success, validation `400` with `fields`, `401`, `403`, `404`, `409` where it applies, `413`, `429` where it is rate limited, and the generic `500`, each with the status code and message `docs/api-contract.md` documents for it.
9. **Tooling is clean.** Lint, format check, `npm audit --omit=dev` (no high or critical) and the tests pass on both sides and at the root, and each side starts without errors.

### Running a review

The review's Scope, its Output format and the concrete check behind each Checklist item are the `/code-sweep` skill (`.claude/skills/code-sweep/SKILL.md`), their only copy, so every review runs the same way:

- **`/code-sweep diff`** is the self-review at the end of every piece of work (Workflow Checklist). Claude can't type a skill's command, so it reads the skill file and follows its `diff` mode.
- **`/code-sweep <commit>`** every 2 weeks, from the code sweep reminder (Reminders): the code changed since the last sweep, plus three checks over the whole repo (items 6, 7 and 9), which catch drift between files that a diff can't show.
- **`/code-sweep full`** once a quarter (the first sweep in January, April, July and October), and for the first sweep ever.

Each sweep ends with a row for the owner's Code Sweep Tracker (a sheet kept outside the repo): date, commit range, and the issues found. Its end commit is where the next sweep starts. Every few sweeps, an item that keeps producing findings is a sign the checklist needs tuning, and a change to it is proposed through a PR, so sweeps find fewer issues over time.

A change to the Checklist changes the skill in the same PR.

## Documentation Sync

The backend and the frontend describe the same system, and so may outside consumers (a client website, a mobile app) that keep their own copy of the public parts. A sync checks them against the backend's docs so they don't drift. **The backend docs are the source of truth.**

### When

Not on every branch. Run it:

- every 2 weeks, from the Documentation Sync reminder (Reminders)
- after a feature or step that changes the API contract, the schema or a flow, once it is merged on both sides, whatever the date
- before any production deploy
- whenever the owner asks

### How

Run `/doc-sync` (`.claude/skills/doc-sync/SKILL.md`), which holds the steps. A change to this section changes the skill in the same PR. The rules it follows:

- **The truth first:** the backend's docs are checked against its code before anything is compared, or the sync copies the drift.
- **Tiers:**
  - **Identical:** what `sync.config.json` lists (`npm run check:sync`). In one repo the shared files exist once at the root, so the tier is usually empty; split, it holds the API Contract, the guard hook and its tests, and `docs/process.md` (`docs/splitting.md`).
  - **Frontend docs:** `frontend/CLAUDE.md` and `frontend/docs/` point to the shared and backend rules rather than restating them, so the sync checks only that each backend fact they state is still true.
  - **Consumers:** <!-- FILL: any outside repo that copies part of the contract (a client website's guide, a mobile app's API notes), and which parts it must agree with; or "none". -->
- **Read-only elsewhere:** split, the other repo is read at `origin/main` and never edited from here; it fixes its own docs from a handoff Claude sends once the owner agrees to the findings. In one repo, fixes go on a branch here.
- **Report** in the `/code-sweep` Output format, with the tier in place of the checklist item. Where the other side is right and the backend is wrong or missing something, it is a **decision** for the owner, never a plan to overwrite the other side.

## Unit Tests

Tests are a gate, not decoration: a failing test blocks a commit the same as a failing lint. Each side names its runner and setup in its own `CLAUDE.md`. The rules below are written for request tests on the backend; the frontend applies the same ones to its components and flows (test what the user sees, mock only the network). The root's tests (`npm test`) cover the guard hook and `scripts/` with `node:test`.

### When a test is justified

Write a test when the code carries a rule that someone could break without noticing:

- **A spec or contract rule:** anything `docs/api-contract.md` states: every status code and `error.message` in its error table, the response envelopes, `fields` keyed by full path, blank optional fields stored and returned as `null`, validation limits.
- **Branching logic:** a function, middleware, component or route handler that behaves differently by input or state.
- **Shared code:** anything shared between callers gets coverage, directly or through a request test: one bug there breaks every caller.
- **A security or one-time rule:** the account always comes from the session, never from client input; another user's resource is `404`, not `403`; secrets never appear in a response; the session cookie carries the documented flags and the token never appears in a body.
- **A bug that was fixed:** write the failing test first, then fix the code, so it can't come back.
- **One layer is enough:** if a request test already proves a behaviour through the real middleware, validation and handler, don't repeat it in a unit test of the piece. Test a schema or a helper directly only for what a request test can't reach easily (every boundary of a validation rule, a failure path of an outbound call).

Don't write a test for: a constant, client or ORM setup, the seed, a one-line pass-through, or the framework's own behaviour.

### The pattern every test follows

- **Location and naming:** the test sits next to the file it tests, `name.test.js`. Shared support lives in a `testing/` folder (not `test/`, because Node's test runner treats every file in a `test/` folder as a test). One `describe` per unit; each `it` reads as a behaviour sentence: `it("returns 404 for another member's recipe")`.
- **Arrange → Act → Assert,** separated by a blank line. One behaviour per test.
- **Test behaviour, not implementation:** send a real request and assert on the HTTP response (status, body, `Set-Cookie`) and on database state, never on which of our functions were called.
- **Mock only the edges:**
  - The database is **not** mocked: tests run against a separate test database whose name must end in `_test` (the test setup refuses anything else), so query, constraint and transaction bugs are caught. The dev database is never touched.
  - Outside services (an identity provider, outbound webhooks, email, storage) are mocked at the boundary: the library call or the global `fetch`. Assert what was sent, and that the user's request is unaffected when it fails.
  - `console.error` where a test triggers a log, so the output stays clean and the log can be checked for secrets.
  - Time only where logic depends on it (an expired session is a token signed with a past expiry, not a faked clock). Nothing else in our own code is mocked.
- **Responses come from the contract:** the backend is the source of truth, so request tests assert the response matches `docs/api-contract.md` word for word. If a test and the doc disagree, fix the code, or, if the doc is wrong, that is a contract change (`docs/scaling.md` §4).
- **Independent:** each test builds its own rows, and the database is emptied before every test. Mocks are restored after every test. Tests pass in any order and alone, and running the suite twice gives the same result.
- **No snapshots.** They pass by default and nobody reads the diff.
- **Same rules as the rest of the code:** Code Style and Code Review apply to test files too: header comment, no dead tests, true test names.

## Reminders

The reminders in `.github/workflows/reminders.yml`. How a reminder works is `docs/process.md` → Reminders.

| Reminder           | When                                      | What to do                                                                                                           |
| ------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Restore drill      | the 1st of January, April, July, October  | restore the newest backup locally and record it in `docs/security.md` → Restore drills (off until there are backups) |
| Dependency audit   | the 1st of every month, if anything found | the full `npm audit` (dev included) found a moderate or worse advisory: fix on a branch, or accept it                |
| Documentation Sync | every other Monday (even ISO weeks)       | `/doc-sync` (Documentation Sync)                                                                                     |
| Code sweep         | the same Mondays                          | `/code-sweep <last swept commit>`, or `full` once a quarter, then the tracker row (Code Review → Running a review)   |

## Workflow Checklist

- Read the issue (`docs/process.md` → Issue Workflow)
- Check relevant spec, including `docs/scaling.md` for any schema, contract or flow change
- Create a plan, always in plan mode (switch with EnterPlanMode, present with ExitPlanMode), never as a plain chat message
- On approved, build
- Checks after building:
  - the tests pass, with new tests wherever Unit Tests says one is justified
  - an API client (Postman, curl) only for a new kind of route (logic only, with the CSRF header). A route that follows an existing, proven pattern skips it: its request tests stand in
  - always a manual UI test through the real frontend, for every change the frontend reaches (validates the flow, CORS and cookie behaviour)
  - after manual testing, delete every row the tests added, so the local database is back to the baseline in Current progress. List the rows first and delete them by id in one transaction, with the owner's approval
- Final step, always, once every check above is done: the self-review over the whole diff. Read `.claude/skills/code-sweep/SKILL.md` and follow its `diff` mode (Code Review → Running a review). Report it to the owner as findings in its Output format, with a question for each one that needs a decision on correcting the code. Nothing is committed before the owner answers. A review that finds nothing is still reported.
- Only commit once code is reviewed, approved and all validation and tests are green, and only commit, push and open the PR once the owner says so (`docs/process.md` → Issue Workflow step 6)

Step rhythm:

- Each issue is its own task, one branch (one per repo when split): branch from an up-to-date `main`, write a fresh plan in plan mode (replacing any earlier plan), get the owner's approval, build, verify, then commit, push and open the PR when the owner says so. The owner merges the PR on GitHub. When it needs both sides, write the handoff (`docs/process.md` → Cross-Repo Handoff).
- The docs are the spec. When a plan only touches code already in the repo, reading the docs and the files involved is enough: no broad exploration needed. Library APIs are checked against the installed packages, not from memory.
- When the owner says to commit, first update Current progress to describe the state after the PR merges: add an entry at the top of its list (date, branch and issue, such as `fix/x` (issue #42), since the PR number isn't known until after this commit; what was done, in one or two sentences), move the sixth entry to `docs/history.md`, and update Now, Next, the baseline and Pending notes to match. Commit it on the same branch, never as a loose edit on `main` after a merge, which would need its own PR.
- After a step is merged, the owner runs `/clear`. The next step starts from `CLAUDE.md` and the docs alone, so anything worth keeping must be written into them before the clear.

## Plan Authoring

When in plan mode, write the plan to be legible cold: understandable by someone who never saw the conversation that produced it. State what's being built, which files will be touched, and why this approach was chosen. Avoid shorthand like "same pattern as before" or "as discussed" without spelling out what that actually means.

## Saving notes

When the owner asks to save or remember something, write it into the most fitting md file in the repo (a `CLAUDE.md` or a file in `docs/`), not only into private memory, so it survives a context clear and is visible to everyone working on the repo. Write the rule, not its history: the decision and its reasons go in the PR (`docs/process.md` → Issue Workflow).

## Delegating to Subagents

Use subagents for research, exploration and investigation for a plan, and for completing smaller tasks.
