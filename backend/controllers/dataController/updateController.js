const { prisma } = require('../../db/prismaClient');

async function updateUserGame(userId, igdbId, field, value) {
  const [profile, game] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId }, select: { id: true } }),
    prisma.game.findUnique({ where: { igdbId }, select: { id: true } }),
  ]);
  if (!profile || !game) return null;
  const ids = { profileId: profile.id, gameId: game.id };
  return prisma.userGame.upsert({
    where: { profileId_gameId: ids },
    create: { ...ids, [field]: value },
    update: { [field]: value },
    select: { isSaved: true, isCompleted: true },
  });
}

async function updateLastViewed(userId, gameId) {
  if (!userId) return;

  const userProfile = await prisma.userProfile.findUnique({
    where: { userId },
  });

  if (!userProfile) return;

  const ids = { profileId: userProfile.id, gameId };
  const lastViewedAt = new Date();

  await prisma.userGame.upsert({
    where: { profileId_gameId: ids },
    create: { ...ids, lastViewedAt },
    update: { lastViewedAt },
  });
}

async function handleUpdateGamePlatforms(game, platformData) {
  const originalPlatform = await getOriginalPlatform(platformData.releaseOrderIds);

  if (platformData.platformIds) {
    const updatedGame = await prisma.game.update({
      where: { id: game.id },
      data: {
        platforms: {
          connect: platformData.platformIds.map((platform) => ({ id: platform })),
        },
        originalPlatform: originalPlatform.name,
      },
    });
    return updatedGame;
  }
}

async function getOriginalPlatform(releaseOrderIds) {
  releaseOrderIds.sort(function (a, b) {
    return a - b;
  });

  const first = releaseOrderIds.shift();

  const originalPlatform = await prisma.platform.findUnique({
    where: { releaseOrder: first },
  });
  return originalPlatform;
}

const { mapRating } = require('../../db/populateAllData.js');

async function handleUpdateGameAgeRating(ageRatingId, game) {
  const rating = mapRating(ageRatingId);

  if (rating !== null) {
    const updatedGame = await prisma.game.update({
      where: { id: game.id },
      data: { ageRatingId: rating },
    });
    return updatedGame;
  }
}

async function handleUpdateGameDeveloper(gameDeveloperId, game) {
  if (gameDeveloperId) {
    const updatedGame = await prisma.game.update({
      where: { id: game.id },
      data: { developerId: gameDeveloperId },
    });
    return updatedGame;
  }
}

module.exports = {
  updateUserGame,
  updateLastViewed,
  handleUpdateGamePlatforms,
  handleUpdateGameAgeRating,
  handleUpdateGameDeveloper,
};
