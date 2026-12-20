const { Router } = require("express");
const homeRouter = Router();
var jwt = require('jsonwebtoken');
const jwtDecode = require("jwt-decode");
const passport = require('passport');
require('../config/passport');
const {gamesRouter} = require('./games');
const {gameDetailsRouter} = require('./gameDetails');
const {savedGamesRouter} = require('./savedGames');
const { getAllCategoryData, getUserProfile, handleGetDashboardGame } = require("../controllers/viewController.js");


homeRouter.get('/', passport.authenticate('jwt', { session: false }), async (req, res, next ) => {

  const categoryData = await getAllCategoryData(req, res, next);
  const userProfile = await getUserProfile(req, res, next, req.user.id)
  const dashboardGame = await handleGetDashboardGame(req, res, next); //(PERSONALIZED RECOMMENDATIONS?)

  // req.user from passport callback authentication
  res.json({
    user: {
      id: req.user.id,
      alias: req.user.alias,
      first: req.user.fname,
      last: req.user.lname,
      admin: req.user.is_admin,
    },
   userProfile: userProfile,
   categoryData: categoryData,
   dashboardGame: dashboardGame
  });
});

homeRouter.get('/guest', async (req, res, next) => {

  const categoryData = await getAllCategoryData(req, res, next);
  const dashboardGame = await handleGetDashboardGame(req, res, next);
  const guest = true;

  res.json({
    categoryData:categoryData,
    dashboardGame: dashboardGame,
    guest:guest
  });
});

homeRouter.use('/games', gamesRouter);

homeRouter.use('/details', gameDetailsRouter);

homeRouter.use('/saved', savedGamesRouter);




module.exports = {homeRouter}