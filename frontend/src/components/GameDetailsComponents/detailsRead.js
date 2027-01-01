import { api } from '../../api';

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

// Only for Game Details GETs. Never replay a view, bookmark or library mutation.
export async function detailsRead(path, signal, request = api) {
  // Media can include token acquisition and several provider reads with their own timeouts.
  const media = path.startsWith('/home/details/data/');
  const timeout = media ? 40000 : 12000;
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(abort, timeout);
    let delay;
    try {
      return await request(path, { signal: controller.signal });
    } catch (error) {
      if (signal.aborted || attempt) throw error;
      const transient = controller.signal.aborted
        ? !media
        : error instanceof TypeError || [408, 500, 502, 503, 504].includes(error.status);
      // The server shares failed provider requests. Don't race a cooldown or a rate limit.
      if (!transient && !(error.status === 429 && error.retryAt)) throw error;
      delay = Math.max(350, (error.retryAt || 0) - Date.now());
      if (delay > 5000) throw error;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
    await pause(delay, signal);
  }
}
