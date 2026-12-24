async function get(path) {
  const res = await fetch('https://www.speedrun.com/api/v1/' + path, {
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error('Speedrun data unavailable');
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
  return Promise.all(
    runs.slice(0, 3).map(async ({ run }) => {
      const player = run.players?.[0];
      const user = player?.id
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
          [
            Math.floor(ms / 3600000),
            pad(Math.floor(ms / 60000) % 60),
            pad(Math.floor(ms / 1000) % 60),
          ].join(':') +
          '.' +
          String(ms % 1000).padStart(3, '0'),
      };
    }),
  );
}

module.exports = { categories, records };
