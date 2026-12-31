# Production hold for the UserGame transition

**Hold the original `20261219060700_adding_user_viewed` migration until the production library state is verified.** It drops both library tables before creating their replacement. A later migration cannot recover those rows. Keep the applied migration file unchanged.

## What changed

The old tables each link a game (`A = Game.id`) to a profile (`B = UserProfile.id`). The new `UserGame` table has one row per profile and game with independent flags. A saved game that was also completed must keep both flags. An inner join would discard every game in just one list. A full outer join retains all three cases.

The login endpoint reads `User` and checks the password. The subsequent profile request reads the library. A sign-in 401 alone is no reason to migrate.

## Choose the path for each database

Check the applied migration history and actual tables separately in each environment. Local development already applied this migration. Production status is unknown. Pause library writes for any future cutover and verify that an independent backup restores in isolation.

### Check the release target

Run [production-status.sql](backend/prisma/review/production-status.sql) on the intended database. It reads migration history, compares checksums with this release and reports table presence. A missing ledger, unexpected migration, failed attempt, checksum mismatch or mixed schema needs investigation. A working local database does not establish production status.

If the first three migrations match and only `20261219060700_adding_user_viewed` is pending, confirm both public legacy tables exist and both new tables are absent. With library writes paused, run [legacy-library-counts.sql](backend/prisma/review/legacy-library-counts.sql). It returns aggregate counts only. Keep writes paused through the transition so no membership appears between the check and cutover.

- **All four counts are zero.** There are no memberships to copy. After backup and restore verification, review the complete pending set. During an authorized deployment, the original migration can be applied using `prisma migrate deploy` in the backend package. No manual copy or migration history adjustment is needed. Recheck status, both new tables and sign-in before reopening writes.
- **Any count is positive.** The original migration would discard memberships. Follow the preservation path below. Do not reset the production database or delete catalog data.
- **The migration is already applied or the state is unclear.** Skip the pending paths. See the reconciliation notes below.

### Pending with existing saved or completed memberships

1. Review [the proposed manual SQL](backend/prisma/review/preserve-user-game.sql) and rehearse on a restored copy first. It sits outside Prisma's migration directory. It is an alternative to the destructive migration, never an extra step after it.
2. The transaction locks the legacy joins, creates the target schema, copies memberships, and compares both directions by profile, game and flag. It moves the original tables to `rga_legacy` only after verification. The old foreign keys still cascade on deletion, so retain the independent backup.
3. Independently compare per-profile saved, completed, overlap and union counts and IDs. Check orphan accounts, sample games with both flags, verify the generated client matches the public schema and rehearse rollback. Stop on any mismatch.
4. Only after a separately approved and verified manual cutover, reconcile the matching migration with Prisma's [documented hotfix workflow](https://www.prisma.io/docs/orm/prisma-migrate/workflows/patching-and-hotfixing) using `prisma migrate resolve --applied 20261219060700_adding_user_viewed`. This records history only. Confirm the original migration is no longer pending before any later deploy. Keep the [deployment checklist](AGENTS.md) in effect.

### Already applied, partially applied or unexpected tables

Do not run the pending-only SQL. If memberships are missing, restore a pre-migration backup in isolation. Reconcile the old pairs against later user edits before an approved import. Preserve newer flags and timestamps. Viewing history alone cannot establish whether someone saved or completed a game.

## Other follow-up

Inspect real query plans for Screenshot.gameId, date/rating ordering and search before approving index changes.

## Operator configuration

1. Generate a new production `JWT_SECRET` in the deployment secret manager using at least 32 random bytes. Store the encoded value on the backend only. Keep it independent of local development. Never reuse the committed legacy key, paste it in logs or expose it through a `VITE_` variable.
2. Coordinate the switch across API instances during the authorized release. This API reads one key at startup. Restart all instances with the new key and retire all processes using the old key. Never restore the exposed key on rollback. Review historical logs for exposure. See [OWASP secrets management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).
3. Verify a pre-rotation session receives a 401 from `GET /home` and a fresh sign-in loads the correct library. Verify a test account can save, complete and own a game independently and remove a bookmark. Check existing saved and completed memberships against the backup if present.

Set `DATABASE_URL` on the backend, `CLIENT_ORIGIN` to the exact frontend origin and `VITE_API_URL` to the API origin. The API expects one trusted proxy hop. Bearer sign-out clears the local token. Copies remain valid until expiry or rotation.

Reference data is seeded only by intentionally running the standalone seed script. Tests require in-memory mocks and refuse the real client.
