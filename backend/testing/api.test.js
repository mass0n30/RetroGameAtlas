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
    method, headers, body: JSON.stringify(body),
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
  const input = { firstname: 'Jean', lastname: 'Doe', alias: 'jay', username: 'jay@example.org',
    password: 'Example123!', passwordconfirm: 'Example123!' };
  let row;
  prisma.user.create = async ({ data }) => { row = { id: 7, ...data }; };
  assert.equal((await request('/sign-up', 'POST', input)).status, 201);
  assert.deepEqual(row.UserProfile, { create: {} });
  assert.notEqual(row.password, input.password);
  prisma.user.findUnique = async ({ where }) => where.id === row.id || where.email === row.email ? row : null;
  assert.equal((await request('/', 'POST', { ...input, password: 'wrong' })).status, 401);
  token = (await request('/', 'POST', input)).data.token;
  assert.ok(token);
});

test('guest details use local genres and never write history, missing games are 404', async () => {
  prisma.game.findUnique = async ({ where }) => where.igdbId === 42 ? { id: 1, genres: [] } : null;
  assert.equal((await request('/home/details/42')).data.game.id, 1);
  assert.equal((await request('/home/details/0')).status, 400);
  assert.equal((await request('/home/details/100')).status, 404);
});

test('updates require login, use the route ID and set one explicit flag', async () => {
  const body = { field: 'isSaved', value: true, userId: 8, igdbId: 55 };
  const path = '/home/details/42';
  assert.equal((await request(path, 'PUT', body)).status, 401);
  assert.equal((await request(path, 'PUT', { ...body, field: 'other' }, token)).status, 400);
  prisma.userProfile.findUnique = async ({ where }) => where.userId === 7 ? { id: 5 } : null;
  prisma.game.findUnique = async ({ where }) => where.igdbId === 42 ? { id: 1 } : null;
  const calls = [];
  prisma.userGame.upsert = async q => { calls.push(q); return q.update; };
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
  prisma.$queryRaw = async query => { calls.push(query); return []; };
  for (const invalid of ['limit=500', 'offset=-1', 'minyear=2010&maxyear=1999', 'genre=foo', 'order=bogus']) {
    assert.equal((await request('/home/games?' + invalid)).status, 400);
  }
  assert.equal(calls.length, 0);
  const result = await request('/home/games?search=Test&minyear=1992&platform=1&genre=3&genre=4&offset=2');
  assert.deepEqual(result.data, { games: [], hasMore: false });
  assert.match(calls[0].text, /ORDER BY [\s\S]*3750[\s\S]*g.id ASC[\s\S]*LIMIT/);
  assert.ok(calls[0].values.includes('test'));
  assert.deepEqual(calls[0].values.slice(-2), [21, 40]);
});

test('random browsing is seeded, bounded and maps missing screenshots independently', async () => {
  const calls = [];
  prisma.$queryRaw = async q => {
    calls.push(q);
    return calls.length === 1 ? [{ id: 1 }, { id: 2 }, { id: 3 }] : [{ gameId: 1, url: 'shot' }];
  };
  const result = await request('/home/games?limit=2&discover=true&seed=55');
  assert.equal(calls.length, 2);
  assert.ok(calls[0].values.includes(55));
  assert.deepEqual(result.data, { games: [{ id: 1, screenshot: 'shot' }, { id: 2, screenshot: null }], hasMore: true });
  prisma.$queryRaw = async () => [];
  assert.deepEqual((await request('/home/games?discover=true')).data.games, []);
});

test('featured game never writes implicit history', async () => {
  let writes = 0;
  prisma.userGame.upsert = async () => { writes++; };
  prisma.game.findMany = async () => [{ igdbId: 3 }];
  prisma.game.findFirst = async () => ({ name: 'Featured' });
  assert.equal((await request('/home/featured', 'GET', undefined, token)).data.game.name, 'Featured');
  assert.equal(writes, 0);
});
