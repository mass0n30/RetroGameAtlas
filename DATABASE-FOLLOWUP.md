# Production hold for the UserGame transition

**Do not run the original `20261219060700_adding_user_viewed` migration on a populated legacy database.** It drops both library tables before creating their replacement. A later migration cannot recover those rows. Keep the applied migration file unchanged.

## What changed

The old tables each link a game (`A = Game.id`) to a profile (`B = UserProfile.id`). The new `UserGame` table has one row per profile and game with independent flags. A saved game that was also completed must keep both flags. An inner join would discard every game in just one list. A full outer join retains all three cases.

The login endpoint reads `User` and checks the password. The subsequent profile request reads the library. A sign-in 401 alone is no reason to migrate.

## Choose the path for each database

Check the applied migration history and actual tables separately in each environment. Local development already applied this migration. Production status is unknown. Pause library writes for any future cutover and verify that an independent backup restores in isolation.

### Pending with both legacy tables intact

1. Review [the proposed manual SQL](backend/prisma/review/preserve-user-game.sql) and rehearse on a restored copy first. It sits outside Prisma's migration directory. It is an alternative to the destructive migration, never an extra step after it.
2. The transaction locks the legacy joins, creates the target schema, copies memberships, and compares both directions by profile, game and flag. It moves the original tables to `rga_legacy` only after verification. The old foreign keys still cascade on deletion, so retain the independent backup.
3. Independently compare per-profile saved, completed, overlap and union counts and IDs. Check orphan accounts, sample games with both flags, verify the generated client matches the public schema and rehearse rollback. Stop on any mismatch.
4. Only after a separately approved and verified manual cutover, reconcile the matching migration with Prisma's [documented hotfix workflow](https://www.prisma.io/docs/orm/prisma-migrate/workflows/patching-and-hotfixing) using `prisma migrate resolve --applied 20261219060700_adding_user_viewed`. This records history only. Confirm the original migration is no longer pending before any later deploy. Keep the [deployment checklist](AGENTS.md) in effect.

### Already applied, partially applied or unexpected tables

Do not run the pending-only SQL. If memberships are missing, restore a pre-migration backup in isolation. Reconcile the old pairs against later user edits before an approved import. Preserve newer flags and timestamps. Viewing history alone cannot establish whether someone saved or completed a game.

## Other follow-up

Inspect real query plans for Screenshot.gameId, date/rating ordering and search before approving index changes.

## Operator configuration

Supply a newly generated high-entropy JWT_SECRET (at least 32 bytes) via the deployment secret manager. Never reuse the committed legacy value. Retire it in every environment and require sign-in again. Review historical logs for exposure. Set DATABASE_URL for the application only, CLIENT_ORIGIN to the exact frontend origin and configure one trusted proxy hop. Set VITE_API_URL to the API origin. Bearer sign-out clears the local token. Copies remain valid until expiry or rotation.

Reference data is seeded only by intentionally running the standalone seed script. Tests require in-memory mocks and refuse the real client.
