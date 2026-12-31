import { Heart, Trophy, Timer, ShoppingBag, LibraryBig, Film } from 'lucide-react';

export const EBAY = 'EBAY_LISTING';
export const RUN = 'SPEEDRUN';
export const VIDEO = 'YOUTUBE';

export function libraryTabs(profile) {
  return [
    { key: 'saved', title: 'Saved Games', icon: Heart, games: profile?.savedGames },
    { key: 'completed', title: 'Completed Games', icon: Trophy, games: profile?.completedGames },
    { key: 'owned', title: 'Owned Games', icon: LibraryBig, games: profile?.ownedGames },
    { key: 'videos', title: 'Saved Videos', icon: Film, type: VIDEO },
    { key: 'speedruns', title: 'Saved Speedruns', icon: Timer, type: RUN },
    { key: 'ebay', title: 'eBay Watchlist', icon: ShoppingBag, type: EBAY },
  ].map((tab) => ({
    ...tab,
    count: tab.games?.length ?? profile?.bookmarks?.filter((b) => b.type === tab.type).length ?? 0,
  }));
}

function recentGames(rows) {
  const seen = new Set();
  return rows
    .filter(
      (row) =>
        Number.isInteger(row?.igdbId) &&
        typeof row.name === 'string' &&
        Number.isFinite(Date.parse(row.lastViewedAt)),
    )
    .sort((a, b) => Date.parse(b.lastViewedAt) - Date.parse(a.lastViewedAt))
    .filter((row) => {
      if (seen.has(row.igdbId)) return false;
      seen.add(row.igdbId);
      return true;
    })
    .slice(0, 5);
}

export function recentWith(games, game, lastViewedAt) {
  const { igdbId, name, coverUrl, originalPlatform } = game;
  const row = { igdbId, name, coverUrl, originalPlatform, lastViewedAt };
  return recentGames([row, ...games]);
}

export function guestHistory() {
  try {
    const rows = JSON.parse(localStorage.getItem('rga.recent') || '[]');
    return recentGames(rows);
  } catch {
    return [];
  }
}

export function relativeTime(date, now) {
  const minutes = Math.max(0, (now - new Date(date).getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return Math.floor(minutes) + 'm ago';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago';
  return Math.floor(minutes / 1440) + 'd ago';
}

const lists = { isSaved: 'savedGames', isCompleted: 'completedGames', inCollection: 'ownedGames' };
export function withFlags(profile, game, flags) {
  const next = { ...profile };
  for (const [field, list] of Object.entries(lists)) {
    if (typeof flags[field] !== 'boolean') continue;
    const rest = (next[list] || []).filter((g) => g.igdbId !== game.igdbId);
    next[list] = flags[field] ? [game, ...rest] : rest;
  }
  return next;
}

export function withBookmark(profile, { type, externalId, saved }) {
  const bookmarks = (profile.bookmarks || []).filter(
    (b) => b.type !== type || b.externalId !== externalId,
  );
  if (saved) bookmarks.unshift({ type, externalId });
  return { ...profile, bookmarks };
}
