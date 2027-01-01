export function image(url, size = 't_screenshot_big') {
  if (!url) return undefined;
  return url.replace(/^\/\//, 'https://').replace(/\/t_[^/]+\//, '/' + size + '/');
}

export function year(game) {
  return game.firstReleaseDate?.slice(0, 4);
}

export function freshFilters(search = '') {
  return {
    search,
    feed: search ? 'all' : 'recommended',
    order: 'Rating',
    descending: true,
    mode: 'covers',
    seed: Math.floor(Math.random() * 1e9),
    minyear: '',
    maxyear: '',
    genre: [],
    developer: [],
    platform: [],
  };
}

export function queryString(filters) {
  const { order, descending, search, mode, seed } = filters;
  const params = new URLSearchParams({
    feed: filters.feed,
    order,
    dir: String(descending),
    search,
    limit: '20',
  });
  for (const key of ['minyear', 'maxyear']) if (filters[key]) params.set(key, filters[key]);
  for (const key of ['genre', 'developer', 'platform']) {
    filters[key].forEach((id) => params.append(key, id));
  }
  if (mode !== 'covers') {
    params.set('screenshots', 'true');
    params.set('seed', seed);
  }
  if (mode === 'shuffle') params.set('discover', 'true');
  return params.toString();
}
