import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { api } from '../../api';
import GameGrid from '../GameCard';
import Video from './Youtube';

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
      <div className="grid items-start gap-5 lg:grid-cols-2 empty:hidden">
        {videos.length > 0 && (
          <section className="panel space-y-4 p-4">
            <h2>Video archive</h2>
            <select
              className="max-w-full"
              aria-label="Game video"
              value={clip}
              onChange={(e) => setClip(Number(e.target.value))}
            >
              {videos.map((v, i) => (
                <option key={v.id} value={i}>
                  {v.name}
                </option>
              ))}
            </select>
            <Video key={clip} id={videos[clip].video_id} title={videos[clip].name} />
          </section>
        )}
        <ExtraPanel title="Speedrun records" path={'/home/details/data/' + id + '?section=runs'}>
          {({ runs }) => (runs.length ? <Speedruns runs={runs} /> : <p>No records available.</p>)}
        </ExtraPanel>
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
      </div>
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
      {data === false ? <p>Temporarily unavailable.</p> : data ? children(data) : <p>Loading…</p>}
    </details>
  );
}
ExtraPanel.propTypes = { title: PropTypes.string, path: PropTypes.string, children: PropTypes.func };

function Speedruns({ runs }) {
  const [category, setCategory] = useState(runs[0].id);
  return (
    <>
      <select
        className="max-w-full"
        aria-label="Run category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      >
        {runs.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <Records key={category} category={category} />
    </>
  );
}
Speedruns.propTypes = { runs: PropTypes.array };

function Records({ category }) {
  const [rank, setRank] = useState(0);
  const data = useMedia('/home/details/data/runs/' + encodeURIComponent(category));
  const run = data?.records?.[rank];
  if (data === null) return <p>Loading records…</p>;
  if (!run) return <p>No record available.</p>;
  return (
    <>
      <div className="flex gap-2">
        {data.records.map((r, i) => (
          <button
            key={r.runId}
            className="secondary"
            aria-pressed={rank === i}
            onClick={() => setRank(i)}
          >
            #{i + 1}
          </button>
        ))}
      </div>
      <p>
        {run.username} · {run.timeConverted}
      </p>
      <Video key={run.runId} url={run.videoLink} title="Speedrun replay" />
      {/^https:\/\//.test(run.runLink) && (
        <a className="text-blue-300" href={run.runLink} target="_blank" rel="noreferrer">
          View run ↗
        </a>
      )}
    </>
  );
}
Records.propTypes = { category: PropTypes.string };
