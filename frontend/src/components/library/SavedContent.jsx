import { useState } from 'react';
import { Play, X } from 'lucide-react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { replaySource, youtubeSource } from '../GameDetailsComponents/videoSource';
import Video from '../GameDetailsComponents/Youtube';
import { GameImage } from '../GameCard';
import LoadError from '../LoadError';
import Bookmark from './Bookmark';
import Listing from './Listing';
import { useItems, useMinute } from './useItems';
import { EBAY, VIDEO } from './library';

function SavedVideo({ entry, playing, toggle, type }) {
  const { game, run, externalId } = entry;
  const archive = type === VIDEO;
  const source = archive ? youtubeSource(externalId) : replaySource(run?.videoLink);
  const title = archive ? entry.title || 'Archive video' : 'Speedrun';
  const Icon = playing ? X : Play;
  return (
    <article className="space-y-4 py-5">
      <div className="flex items-center gap-3 sm:gap-5">
        <Link
          className={archive ? 'w-24 shrink-0 sm:w-40' : 'w-16 shrink-0 sm:w-20'}
          to={'/home/details/' + game.igdbId}
          aria-label={game.name}
        >
          {archive && source ? (
            <GameImage
              src={'https://i.ytimg.com/vi/' + source.youtube + '/hqdefault.jpg'}
              fallback={game.coverUrl}
              className="aspect-video"
            />
          ) : (
            <GameImage src={game.coverUrl} className="aspect-[3/4]" />
          )}
        </Link>
        <div className="min-w-0 flex-1 space-y-1 text-sm [overflow-wrap:anywhere]">
          <Link to={'/home/details/' + game.igdbId} className="text-base font-bold hover:text-blue-300">
            {game.name}
          </Link>
          {archive && <p>{title}</p>}
          {run && <p>{[run.username, run.category, run.timeConverted].filter(Boolean).join(' · ')}</p>}
          {source ? (
            <button
              className="inline-flex items-center gap-1 py-1 font-bold text-blue-300"
              aria-expanded={playing}
              onClick={toggle}
            >
              <Icon size={16} aria-hidden />
              {playing ? 'Close video' : 'Play video'}
            </button>
          ) : (
            <p>Video unavailable</p>
          )}
        </div>
        <Bookmark type={type} externalId={externalId} igdbId={game.igdbId} />
      </div>
      {playing && (
        <div className="max-w-3xl">
          <Video opened title={game.name + ' · ' + title} source={source} />
        </div>
      )}
    </article>
  );
}
SavedVideo.propTypes = {
  type: PropTypes.string,
  entry: PropTypes.object,
  playing: PropTypes.bool,
  toggle: PropTypes.func,
};

const size = 8;
export default function SavedContent({ type, count }) {
  const [page, setPage] = useState(0);
  const [active, setActive] = useState(null);
  const pages = Math.ceil(count / size);
  const current = Math.min(page, pages - 1);
  const { items, error, retry } = useItems(
    '/home/library/' + type + '?limit=' + size + '&offset=' + current * size,
    type === EBAY,
    count,
  );
  const now = useMinute();
  if (error) return <LoadError message="We couldn’t load your bookmarks." onRetry={retry} />;
  if (!items) return <p role="status">Loading bookmarks…</p>;
  return (
    <div className="max-w-5xl">
      {items.some((item) => item.unavailable) && (
        <p className="text-sm">
          Some details are temporarily unavailable.{' '}
          <button className="font-bold text-blue-300" onClick={retry}>
            Try again
          </button>
        </p>
      )}
      <div className="divide-y divide-white/10">
        {items.map((entry) =>
          type === EBAY ? (
            <Listing key={entry.externalId} entry={entry} now={now} />
          ) : (
            <SavedVideo
              type={type}
              key={entry.externalId}
              entry={entry}
              playing={active === entry.externalId}
              toggle={() => setActive(active === entry.externalId ? null : entry.externalId)}
            />
          ),
        )}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <button className="secondary" disabled={!current} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          {current + 1} / {pages}
          <button
            className="secondary"
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
SavedContent.propTypes = { type: PropTypes.string, count: PropTypes.number };
