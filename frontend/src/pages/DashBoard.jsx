import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Shuffle, Play, Sparkles } from 'lucide-react';
import GameGrid, { GameImage } from '../components/GameCard';
import Platform from '../components/Platform';
import DashboardPanels from '../components/library/DashboardPanels';
import LoadError from '../components/LoadError';
import { api } from '../api';
import { image, year, freshFilters } from '../helpers';

export default function Dashboard() {
  const { session, featured, setFeatured, setFilters } = useOutletContext();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (featured || error) return;
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      api('/home/featured', { signal }),
      api('/home/games?order=Popularity&limit=12', { signal }),
    ])
      .then(([{ game }, { games }]) => {
        if (!signal.aborted) setFeatured({ game, games });
      })
      .catch(() => {
        if (!signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [featured, setFeatured, error]);

  const featuredId = featured?.game?.igdbId;
  useEffect(() => {
    if (!featuredId || featured?.artwork !== undefined) return;
    const controller = new AbortController();
    api('/home/details/data/' + featuredId + '?section=artwork', { signal: controller.signal })
      .then(async ({ artwork }) => {
        const next = artwork?.[0] || null;
        if (next) {
          const preload = new Image();
          preload.src = image(next, 't_1080p');
          await preload.decode();
        }
        if (!controller.signal.aborted) setFeatured((previous) => ({ ...previous, artwork: next }));
      })
      .catch(() => {
        /* Keep the local screenshot when artwork is unavailable. */
      });
    return () => controller.abort();
  }, [featuredId, featured?.artwork, setFeatured]);

  if (error)
    return <LoadError message="We couldn’t load the dashboard." onRetry={() => setError(false)} />;
  if (!featured)
    return (
      <div role="status" className="hero skeleton">
        Loading archive…
      </div>
    );
  const { game, games } = featured;
  const profile = session?.userProfile;
  return (
    <div className="dashboard grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,7fr)_minmax(274px,3fr)]">
      <div className="contents md:block md:min-w-0 md:space-y-7">
        {game && (
          <section className="hero order-first">
            <GameImage
              eager
              src={image(featured.artwork || game.screenshots?.[0]?.url, 't_1080p') || game.coverUrl}
              fallback={image(game.screenshots?.[0]?.url) || game.coverUrl}
              className="backdrop-art"
            />
            <div className="hero-copy">
              <div className="eyebrow flex items-center gap-2">
                <Sparkles size={16} />
                Featured classic
              </div>
              <h1>{game.name}</h1>
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-blue-100">
                {year(game)}
                {year(game) && game.originalPlatform && ' • '}
                <Platform name={game.originalPlatform} />
                {game.developer?.name && (
                  <span>
                    {(year(game) || game.originalPlatform) && '• '}
                    {game.developer.name}
                  </span>
                )}
              </div>
              {game.summary && (
                <p className="line-clamp-2 max-w-[32rem] text-slate-200">{game.summary}</p>
              )}
              <div className="flex flex-wrap gap-3 pt-2">
                <Link to={'/home/details/' + game.igdbId} className="primary">
                  <Play size={16} fill="currentColor" />
                  View game
                </Link>
                <Link
                  to="/home/discover"
                  className="secondary"
                  onClick={() => setFilters({ ...freshFilters(), mode: 'shuffle' })}
                >
                  <Shuffle size={16} />
                  Surprise me
                </Link>
              </div>
            </div>
          </section>
        )}
        {[
          ['Popular classics', games, '/home/discover'],
          ['Saved games', profile?.savedGames, '/home/collection'],
        ].map(([label, list, href]) =>
          list?.length ? (
            <section
              key={label}
              className={label === 'Saved games' ? 'order-5 space-y-4' : 'order-3 space-y-4'}
            >
              <div className="flex items-center justify-between gap-2">
                <h2>{label}</h2>
                {href && (
                  <Link
                    to={href}
                    className="flex items-center gap-2 text-sm font-bold text-blue-300"
                    onClick={() => {
                      if (href.endsWith('discover'))
                        setFilters({ ...freshFilters(), feed: 'all', order: 'Popularity' });
                    }}
                  >
                    View all <ArrowRight size={16} />
                  </Link>
                )}
              </div>
              <GameGrid games={list.slice(0, 12)} />
            </section>
          ) : null,
        )}
        {!game && !games.length && <p>The archive is empty.</p>}
      </div>
      <DashboardPanels />
    </div>
  );
}
