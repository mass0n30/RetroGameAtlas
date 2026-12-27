import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';

// Don't poll providers from background tabs. Catch up once on return.
export function refreshWhileVisible(load) {
  let last = Date.now();
  function refresh() {
    if (document.visibilityState === 'hidden' || Date.now() - last < 300000) return;
    last = Date.now();
    load();
  }
  const timer = setInterval(refresh, 300000);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', refresh);
  };
}

export function useItems(path, refresh = false, version) {
  const { request } = useOutletContext();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const { items } = await request(path, { signal });
        if (!Array.isArray(items)) throw new Error();
        if (!signal.aborted) setResult({ path, version, items });
      } catch {
        if (!signal.aborted) setResult({ path, version, error: true });
      }
    }
    load();
    const stop = refresh ? refreshWhileVisible(load) : null;
    return () => {
      stop?.();
      controller.abort();
    };
  }, [path, request, attempt, refresh, version]);
  return {
    ...(result?.path === path && result?.version === version ? result : {}),
    retry: () => {
      setResult(null);
      setAttempt((n) => n + 1);
    },
  };
}

export function useMinute() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return now;
}
