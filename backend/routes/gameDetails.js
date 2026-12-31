const speedrun = require('../services/speedrun');
const { Router } = require('express');
const { requireUser } = require('../config/passport');
const { gameDetails, gameData } = require('../controllers/viewController');
const { updateUserGame } = require('../controllers/dataController/updateController');
const gameDetailsRouter = Router();

gameDetailsRouter.param('gameIgdbId', (req, res, next, value) => {
  if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2147483647) {
    return res.status(400).json({ message: 'Invalid game ID' });
  }
  req.igdbId = Number(value);
  next();
});

gameDetailsRouter.get(
  '/:gameIgdbId',
  (req, res, next) => {
    if (req.headers.authorization) return requireUser(req, res, next);
    next();
  },
  async (req, res) => {
    const game = await gameDetails(req.igdbId);
    if (!game) return res.status(404).json({ message: 'Game not found' });
    res.json({ game });
  },
);

// Only a visible details screen posts a view. Catalog reads and previews are inert.
gameDetailsRouter.post('/:gameIgdbId/view', requireUser, async (req, res) => {
  const entry = await updateUserGame(req.user.id, req.igdbId, 'lastViewedAt', new Date());
  if (!entry) return res.status(404).json({ message: 'Game or profile not found' });
  res.json(entry);
});

gameDetailsRouter.get('/data/:gameIgdbId', async (req, res) => {
  const { section } = req.query;
  if (section !== undefined && !['artwork', 'runs', 'listings'].includes(section)) {
    return res.status(400).json({ message: 'Unknown media section' });
  }
  if (section === 'listings') res.set('Cache-Control', 'no-store');
  const game = await gameData(req.igdbId, section);
  if (!game) return res.status(404).json({ message: 'Game not found' });
  res.json(game);
});

gameDetailsRouter.put('/:gameIgdbId', requireUser, async (req, res) => {
  const { field, value } = req.body || {};
  if (!['isSaved', 'isCompleted', 'inCollection'].includes(field) || typeof value !== 'boolean') {
    return res.status(400).json({ message: 'Invalid library preference' });
  }
  const entry = await updateUserGame(req.user.id, req.igdbId, field, value);
  if (!entry) return res.status(404).json({ message: 'Game or profile not found' });
  res.json(entry);
});

gameDetailsRouter.get('/data/runs/:category', async (req, res) => {
  if (!/^[a-zA-Z0-9]{1,24}$/.test(req.params.category)) {
    return res.status(400).json({ message: 'Invalid category' });
  }
  res.json({ records: await speedrun.records(req.params.category) });
});

module.exports = { gameDetailsRouter };
