import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { detailsRead } from './detailsRead';
import LoadError from '../LoadError';
import GameGrid from '../GameCard';
import { ChevronDown, Film, Play, ShoppingBag } from 'lucide-react';
import useMediaSection from './useMediaSection';
import Video from './Youtube';
import { youtubeSource } from './videoSource';
import Speedruns from './Speedruns';
import Bookmark from '../library/Bookmark';
import { VIDEO } from '../library/library';
import Listing from '../library/Listing';
import { refreshWhileVisible, useMinute } from '../library/useItems';

export default function GameDetailsData({ id, game, enlarge, onArtwork }) {
  const { data, error, retry } = useMedia('/home/details/data/' + id);
  const [clip, setClip] = useState(0);
  const { related = {}, artwork = [] } = data || {};
  const videos = related.gameVideos || [];

  useEffect(() => {
    if (data?.artwork?.length) onArtwork?.(data.artwork);
  }, [data, onArtwork]);

  return (
    <>
      {error ? (
        <LoadError
          message="Extra media is unavailable right now."
          retryAt={error.retryAt}
          onRetry={retry}
        />
      ) : (
        !data && <p role="status">Loading related media…</p>
      )}
      {artwork.length > 0 && (
        <section>
          <h2>Artwork</h2>
          <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
            {artwork.map((url, i) => (
              <button key={url} className="shrink-0" onClick={() => enlarge(url)}>
                <img
                  className="h-40 rounded-lg"
                  loading="lazy"
                  src={url}
                  alt={'Enlarge artwork ' + (i + 1)}
                />
              </button>
            ))}
          </div>
        </section>
      )}
      {videos.length > 0 && (
        <section className="space-y-5 border-t border-border pt-6">
          <h2 className="flex items-center gap-3">
            <Film className="text-blue-300" size={22} aria-hidden /> Video archive
          </h2>
          <div className="grid items-start gap-5 min-[800px]:grid-cols-[1.55fr_1fr] min-[800px]:gap-8">
            <Video
              key={clip}
              source={youtubeSource(videos[clip].video_id)}
              title={videos[clip].name || 'Game video'}
            />
            <ol
              aria-label="Game videos"
              className="max-h-72 min-w-0 divide-y divide-border overflow-y-auto"
            >
              {videos.map((video, i) => (
                <li key={video.id} className="flex items-center gap-1">
                  <button
                    className="flex min-w-0 flex-1 items-center gap-4 py-4 text-left font-bold text-muted hover:text-white aria-pressed:text-blue-300"
                    aria-pressed={clip === i}
                    onClick={() => setClip(i)}
                  >
                    <span
                      className="grid w-6 shrink-0 place-items-center text-sm tabular-nums"
                      aria-hidden
                    >
                      {clip === i ? (
                        <Play size={16} fill="currentColor" />
                      ) : (
                        String(i + 1).padStart(2, '0')
                      )}
                    </span>
                    <span className="[overflow-wrap:anywhere]">{video.name || 'Video ' + (i + 1)}</span>
                  </button>
                  {youtubeSource(video.video_id) && (
                    <Bookmark type={VIDEO} externalId={video.video_id} igdbId={id} />
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
      <Speedruns id={id} />
      <Listings game={game || { igdbId: id }} enlarge={enlarge} />
      {[
        ['In this series', related.franchiseGames],
        ['You may also like', related.similarGames],
      ].map(([title, games]) =>
        games?.length ? (
          <section key={title} className="space-y-4">
            <h2>{title}</h2>
            <GameGrid games={games} />
          </section>
        ) : null,
      )}
    </>
  );
}
GameDetailsData.propTypes = {
  id: PropTypes.number,
  game: PropTypes.object,
  enlarge: PropTypes.func,
  onArtwork: PropTypes.func,
};

function useMedia(path, refresh = false) {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    function load() {
      detailsRead(path, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) setResult({ data });
        })
        .catch((error) => {
          if (!controller.signal.aborted) setResult({ error });
        });
    }
    load();
    const stop = refresh ? refreshWhileVisible(load) : null;
    return () => {
      stop?.();
      controller.abort();
    };
  }, [path, refresh, attempt]);
  return {
    ...result,
    retry() {
      setResult({});
      setAttempt((n) => n + 1);
    },
  };
}

function Listings({ game, enlarge }) {
  const { active, details } = useMediaSection();
  const { data, error, retry } = useMedia(
    active ? '/home/details/data/' + game.igdbId + '?section=listings' : null,
    true,
  );
  const now = useMinute();
  return (
    <details {...details} className="group/listings min-w-0 border-t border-border">
      <summary className="flex list-none items-center justify-between gap-3 pt-6 hover:text-blue-300 [&::-webkit-details-marker]:hidden">
        <h2 className="flex items-center gap-3">
          <ShoppingBag size={22} className="shrink-0 text-blue-300" aria-hidden />
          Find a physical copy on eBay
        </h2>
        <ChevronDown
          className="shrink-0 transition-transform group-open/listings:rotate-180"
          size={20}
          aria-hidden
        />
      </summary>
      {details.open && (
        <div className="mt-3 divide-y divide-border">
          {error ? (
            <LoadError message="We couldn’t reach eBay." retryAt={error.retryAt} onRetry={retry} />
          ) : !data ? (
            <p>Loading listings…</p>
          ) : data.listings.length ? (
            data.listings.map((listing) => (
              <Listing key={listing.itemId} entry={{ listing, game }} now={now} enlarge={enlarge} />
            ))
          ) : (
            <p>No listings available.</p>
          )}
        </div>
      )}
    </details>
  );
}
Listings.propTypes = { game: PropTypes.object.isRequired, enlarge: PropTypes.func };
