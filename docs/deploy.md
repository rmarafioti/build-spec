# Deploy

How the project is hosted, how every deploy runs once it is live, and how to roll back. The first production deploy follows `docs/launch-checklist.md` (not imported). Imported from the root `CLAUDE.md`. `docs/security.md` holds the controls, secrets and access this file relies on; `docs/scaling.md` holds the rules for changing the system once it is live.

## Hosting and plans

| Service                                                                               | Plan | Holds | Move to a paid plan when |
| ------------------------------------------------------------------------------------- | ---- | ----- | ------------------------ |
| <!-- FILL: the API host, the database, the frontend host, storage, backups, email --> |      |       |                          |

<!-- FILL: anything a plan's terms force (a free tier that forbids commercial use, a database that expires), and the monthly cost per environment. -->

## Environments

|          | Local              | Staging | Production |
| -------- | ------------------ | ------- | ---------- |
| Frontend | <!-- FILL: URL --> |         |            |
| API      |                    |         |            |
| Database | a local container  | its own | its own    |

- **Releases:** staging deploys every merge to `main`. Production deploys only from the `production` branch, which receives `main` when `npm run release` runs (Every deploy). So a change runs on staging before it reaches production.
- **The `production` branch** is protected, refusing force pushes and deletions, so it only moves forward to `main`. It has no pull request or status check rule: a release is a push and CI runs after it.
- **Staging is tested in a separate browser profile** if it shares a cookie name and domain with production.

## Environment variables

Every variable the project reads, per deployed environment. Secrets are entered on the host by hand, copied straight from the password manager (`docs/security.md` → Secrets).

| Variable                            | Staging      | Production   |
| ----------------------------------- | ------------ | ------------ |
| `NODE_ENV`                          | `production` | `production` |
| <!-- FILL: every other variable --> |              |              |

## Restoring a backup

<!-- LATER: the steps, once backups exist: where to download one, the key that decrypts it, an empty database to restore into, the restore command, checking the rows, then deleting the key file and the download. Restoring over production is never done by a script: restore into a new database, check it, then point the API at it, as a deliberate step in the incident notes. -->

## Every deploy

1. **Merge.** Each PR merges to `main` with CI green (branch protection). Staging deploys by itself: migrations first, then the new backend takes traffic, and the frontend builds.
2. **Check staging.**
3. **Release:** `npm run release` (`npm run release -- --dry-run` shows what it would do). It releases `origin/main`, never the local working tree (`scripts/release.js`):
   - stops unless `main` has passed CI and the owner confirms staging runs it (until the deploy check marked in `scripts/release.js` is wired to the host's own report);
   - lists any new migrations and asks before going on. Before a migration that drops or rewrites data, take a backup first (`docs/scaling.md` §8);
   - pushes `main` to `production`, waits for CI on it, then for production to be live (the same check);
   - split into two repos, does the same for the frontend once the backend is live, and stops before the frontend if the backend fails;
   - then tags each repo that went live with the run's release tag (`docs/process.md` → Releases), even after a stop.
4. **Check production.**

## Rolling back

For a release that broke production. A rollback puts back earlier code; it never undoes a migration (`docs/scaling.md` §8).

1. **Find what was live before.** The release tags record it: `git tag -n99 --list 'release-*'`, or GitHub's Tags page. Each tag message lists the backend's migrations (and, split, the other repo's live release).
2. **Roll back only the side that broke**, where possible. The frontend can always roll back alone: expand → migrate → contract keeps the backend accepting what the previous frontend sends. The backend can roll back only to a release at or after its newest migration; past one, fix forward instead.
3. **Roll back in the host's dashboard** to the earlier deploy. <!-- FILL: the clicks on each host. -->
4. **Fix forward on `main`.** The `production` branch stays where it is (force pushes are blocked). The fix goes through a PR and the next `npm run release`.
5. **Record it** in the incident notes if it was an incident (`docs/security.md` → Incident response).
