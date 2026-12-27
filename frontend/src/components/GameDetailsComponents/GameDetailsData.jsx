import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { api } from '../../api';
import GameGrid from '../GameCard';
import { Film, Play } from 'lucide-react';
import Video from './Youtube';
import { youtubeSource } from './videoSource';
import Speedruns from './Speedruns';

export default function GameDetailsData({ id, enlarge }) {
  const data = useMedia('/home/details/data/' + id);
  const [clip, setClip] = useState(0);
  const { related = {}, artwork = [] } = data || {};
  const videos = related.gameVideos || [];

  return (
    <>
      {data === null && <p role="status">Loading related media…</p>}
      {data === false && <p>Extra media is unavailable right now.</p>}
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
                <li key={video.id}>
                  <button
                    className="flex w-full items-center gap-4 py-4 text-left font-bold text-muted hover:text-white aria-pressed:text-blue-300"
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
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
      <Speedruns id={id} />
      <ExtraPanel
        title="Find a physical copy on eBay"
        path={'/home/details/data/' + id + '?section=listings'}
      >
        {({ listings }) =>
          listings.length ? (
            <>
              {listings
                .filter((p) => /^https:\/\//.test(p.itemWebUrl))
                .map((p) => (
                  <div key={p.itemId} className="flex items-center gap-4">
                    {p.image && (
                      <button className="shrink-0" onClick={() => enlarge(p.image.imageUrl)}>
                        <img
                          src={p.image.imageUrl}
                          alt="Enlarge listing"
                          className="size-16 rounded-lg object-cover"
                        />
                      </button>
                    )}
                    <a
                      className="text-sm text-blue-200"
                      href={p.itemWebUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {p.title} ↗
                      <p>
                        {p.price?.value} {p.price?.currency} · {p.condition} · {p.seller?.username}{' '}
                        {p.seller?.feedbackPercentage}%
                      </p>
                    </a>
                  </div>
                ))}
            </>
          ) : (
            <p>No listings available.</p>
          )
        }
      </ExtraPanel>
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
GameDetailsData.propTypes = { id: PropTypes.number, enlarge: PropTypes.func };

function useMedia(path) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult(false);
      });
    return () => controller.abort();
  }, [path]);
  return result;
}

function ExtraPanel({ title, path, children }) {
  const [opened, setOpened] = useState(false);
  const data = useMedia(opened ? path : null);
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) setOpened(true);
      }}
      className="panel min-w-0 space-y-4 p-5"
    >
      <summary className="cursor-pointer font-bold">{title}</summary>
      {data === false ? (
        <p>We couldn’t load this section. Please try again later.</p>
      ) : data ? (
        children(data)
      ) : (
        <p>Loading…</p>
      )}
    </details>
  );
}
ExtraPanel.propTypes = { title: PropTypes.string, path: PropTypes.string, children: PropTypes.func };
