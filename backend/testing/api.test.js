const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const client = require.resolve('../db/prismaClient');
assert.throws(() => require(client), /mock Prisma/);

const prisma = { user: {}, game: {}, userGame: {}, userContent: {}, userProfile: {}, platform: {} };
require.cache[client] = { loaded: true, exports: { prisma } };
const app = require('../app');
const { once } = require('node:events');
let server;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
after(() => server.close());

async function request(path, method = 'GET', body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test('startup and health need no seed, session, or DB queries', async () => {
  assert.equal((await request('/health')).status, 200);
  assert.equal((await request('/home/details/42', 'DELETE')).status, 404);
});

test('signup validates without echoing submitted credentials', async () => {
  const result = await request('/sign-up', 'POST', { password: 'private-test-value' });
  assert.equal(result.status, 400);
  assert.doesNotMatch(JSON.stringify(result), /private-test-value/);
});

let token;
test('nested signup hashes password, login issues a bearer token', async () => {
  const input = {
    firstname: 'Jean',
    lastname: 'Doe',
    alias: 'jay',
    username: 'jay@example.org',
    password: 'Example123!',
    passwordconfirm: 'Example123!',
  };
  let row;
  prisma.user.create = async ({ data }) => {
    row = { id: 7, ...data };
  };
  assert.equal((await request('/sign-up', 'POST', input)).status, 201);
  assert.deepEqual(row.UserProfile, { create: {} });
  assert.notEqual(row.password, input.password);
  prisma.user.findUnique = async ({ where }) =>
    where.id === row.id || where.email === row.email ? row : null;
  assert.equal((await request('/', 'POST', { ...input, password: 'wrong' })).status, 401);
  token = (await request('/', 'POST', input)).data.token;
  assert.ok(token);
});

test('sign-in accepts different email casing, verifies the password and loads the right profile', async (t) => {
  const password = 'MixedCase-test1!';
  const row = { id: 17, password: await require('bcryptjs').hash(password, 4) };
  const input = { username: '  Test_User@Example.org ', password };
  const find = prisma.user.findUnique;
  const query = prisma.$queryRaw;
  const profile = prisma.userProfile.findUnique;
  const recent = prisma.userGame.findMany;
  t.after(() => {
    prisma.user.findUnique = find;
    prisma.$queryRaw = query;
    prisma.userProfile.findUnique = profile;
    prisma.userGame.findMany = recent;
  });
  prisma.user.findUnique = async ({ where }) => {
    if (where.id === row.id) return { id: row.id, alias: 'Test' };
    return where.email === 'test_user@example.org' ? row : null;
  };
  let matches = [row];
  prisma.$queryRaw = async (strings, email) => {
    assert.match(strings.join('?'), /lower\(email\) = lower\(\?\)/);
    assert.equal(email, input.username.trim());
    return matches;
  };
  prisma.userProfile.findUnique = async ({ where }) => {
    assert.equal(where.userId, row.id);
    return { games: [{ isSaved: true, isCompleted: true, game: { igdbId: 42 } }] };
  };
  prisma.userGame.findMany = async () => [];
  const result = await request('/', 'POST', input);
  assert.equal(result.status, 200);
  const home = await request('/home', 'GET', undefined, result.data.token);
  assert.equal(home.status, 200);
  assert.deepEqual(home.data.userProfile, {
    savedGames: [{ igdbId: 42 }], completedGames: [{ igdbId: 42 }], ownedGames: [], recentGames: [], bookmarks: [],
  });
  const log = t.mock.method(console, 'info', () => {});
  const originalMode = process.env.NODE_ENV;
  t.after(() => { process.env.NODE_ENV = originalMode; });
  process.env.NODE_ENV = 'development';
  const wrong = await request('/', 'POST', { ...input, password: password.toLowerCase() });
  assert.equal(wrong.status, 401);
  matches = [];
  assert.deepEqual(await request('/', 'POST', input), wrong);
  matches = [row, { ...row, id: 18 }];
  assert.deepEqual(await request('/', 'POST', input), wrong);
  assert.equal((await request('/', 'POST', { ...input, username: 'test_user@example.org' })).status, 200);
  assert.deepEqual(log.mock.calls.map((call) => call.arguments), [
    ['[sign-in] Account found. Password verification failed.'],
    ['[sign-in] No unique account matched the email in the development database.'],
    ['[sign-in] No unique account matched the email in the development database.'],
  ]);
  process.env.NODE_ENV = 'production';
  assert.deepEqual(await request('/', 'POST', input), wrong);
  assert.equal(log.mock.callCount(), 3);
});

test('guest details use local genres and never write history, missing games are 404', async () => {
  prisma.game.findUnique = async ({ where }) => (where.igdbId === 42 ? { id: 1, genres: [] } : null);
  assert.equal((await request('/home/details/42')).data.game.id, 1);
  assert.equal((await request('/home/details/0')).status, 400);
  assert.equal((await request('/home/details/100')).status, 404);
});

test('updates require login, use the route ID and set one explicit flag', async () => {
  const body = { field: 'isSaved', value: true, userId: 8, igdbId: 55 };
  const path = '/home/details/42';
  assert.equal((await request(path, 'PUT', body)).status, 401);
  assert.equal((await request(path, 'PUT', { ...body, field: 'other' }, token)).status, 400);
  prisma.userProfile.findUnique = async ({ where }) => (where.userId === 7 ? { id: 5 } : null);
  prisma.game.findUnique = async ({ where }) => (where.igdbId === 42 ? { id: 1 } : null);
  const calls = [];
  prisma.userGame.upsert = async (q) => {
    calls.push(q);
    return q.update;
  };
  for (let i = 0; i < 2; i++) {
    assert.equal((await request(path, 'PUT', body, token)).data.isSaved, true);
  }
  assert.deepEqual(calls[0].where.profileId_gameId, { profileId: 5, gameId: 1 });
  assert.deepEqual(calls[0].update, { isSaved: true });
  assert.deepEqual(calls[1], calls[0]);
  await request(path, 'GET', undefined, token);
  assert.equal(calls.length, 2);
  assert.equal((await request(path + '/view', 'POST')).status, 401);
  assert.equal((await request(path + '/view', 'POST', undefined, token)).status, 200);
  assert.ok(calls[2].update.lastViewedAt instanceof Date);
});

test('catalog validates bounds, binds values and ranks the complete candidate set', async () => {
  const calls = [];
  prisma.$queryRaw = async (query) => {
    calls.push(query);
    return [];
  };
  for (const invalid of [
    'limit=500',
    'offset=-1',
    'minyear=2010&maxyear=1999',
    'genre=foo',
    'order=bogus',
  ]) {
    assert.equal((await request('/home/games?' + invalid)).status, 400);
  }
  assert.equal(calls.length, 0);
  const result = await request(
    '/home/games?search=Test&minyear=1992&platform=1&genre=3&genre=4&offset=2',
  );
  assert.deepEqual(result.data, { games: [], hasMore: false });
  assert.match(calls[0].text, /ORDER BY [\s\S]*3750[\s\S]*g.id ASC[\s\S]*LIMIT/);
  assert.ok(calls[0].values.includes('test'));
  assert.deepEqual(calls[0].values.slice(-2), [21, 40]);
});

test('random browsing is seeded, bounded and maps missing screenshots independently', async () => {
  const calls = [];
  prisma.$queryRaw = async (q) => {
    calls.push(q);
    return calls.length === 1 ? [{ id: 1 }, { id: 2 }, { id: 3 }] : [{ gameId: 1, url: 'shot' }];
  };
  const result = await request('/home/games?limit=2&discover=true&seed=55');
  assert.equal(calls.length, 2);
  assert.ok(calls[0].values.includes(55));
  assert.deepEqual(result.data, {
    games: [
      { id: 1, screenshot: 'shot' },
      { id: 2, screenshot: null },
    ],
    hasMore: true,
  });
  prisma.$queryRaw = async () => [];
  assert.deepEqual((await request('/home/games?discover=true')).data.games, []);
});

test('featured game never writes implicit history', async () => {
  let writes = 0;
  prisma.userGame.upsert = async () => {
    writes++;
  };
  prisma.game.findMany = async () => [{ igdbId: 3 }];
  prisma.game.findFirst = async () => ({ name: 'Featured' });
  assert.equal((await request('/home/featured', 'GET', undefined, token)).data.game.name, 'Featured');
  assert.equal(writes, 0);
});

test('media uses trusted game data, delays provider calls, and loads only selected run category', async (t) => {
  const speedrun = require('../services/speedrun');
  const network = global.fetch;
  const requests = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url.startsWith('http://127.0.0.1:')) return network(url, options);
    requests.push(url);
    const data = url.includes('records')
      ? [{ runs: [{ run: { id: 'r1', times: { primary_t: 61.25 } } }] }]
      : url.includes('categories')
        ? [{ id: 'cat1', name: 'Any%' }]
        : [{ id: 'g1' }];
    return { ok: true, json: async () => ({ data }) };
  });
  delete process.env.CLIENT_ID;
  delete process.env.CLIENT_SECRET;
  prisma.game.findUnique = async () => ({ name: 'Sky Test', platforms: [], genres: [] });
  assert.equal((await request('/home/details/data/42')).status, 200);
  assert.equal(requests.length, 0);
  assert.equal((await request('/home/details/data/42?section=runs')).data.runs[0].id, 'cat1');
  assert.equal(requests.length, 2);
  assert.match(requests[0], /Sky%20Test/);
  assert.equal(
    (await request('/home/details/data/runs/cat1')).data.records[0].timeConverted,
    '0:01:01.250',
  );
  assert.equal(requests.length, 3);
  t.mock.method(speedrun, 'categories', async () => {
    throw new Error('private provider error');
  });
  const failure = await request('/home/details/data/42?section=runs');
  assert.equal(failure.status, 500);
  assert.doesNotMatch(JSON.stringify(failure.data), /private provider/);
});

test('another profile receives its own saved games only', async () => {
  const jwt = require('jsonwebtoken');
  const other = jwt.sign({ id: 8 }, process.env.JWT_SECRET, {
    issuer: 'retro-game-atlas',
    expiresIn: 30,
  });
  prisma.user.findUnique = async ({ where }) => ({ id: where.id });
  prisma.userProfile.findUnique = async ({ where }) => ({
    games: [{ isSaved: true, isCompleted: false, game: { igdbId: where.userId === 8 ? 2 : 1 } }],
  });
  prisma.userGame.findMany = async () => [];
  const result = await request('/home/saved?userId=7', 'GET', undefined, other);
  assert.deepEqual(result.data.savedGames.savedGames, [{ igdbId: 2 }]);
  assert.deepEqual((await request('/home', 'GET', undefined, token)).data.userProfile.savedGames, [
    { igdbId: 1 },
  ]);
});

test('successful marketplace search does not trigger a second search', async (t) => {
  const { getGamePrice } = require('../services/ebay');
  process.env.EBAY_APP_ID = 'mock';
  process.env.EBAY_APP_SECRET = 'mock';
  const requests = [];
  t.mock.method(global, 'fetch', async (url) => {
    requests.push(url);
    const data =
      requests.length === 1
        ? { access_token: 'mock', expires_in: 60 }
        : { itemSummaries: [{ itemId: 'v1|123|0', title: 'Sky', itemWebUrl: 'https://www.ebay.com/itm/123' }] };
    return { ok: true, json: async () => data };
  });
  const search = () => getGamePrice('Sky & Clouds', 'PS2');
  const [first, second] = await Promise.all([search(), search()]);
  assert.equal(first[0].itemId, 'v1|123|0');
  assert.deepEqual(second, first);
  assert.deepEqual(await search(), first);
  assert.equal(requests.length, 2);
  assert.match(new URL(requests[1]).searchParams.get('q'), /^Sky & Clouds PS2 authentic/);
});

test('the API refuses to start without a sufficiently long signing key', () => {
  const { spawnSync } = require('node:child_process');
  for (const secret of ['', 'short-test-key']) {
    const check = spawnSync(
      process.execPath,
      [
        '-e',
        `
      const client = require.resolve('./db/prismaClient');
      require.cache[client] = { loaded: true, exports: { prisma: {} } };
      require('./app');
    `,
      ],
      {
        cwd: require('node:path').resolve(__dirname, '..'),
        env: { NODE_ENV: 'production', JWT_SECRET: secret },
        encoding: 'utf8',
      },
    );
    assert.notEqual(check.status, 0);
    assert.match(check.stderr, /Set JWT_SECRET/);
    assert.doesNotMatch(check.stderr, /short-test-key/);
  }
});

test('a token issued under a previous JWT secret cannot read or change a library', async (t) => {
  const retired = require('jsonwebtoken').sign({ id: 7 }, randomBytes(32).toString('hex'), {
    issuer: 'retro-game-atlas',
    algorithm: 'HS256',
    expiresIn: '2d',
  });
  const lookup = t.mock.fn();
  prisma.user.findUnique = lookup;
  assert.equal((await request('/home', 'GET', undefined, retired)).status, 401);
  assert.equal(
    (await request('/home/details/42', 'PUT', { field: 'isSaved', value: true }, retired)).status,
    401,
  );
  assert.equal((await request('/home/library', 'PUT', {}, retired)).status, 401);
  assert.equal(lookup.mock.callCount(), 0);
});

test('IGDB media uses numeric IDs, expanded franchises and a single statement terminator', async (t) => {
  const { getGameArtwork, getRelatedGames } = require('../services/twitch');
  process.env.CLIENT_ID = 'mock';
  process.env.CLIENT_SECRET = 'mock';
  const queries = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url.includes('oauth2')) return { ok: true, json: async () => ({ access_token: 'mock', expires_in: 60 }) };
    queries.push(options.body);
    const data = url.endsWith('/artworks') ? [{ image_id: 'sky' }]
      : [{ franchises: [{ games: [42, 7] }], similar_games: [7, 9] }];
    return { ok: true, json: async () => data };
  });
  prisma.game.findMany = async ({ where }) => where.igdbId.in.map(igdbId => ({ igdbId }));
  assert.match((await getGameArtwork(42))[0], /\/sky\.jpg$/);
  const related = await getRelatedGames(42, [], []);
  assert.deepEqual(related.franchiseGames, [{ igdbId: 7 }]);
  assert.deepEqual(related.similarGames, [{ igdbId: 9 }]);
  assert.match(queries[0], /where game = 42; limit 10;$/);
  assert.match(queries[1], /franchises\.games.*where id = 42;$/);
});

test('bookmarks validate IDs and scope every read and write to the signed-in profile', async (t) => {
  const endpoint = '/home/library';
  const body = { igdbId: 42, type: 'SPEEDRUN', externalId: 'run1', saved: true, profileId: 100 };
  const key = { profileId: 5, type: 'SPEEDRUN', externalId: 'run1' };
  prisma.user.findUnique = async ({ where }) => ({ id: where.id });
  prisma.userProfile.findUnique = async ({ where }) => (where.userId === 7 ? { id: 5 } : null);
  prisma.game.findUnique = async ({ where }) => (where.igdbId === 42 ? { id: 2 } : null);
  prisma.userContent.upsert = t.mock.fn();
  prisma.userContent.updateMany = t.mock.fn();
  prisma.userContent.findMany = t.mock.fn(async () => [{ externalId: 'run1', game: { igdbId: 42 } }]);
  assert.equal((await request(endpoint, 'PUT', body)).status, 401);
  assert.equal((await request(endpoint + '/SPEEDRUN')).status, 401);
  for (const invalid of [
    { type: 'YOUTUBE' },
    { externalId: '../' },
    { type: 'EBAY_LISTING' },
    { saved: 'true' },
  ]) {
    assert.equal((await request(endpoint, 'PUT', { ...body, ...invalid }, token)).status, 400);
  }
  assert.equal((await request(endpoint, 'PUT', body, token)).status, 200);
  const [write] = prisma.userContent.upsert.mock.calls;
  assert.deepEqual(write.arguments[0].where.profileId_type_externalId, key);
  assert.equal(write.arguments[0].create.gameId, 2);
  assert.ok(write.arguments[0].update.savedAt instanceof Date);
  t.mock.method(require('../services/speedrun'), 'byId', async () => {
    throw new Error('provider offline');
  });
  const read = (path) => request(endpoint + path, 'GET', undefined, token);
  assert.equal((await read('/SPEEDRUN?limit=99')).status, 400);
  assert.equal((await read('/SPEEDRUN?userId=99')).data.items[0].unavailable, true);
  assert.deepEqual(prisma.userContent.findMany.mock.calls[0].arguments[0].where, {
    profile: { userId: 7 },
    type: 'SPEEDRUN',
    savedAt: { not: null },
  });
  assert.equal((await request(endpoint, 'PUT', { ...body, saved: false }, token)).status, 200);
  assert.deepEqual(prisma.userContent.updateMany.mock.calls[0].arguments[0], {
    where: key,
    data: { savedAt: null },
  });
});

test('asking price comparisons require permission and fresh comparable observations', (t) => {
  const { listing } = require('../services/ebay');
  const original = process.env.EBAY_ALLOW_PRICE_COMPARISONS;
  t.after(() => {
    if (original === undefined) delete process.env.EBAY_ALLOW_PRICE_COMPARISONS;
    else process.env.EBAY_ALLOW_PRICE_COMPARISONS = original;
  });
  const id = 'v1|111|0';
  const observe = (value, time, currency = 'USD', option = 'FIXED_PRICE') =>
    listing(
      {
        itemId: id,
        itemWebUrl: 'https://www.ebay.com/itm/111',
        title: 'Test',
        buyingOptions: [option],
        price: { currency, value },
      },
      id,
      time,
    );
  delete process.env.EBAY_ALLOW_PRICE_COMPARISONS;
  assert.equal(observe('20', 1).change, undefined);
  process.env.EBAY_ALLOW_PRICE_COMPARISONS = 'true';
  assert.equal(observe('15', 2).change, undefined);
  assert.equal(observe('10', 3).change.direction, 'down');
  assert.equal(observe('15', 4).change.direction, 'up');
  assert.equal(observe('12', 5, 'EUR').change, undefined);
  assert.equal(observe('11', 2000000, 'EUR').change, undefined);
  assert.equal(observe('9', 2000001, 'EUR', 'AUCTION').price, null);
  assert.equal(listing(null, id).status, 'ended');
});

test('a speedrun timeout retries only the failed provider call, shared across visitors', async (t) => {
  const speedrun = require('../services/speedrun');
  const signals = [];
  t.mock.method(global, 'fetch', async (url, { signal }) => {
    signals.push(signal);
    if (url.includes('games?')) return Response.json({ data: [{ id: 'late' }] });
    if (signals.length === 2) throw new DOMException('Timed out', 'TimeoutError');
    return Response.json({ data: [{ id: 'finished', name: 'Any%' }] });
  });
  const lookup = () => speedrun.categories('Slow Racing');
  const results = await Promise.all([lookup(), lookup()]);
  assert.equal(results[0][0].id, 'finished');
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(await lookup(), results[0]);
  assert.equal(new Set(signals).size, 3);
  assert.equal(signals.length, 3);
});

test('simultaneous eBay searches recover from a temporary 502 with one shared retry', async (t) => {
  const { getGamePrice } = require('../services/ebay');
  let calls = 0;
  t.mock.method(global, 'fetch', async (url) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'mock', expires_in: 3600 });
    if (++calls === 1) return Response.json({}, { status: 502 });
    return Response.json({ itemSummaries: [
      { itemId: 'v1|400|0', title: 'Sky', itemWebUrl: 'https://www.ebay.com/itm/400' },
    ] });
  });
  const lookup = () => getGamePrice('Delayed Sky', 'SNES');
  const results = await Promise.all([lookup(), lookup()]);
  assert.equal(results[0][0].itemId, 'v1|400|0');
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(await lookup(), results[0]);
  assert.equal(calls, 2);
});

test('eBay distinguishes a missing listing from an outage and caches failed requests', async (t) => {
  const { getListing } = require('../services/ebay');
  let calls = 0;
  t.mock.method(global, 'fetch', async (url) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'mock', expires_in: 3600 });
    calls++;
    return Response.json({}, { status: url.includes('222') ? 404 : 503 });
  });
  assert.equal((await getListing('v1|222|0')).status, 'ended');
  await assert.rejects(getListing('v1|333|0'));
  await assert.rejects(getListing('v1|333|0'));
  assert.equal(calls, 3); // One 404, two attempts for the 503, then the cached error.
});

test('a burst of leaderboard reads cannot lock out listings or artwork', async (t) => {
  const speedrun = require('../services/speedrun');
  t.mock.method(speedrun, 'records', async () => []);
  delete process.env.CLIENT_ID;
  process.env.EBAY_APP_ID = 'mock';
  process.env.EBAY_APP_SECRET = 'mock';
  prisma.game.findUnique = async () => ({ name: 'Test burst', originalPlatform: 'PS2' });
  const network = global.fetch;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url.startsWith('http://127.0.0.1:')) return network(url, options);
    if (url.includes('oauth2')) return Response.json({ access_token: 'mock', expires_in: 3600 });
    return Response.json({ itemSummaries: [] });
  });
  const recordsPath = '/home/details/data/runs/popular';
  for (let i = 0; i < 30; i++) await request(recordsPath);
  assert.equal((await request(recordsPath)).status, 429);
  assert.equal((await request('/home/details/data/42?section=artwork')).status, 200);
  assert.equal((await request('/home/details/data/42?section=listings')).status, 200);
});

test('eBay rate limiting pauses additional lookups across listing IDs', async (t) => {
  const { getListing } = require('../services/ebay');
  let calls = 0;
  t.mock.method(global, 'fetch', async (url) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'mock', expires_in: 3600 });
    calls++;
    return Response.json({}, { status: 429, headers: { 'Retry-After': '120' } });
  });
  await assert.rejects(getListing('v1|444|0'));
  await assert.rejects(getListing('v1|555|0'));
  assert.equal(calls, 1);
});

test('ownership changes one flag and returns all three without clearing the others', async (t) => {
  prisma.user.findUnique = async () => ({ id: 7 });
  prisma.userProfile.findUnique = async () => ({ id: 5 });
  prisma.game.findUnique = async () => ({ id: 2 });
  const flags = { isSaved: true, isCompleted: true, inCollection: true };
  prisma.userGame.upsert = t.mock.fn(async () => flags);
  const owned = await request('/home/details/42', 'PUT', { field: 'inCollection', value: true }, token);
  assert.deepEqual(owned.data, flags);
  const query = prisma.userGame.upsert.mock.calls[0].arguments[0];
  assert.deepEqual(query.update, { inCollection: true });
  assert.deepEqual(query.select, flags);
  assert.equal(
    (await request('/home/details/42', 'PUT', { field: 'inCollection', value: 1 }, token)).status,
    400,
  );
});

test('archive videos use YouTube IDs and reject client-supplied library previews', async (t) => {
  prisma.user.findUnique = async () => ({ id: 7 });
  prisma.userProfile.findUnique = async () => ({ id: 5 });
  const game = { id: 2, igdbId: 42 };
  prisma.game.findUnique = async () => game;
  prisma.game.findMany = async () => [game];
  const body = { type: 'YOUTUBE', igdbId: 42, externalId: 'abc-_123456', saved: true };
  prisma.userContent.upsert = t.mock.fn();
  prisma.userContent.findMany = t.mock.fn(async () => [{ externalId: body.externalId, game }]);
  const network = global.fetch;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url.startsWith('http://127.0.0.1:')) return network(url, options);
    if (url.includes('oauth2')) return Response.json({ access_token: 'mock', expires_in: 60 });
    return Response.json([{ videos: [{ video_id: body.externalId, name: 'Trailer' }] }]);
  });
  assert.equal((await request('/home/library', 'PUT', body, token)).status, 200);
  const key = prisma.userContent.upsert.mock.calls[0].arguments[0].where.profileId_type_externalId;
  assert.deepEqual(key, { type: 'YOUTUBE', externalId: body.externalId, profileId: 5 });
  const read = (suffix) => request('/home/library/YOUTUBE' + suffix, 'GET', undefined, token);
  assert.equal((await read('')).data.items[0].externalId, body.externalId);
  assert.equal(prisma.userContent.findMany.mock.calls[0].arguments[0].where.profile.userId, 7);
  const preview = '?preview=42:abc-_123456';
  assert.equal((await read(preview)).status, 400);
  assert.equal(prisma.userContent.upsert.mock.callCount(), 1);
  assert.equal(prisma.userContent.findMany.mock.callCount(), 1);
});

test('Discover filters by rating confidence before shuffle and keeps the full catalog searchable', async () => {
  const queries = [];
  prisma.$queryRaw = async (query) => {
    queries.push(query.text);
    return query.text.includes('AS "catalogSize"')
      ? [{ id: 1, rating: 87.2, catalogSize: 24567 }]
      : [];
  };
  assert.equal((await request('/home/games?feed=unknown')).status, 400);
  assert.equal(queries.length, 0);
  const result = await request('/home/games?feed=recommended&discover=true&includeSize=true');
  assert.equal(result.data.catalogSize, 24567);
  assert.deepEqual(result.data.games, [{ id: 1, rating: 87.2, screenshot: null }]);
  assert.match(queries[0], /g.rating >= 70 AND g."totalRatingCount" >= 20[\s\S]*ORDER BY md5/);
  assert.match(queries[1], /width::bigint \* height\) DESC NULLS LAST/);
  await request('/home/games?feed=gems&offset=1&includeSize=true');
  assert.match(queries[2], /g.rating >= 75 AND g."totalRatingCount" BETWEEN 3 AND 19/);
  assert.doesNotMatch(queries[2], /count\(\*\)/);
  await request('/home/games?feed=all&search=obscure');
  assert.doesNotMatch(queries[3], /g.rating >=|count\(\*\)/);
});

test('media tells the browser when to retry and respects provider cooldowns across requests', async (t) => {
  const network = global.fetch;
  let calls = 0;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (url.startsWith('http://127.0.0.1:')) return network(url, options);
    calls++;
    return Response.json({}, { status: 429, headers: { 'Retry-After': '120' } });
  });
  for (const id of [111, 222]) {
    prisma.game.findUnique = async () => ({ name: 'Limited ' + id });
    const url = 'http://127.0.0.1:' + server.address().port + '/home/details/data/' + id;
    const response = await fetch(url + '?section=runs');
    assert.equal(response.status, 503);
    assert.ok(Number(response.headers.get('retry-after')) >= 119);
    assert.match(response.headers.get('access-control-expose-headers'), /Retry-After/i);
    assert.doesNotMatch(await response.text(), /Speedrun rate limit/);
  }
  assert.equal(calls, 1);
});
