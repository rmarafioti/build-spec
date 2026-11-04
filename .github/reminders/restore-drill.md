The quarterly restore drill: proves the backups, the key that decrypts them and the restore steps still work. The record is the evidence that backups can be restored (`docs/security.md` → Restore drills).

## Steps

Follow `docs/deploy.md` → Restoring a backup:

1. Download the newest backup from where backups are kept.
2. Get the key that decrypts it from the password manager, into a file outside the repo.
3. Create a new, empty local database to restore into.
4. Restore the backup into it.
5. Check the rows against production: count the main tables in both. Counts can only differ by changes made since the backup.
6. Delete the throwaway database, the key file and the downloaded backup.

## Record

On a branch, add a row to the Restore drills table in `docs/security.md`: the date, the backup's name and size, the row counts matched, and who ran it. Close this issue with a link to that PR.

If the restore fails, that is an incident (`docs/security.md` → Incident response): the backups can't be trusted until it is fixed.
