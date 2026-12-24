const { Router } = require('express');
const { requireUser } = require('../config/passport');
const { getUserProfile } = require('../controllers/viewController');
const savedGamesRouter = Router();
savedGamesRouter.get('/', requireUser, async (req, res) => {
  const savedGames = await getUserProfile(req.user.id);
  if (!savedGames) return res.status(404).json({ message: 'Profile not found' });
  res.json({ savedGames });
});
module.exports = { savedGamesRouter };
