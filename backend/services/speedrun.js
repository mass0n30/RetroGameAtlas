const { providerRead, providerError } = require('./providerRead');
const { providerCache } = require('./providerCache');
const cached = providerCache(10 * 60000);
const get = (path) => cached(path, () => providerRead(() => load(path)));
let cooldown = 0;

async function load(path) {
  if (Date.now() < cooldown)
    throw Object.assign(new Error('Speedrun rate limit'), { retryAt: cooldown });
  const res = await fetch('https://www.speedrun.com/api/v1/' + path, {
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    const error = providerError('Speedrun data unavailable', res);
    if (res.status === 429) {
      cooldown = Math.max(cooldown, error.retryAt || Date.now() + 60000);
      error.retryAt = cooldown;
    }
    throw error;
  }
  return (await res.json()).data;
}

// Resolve the title once. Records are requested only for the category opened.
async function categories(name) {
  const games = await get('games?name=' + encodeURIComponent(name));
  const game =
    games.find((g) => g.names?.international?.toLowerCase() === name.toLowerCase()) || games[0];
  if (!game) return [];
  const entries = await get('games/' + encodeURIComponent(game.id) + '/categories');
  return entries.map(({ id, name }) => ({ id, name }));
}

async function records(category) {
  const data = await get('categories/' + encodeURIComponent(category) + '/records?top=3');
  const runs = data[0]?.runs || [];
  return Promise.all(runs.slice(0, 3).map(({ run }) => describe(run)));
}

async function describe(run) {
  const player = (run.players?.data || run.players)?.[0];
  const user = player?.names
    ? player
    : player?.id
      ? await get('users/' + encodeURIComponent(player.id)).catch(() => null)
      : null;
  const ms = Math.round(run.times.primary_t * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    runId: run.id,
    runLink: run.weblink,
    username: user?.names?.international || player?.name || 'Unknown runner',
    videoLink: run.videos?.links?.[0]?.uri,
    timeConverted:
      [Math.floor(ms / 3600000), pad(Math.floor(ms / 60000) % 60), pad(Math.floor(ms / 1000) % 60)].join(
        ':',
      ) +
      '.' +
      String(ms % 1000).padStart(3, '0'),
  };
}

// Fetch bookmarked runs by ID even after they leave the top three.
async function byId(id) {
  const run = await get('runs/' + encodeURIComponent(id) + '?embed=category,players');
  if (run?.id !== id) throw new Error('Run unavailable');
  const category =
    run.category?.data ||
    (typeof run.category === 'string'
      ? await get('categories/' + encodeURIComponent(run.category)).catch(() => null)
      : null);
  return { ...(await describe(run)), category: category?.name };
}

module.exports = { categories, records, byId };
