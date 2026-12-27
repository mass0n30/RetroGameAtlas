// Share pending requests too. A brief negative cache avoids hammering a failing provider.
function providerCache(ttl, limit = 300) {
  const entries = new Map();
  function prune() {
    for (const [key, entry] of entries) if (entry.expires <= Date.now()) entries.delete(key);
  }
  setInterval(prune, ttl).unref();
  return function cached(key, load) {
    const hit = entries.get(key);
    if (hit && hit.expires > Date.now()) return hit.promise;
    if (entries.size >= limit) entries.delete(entries.keys().next().value);
    const entry = { expires: Date.now() + ttl };
    entry.promise = Promise.resolve()
      .then(load)
      .catch((error) => {
        entry.expires = Date.now() + 20000;
        throw error;
      });
    entries.set(key, entry);
    return entry.promise;
  };
}
module.exports = { providerCache };
