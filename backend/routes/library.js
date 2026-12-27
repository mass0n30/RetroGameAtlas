const { Router } = require('express');
const { prisma } = require('../db/prismaClient');
const { card } = require('../controllers/viewController');
const ebay = require('../services/ebay');
const speedrun = require('../services/speedrun');
const { providerCache } = require('../services/providerCache');

const libraryRouter = Router();
const cached = providerCache(5 * 60000);
const types = ['EBAY_LISTING', 'SPEEDRUN'];

async function marketplace(req, res) {
  res.set('Cache-Control', 'no-store');
  const games = await cached('popular', () =>
    prisma.game.findMany({
      where: { totalRatingCount: { not: null }, originalPlatform: { not: null } },
      orderBy: [{ totalRatingCount: 'desc' }, { id: 'asc' }],
      take: 3,
      select: card,
    }),
  );
  try {
    res.json({ items: await ebay.marketplace(games) });
  } catch {
    res.status(503).json({ message: 'Marketplace unavailable' });
  }
}

libraryRouter.put('/', async (req, res) => {
  const { type, externalId, igdbId, saved } = req.body || {};
  if (
    !types.includes(type) ||
    typeof saved !== 'boolean' ||
    typeof externalId !== 'string' ||
    (type === 'EBAY_LISTING' ? !ebay.isItemId(externalId) : !/^[a-zA-Z0-9]{1,24}$/.test(externalId)) ||
    (saved && (!Number.isInteger(igdbId) || igdbId <= 0 || igdbId > 2147483647))
  ) {
    return res.status(400).json({ message: 'Invalid bookmark' });
  }
  const profile = await prisma.userProfile.findUnique({
    where: { userId: req.user.id },
    select: { id: true },
  });
  if (!profile) return res.status(404).json({ message: 'Profile not found' });
  const key = { profileId: profile.id, type, externalId };
  if (saved) {
    const game = await prisma.game.findUnique({ where: { igdbId }, select: { id: true } });
    if (!game) return res.status(404).json({ message: 'Game not found' });
    const savedAt = new Date();
    await prisma.userContent.upsert({
      where: { profileId_type_externalId: key },
      create: { ...key, gameId: game.id, savedAt },
      update: { savedAt },
      select: { externalId: true },
    });
  } else {
    // Keep any viewing timestamp. Removal also works when the provider is down.
    await prisma.userContent.updateMany({ where: key, data: { savedAt: null } });
  }
  res.json({ type, externalId, saved });
});

libraryRouter.get('/:type', async (req, res) => {
  const { type } = req.params;
  const { offset = '0', limit = '8' } = req.query;
  if (
    !types.includes(type) ||
    typeof offset !== 'string' ||
    !/^\d{1,7}$/.test(offset) ||
    typeof limit !== 'string' ||
    !/^[1-8]$/.test(limit)
  )
    return res.status(400).json({ message: 'Invalid collection page' });

  const rows = await prisma.userContent.findMany({
    where: { profile: { userId: req.user.id }, type, savedAt: { not: null } },
    orderBy: [{ savedAt: 'desc' }, { externalId: 'asc' }],
    skip: Number(offset),
    take: Number(limit),
    select: { game: { select: card }, externalId: true, savedAt: true },
  });
  const items = await Promise.all(
    rows.map(async (row) => {
      try {
        return type === 'EBAY_LISTING'
          ? { ...row, listing: await ebay.getListing(row.externalId) }
          : { ...row, run: await speedrun.byId(row.externalId) };
      } catch {
        return { ...row, unavailable: true };
      }
    }),
  );
  res.json({ items });
});

module.exports = { libraryRouter, marketplace };
