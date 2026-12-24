# Production hold for the UserGame transition

No existing database or backup was inspected. No schema or migration was changed.
Do not automatically apply 20261219060700_adding_user_viewed to a populated database.
It drops the only legacy library joins before any copy.

1. Have the operator check the applied migration history in each environment. Pause library writes during cutover. Verify a restorable backup and perform a restoration rehearsal in an isolated environment.
2. If pending, plan an approved data-preserving transition before running the destructive steps. Preserve both old joins in a durable backup. In both, A is Game.id and B is UserProfile.id. Merge by (B,A) into UserGame(profileId,gameId), retaining both flags for overlaps and preserving newer flags and timestamps. Never edit migration history already applied elsewhere.
3. If applied, recover the old joins from a pre-migration backup in isolation. Reconcile later user edits before an approved import. An empty UserGame table cannot reconstruct missing relationships.
4. Compare per-profile saved, completed, intersection and union counts and identifiers, check orphan accounts and sample multi-flag records. Rehearse rollback and flag mismatches before resuming writes.
5. Inspect real query plans for Screenshot.gameId, date/rating ordering and search before approving index changes. Verify the generated client and target schema agree.

## Operator configuration

Supply a newly generated high-entropy JWT_SECRET (at least 32 bytes) via the deployment secret manager. Never reuse the committed legacy value. Retire it in every environment and require sign-in again. Review historical logs for exposure. Set DATABASE_URL for the application only, CLIENT_ORIGIN to the exact frontend origin and configure one trusted proxy hop. Set VITE_API_URL to the API origin. Bearer sign-out clears the local token. Copies remain valid until expiry or rotation.

Reference data is seeded only by intentionally running the standalone seed script. Tests require in-memory mocks and refuse the real client. No database access, secret provisioning, migration, or deployment is part of this change.
