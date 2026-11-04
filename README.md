# build-spec

A template for building a full-stack project with Claude Code: the workflow, review and release process, written as the Markdown files a Claude session reads every time, plus the few files that enforce them (a guard hook, CI, reminders, a release script).

It comes out of building a real product this way. What carried over is here; what was specific to that product (its endpoints, schema, providers and history) is not.

## What's in it

- **One repo, two sides:** `backend/` and `frontend/` side by side, with the shared rules at the root. It can be split into two repos later (`docs/splitting.md`); every rule is written to hold either way.
- **The workflow** (root `CLAUDE.md`, `docs/process.md`): every piece of work starts from a GitHub issue, gets one branch, a plan approved in plan mode, a build, a self-review, and a PR that only the owner merges. A handoff carries work from one side to the other.
- **Guardrails** (`.claude/`): a PreToolUse hook that denies force pushes, pushes to `main` or `production`, reading `.env` and commands against remote databases, and asks before anything that discards work or data; deny rules for merging and releasing.
- **Setup and reviews** (`.claude/skills/`): `/setup` (the first session), `/code-sweep` (a read-only review against a 9-item checklist, as a self-review on every branch and every two weeks over the whole repo) and `/doc-sync` (docs checked against code, then against each other).
- **Rules for change** (`docs/scaling.md`): classify every change, and ship breaking ones as expand → migrate → contract.
- **Templates** for the API Contract, security, deploy and the launch checklist, with the default conventions filled in and the project's parts marked.
- **Tooling:** CI (lint, format, audit, tests), calendar reminders that open issues, `npm run check:sync` and `npm run release` (date-tagged releases).

## Starting a project from it

1. On GitHub, **Use this template** → create a repository, then clone it.
2. Open Claude Code in it. While the template's markers are unfilled, Claude offers `/setup` (or type it): an interview you lead, step by step. You choose the owner, one repo or two, and the GitHub settings, and you create the GitHub token Claude Code works with (Claude gives the clicks and never sees its value). Then you and Claude fill in the project's docs, one file at a time.

Then write the first issue, and work from it.

## Scripts

| Script               | What it does                                                                      |
| -------------------- | --------------------------------------------------------------------------------- |
| `npm test`           | the guard hook's and `scripts/`' tests                                            |
| `npm run lint`       | ESLint on the root's code                                                         |
| `npm run format`     | Prettier, writing (`format:check` only checks)                                    |
| `npm run check:sync` | compares what `sync.config.json` lists as identical between the sides             |
| `npm run release`    | releases `main` to production and tags it (`-- --dry-run` to preview; owner only) |

`OTHER_REPO_DIR` overrides `sync.config.json`'s `otherRepo.dir` for one `check:sync` or `release` run, once the project is split.

## Keeping it current

This is a snapshot. When a process rule improves in a project built from it, port the change here on purpose, through a PR, so the next project starts from it.
