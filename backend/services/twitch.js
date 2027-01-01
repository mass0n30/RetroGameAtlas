const { providerRead, providerError } = require('./providerRead');

let twitchAccessToken = null;
let twitchTokenExpiresAt = null;

const apicalypse = require('apicalypse').default;
const {prisma} = require("../db/prismaClient.js");

let pendingToken;
async function getTwitchToken() {
  if (twitchAccessToken && Date.now() < twitchTokenExpiresAt) return twitchAccessToken;
  if (!pendingToken) pendingToken = refreshToken().finally(() => { pendingToken = null; });
  return pendingToken;
}

async function refreshToken() {
  const response = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(16000),
    body: new URLSearchParams({
      client_id: process.env.CLIENT_ID, client_secret: process.env.CLIENT_SECRET,
      grant_type: 'client_credentials',
    }),
  });
  if (!response.ok) throw new Error('Failed to get Twitch token');
  const data = await response.json();
  twitchAccessToken = data.access_token;
  twitchTokenExpiresAt = Date.now() + data.expires_in * 1000 - 30000;
  return twitchAccessToken;
}

async function requestOptions() {
  const token = await getTwitchToken();
  return {
    timeout: 5000, queryMethod: 'body',
    method: 'post',
    baseURL: 'https://api.igdb.com/v4',
    headers: {
      'Accept': 'application/json',
      'Client-ID': process.env.CLIENT_ID,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'text/plain'
    },
  };
};

async function populateAllGames(req, res, next) {
  
  let year = 2009;
  let page = 32;

  while (year < 2013) {
    const results = await getGamesByYear(req, res, next, year, page);

    if (results) {
      page += 1;
    } else {
      year += 1;
      page = 1;
    }
  }
};

async function getGamesByYear(req, res, next, year, page) { 
  try {   
    const options = await requestOptions();
    const currentYear = year; 

    // setting pagination variables
    const currentPage =  page//  parseInt(req.query.page) || 1;

    console.log(`Getting games for: ${currentYear} Page ${currentPage}`)

    // items per page
    const pageSize = 100;
    const offset = (currentPage - 1) * pageSize;

    const results = await apicalypse(options)
    .fields(`
      age_ratings,
      name,
      slug,
      summary,
      storyline,
      first_release_date,
      genres,
      platforms,
      cover,
      screenshots,
      rating,
      aggregated_rating,
      total_rating,
      total_rating_count,
      involved_companies,
      player_perspectives,
      url
    `)  // & total_rating > 70 & total_rating_count > 20;` (further filtering if needed)
    .where(`first_release_date >= ${new Date(currentYear, 0).getTime() / 1000} & first_release_date < ${new Date(currentYear + 1, 0).getTime() / 1000}`)
    .sort('total_rating desc')
    .limit(100)
    .offset(offset)

    .request('/games'); 


    const games = results.data;
    console.log(games.length);

    if (games.length > 0) {
      await saveGames(games);  
      return true;
    }

  } catch (error) {
    console.warn('Import request failed')
  //   next(error);
  }
  return false;
};

async function getGamesByPlatform(req, res, next) { 
  try {   
  
    // setting pagination variables
    const page =  1// parseInt(req.query.page) || 1;

    // items per page
    const pageSize = 20;
    const offset = (page - 1) * pageSize;
    const options = await requestOptions();
    const platformId = 4; 
    const games = await apicalypse(options)
    .fields(`
      age_ratings,
      name,
      slug,
      summary,
      storyline,
      first_release_date,
      genres,
      platforms,
      cover,
      screenshots,
      rating,
      aggregated_rating,
      total_rating,
      total_rating_count,
      involved_companies,
      player_perspectives,
      url
    `) // & total_rating_count > 10; (further filtering)   
    .where(`platforms = ${platformId} `)
    .limit(pageSize)
    .offset(offset)
    .sort('total_rating desc')

    .request('/games'); 
    } catch (error) {
      console.warn('Import request failed')
   // next(error);
  }
};   

const {allPlatFormsData, allDevelopersData  } = require('../db/populateAllData.js');


async function saveGame(gameData) {

  console.log(gameData.name);

  const game = await prisma.game.upsert({
    where: { igdbId: gameData.igdbId },
    create: gameData,
    update: gameData,
  });
  return game;
};

// prisma already imported above

// return if game is on any platforms, returning platform id's for map function
// !!!! perhaps only return the original release console ??
function filterGame(game) {
  const platformIds = [];
  const releaseOrderIds = [];

  for (let i = 0; i < allPlatFormsData.length; i++) {
    for (let j = 0; j < game.platforms.length; j++) {
      if (game.platforms[j] == allPlatFormsData[i].id) {
        platformIds.push(game.platforms[j]);
        releaseOrderIds.push(allPlatFormsData[i].releaseOrder);
      }
    }
  };
  if (platformIds.length > 0) {
    return {platformIds, releaseOrderIds};
  }
  return null;
};

// filter games by platforms
async function saveGames(games) {

  for (const single_game of games) {
    const platformData = filterGame(single_game);
    if (platformData) {
      await mapGameData(single_game, platformData);
    }
  }
  console.log('Done!');
};


async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
// POST REQUESTS 

async function getCover(game, options) {
    await delay(80);
    if (game.cover) {
      const response = await apicalypse(options)
      .fields('url, game, image_id, width, height')  // image_id is used to coonstruct image URL 'fast responses'
      .where(`game = ${game.id};`)
      .request('/covers');

      const coverResponse = response.data[0];

      if (coverResponse) {
        return coverResponse;
      } else {
        return null;
      }
    }
    return null;
  };

async function getScreenshots(game, options) {
  if (game.screenshots) {
    await delay(200);
    const response = await apicalypse(options)
    .fields('url, game, image_id, height, width')
    .where(`game = ${game.id}`)
    .request('/screenshots')

    const screenshotsResponse = response.data;

    if (screenshotsResponse) {
      return screenshotsResponse;
    } else {
      return null;
    }
  }
  return null;
};


async function getGenre(igdbId, options) {

  if (!options) {
    options = await requestOptions();
  }

  const genres = [];

  if (igdbId.genres) {
    for (let i = 0; i < igdbId.genres.length; i++) {
      await delay(50);
      const response = await apicalypse(options)
      .fields('name, slug')
      .where(`id = ${igdbId.genres[i]}`)
      .request('/genres')

      const genresResponse = await response.data[0];

      if (genresResponse) {
        genres.push(genresResponse);
      } 
    }
  }
  return genres;
};

async function getAgeRatingCategory(game, options) {

  if (game.age_ratings) {
    const response = await apicalypse(options)
    .fields('rating_category')
    .where(`id = ${game.age_ratings[0]}`)
    .request('/age_ratings')

    const ratingResponse = await response.data[0];

    if (ratingResponse) {
    return await getAgeRating(game, ratingResponse.rating_category, options);
    } 
  }
};

async function getAgeRating(game, id, options) {
  const response = await apicalypse(options)
  .fields('checksum,created_at,organization,rating,updated_at')
  .where(`id = ${id}`)
  .request('/age_rating_categories')

  const ratingResponse = await response.data;

  if (ratingResponse) {
  return ratingResponse[0].id;
  } 
};

async function getDeveloper(game, options) {
  if (game.involved_companies) {
    for (let i = 0; i < game.involved_companies.length; i++) {
     for (let j = 0; j < allDevelopersData.length; j++) {
        const developerId = await getCompanyId(game.involved_companies[i], options);
        if (developerId == allDevelopersData[j].id) {
          return developerId;
        }
      }
    }
  }
};

async function getCompanyId(id, options) {
  if (id) {
    
    await delay(150);
    const response = await apicalypse(options)
    .fields('company')
    .where(`id = ${id}`)
    .request('/involved_companies')

    const companiesResponse = await response.data;

    if (companiesResponse) {
      return companiesResponse[0].company;
    } else {
      return null;
    }
  };
}


const { handleCreateCover, handleCreateScreenshots, handleCreateGenre} = require('../controllers/dataController/createController.js');
const { handleUpdateGamePlatforms, handleUpdateGameAgeRating, handleUpdateGameDeveloper } = require('../controllers/dataController/updateController.js');

async function mapGameData(game, platformData) {

  const options = await requestOptions();

  const gameCover = await getCover(game, options);
  await delay(150);

  const gameScreenshots = await getScreenshots(game, options);
  await delay(150);

  const gameGenre = await getGenre(game, options);
  await delay(150);

  const gameAgeRating = await getAgeRatingCategory(game, options);
  await delay(150);

  const gameDeveloper = await getDeveloper(game, options);
  await delay(150);


  const gameCoverUrl = gameCover?.image_id
    ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${gameCover.image_id}.jpg`
    : null;

  
 // mapping game obj
  const gameData = {
    igdbId: game.id,
    name: game.name,
    slug: game.slug,
    summary: game.summary || null,
    storyline: game.storyline || null,
    firstReleaseDate: game.first_release_date
      ? new Date(game.first_release_date * 1000) 
      : null,
    coverUrl: gameCoverUrl,
    rating: game.rating || null,
    aggregatedRating: game.aggregated_rating || null,
    totalRatingCount: game.total_rating_count || null,
    url: game.url || null,
  };

  // updating DB 
  const savedGame = await saveGame(gameData);
  if (gameCover && gameCover.image_id) {
    await handleCreateCover(gameCover, savedGame);
  }
  // updating saved game from requested data
  await handleCreateScreenshots(gameScreenshots, savedGame);
  await handleCreateGenre(gameGenre, savedGame);
  await handleUpdateGamePlatforms(savedGame, platformData);
  await handleUpdateGameAgeRating(gameAgeRating, savedGame);
  await handleUpdateGameDeveloper(gameDeveloper, savedGame);
};




// Only numeric catalog IDs reach these two live queries. Keep catalog imports
// on their existing APICalypse client and use explicit IGDB queries for media.
async function mediaQuery(endpoint, body) {
  const { headers } = await requestOptions();
  return providerRead(async () => {
    const response = await fetch('https://api.igdb.com/v4/' + endpoint, {
      method: 'POST',
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw providerError('IGDB media unavailable', response);
    return response.json();
  });
}

// A single lookup labels a page of saved videos. Playback only needs the saved ID.
async function getVideoTitles(ids) {
  if (!process.env.CLIENT_ID || !process.env.CLIENT_SECRET || !ids.length) return new Map();
  const games = await mediaQuery('games',
    `fields videos.video_id, videos.name; where id = (${ids.join(',')}); limit 8;`);
  return new Map(games.flatMap(game => (game.videos || []).map(video => [video.video_id, video.name])));
}

async function getGameArtwork(igdbId) {
  if (!process.env.CLIENT_ID || !process.env.CLIENT_SECRET) return [];
  try {
    const artwork = await mediaQuery('artworks', `fields image_id; where game = ${igdbId}; limit 10;`);
    return artwork.filter(art => art.image_id).map(
      art => `https://images.igdb.com/igdb/image/upload/t_720p/${art.image_id}.jpg`,
    );
  } catch {
    return [];
  }
}

async function getRelatedGames(igdbId, platforms, genres) {
  const select = { id: true, igdbId: true, name: true, coverUrl: true, rating: true, originalPlatform: true, firstReleaseDate: true };
  const genreIds = genres.map(g => g.id);
  const local = genreIds.length ? await prisma.game.findMany({
    where: {
      igdbId: { not: igdbId }, coverUrl: { not: null },
      genres: { some: { id: { in: genreIds } } },
      ...(platforms.length && { platforms: { some: { id: { in: platforms.map(p => p.id) } } } }),
    },
    orderBy: [{ totalRatingCount: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
    take: 12, select,
  }) : [];
  const fallback = { franchiseGames: [], similarGames: local, gameVideos: [] };
  if (!process.env.CLIENT_ID || !process.env.CLIENT_SECRET) return fallback;
  try {
    const [game] = await mediaQuery(
      'games',
      `fields franchises.games, similar_games, videos.video_id, videos.name; where id = ${igdbId};`,
    );
    if (!game) return fallback;
    const franchise = new Set((game.franchises || []).flatMap(f => f.games || []));
    const ids = [...new Set([...(game.similar_games || []), ...franchise])]
      .filter(id => Number.isInteger(id) && id !== igdbId).slice(0, 100);
    const matches = ids.length ? await prisma.game.findMany({
      where: { igdbId: { in: ids }, coverUrl: { not: null } }, select,
    }) : [];
    const similar = [...matches, ...local].filter(g => !franchise.has(g.igdbId));
    return {
      franchiseGames: matches.filter(g => franchise.has(g.igdbId)).slice(0, 12),
      similarGames: [...new Map(similar.map(g => [g.igdbId, g])).values()].slice(0, 12),
      gameVideos: game.videos || [],
    };
  } catch {
    return fallback;
  }
}

async function populateGameGenres() {
  try {
    const options = await requestOptions();

    // fetching all games from my DB
    const allGames = await prisma.game.findMany();

    for (let i = 0; i < allGames.length; i++) {
      const response = await apicalypse(options).fields('genres.name, genres.slug')
        .where(`id = ${allGames[i].igdbId};`).request('/games');
      const gameGenres = response.data[0]?.genres;
      if (!gameGenres?.length) continue;
      
      const fetchGenres = [];
      for (let j = 0; j < gameGenres.length; j++) {
        const genreInDb = await prisma.genre.findUnique({
          where: { igdbId: gameGenres[j].id }
        });
        if (genreInDb) {
          fetchGenres.push(genreInDb);
        }
      }
      await prisma.game.update({
        where: { id: allGames[i].id },
        data: {
          genres: {
            set: fetchGenres.map(g => ({ id: g.id })),
          },
        },
      });
      console.log(`Updated genres for game: ${allGames[i].name}`);  

    }

  } catch (error) {
    console.warn('Genre import failed');
  }
}



module.exports = { getVideoTitles, getGamesByYear, getGamesByPlatform, populateAllGames, getGameArtwork, getRelatedGames, getGenre, populateGameGenres };