# Security

The security record: the controls in place and where they live, the audit log, every secret and how to rotate it, who has access to what, what to do in an incident, the risks accepted on purpose, and the checklist before a production deploy. Imported from the root `CLAUDE.md`.

The goal is to be ready for an audit such as SOC 2 if the project grows into needing one, without paying for one now. An audit asks for evidence that a written process is followed: who has access, how changes are reviewed, backups, monitoring and incident handling. This file is that written process. Keep it true: a control listed here that isn't really in place is worse than one that is missing.

## Controls in place

One row per control, with the file that enforces it. Add a row when a control is built, never before.

| Area           | Control                                                                                                                                                                                                                                                                                                                                                         | Where                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Change control | Every change starts from a GitHub issue and goes through a branch, a plan, a review and a PR that only the owner merges (Claude is denied merging). CI runs on every PR. A guard hook stops destructive git, database and storage commands (`docs/process.md` → Version Control). Every 2 weeks a code sweep and a Documentation Sync run from reminder issues. | root `CLAUDE.md` → Workflow Checklist, `.github/workflows/`, `.claude/` |

<!-- LATER: one row each as it is built, e.g. Sign-in (how identity is verified, one 401 for every failure), Sessions (cookie flags, expiry, revocation), CSRF, Access (role gate, ownership from the session), Input (server-side validation, body size limit), Output (no HTML rendering of user text, generic 500), Secrets at rest (hashed / encrypted), Rate limits, Audit log, Config (refuses to start without its variables), Headers, Backups, Monitoring. -->

## Audit log

<!-- FILL: what is recorded (every sign-in, sign-out and change, in the change's own transaction), its retention, that no route edits or deletes a row, what personal data it holds (and that a privacy policy must say so), and how the owner reads it. -->

## Session revocation

<!-- FILL: how one account's sessions end (a session version bumped on logout, or an inactive flag), how every session ends (rotating the signing secret), and how the owner does it before an admin endpoint exists. -->

## Secrets

| Secret                         | Lives in                           | Rotation                                       | Backup                                     |
| ------------------------------ | ---------------------------------- | ---------------------------------------------- | ------------------------------------------ |
| <!-- FILL: e.g. JWT_SECRET --> | `.env`, the host, password manager | Replace and redeploy; everyone signs in again. | Not needed: a lost value is just replaced. |

A secret is copied from the password manager straight into `.env` or the host, never through a chat, an issue or a commit. No secret is ever logged or returned outside its one creation response. Public identifiers (an OAuth client id, an error-reporting DSN) are listed as such so nobody treats them as secrets or leaks a real one beside them.

## Access

Who can reach each system that holds production data or code. Review whenever someone joins or leaves.

| System                                                                                       | Who has access | 2FA on? |
| -------------------------------------------------------------------------------------------- | -------------- | ------- |
| GitHub                                                                                       | <!-- FILL -->  |         |
| <!-- FILL: each host, the domain registrar, the password manager, email, error reporting --> |                |         |

The token Claude Code's `gh` CLI uses is a fine-grained token limited to this project's repos, with read and write on Issues and Pull requests and read-only Contents, so it can't push tags or commits through the API; it expires and is renewed on a date written in Current progress → Pending notes. <!-- FILL: the token's name and expiry. -->

## Incident response

When something looks wrong (a leaked secret, an unknown sign-in, unexpected changes):

1. **Contain.** End the sessions involved (Session revocation). Set an affected account inactive. Rotate any secret that may have leaked (Secrets).
2. **Investigate.** Read the audit log for the accounts and time window involved: sign-ins, failed sign-ins and IPs, changes. Check error reports, the uptime monitor's history and the hosts' logs.
3. **Fix.** The cause is fixed on a branch like any other change, with a test that proves it can't come back.
4. **Notify.** Tell the affected users what happened, what was exposed and what they should do. If personal data was exposed, check the notification duties that apply.
5. **Record.** Write a short note: date, what happened, what was done, what changes. Keep these notes together; they are the audit evidence.

## Restore drills

Every quarter a "Restore drill" reminder issue has the newest production backup restored into a throwaway local database by `docs/deploy.md` → Restoring a backup, and its rows checked against production. Each drill adds a row here on a branch. A failed restore is an incident.

| Date | Backup | Size | Rows matched | Run by |
| ---- | ------ | ---- | ------------ | ------ |

## Dependencies

- `npm audit --omit=dev --audit-level=high` runs in CI and on every Code Review. A high or critical advisory blocks a merge until it is fixed or written below as accepted, with the reason.
- The full `npm audit`, dev dependencies included, runs on the 1st of every month and opens a "Dependency audit" issue listing every moderate or worse advisory.
- Dependabot and GitHub secret scanning are on (Pre-deploy checklist).
- Packages are updated on a branch, with the full test suite, never on `main`.

## Accepted risks

Each risk taken on purpose, why, and what would make it worth fixing.

<!-- FILL: e.g. in-memory rate limits (reset on restart, per instance); admins can bypass branch protection (an escape hatch, used only in an incident and recorded). -->

## Pre-deploy checklist (the owner)

Done by hand before the first production deploy. Tick each one here when done:

- [ ] 2FA on every account in Access
- [ ] A password manager with separate vaults for dev and production, and recovery codes printed and kept offline
- [ ] Dependabot alerts and secret scanning (with push protection) on
- [ ] The Access table filled in
- [ ] Branch protection on `main`: changes only through a PR, CI's `check` must pass
- [ ] A tag ruleset on `release-*` blocking deletes and moves, and `production` protected against force pushes and deletion
