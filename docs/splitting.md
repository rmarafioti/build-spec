# Splitting into two repos

The template starts as one repo with `backend/` and `frontend/` side by side. Splitting gives each side its own repo, deploys and history, at the cost of keeping the shared files identical by hand. Not imported: read it when deciding to split. The rest of the docs are written to hold either way.

## When

Split when the two sides need separate access (a contractor on the frontend only), separate release cadences, or separate hosting projects that each insist on deploying a whole repo. Otherwise one repo is less upkeep: the shared files exist once and `check:sync` has nothing to compare.

## Steps

1. Create the two repos on GitHub (`<owner>/<name>-backend`, `<owner>/<name>`), both from this repo's history if it matters (`git filter-repo --subdirectory-filter backend` on a fresh clone, for example), or fresh.
2. **Backend repo:** the contents of `backend/` at its root, plus every root file: `CLAUDE.md` (merged with `backend/CLAUDE.md`), `docs/`, `scripts/`, `.claude/`, `.github/`, `package.json`, `sync.config.json` and the config files. It keeps `scripts/release.js` and all four reminders: the backend is the lead and the source of truth, so the restore drill and the Documentation Sync run only here.
3. **Frontend repo:** the contents of `frontend/` at its root, plus a copy of `docs/process.md`, `.claude/` (the hook, its tests, settings), `.github/workflows/ci.yml` and its own code sweep and dependency audit reminders (the `biweekly` job without the Documentation Sync, and the `dependency-audit` job), and its own `CLAUDE.md` (merged with `frontend/CLAUDE.md`), which points to the backend's for the shared rules (Planned Later, Features) rather than copying them. Its copy of the API Contract is `docs/api.md`, so its `CLAUDE.md` points there wherever it named `docs/api-contract.md`.
4. **The API Contract:** in the backend, keep it as the `## API Contract` section of `docs/api-contract.md`; in the frontend, the same section in `docs/api.md`.
5. **`sync.config.json`** in the backend:

   ```json
   {
     "mode": "split",
     "otherRepo": { "dir": "../<frontend folder>", "remote": "<owner>/<frontend repo>" },
     "pairs": [
       {
         "name": "API Contract",
         "here": "docs/api-contract.md",
         "there": "docs/api.md",
         "section": "## API Contract"
       },
       {
         "name": "guard hook",
         "here": ".claude/hooks/guard.js",
         "there": ".claude/hooks/guard.js"
       },
       {
         "name": "guard hook tests",
         "here": ".claude/hooks/guard.test.js",
         "there": ".claude/hooks/guard.test.js"
       },
       { "name": "shared process", "here": "docs/process.md", "there": "docs/process.md" }
     ]
   }
   ```

   `npm run check:sync` then reads the frontend at its `origin/main`, never its working tree, and `npm run release` releases the backend first, then the frontend. `OTHER_REPO_DIR` overrides `otherRepo.dir` for one command.

6. Add `release.js`'s deploy checks for both hosts (its FILL markers), and in each repo's `.claude/settings.json` keep the deny rules (the frontend may drop the `npm run release` ones).
7. Update the Project Architecture tree in each `CLAUDE.md`, and run `npm run check:sync`: every pair `identical`.

## After

The rules for two repos are already in `docs/process.md`: one branch per repo with the same name, the lead session opening the linked issue in the other repo, the handoff as its body, and the shared files changed in the backend first, then copied in the same piece of work.
