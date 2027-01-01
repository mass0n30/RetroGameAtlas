import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Bell, ChevronRight, History, ShoppingBag } from 'lucide-react';
import { GameImage } from '../GameCard';
import Platform from '../Platform';
import LoadError from '../LoadError';
import Listing from './Listing';
import { EBAY, relativeTime } from './library';
import { useItems, useMinute } from './useItems';

function Activity() {
  const { session, signedIn } = useOutletContext();
  const watching = session?.userProfile.bookmarks?.filter((b) => b.type === EBAY).length;
  const Icon = watching ? Bell : ShoppingBag;
  const path = watching ? '/home/library/' + EBAY + '?limit=4' : '/home/marketplace';
  const { items, error, retry } = useItems(signedIn && !session ? null : path, true, watching);
  const now = useMinute();
  const checked = items?.map((row) => row.listing?.checkedAt).filter(Boolean);
  return (
    <section className={'panel px-5 py-5 ' + (watching ? 'order-2' : 'order-4')}>
      <h2 className="flex items-center gap-2 text-xl">
        <Icon className="shrink-0 text-blue-300" size={20} aria-hidden />
        {watching ? 'Watchlist Alerts' : 'Marketplace Activity'}
      </h2>
      <p className="mt-1.5 text-xs">
        eBay asking prices
        {checked?.length ? ' · Checked ' + relativeTime(Math.min(...checked), now).toLowerCase() : ''}
      </p>
      <div className="mt-2 divide-y divide-white/10">
        {error ? (
          <LoadError message="eBay is unavailable right now." onRetry={retry} />
        ) : !items ? (
          <p className="py-4" role="status">
            Checking listings…
          </p>
        ) : items.length ? (
          items.map((entry) => (
            <Listing compact key={entry.externalId || entry.listing.itemId} entry={entry} now={now} />
          ))
        ) : (
          <p className="py-4 text-sm">No active listings to show right now.</p>
        )}
      </div>
      <Link
        to="/home/collection?tab=ebay"
        className="mt-2 flex items-center justify-between border-t border-white/10 pt-4 text-sm font-bold text-blue-300 hover:text-white"
      >
        View Watchlist <ArrowRight size={16} aria-hidden />
      </Link>
    </section>
  );
}

export default function DashboardPanels() {
  const { session, signedIn, guestRecent, accountLoadFailed } = useOutletContext();
  const games = signedIn ? session?.userProfile.recentGames : guestRecent;
  const now = useMinute();
  return (
    <aside className="contents md:block md:min-w-0 md:space-y-6">
      {!accountLoadFailed && <Activity key={session?.user.id || 'guest'} />}
      <section className={'panel px-5 pt-5 pb-2 ' + (games?.length ? 'order-1' : 'order-last')}>
        <h2 className="mb-2 flex items-center gap-2 text-xl">
          <History size={20} aria-hidden className="text-blue-300" />
          Jump Back In
        </h2>
        <div className="divide-y divide-white/10 max-md:[&>a:nth-child(n+4)]:hidden">
          {games?.length ? (
            games.map((game) => (
              <Link
                key={game.igdbId}
                to={'/home/details/' + game.igdbId}
                className="flex items-center gap-3 py-3 text-sm transition-colors hover:text-blue-300"
              >
                <span className="w-11 shrink-0">
                  <GameImage src={game.coverUrl} className="aspect-[3/4] rounded-md" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-bold leading-5">{game.name}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                    <Platform name={game.originalPlatform} />
                    {game.originalPlatform && ' · '}
                    <span className="shrink-0">{relativeTime(game.lastViewedAt, now)}</span>
                  </span>
                </span>
                <ChevronRight aria-hidden size={16} className="shrink-0 text-muted" />
              </Link>
            ))
          ) : (
            <p className="pb-3 text-sm">Games you visit will appear here.</p>
          )}
        </div>
      </section>
    </aside>
  );
}
