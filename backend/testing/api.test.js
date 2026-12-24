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
