const { Router } = require("express");
const gameDetailsRouter = Router();
const passport = require('passport');
const {handleGetGameDetails, handleGetGameData} = require('../controllers/viewController');

gameDetailsRouter.get('/:gameIgdbId', passport.authenticate('jwt', {session:false}), async (req, res, next) => {

 const gameDetails = await handleGetGameDetails(req, res, next);

  res.json({
    game: gameDetails,
  })
});

gameDetailsRouter.post('/data', async (req, res, next) => {
  
 const gameData = await handleGetGameData(req, res, next);

  res.json({
    game: gameData,
  })
});


 const {updateUserSavedGames, updateUserCompletedGames} = require('../controllers/dataController/updateController.js');

gameDetailsRouter.post('/:gameIgdbId', passport.authenticate('jwt', {session:false} ),  async (req, res, next) => {
  let updatedProfile;
  if (req.body.type == "save") {
      updatedProfile = await updateUserSavedGames(req, res, next);
  } else {
     updatedProfile = await updateUserCompletedGames(req, res, next);
  }

  res.json({
    updatedProfile: updatedProfile
  })
});




module.exports = {gameDetailsRouter};