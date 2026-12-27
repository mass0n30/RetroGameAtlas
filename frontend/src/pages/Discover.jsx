import { useEffect, useState, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ArrowDown, ArrowUp, Image, LibraryBig, Shuffle, SlidersHorizontal } from 'lucide-react';
import { api } from '../api';
import { freshFilters, queryString } from '../helpers';
import GameGrid from '../components/GameCard';
import FilterDrop from '../components/FilterDrop';
import LoadError from '../components/LoadError';

export default function Discover() {
  const { filters, setFilters, results, setResults } = useOutletContext();
  const [open, setOpen] = useState(false);
  const [loadMore, setLoadMore] = useState(false);
  const [failure, setFailure] = useState(null);
  const sentinel = useRef(null);
  const query = queryString(filters);
  const page = results?.query === query ? results : null;
  const failed = failure === query;
  const pending = !page || loadMore;
  const count =
    filters.genre.length +
    filters.platform.length +
    filters.developer.length +
    !!filters.minyear +
    !!filters.maxyear;

  useEffect(() => {
    if (!pending || failed) return;
    const controller = new AbortController();
    const offset = page ? page.offset + 1 : 0;
    api('/home/games?' + query + '&offset=' + offset, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const combined = [...(page?.games || []), ...data.games];
        const games = [...new Map(combined.map((game) => [game.igdbId, game])).values()];
        setResults({ query, offset, games, hasMore: data.hasMore && data.games.length > 0 });
        setLoadMore(false);
        setFailure(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailure(query);
          setLoadMore(false);
        }
      });
    return () => controller.abort();
  }, [pending, page, query, failed, setResults]);

  useEffect(() => {
    if (!page?.hasMore || pending || failed || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLoadMore(true);
      },
      { rootMargin: '280px' },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [page, pending, failed]);

  return (
    <>
      <div>
        <div className="eyebrow mb-2">Game archive</div>
        <h1 className="[overflow-wrap:anywhere]">
          {filters.search ? 'Results for “' + filters.search + '”' : 'Discover'}
        </h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-surface p-1">
          {[
            ['covers', LibraryBig, 'Covers'],
            ['screenshots', Image, 'Screenshots'],
            ['shuffle', Shuffle, 'Shuffle'],
          ].map(([mode, Icon, label]) => (
            <button
              key={mode}
              className="mode"
              aria-pressed={filters.mode === mode}
              onClick={() =>
                setFilters({
                  ...filters,
                  mode,
                  seed: mode === 'shuffle' ? freshFilters().seed : filters.seed,
                })
              }
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
        <button className="secondary sm:ml-auto" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SlidersHorizontal size={16} />
          Filters {count || ''}
        </button>
        {filters.mode !== 'shuffle' && (
          <div className="flex gap-1">
            <select
              aria-label="Sort by"
              value={filters.order}
              onChange={(e) => setFilters({ ...filters, order: e.target.value })}
            >
              <option>Rating</option>
              <option>Popularity</option>
              <option>Release Date</option>
            </select>
            <button
              className="secondary"
              aria-label={filters.descending ? 'Sort ascending' : 'Sort descending'}
              onClick={() => setFilters({ ...filters, descending: !filters.descending })}
            >
              {filters.descending ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
            </button>
          </div>
        )}
      </div>
      {open && <FilterDrop />}
      {page && <GameGrid games={page.games} shots={filters.mode !== 'covers'} />}
      <div className="text-center" ref={sentinel}>
        {failed ? (
          <LoadError
            message={page ? 'We couldn’t load more games.' : 'We couldn’t load the games.'}
            onRetry={() => {
              setFailure(null);
              setLoadMore(!!page);
            }}
          />
        ) : pending ? (
          <p role="status">Loading games…</p>
        ) : !page.games.length ? (
          <>
            <p>No games found. Try fewer filters or a different spelling.</p>
            <button className="secondary mt-4" onClick={() => setFilters(freshFilters())}>
              Reset search
            </button>
          </>
        ) : page.hasMore ? (
          <button className="secondary" onClick={() => setLoadMore(true)}>
            Load more
          </button>
        ) : (
          <p>End of results</p>
        )}
      </div>
    </>
  );
}
