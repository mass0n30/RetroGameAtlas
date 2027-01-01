const { prisma } = require('../db/prismaClient');
const speedrun = require('../services/speedrun');
const { getGamePrice } = require('../services/ebay');
const { getRelatedGames, getGameArtwork } = require('../services/twitch');

const card = {
  id: true,
  igdbId: true,
  name: true,
  coverUrl: true,
  firstReleaseDate: true,
  originalPlatform: true,
  rating: true,
};

async function getUserProfile(userId) {
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: {
      content: {
        where: { type: { in: ['SPEEDRUN', 'EBAY_LISTING', 'YOUTUBE'] }, savedAt: { not: null } },
        select: { type: true, externalId: true },
      },
      games: {
        where: { OR: [{ isSaved: true }, { isCompleted: true }, { inCollection: true }] },
        orderBy: { gameId: 'desc' },
        select: { isSaved: true, isCompleted: true, inCollection: true, game: { select: card } },
      },
    },
  });
  if (!profile) return null;
  const recent = await prisma.userGame.findMany({
    where: { profile: { userId }, lastViewedAt: { not: null } },
    orderBy: [{ lastViewedAt: 'desc' }, { gameId: 'asc' }],
    take: 5,
    select: { lastViewedAt: true, game: { select: card } },
  });
  return {
    savedGames: profile.games.filter((g) => g.isSaved).map((g) => g.game),
    completedGames: profile.games.filter((g) => g.isCompleted).map((g) => g.game),
    ownedGames: profile.games.filter((g) => g.inCollection).map((g) => g.game),
    recentGames: recent.map(({ game, lastViewedAt }) => ({ ...game, lastViewedAt })),
    bookmarks: profile.content || [],
  };
}

async function getAllCategoryData() {
  const select = { id: true, name: true };
  const [platforms, genres, developers] = await Promise.all([
    prisma.platform.findMany({
      select: { ...select, displayabbrev: true },
      orderBy: { releaseOrder: 'asc' },
    }),
    prisma.genre.findMany({ select, orderBy: { name: 'asc' } }),
    prisma.developers.findMany({ select, orderBy: { name: 'asc' } }),
  ]);
  return {
    allData: [
      { category: 'Consoles', array: platforms },
      { category: 'Genres', array: genres },
      { category: 'Developers', array: developers },
    ],
  };
}

async function gameDetails(igdbId) {
  const game = await prisma.game.findUnique({
    where: { igdbId },
    include: {
      genres: true,
      developer: true,
      platforms: true,
      ageRating: true,
      screenshots: { select: { id: true, url: true }, orderBy: { id: 'asc' } },
    },
  });
  return game;
}

async function gameData(igdbId, section) {
  const game = await prisma.game.findUnique({
    where: { igdbId },
    select: { name: true, originalPlatform: true, genres: !section, platforms: !section },
  });
  if (!game) return null;
  if (section === 'runs') return { runs: await speedrun.categories(game.name) };
  if (section === 'listings')
    return { listings: await getGamePrice(game.name, game.originalPlatform || '') };
  if (section === 'artwork') return { artwork: (await getGameArtwork(igdbId)) || [] };
  const [artwork, related] = await Promise.allSettled([
    getGameArtwork(igdbId),
    getRelatedGames(igdbId, game.platforms, game.genres),
  ]);
  return { artwork: artwork.value || [], related: related.value || {} };
}

const classicIds = [
  1352, // Journey
  1271, // Ōkami
  1983, // Bastion
  981, // Rayman Origins
  2207, // Shadow of the Colossus
  1033, // The Legend of Zelda: The Wind Waker
  20, // BioShock
  1804, // Chrono Cross
  1339, // Psychonauts
  1051, // Mirror's Edge
  72, // Portal 2
  434, // Red Dead Redemption
  7170, // Ico
  180, // Full Throttle
  472, // The Elder Scrolls V: Skyrim
  2437, // Prince of Persia: The Two Thrones
  427, // Final Fantasy VII
  1074, // Super Mario 64
];

async function featuredGame() {
  const select = {
    ...card,
    summary: true,
    developer: { select: { name: true } },
    screenshots: { take: 4, select: { url: true }, orderBy: { id: 'asc' } },
  };
  const candidates = await prisma.game.findMany({
    where: { igdbId: { in: classicIds } },
    select: { igdbId: true },
  });
  const choice = candidates[Math.floor(Math.random() * candidates.length)];
  return prisma.game.findFirst({
    where: choice || { coverUrl: { not: null } },
    select,
    orderBy: { totalRatingCount: { sort: 'desc', nulls: 'last' } },
  });
}

module.exports = { card, getUserProfile, gameDetails, gameData, featuredGame, getAllCategoryData };
