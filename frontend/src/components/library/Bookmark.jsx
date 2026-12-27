import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Heart } from 'lucide-react';
import PropTypes from 'prop-types';
import { EBAY } from './library';

export default function Bookmark({ type, externalId, igdbId }) {
  const library = useOutletContext();
  const [busy, setBusy] = useState(false);
  if (!library || !externalId) return null;
  const { signedIn, session, setBookmark, locked } = library;
  const label = type === EBAY ? 'listing' : 'speedrun';
  const saved = !!session?.userProfile.bookmarks?.some(
    (b) => b.type === type && b.externalId === externalId,
  );
  const action = (saved ? 'Remove ' : 'Save ') + label;
  const style =
    'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-white aria-pressed:bg-blue-500/15 aria-pressed:text-blue-300';
  if (!signedIn)
    return (
      <Link
        to="/log-in"
        state={{ from: '/home/details/' + igdbId }}
        className={style}
        aria-label={'Sign in to save ' + label}
        title={'Sign in to save ' + label}
      >
        <Heart size={20} />
      </Link>
    );
  return (
    <button
      className={style}
      disabled={busy || locked || !session}
      aria-label={action}
      title={locked ? 'Read-only library' : action}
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
      <Heart size={20} fill={saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
Bookmark.propTypes = { type: PropTypes.string, externalId: PropTypes.string, igdbId: PropTypes.number };
