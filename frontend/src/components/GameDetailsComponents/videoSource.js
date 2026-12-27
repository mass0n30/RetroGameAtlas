export function youtubeSource(id) {
  return typeof id === 'string' && /^[\w-]{11}$/.test(id) ? { youtube: id } : null;
}

// Use the same URL checks for automatic selection and player rendering.
export function replaySource(url) {
  if (!url) return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return null;
  const host = parsed.hostname.replace(/^(www|m)\./, '');
  const [, path, id] = parsed.pathname.split('/');
  if (host === 'youtu.be') return youtubeSource(path);
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (path === 'watch') return youtubeSource(parsed.searchParams.get('v'));
    if (['embed', 'live', 'shorts'].includes(path)) return youtubeSource(id);
  }
  if (host === 'twitch.tv' && path === 'videos' && /^\d+$/.test(id)) return { twitch: id };
  return null;
}
