export const readOnly = import.meta.env.MODE === 'development';
const base = readOnly ? '/api' : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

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
    const error = new Error('We couldn’t complete your request. Please try again.');
    error.status = response.status;
    if (response.status === 400) error.field = data?.errors?.[0]?.path;
    throw error;
  }
  return data;
}
