// Tests inject an in-memory client before importing any application code.
// Never let Prisma fall back to its configured environment in a test process.
if (process.env.NODE_ENV === 'test') throw new Error('A mock Prisma client is required');
let url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const readOnly = process.env.NODE_ENV === 'development';
if (readOnly) {
  // Set the session default in the connection string for every pooled connection.
  const connection = new URL(url);
  const options = connection.searchParams.get('options') || '';
  connection.searchParams.set('options', (options + ' -c default_transaction_read_only=on').trim());
  url = connection.toString();
}
const { PrismaClient } = require('../generated/prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url } } });

async function verifyReadOnly() {
  const [mode] = await prisma.$queryRaw`
    SELECT current_setting('transaction_read_only') AS current_mode,
           current_setting('default_transaction_read_only') AS default_mode`;
  if (mode.current_mode !== 'on' || mode.default_mode !== 'on') {
    throw new Error('Read-only mode is required for development');
  }
}

module.exports = { prisma, readOnly, verifyReadOnly };
