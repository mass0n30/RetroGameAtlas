import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Bookmark as BookmarkIcon, Heart } from 'lucide-react';
import PropTypes from 'prop-types';
import { EBAY, VIDEO } from './library';

export default function Bookmark({ type, externalId, igdbId }) {
  const library = useOutletContext();
  const [busy, setBusy] = useState(false);
  if (!library || !externalId) return null;
  const { signedIn, session, setBookmark } = library;
  const label = type === EBAY ? 'listing' : type === VIDEO ? 'video' : 'speedrun';
  const saved = !!session?.userProfile.bookmarks?.some(
    (b) => b.type === type && b.externalId === externalId,
  );
  const Icon = type === EBAY ? Heart : BookmarkIcon;
  const action = (saved ? 'Remove ' : 'Save ') + label;
  const style =
    'bookmark inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-white aria-pressed:bg-blue-500/15 aria-pressed:text-blue-300';
  if (!signedIn)
    return (
      <Link
        to="/log-in"
        state={{ from: '/home/details/' + igdbId }}
        className={style}
        aria-label={'Sign in to save ' + label}
        title={'Sign in to save ' + label}
      >
        <Icon size={20} aria-hidden />
      </Link>
    );
  return (
    <button
      className={style}
      disabled={busy || !session}
      aria-label={action}
      title={action}
      aria-pressed={saved}
      onClick={async () => {
        setBusy(true);
        try {
          await setBookmark({ type, externalId, igdbId, saved: !saved });
        } finally {
          setBusy(false);
        }
      }}
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}
Bookmark.propTypes = {
  type: PropTypes.string,
  externalId: PropTypes.string,
  igdbId: PropTypes.number,
};
