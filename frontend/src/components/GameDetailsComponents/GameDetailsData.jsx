import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { api } from '../../api';
import GameGrid from '../GameCard';
import Video from './Youtube';

export default function GameDetailsData({ id, enlarge }) {
  const [data, setData] = useState(null);
  const [clip, setClip] = useState(0);
  const [category, setCategory] = useState(0);
  const [rank, setRank] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api('/home/details/data/' + id, { signal: controller.signal }).then(setData).catch(() => {
      if (!controller.signal.aborted) setData(false);
    });
    return () => controller.abort();
  }, [id]);
  if (data === null) return <p role="status">Loading related media…</p>;
  if (!data) return <p>Extra media is unavailable right now.</p>;
  const { related, runs, artwork, listings } = data;
  const videos = related.gameVideos || [];
  const run = runs[category]?.top3Runs[rank];
  return <>
    {artwork.length > 0 && <section><h2>Artwork</h2>
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {artwork.map((url, i) => <button key={url} className="shrink-0" onClick={() => enlarge(url)}>
          <img className="h-40 rounded-lg" loading="lazy" src={url} alt={'Enlarge artwork ' + (i + 1)}/>
        </button>)}
      </div>
    </section>}
    <div className="grid items-start gap-5 lg:grid-cols-2 empty:hidden">
      {videos.length > 0 && <section className="panel space-y-4 p-4">
        <h2>Video archive</h2>
        <select className="max-w-full" aria-label="Game video" value={clip} onChange={e => setClip(Number(e.target.value))}>
          {videos.map((v, i) => <option key={v.id} value={i}>{v.name}</option>)}
        </select>
        <Video key={clip} id={videos[clip].video_id} title={videos[clip].name}/>
      </section>}
      {runs.length > 0 && <details className="panel space-y-4 p-4">
        <summary className="cursor-pointer font-bold">Speedrun records</summary>
        <select className="max-w-full" aria-label="Run category" value={category} onChange={e => { setCategory(Number(e.target.value)); setRank(0); }}>
          {runs.map((r, i) => <option key={r.categoryId} value={i}>{r.categoryName}</option>)}
        </select>
        <div className="flex gap-2">{runs[category].top3Runs.map((r, i) => r &&
          <button key={i} className="secondary" aria-pressed={rank === i} onClick={() => setRank(i)}>#{i+1}</button>)}</div>
        {run ? <><p>{run.username || 'Unknown runner'} · {run.timeConverted}</p>
          <Video key={run.runId} url={run.videoLink} title={runs[category].categoryName}/>
          {/^https:\/\//.test(run.runLink) && <a className="text-blue-300" href={run.runLink} target="_blank" rel="noreferrer">View run ↗</a>}</> : <p>No record available.</p>}
      </details>}
    </div>
    {listings.length > 0 && <details className="panel space-y-4 p-5">
      <summary className="cursor-pointer font-bold">Find a physical copy on eBay</summary>
      {listings.filter(p => /^https:\/\//.test(p.itemWebUrl)).map(p => <div key={p.itemId} className="flex items-center gap-4">
        {p.image && <button className="shrink-0" onClick={() => enlarge(p.image.imageUrl)}><img src={p.image.imageUrl} alt="Enlarge listing" className="size-16 rounded-lg object-cover"/></button>}
        <a className="text-sm text-blue-200" href={p.itemWebUrl} target="_blank" rel="noreferrer">{p.title} ↗
          <p>{p.price?.value} {p.price?.currency} · {p.condition} · {p.seller?.username} {p.seller?.feedbackPercentage}%</p>
        </a>
      </div>)}
    </details>}
    {[['In this series', related.franchiseGames], ['You may also like', related.similarGames]].map(([title, games]) =>
      games?.length ? <section key={title} className="space-y-4"><h2>{title}</h2><GameGrid games={games}/></section> : null)}
  </>;
}
GameDetailsData.propTypes = { id: PropTypes.number, enlarge: PropTypes.func };
