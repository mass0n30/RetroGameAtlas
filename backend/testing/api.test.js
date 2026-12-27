const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

process.env.NODE_ENV = 'test';
delete process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const client = require.resolve('../db/prismaClient');
assert.throws(() => require(client), /mock Prisma/);

const prisma = { user: {}, game: {}, userGame: {}, userProfile: {}, platform: {} };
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

test('read-only sign-in accepts different email casing, verifies the password and loads the right profile', async (t) => {
  app.locals.readOnly = true;
  t.after(() => { app.locals.readOnly = false; });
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
    savedGames: [{ igdbId: 42 }], completedGames: [{ igdbId: 42 }], recentGames: [],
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
        : { itemSummaries: [{ itemId: 'mock' }] };
    return { ok: true, json: async () => data };
  });
  assert.deepEqual(await getGamePrice('Sky & Clouds', 'PS2'), [{ itemId: 'mock' }]);
  assert.equal(requests.length, 2);
  assert.match(new URL(requests[1]).searchParams.get('q'), /^Sky & Clouds PS2 authentic/);
});

test('read-only development blocks mutations and skips history even with a valid token', async (t) => {
  app.locals.readOnly = true;
  t.after(() => { app.locals.readOnly = false; });
  const write = t.mock.fn();
  prisma.userGame.upsert = write;
  prisma.user.create = write;
  prisma.user.findUnique = async () => ({ id: 7 });
  prisma.userProfile.findUnique = async () => ({ id: 5 });
  prisma.game.findUnique = async () => ({ id: 1, igdbId: 42 });
  const path = '/home/details/42';
  assert.equal((await request(path, 'GET', undefined, token)).status, 200);
  assert.equal((await request(path, 'PUT', { field: 'isSaved', value: true }, token)).status, 403);
  assert.equal((await request('/sign-up', 'POST', {})).status, 403);
  assert.equal(write.mock.callCount(), 0);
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
