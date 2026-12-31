-- Read-only snapshot for the UserGame release. Run on the intended database.
-- Compares the migration ledger to the four migration files in this release.
-- If the ledger is absent or inaccessible, stop and investigate. Never infer
-- that a missing ledger means an empty database. See DATABASE-FOLLOWUP.md.
-- No account, game, credential or migration log data is returned.
WITH expected(name, file_checksum) AS (
  VALUES
    ('20251211091343_init',
     'c489032a449db283a054fdfca2690cef7b1bd2d68abfa4d2f9bf2568b7ff2caa'),
    ('20251219063040_adding_abbrev_display_for_game_details',
     '69d1b82be5a0818656cb570cdf69e30182f0de176e690d5c45f5d73c15a7ce97'),
    ('20251219091232_adding_user_completed_games',
     'a71f8fc460919e08ca11b3fc0a8a49750dc02f3dc704ef2894d8482d07d15217'),
    ('20261219060700_adding_user_viewed',
     'caade9220056fa8861ea90646d74b8b47d0e04b379c27538f575dc7ed9d92c17')
), history AS (
  SELECT migration_name AS name,
         CASE WHEN rolled_back_at IS NOT NULL THEN 'rolled back'
              WHEN finished_at IS NULL THEN 'unfinished'
              ELSE 'applied' END AS state,
         checksum, started_at
  FROM public._prisma_migrations
)
SELECT name AS migration,
       CASE WHEN e.name IS NULL THEN 'unexpected' ELSE 'expected' END AS local_file,
       COALESCE(h.state, 'pending') AS ledger_state,
       h.checksum = e.file_checksum AS checksum_matches,
       to_regclass('public."_UserSavedGames"') IS NOT NULL AS old_saved,
       to_regclass('public."_UserCompletedGames"') IS NOT NULL AS old_completed,
       to_regclass('public."UserGame"') IS NOT NULL AS user_game,
       to_regclass('public."UserContent"') IS NOT NULL AS user_content,
       to_regclass('rga_legacy."_UserSavedGames"') IS NOT NULL AS archived_saved,
       to_regclass('rga_legacy."_UserCompletedGames"') IS NOT NULL AS archived_completed
FROM expected e FULL OUTER JOIN history h USING (name)
ORDER BY name, h.started_at;
