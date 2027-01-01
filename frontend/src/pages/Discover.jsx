import { useEffect, useState, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Image,
  LibraryBig,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../api';
import { freshFilters, queryString } from '../helpers';
import GameGrid from '../components/GameCard';
import FilterDrop from '../components/FilterDrop';
import LoadError from '../components/LoadError';

// Presets use the same IGDB platform IDs as the individual console filters.
const eras = [
  ['All eras', []],
  ['8-bit', [18]],
  ['16-bit', [19, 29]],
  ['PS1 / N64', [7, 4, 32]],
  ['PS2 / GameCube', [8, 21, 11, 23]],
  ['PS3 / Xbox 360', [9, 12, 5]],
  ['Handheld', [33, 22, 24, 20, 37, 38]],
];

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
  const catalogLabel = results?.catalogSize
    ? results.catalogSize.toLocaleString('en-US') + ' games'
    : 'retro games';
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
    const size = !offset && !filters.search && !results?.catalogSize ? '&includeSize=true' : '';
    api('/home/games?' + query + '&offset=' + offset + size, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const combined = [...(page?.games || []), ...data.games];
        const games = [...new Map(combined.map((game) => [game.igdbId, game])).values()];
        setResults({
          query,
          offset,
          games,
          catalogSize: data.catalogSize ?? results?.catalogSize,
          hasMore: data.hasMore && data.games.length > 0,
        });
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
  }, [pending, page, query, failed, setResults, results?.catalogSize, filters.search]);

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
      <section className="space-y-3 max-sm:mb-4" aria-label="Browse games">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h1 className="flex items-center gap-2 max-[350px]:text-2xl">
              <Compass
                size={29}
                className="rounded-full bg-blue-400 fill-background stroke-background [&>circle]:hidden"
                strokeWidth={1.5}
                aria-hidden
              />
              Discover
            </h1>
            <select
              aria-label="Game selection"
              className="min-h-11 border-0 bg-transparent px-0 text-sm font-bold text-blue-300 max-[350px]:text-xs [&>option]:bg-surface"
              value={filters.feed}
              onChange={(e) => setFilters({ ...filters, feed: e.target.value })}
            >
              <option value="recommended">Recommended</option>
              <option value="gems">Hidden Gems</option>
              <option value="all">All Games</option>
            </select>
          </div>
          <p className="text-sm [overflow-wrap:anywhere]">
            {filters.search
              ? 'Results for “' + filters.search + '”'
              : 'Explore ' + catalogLabel + ' across generations.'}
          </p>
        </div>
        <div className="grid gap-2 min-[800px]:grid-cols-[1.3fr_1fr]">
          <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-1 rounded-xl bg-surface p-1">
            {[
              ['covers', LibraryBig, 'Covers'],
              ['screenshots', Image, 'Screenshots'],
              ['shuffle', Shuffle, 'Shuffle'],
            ].map(([mode, Icon, label]) => (
              <button
                key={mode}
                className="mode min-h-11 gap-1 px-0.5 min-[390px]:text-sm max-[374px]:[&>svg]:size-3.5"
                aria-pressed={filters.mode === mode}
                onClick={() =>
                  setFilters({
                    ...filters,
                    mode,
                    seed: mode === 'shuffle' ? freshFilters().seed : filters.seed,
                  })
                }
              >
                <Icon size={17} aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-stretch gap-2">
            <button
              className="secondary min-h-11 flex-1 px-2 aria-expanded:bg-blue-600"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <SlidersHorizontal size={16} />
              Filters {count || ''}
            </button>
            {filters.mode !== 'shuffle' && (
              <div className="flex min-w-0 flex-[1.8] gap-1.5">
                <select
                  className="flex-1 px-2 text-sm font-bold"
                  aria-label="Sort by"
                  value={filters.order}
                  onChange={(e) => setFilters({ ...filters, order: e.target.value })}
                >
                  <option>Rating</option>
                  <option>Popularity</option>
                  <option>Release Date</option>
                </select>
                <button
                  className="secondary aspect-square min-w-11 px-2"
                  aria-label={filters.descending ? 'Sort ascending' : 'Sort descending'}
                  onClick={() => setFilters({ ...filters, descending: !filters.descending })}
                >
                  {filters.descending ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
                </button>
              </div>
            )}
          </div>
        </div>
        <div
          role="group"
          aria-label="Console shortcuts"
          className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {eras.map(([label, ids]) => (
            <button
              key={label}
              className="min-h-11 shrink-0 rounded-full focus-visible:-outline-offset-2 border border-border bg-surface px-4 py-2 text-sm font-bold text-muted transition-colors hover:text-white aria-pressed:border-blue-400/50 aria-pressed:bg-blue-500/15 aria-pressed:text-blue-200"
              aria-pressed={
                filters.platform.length === ids.length &&
                ids.every((id) => filters.platform.includes(id))
              }
              onClick={() => setFilters({ ...filters, platform: ids })}
            >
              {label}
            </button>
          ))}
        </div>
        {open && <FilterDrop />}
      </section>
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
            <button
              className="secondary mt-4"
              onClick={() => setFilters({ ...freshFilters(), feed: 'all' })}
            >
              Browse all games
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
