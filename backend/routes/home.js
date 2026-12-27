const { Router } = require('express');
const { requireUser } = require('../config/passport');
const { getUserProfile, getAllCategoryData, featuredGame } = require('../controllers/viewController');
const homeRouter = Router();

homeRouter.get('/', requireUser, async (req, res) => {
  const { id, alias } = req.user;
  const userProfile = await getUserProfile(id);
  if (!userProfile) return res.status(404).json({ message: 'Profile not found' });
  res.json({ user: { id, alias }, userProfile, readOnly: Boolean(req.app.locals.readOnly) });
});
homeRouter.get('/guest', async (req, res) => {
  res.json({ guest: true, categoryData: await getAllCategoryData() });
});
homeRouter.get('/featured', async (req, res) => {
  res.json({ game: await featuredGame() });
});
homeRouter.use('/library', requireUser, require('./library').libraryRouter);
homeRouter.get('/marketplace', require('./library').marketplace);
homeRouter.use('/games', require('./games').gamesRouter);
homeRouter.use('/details', require('./gameDetails').gameDetailsRouter);
homeRouter.use('/saved', require('./savedGames').savedGamesRouter);
module.exports = { homeRouter };
