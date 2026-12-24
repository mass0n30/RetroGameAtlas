// Tests inject an in-memory client before importing any application code.
// Never let Prisma fall back to its configured environment in a test process.
if (process.env.NODE_ENV === 'test') throw new Error('A mock Prisma client is required');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const { PrismaClient } = require('../generated/prisma/client');
module.exports = { prisma: new PrismaClient({ datasources: { db: { url } } }) };
