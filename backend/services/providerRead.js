const { setTimeout: delay } = require('node:timers/promises');

function providerError(message, response) {
  const error = new Error(message);
  error.status = response.status;
  const retry = response.headers?.get('retry-after');
  if (retry) {
    const until = /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
    if (Number.isFinite(until)) error.retryAt = until;
  }
  return error;
}

// Retry inside the shared cache load so concurrent visitors share both attempts.
// Each attempt creates a fresh signal. Never retry a quota or credential failure.
async function providerRead(read) {
  try {
    return await read();
  } catch (error) {
    const transient =
      error.name === 'TimeoutError' ||
      error instanceof TypeError ||
      [408, 500, 502, 503, 504].includes(error.status);
    if (!transient || error.retryAt) throw error;
    await delay(250 + Math.random() * 250);
    return read();
  }
}

module.exports = { providerError, providerRead };
