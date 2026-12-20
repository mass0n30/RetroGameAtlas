// update controller 
const { prisma } = require("../../db/prismaClient.js");

async function updateUserSavedGames(req, res, next) {
  return updateUserGame(req, 'isSaved');
}

async function updateUserCompletedGames(req, res, next) {
  return updateUserGame(req, 'isCompleted');
}

async function updateUserGame(req, field) {

  const igdbId = Number(req.body.gameDetails.igdbId);

  const userProfile = await prisma.userProfile.findUniqueOrThrow({
    where: { userId: req.user.id },
  });

  const game = await prisma.game.findUniqueOrThrow({
    where: { igdbId },
    select: { id: true },
  });

  // checking existing game relationship
  const ids = { profileId: userProfile.id, gameId: game.id };
  const where = { profileId_gameId: ids };

  const userGame = await prisma.userGame.findUnique({ where });

  // create or toggle saved/completed status
  await prisma.userGame.upsert({
    where,
    create: {
      ...ids,
      [field]: true,
    },
    update: {
      [field]: !userGame?.[field],
    },
  });

  // retrieving updated games
  const games = await prisma.userGame.findMany({
    where: {
      profileId: userProfile.id,
      OR: [{ isSaved: true }, { isCompleted: true }],
    },
    include: { game: true },
  });

  return {
    ...userProfile,
    savedGames: games.filter(g => g.isSaved).map(g => g.game),
    completedGames: games.filter(g => g.isCompleted).map(g => g.game),
  };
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
      connect: platformData.platformIds.map((platform) => ({id: platform}))
      },
      originalPlatform: originalPlatform.name
     },
    });
    return updatedGame;
  }
};

async function getOriginalPlatform(releaseOrderIds) {

  releaseOrderIds.sort(function(a, b) {
    return a - b;
  });

  const first = releaseOrderIds.shift();

  const originalPlatform = await prisma.platform.findUnique({
      where: {releaseOrder: first},
    });
    return originalPlatform;
};

const {mapRating} = require('../../db/populateAllData.js');

async function handleUpdateGameAgeRating(ageRatingId, game) {

  const rating = mapRating(ageRatingId);

  if (rating !== null) {
    const updatedGame = await prisma.game.update({
      where: { id: game.id },
      data: {ageRatingId: rating},
    });
    return updatedGame;
  }
};

async function handleUpdateGameDeveloper(gameDeveloperId, game) {

  if (gameDeveloperId) {
    const updatedGame = await prisma.game.update({
      where: {id: game.id},
      data:{developerId: gameDeveloperId}
    });
    return updatedGame;
  }
};

module.exports = { updateUserCompletedGames, updateLastViewed, updateUserSavedGames, handleUpdateGamePlatforms, handleUpdateGameAgeRating, handleUpdateGameDeveloper};