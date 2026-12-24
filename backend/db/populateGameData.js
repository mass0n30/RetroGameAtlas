// This entry point imports catalog data only when run deliberately.
if (require.main === module) {
  require('dotenv').config({ quiet: true });
  const { prisma } = require('./prismaClient');
  const { populateAllGames } = require('../services/twitch');
  populateAllGames()
    .catch(() => {
      console.error('Catalog import failed');
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
