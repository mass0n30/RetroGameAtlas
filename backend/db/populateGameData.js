require("dotenv").config({ quiet: true });
const { populateAllGames } = require("../services/twitch");


populateAllGames();