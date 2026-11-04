# Launch checklist

The first production deploy, phase by phase. Not imported: read it when launching. Each step is done in order, ticked here with its date on a branch, and kept afterwards as the launch record. After launch, every deploy follows `docs/deploy.md` → Every deploy, and `docs/scaling.md` §0 is filled in.

## Phase 1: Local, finished

- [ ] Every feature in the first build passes its tests and a manual UI test through the real frontend
- [ ] `/code-sweep full` run, its findings decided and fixed
- [ ] `docs/security.md` → Pre-deploy checklist done
- [ ] Every env var in `.env.example`, with a comment, and in `docs/deploy.md` → Environment variables

## Phase 2: Staging, a rehearsal of production

- [ ] The hosts' accounts made, each with 2FA, each added to `docs/security.md` → Access
- [ ] Staging's database, API and frontend created, with their own freshly generated secrets
- [ ] Custom domains, HTTPS and CORS checked; sign-in tested in a separate browser profile
- [ ] The first migration run by the host's pre-deploy step
- [ ] The client's real IP reaches the API (check the IP in a fresh audit row, behind every proxy)
- [ ] Every flow tested end to end on staging

## Phase 3: Production

- [ ] Production's database, API and frontend created beside staging, with their own secrets, saved in the password manager
- [ ] Backups on, and a test restore done (`docs/deploy.md` → Restoring a backup), recorded in `docs/security.md` → Restore drills
- [ ] Monitoring on: error reports, an uptime monitor on the health route, the hosts' failure emails
- [ ] The first `npm run release`, and the first release tag
- [ ] The admin seeded, signed in, and the first real account created

<!-- FILL: the project's own steps in each phase, e.g. a third-party integration's keys, a DNS record, a cron job. -->

## Phase 4: After launch

- [ ] `docs/scaling.md` §0 records the launch date
- [ ] Current progress in the root `CLAUDE.md` describes production
- [ ] The reminders are on (`.github/workflows/reminders.yml`), the restore drill's cron uncommented
