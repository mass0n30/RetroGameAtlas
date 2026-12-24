const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function api(path, { token, body, signal, method = 'GET' } = {}) {
  const response = await fetch(base + path, {
    method,
    signal,
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.message || 'Cannot load data. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}
