import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Timer } from 'lucide-react';
import PropTypes from 'prop-types';
import { detailsRead } from './detailsRead';
import LoadError from '../LoadError';
import { replaySource } from './videoSource';
import useMediaSection from './useMediaSection';
import Video from './Youtube';
import Bookmark from '../library/Bookmark';
import { RUN } from '../library/library';

export default function Speedruns({ id }) {
  const { active, details } = useMediaSection();
  const [categories, setCategories] = useState(null);
  const [category, setCategory] = useState('');
  const [records, setRecords] = useState(null);
  const [rank, setRank] = useState(0);
  const [error, setError] = useState(false);
  const boards = useRef(new Map());

  useEffect(() => {
    if (!active || records || error) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const path = '/home/details/data/';
      if (!categories) {
        const { runs } = await detailsRead(path + id + '?section=runs', signal);
        if (!signal.aborted) setCategories(runs);
        return;
      }

      // Only search other categories on first open. An explicit choice always wins.
      let fallback;
      for (const item of categories) {
        const categoryId = String(item.id);
        if (category && category !== categoryId) continue;
        // Resume after a failed category instead of spending the next quota on the same boards.
        let result = boards.current.get(categoryId);
        try {
          if (!result) {
            result = await detailsRead(path + 'runs/' + encodeURIComponent(categoryId), signal);
            if (signal.aborted) return;
            boards.current.set(categoryId, result);
          }
        } catch (error) {
          // Keep the leaderboard already found if a later category is unavailable.
          if (signal.aborted || !fallback) throw error;
          break;
        }
        const { records } = result;
        const index = records.findIndex((run) => replaySource(run.videoLink));
        if (index !== -1 || category) {
          setCategory(categoryId);
          setRank(Math.max(0, index));
          setRecords(records);
          return;
        }
        if (records.length && !fallback) fallback = { categoryId, records };
      }
      setCategory(fallback?.categoryId ?? String(categories[0]?.id ?? ''));
      setRecords(fallback?.records ?? []);
    }
    load().catch((error) => {
      if (!signal.aborted) setError(error);
    });
    return () => controller.abort();
  }, [active, id, category, categories, records, error]);

  const run = records?.[rank];
  return (
    <details className="group/runs border-t border-border" {...details}>
      <summary className="flex list-none items-center justify-between gap-3 pt-6 hover:text-blue-300 [&::-webkit-details-marker]:hidden">
        <h2 className="flex items-center gap-3">
          <Timer className="text-blue-300" size={22} aria-hidden /> Speedrun records
        </h2>
        <ChevronDown className="transition-transform group-open/runs:rotate-180" size={20} aria-hidden />
      </summary>
      {details.open && (
        <div className="mt-5 grid items-start gap-5 min-[800px]:grid-cols-[1.55fr_1fr] min-[800px]:gap-8">
          {!records && !error && (
            <div className="skeleton aspect-video rounded-xl bg-surface" aria-hidden />
          )}
          {run && (
            <Video
              key={run.runId}
              source={replaySource(run.videoLink)}
              title={'Speedrun replay by ' + run.username}
            />
          )}
          <div className="min-w-0 space-y-4">
            {categories?.length > 0 && (
              <label className="flex items-center gap-4 border-b border-border pb-3">
                <span className="shrink-0 text-muted">Category</span>
                <select
                  className="min-h-10 flex-1 border-0 bg-transparent p-0 text-right font-bold text-blue-300"
                  aria-label="Run category"
                  value={category || categories[0].id}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    setRank(0);
                    setRecords(null);
                    setError(false);
                  }}
                >
                  {categories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {error ? (
              <LoadError
                message="We couldn’t load these records."
                retryAt={error.retryAt}
                onRetry={() => setError(false)}
              />
            ) : !records ? (
              <p role="status">Loading records…</p>
            ) : !run ? (
              <p>No records available.</p>
            ) : (
              <>
                <ol aria-label="Speedrun leaderboard" className="divide-y divide-border">
                  {records.map((record, i) => (
                    <li key={record.runId}>
                      <button
                        className="flex w-full items-center gap-3 py-3 text-left text-sm text-muted hover:text-white aria-pressed:font-bold aria-pressed:text-blue-300"
                        aria-pressed={rank === i}
                        onClick={() => setRank(i)}
                      >
                        <span>#{i + 1}</span>
                        <span className="min-w-0 truncate">{record.username}</span>
                        <span className="ml-auto tabular-nums">{record.timeConverted}</span>
                      </button>
                    </li>
                  ))}
                </ol>
                <div className="flex items-center justify-between">
                  {/^https:\/\//.test(run.runLink) && (
                    <a
                      className="inline-flex items-center gap-1 text-sm font-bold text-blue-300 hover:underline"
                      href={run.runLink}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View run <ArrowUpRight size={16} aria-hidden />
                    </a>
                  )}
                  {run.runId && <Bookmark type={RUN} externalId={run.runId} igdbId={id} />}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </details>
  );
}
Speedruns.propTypes = { id: PropTypes.number.isRequired };
