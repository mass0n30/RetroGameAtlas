-- Pending databases only. See DATABASE-FOLLOWUP.md before any use.
-- Manual alternative to 20261219060700_adding_user_viewed, outside Prisma's
-- deployment path. Stop on error. Requires a rehearsed backup and paused writes.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public._prisma_migrations
    WHERE migration_name = '20261219060700_adding_user_viewed'
  ) OR NOT EXISTS (
    SELECT 1 FROM public._prisma_migrations
    WHERE migration_name = '20251219091232_adding_user_completed_games'
      AND finished_at IS NOT NULL AND rolled_back_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Unexpected migration history. Check the database before proceeding.';
  END IF;
END $$;

LOCK TABLE public."_UserSavedGames", public."_UserCompletedGames" IN ACCESS EXCLUSIVE MODE;
CREATE SCHEMA rga_legacy;

-- Match the original target schema without dropping either source table.
-- CreateEnum
CREATE TYPE "public"."ContentType" AS ENUM ('EBAY_LISTING', 'SPEEDRUN', 'YOUTUBE', 'TWITCH');

-- DropForeignKey
ALTER TABLE "public"."Game" DROP CONSTRAINT "Game_ageRatingId_fkey";

-- CreateTable
CREATE TABLE "public"."UserGame" (
    "profileId" INTEGER NOT NULL,
    "gameId" INTEGER NOT NULL,
    "isSaved" BOOLEAN NOT NULL DEFAULT false,
    "isPlaying" BOOLEAN NOT NULL DEFAULT false,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "inCollection" BOOLEAN NOT NULL DEFAULT false,
    "lastViewedAt" TIMESTAMP(3),

    CONSTRAINT "UserGame_pkey" PRIMARY KEY ("profileId","gameId")
);

-- CreateTable
CREATE TABLE "public"."UserContent" (
    "profileId" INTEGER NOT NULL,
    "gameId" INTEGER NOT NULL,
    "type" "public"."ContentType" NOT NULL,
    "externalId" TEXT NOT NULL,
    "savedAt" TIMESTAMP(3),
    "lastViewedAt" TIMESTAMP(3),

    CONSTRAINT "UserContent_pkey" PRIMARY KEY ("profileId","type","externalId")
);

-- CreateIndex
CREATE INDEX "UserGame_profileId_lastViewedAt_idx" ON "public"."UserGame"("profileId", "lastViewedAt");

-- CreateIndex
CREATE INDEX "UserGame_gameId_idx" ON "public"."UserGame"("gameId");

-- CreateIndex
CREATE INDEX "UserContent_profileId_lastViewedAt_idx" ON "public"."UserContent"("profileId", "lastViewedAt");

-- CreateIndex
CREATE INDEX "UserContent_profileId_type_savedAt_idx" ON "public"."UserContent"("profileId", "type", "savedAt");

-- CreateIndex
CREATE INDEX "UserContent_gameId_idx" ON "public"."UserContent"("gameId");

-- AddForeignKey
ALTER TABLE "public"."UserGame" ADD CONSTRAINT "UserGame_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "public"."UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserGame" ADD CONSTRAINT "UserGame_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "public"."Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserContent" ADD CONSTRAINT "UserContent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "public"."UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."UserContent" ADD CONSTRAINT "UserContent_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "public"."Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Game" ADD CONSTRAINT "Game_ageRatingId_fkey" FOREIGN KEY ("ageRatingId") REFERENCES "public"."GameRating"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Each old pair is unique. A is Game.id and B is UserProfile.id.
INSERT INTO public."UserGame" ("profileId", "gameId", "isSaved", "isCompleted")
SELECT COALESCE(s."B", c."B"), COALESCE(s."A", c."A"),
       s."A" IS NOT NULL, c."A" IS NOT NULL
FROM public."_UserSavedGames" s
FULL OUTER JOIN public."_UserCompletedGames" c
  ON (s."B", s."A") = (c."B", c."A");

-- Compare every membership in both directions, including overlaps.
DO $$
BEGIN
  IF EXISTS (
    WITH original AS (
      SELECT "B", "A", 'saved' FROM public."_UserSavedGames"
      UNION ALL
      SELECT "B", "A", 'completed' FROM public."_UserCompletedGames"
    ), copied AS (
      SELECT "profileId", "gameId", 'saved' FROM public."UserGame" WHERE "isSaved"
      UNION ALL
      SELECT "profileId", "gameId", 'completed' FROM public."UserGame" WHERE "isCompleted"
    )
    (SELECT * FROM original EXCEPT ALL SELECT * FROM copied)
    UNION ALL
    (SELECT * FROM copied EXCEPT ALL SELECT * FROM original)
  ) THEN
    RAISE EXCEPTION 'Saved or completed game memberships do not match';
  END IF;
END $$;

-- Keep both original tables and their constraints outside the application schema.
-- Their cascading foreign keys remain active, so a separate backup is essential.
ALTER TABLE public."_UserSavedGames" SET SCHEMA rga_legacy;
ALTER TABLE public."_UserCompletedGames" SET SCHEMA rga_legacy;
COMMIT;
