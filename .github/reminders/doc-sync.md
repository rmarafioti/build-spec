The biweekly Documentation Sync: checks the frontend's docs (and any consumer repos) against the backend's docs, the source of truth (`CLAUDE.md` → Documentation Sync).

## What to do

1. Open a Claude Code session in this repo. Split into two repos, open one in each; the sync stops if the other isn't open, since fixes are handed to it.
2. On an up-to-date `main`, type `/doc-sync`.
3. Decide each finding. Fixes go on a branch, or to the other repo's session as handoffs.
4. Close this issue once the docs agree.
