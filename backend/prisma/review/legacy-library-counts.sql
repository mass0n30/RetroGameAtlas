-- Use only if production-status.sql reports both public legacy tables.
-- Run with library writes paused. This snapshot alone cannot prevent later writes.
WITH memberships AS (
  SELECT s."A" IS NOT NULL AS saved, c."A" IS NOT NULL AS completed
  FROM public."_UserSavedGames" s
  FULL OUTER JOIN public."_UserCompletedGames" c USING ("A", "B")
)
SELECT count(*) FILTER (WHERE saved) AS saved,
       count(*) FILTER (WHERE completed) AS completed,
       count(*) FILTER (WHERE saved AND completed) AS both,
       count(*) AS distinct_profile_game_pairs
FROM memberships;
