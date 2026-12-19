/*
  Warnings:

  - You are about to drop the `_UserCompletedGames` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `_UserSavedGames` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "public"."ContentType" AS ENUM ('EBAY_LISTING', 'SPEEDRUN', 'YOUTUBE', 'TWITCH');

-- DropForeignKey
ALTER TABLE "public"."Game" DROP CONSTRAINT "Game_ageRatingId_fkey";

-- DropForeignKey
ALTER TABLE "public"."_UserCompletedGames" DROP CONSTRAINT "_UserCompletedGames_A_fkey";

-- DropForeignKey
ALTER TABLE "public"."_UserCompletedGames" DROP CONSTRAINT "_UserCompletedGames_B_fkey";

-- DropForeignKey
ALTER TABLE "public"."_UserSavedGames" DROP CONSTRAINT "_UserSavedGames_A_fkey";

-- DropForeignKey
ALTER TABLE "public"."_UserSavedGames" DROP CONSTRAINT "_UserSavedGames_B_fkey";

-- DropTable
DROP TABLE "public"."_UserCompletedGames";

-- DropTable
DROP TABLE "public"."_UserSavedGames";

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
