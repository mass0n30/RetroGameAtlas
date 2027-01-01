const { providerRead, providerError } = require('./providerRead');
const { providerCache } = require('./providerCache');
const minute = 60000;
const day = 1440 * minute;
const cached = providerCache(5 * minute);
let token;
let pending;
let cooldown = 0;
const requests = [];
const dailyLimit = Math.min(4500, Math.max(1, Number(process.env.EBAY_DAILY_LIMIT) || 4500));

async function authorize() {
  const { EBAY_APP_ID: id, EBAY_APP_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error('Marketplace unavailable');
  const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    signal: AbortSignal.timeout(6000),
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
    },
    body: 'grant_type=client_credentials&scope=https://api.ebay.com/oauth/api_scope',
  });
  if (!res.ok) throw providerError('Marketplace authorization failed', res);
  const data = await res.json();
  if (!data.access_token) throw new Error('Missing marketplace token');
  token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 - minute };
  return token.value;
}

function checkBudget() {
  const now = Date.now();
  while (requests.length && requests[0] <= now - day) requests.shift();
  const retryAt = Math.max(
    cooldown,
    requests.length >= dailyLimit ? requests[0] + day : 0,
    requests.length >= 60 ? requests.at(-60) + minute : 0,
  );
  if (now < retryAt) throw Object.assign(new Error('Marketplace rate limit'), { retryAt });
}

async function browse(path) {
  checkBudget();
  if (!token || token.expires <= Date.now()) {
    pending ??= providerRead(authorize)
      .catch((error) => {
        cooldown = Math.max(cooldown, Date.now() + minute, error.retryAt || 0);
        error.retryAt = cooldown;
        throw error;
      })
      .finally(() => {
        pending = null;
      });
    await pending;
  }
  const accessToken = token;
  return providerRead(() => browseOnce(path, accessToken));
}

async function browseOnce(path, accessToken) {
  checkBudget();
  requests.push(Date.now());
  const response = await fetch('https://api.ebay.com/buy/browse/v1/' + path, {
    headers: { Authorization: 'Bearer ' + accessToken.value, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' },
    signal: AbortSignal.timeout(6000),
  });
  if (response.status === 401 && token === accessToken) token = null;
  if (path.startsWith('item/') && [404, 410].includes(response.status)) return null;
  if (!response.ok) {
    const error = providerError('Marketplace unavailable', response);
    if (response.status === 429) {
      cooldown = Math.max(cooldown, Date.now() + minute, error.retryAt || 0);
      error.retryAt = cooldown;
    }
    throw error;
  }
  return response.json();
}

const isItemId = (id) => typeof id === 'string' && /^v1\|\d{1,20}\|\d{1,20}$/.test(id);

// Opt-in only with permission. Keep one short-lived observation, never sale history.
const observations = new Map();
setInterval(() => {
  for (const [id, entry] of observations)
    if (Date.now() - entry.time >= 30 * minute) observations.delete(id);
}, 5 * minute).unref();

function comparePrice(itemId, price, time) {
  if (process.env.EBAY_ALLOW_PRICE_COMPARISONS !== 'true' || !price) return;
  const previous = observations.get(itemId);
  observations.set(itemId, { currency: price.currency, value: price.value, time });
  if (
    !previous ||
    previous.currency !== price.currency ||
    time <= previous.time ||
    time - previous.time > 30 * minute ||
    Number(previous.value) === Number(price.value)
  )
    return;
  return {
    direction: Number(price.value) < Number(previous.value) ? 'down' : 'up',
    previous: previous.value,
    observedAt: previous.time,
  };
}

function listing(item, id, time = Date.now(), fromSearch = false) {
  const end = Date.parse(item?.itemEndDate);
  const stock = item?.estimatedAvailabilities;
  if (
    !item ||
    end <= time ||
    (stock?.length && stock.every((s) => s.estimatedAvailabilityStatus === 'OUT_OF_STOCK'))
  ) {
    observations.delete(id);
    return { itemId: id, status: 'ended', checkedAt: time };
  }
  if (
    !isItemId(item.itemId) ||
    item.itemId !== id ||
    !item.title ||
    !/^https:\/\/(?:[\w-]+\.)*ebay\.com\//i.test(item.itemWebUrl)
  )
    throw new Error('Incomplete listing');
  const start = Date.parse(item.itemOriginDate || item.itemCreationDate);
  const price =
    (!item.buyingOptions || item.buyingOptions.includes('FIXED_PRICE')) &&
    /^[A-Z]{3}$/.test(item.price?.currency) &&
    Number.isFinite(Number(item.price?.value)) &&
    Number(item.price.value) > 0
      ? item.price
      : null;
  return {
    itemId: id,
    title: item.title,
    itemWebUrl: item.itemWebUrl,
    imageUrl: item.image?.imageUrl,
    condition: item.condition,
    platform: item.localizedAspects?.find((a) => a.name === 'Platform')?.value,
    seller: item.seller?.username,
    feedback: item.seller?.feedbackPercentage,
    status: 'active',
    checkedAt: time,
    start: Number.isFinite(start) ? start : null,
    end: Number.isFinite(end) ? end : null,
    price,
    // Search summaries may show the lowest price across multiple variations.
    change:
      !fromSearch &&
      !item.price?.convertedFromCurrency &&
      item.buyingOptions?.includes('FIXED_PRICE') &&
      !item.buyingOptions.includes('AUCTION')
        ? comparePrice(id, price, time)
        : undefined,
  };
}

function getListing(id) {
  if (!isItemId(id)) throw new Error('Invalid listing ID');
  return cached(id, async () => listing(await browse('item/' + encodeURIComponent(id)), id));
}

function getGamePrice(gameName, platform, recent = false) {
  const name = [gameName, platform].filter(Boolean).join(' ');
  return cached('search:' + recent + ':' + name, async () => {
    for (const suffix of recent ? [''] : [' authentic -repro -reproduction -bootleg -fake', '']) {
      const query = new URLSearchParams({
        q: (name + suffix).slice(0, 100),
        category_ids: '139973',
        limit: '5',
        filter: 'buyingOptions:{FIXED_PRICE}',
        ...(recent && { sort: 'newlyListed' }),
      });
      const { itemSummaries = [] } = await browse('item_summary/search?' + query);
      if (itemSummaries.length) {
        return itemSummaries.flatMap((item) => {
          try {
            const result = listing(item, item.itemId, Date.now(), true);
            return result.status === 'active' ? [result] : [];
          } catch {
            return [];
          }
        });
      }
    }
    return [];
  });
}

async function marketplace(games) {
  const results = await Promise.allSettled(
    games.map((g) => getGamePrice(g.name, g.originalPlatform, true)),
  );
  const items = new Map();
  for (const [i, result] of results.entries()) {
    for (const entry of result.value || []) {
      if (!items.has(entry.itemId)) items.set(entry.itemId, { game: games[i], listing: entry });
    }
  }
  if (!items.size && results.some((r) => r.status === 'rejected'))
    throw new Error('Marketplace unavailable');
  return [...items.values()].sort((a, b) => b.listing.start - a.listing.start).slice(0, 4);
}

module.exports = { getGamePrice, getListing, marketplace, isItemId, listing };
