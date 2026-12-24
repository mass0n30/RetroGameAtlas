const { Router } = require('express');
const { catalog, parseCatalog } = require('../db/queries');
const gamesRouter = Router();

gamesRouter.get('/', async (req, res) => {
  let options;
  try {
    options = parseCatalog(req.query);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return res.status(400).json({ message: 'Check your search and filters' });
  }
  res.json(await catalog(options));
});

module.exports = { gamesRouter };
