const { Prisma } = require('../generated/prisma/client');
const { prisma } = require('./prismaClient');

function integer(value, min, max) {
  if (
    typeof value !== 'string' ||
    !/^\d{1,10}$/.test(value) ||
    Number(value) < min ||
    Number(value) > max
  ) {
    throw new RangeError('Invalid number');
  }
  return Number(value);
}

function ids(value) {
  if (value === undefined) return [];
  const list = [].concat(value);
  if (list.length > 100) throw new RangeError('Too many filters');
  return list.map((v) => integer(v, 1, 2147483647));
}

function parseCatalog(query) {
  const {
    search = '',
    order = 'Rating',
    dir = 'true',
    discover = 'false',
    screenshots = 'false',
  } = query;
  if (
    typeof search !== 'string' ||
    search.length > 100 ||
    !['Rating', 'Popularity', 'Release Date'].includes(order) ||
    ![dir, discover, screenshots].every((v) => v === 'true' || v === 'false')
  ) {
    throw new RangeError('Invalid catalog options');
  }
  const min = integer(query.minyear ?? '1900', 1900, 2100);
  const max = integer(query.maxyear ?? '2100', min, 2100);
  return {
    search: search.trim().toLowerCase().replace(/\s+/g, '-'),
    genres: ids(query.genre),
    platforms: ids(query.platform),
    developers: ids(query.developer),
    limit: integer(query.limit ?? '20', 1, 48),
    offset: integer(query.offset ?? '0', 0, 10000),
    seed: integer(query.seed ?? '0', 0, 2147483647),
    min,
    max,
    order,
    descending: dir === 'true',
    random: discover === 'true',
    screenshots: screenshots === 'true' || discover === 'true',
  };
}

// Prisma's query builder cannot order by the weighted expression. All input is
// bound, including the shuffle seed. Only fixed SQL fragments select ordering.
function catalogQuery(options) {
  const {
    search,
    genres,
    platforms,
    developers,
    limit,
    offset,
    seed,
    min,
    max,
    order,
    descending,
    random,
    screenshots,
  } = options;
  const conditions = [
    Prisma.sql`g."firstReleaseDate" >= ${new Date(Date.UTC(min, 0, 1))}`,
    Prisma.sql`g."firstReleaseDate" < ${new Date(Date.UTC(max + 1, 0, 1))}`,
  ];
  if (search) conditions.push(Prisma.sql`strpos(lower(g.slug), ${search}) > 0`);
  if (genres.length)
    conditions.push(
      Prisma.sql`g.id IN (SELECT "A" FROM "_GameGenres" WHERE "B" IN (${Prisma.join(genres)}))`,
    );
  if (platforms.length)
    conditions.push(
      Prisma.sql`g."originalPlatform" IN (SELECT name FROM "Platform" WHERE id IN (${Prisma.join(platforms)}))`,
    );
  if (developers.length) conditions.push(Prisma.sql`g."developerId" IN (${Prisma.join(developers)})`);
  if (screenshots)
    conditions.push(
      Prisma.sql`g.id IN (SELECT "gameId" FROM "Screenshot" WHERE url IS NOT NULL AND url <> '')`,
    );

  const sort = random
    ? Prisma.sql`md5(g.id::text || ':' || ${seed}::text)`
    : order === 'Release Date'
      ? Prisma.sql`g."firstReleaseDate"`
      : order === 'Popularity'
        ? Prisma.sql`g."totalRatingCount"`
        : Prisma.sql`(COALESCE(g.rating, 0) * COALESCE(g."totalRatingCount", 0) + 3750.0::float8)
                  / (COALESCE(g."totalRatingCount", 0) + 50.0::float8)`;
  const direction = descending ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  return Prisma.sql`
    SELECT g.id, g.name, g."igdbId", g."coverUrl", g."firstReleaseDate", g."originalPlatform"
    FROM "Game" g WHERE ${Prisma.join(conditions, ' AND ')}
    ORDER BY ${sort} ${direction} NULLS LAST, g.id ASC
    LIMIT ${limit + 1} OFFSET ${limit * offset}`;
}

async function catalog(options) {
  const rows = await prisma.$queryRaw(catalogQuery(options));
  const games = rows.slice(0, options.limit);
  if (options.screenshots && games.length) {
    // Select at most one shot per returned game in a single batch.
    const shots = await prisma.$queryRaw(Prisma.sql`
      SELECT DISTINCT ON ("gameId") "gameId", url FROM "Screenshot"
      WHERE "gameId" IN (${Prisma.join(games.map((g) => g.id))}) AND url IS NOT NULL AND url <> ''
      ORDER BY "gameId", md5(id::text || ':' || ${options.seed}::text)`);
    const byGame = new Map(shots.map((s) => [s.gameId, s.url]));
    for (const game of games) game.screenshot = byGame.get(game.id) || null;
  }
  return { games, hasMore: rows.length > options.limit };
}

module.exports = { catalog, parseCatalog };
