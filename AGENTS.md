# Repository instructions

Continue normal development on `astra-dev`.

## Mandatory pre-production deployment checklist

Whenever the user requests a merge into `main` or a deployment to production,
remind them of the full checklist below before proceeding. A merge request
alone does not authorize production changes.

### Before merging or deploying

- [ ] Review [DATABASE-FOLLOWUP.md](DATABASE-FOLLOWUP.md), including the production hold for the `UserGame` transition.
- [ ] Verify which migrations are applied and which are pending in the production database.
- [ ] Back up the production database and verify that the backup can be restored.
- [ ] Verify that the transition will preserve every saved and completed game relationship, including both flags when a user has saved and completed the same game.
- [ ] Configure and rotate the production `JWT_SECRET` through the deployment secret manager.

### During an authorized production deployment

- [ ] If migrations are necessary, apply only reviewed migrations using `prisma migrate deploy`. Do not run it while the pending set includes an unreviewed migration or the data preservation issue in `DATABASE-FOLLOWUP.md` remains unresolved.

### After deployment

- [ ] Verify production functionality, including sign-in and access to existing saved and completed games.
