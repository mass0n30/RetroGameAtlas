import { ArrowUpRight, ShoppingBag } from 'lucide-react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Platform from '../Platform';
import Bookmark from './Bookmark';
import { EBAY, relativeTime } from './library';

const day = 86400000;
function money(price) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: price.currency }).format(
    price.value,
  );
}

function indicator(item, now) {
  if (item.change) {
    return item.change.direction === 'down'
      ? ['Price drop', 'text-emerald-300 bg-emerald-400/10']
      : ['Price increase', 'text-amber-200 bg-amber-400/10'];
  }
  if (item.end && item.end - now <= day) return ['Ending soon', 'text-amber-200 bg-amber-400/10'];
  if (item.start && item.start <= now && now - item.start <= day)
    return ['New listing', 'text-blue-300 bg-blue-400/10'];
  return ['Available', 'text-emerald-300 bg-emerald-400/10'];
}

export default function Listing({ entry, now, compact = false, enlarge }) {
  const { game, listing, externalId } = entry;
  const ended = listing?.status === 'ended' || (listing?.end && listing.end <= now);
  const item = !ended && listing && now - listing.checkedAt < day / 4 ? listing : null;
  const [badge, colors] = item
    ? indicator(item, now)
    : [ended ? 'No longer available' : 'Status unavailable', 'text-muted bg-white/5'];
  const title = item?.title || game.name;
  const platform = item ? item.platform : game.originalPlatform;
  const detail = item ? item.condition : externalId?.split('|')[1] && '#' + externalId.split('|')[1];
  const image = item ? item.imageUrl : game.coverUrl;
  const thumb = (
    <span
      className={
        'relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-elevated text-muted ' +
        (compact ? 'size-14' : 'size-16 sm:size-20')
      }
    >
      <ShoppingBag size={18} aria-hidden />
      {image && (
        <img
          key={image}
          loading="lazy"
          className="absolute size-full bg-surface-elevated object-contain"
          src={image}
          alt=""
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
  const price = item?.price && (
    <span className="shrink-0 font-bold tabular-nums">{money(item.price)}</span>
  );
  const status = (
    <span
      className={'inline-flex w-fit rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-bold ' + colors}
    >
      {badge}
    </span>
  );
  const content = (
    <>
      <span className="line-clamp-2 font-bold leading-5 [overflow-wrap:anywhere]" title={title}>
        {title}
      </span>
      <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
        <Platform name={platform} />
        {platform && detail && ' · '}
        {detail}
      </span>
    </>
  );
  const url = item?.itemWebUrl;
  if (compact) {
    const row = (
      <>
        {thumb}
        <span className="min-w-0 flex-1 space-y-1">
          {content}
          <span className="flex flex-wrap items-center justify-between gap-1">
            {status}
            {price}
          </span>
        </span>
      </>
    );
    const style = 'flex items-center gap-3 py-3 text-sm transition-colors hover:text-blue-300';
    return url ? (
      <a href={url} className={style} target="_blank" rel="noreferrer">
        {row}
      </a>
    ) : (
      <Link className={style} to={'/home/details/' + game.igdbId}>
        {row}
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 py-5 text-sm sm:gap-5">
      {enlarge && item?.imageUrl ? (
        <button onClick={() => enlarge(item.imageUrl)} aria-label="Enlarge listing">
          {thumb}
        </button>
      ) : (
        thumb
      )}
      <div className="min-w-0 flex-1 space-y-1.5">
        {content}
        <div className="flex flex-wrap items-center gap-2">
          {price && <span>Asking {price}</span>}
          {status}
          {item?.change && (
            <span className="text-xs text-muted">
              Previously {money({ ...item.price, value: item.change.previous })} (
              {relativeTime(item.change.observedAt, now).toLowerCase()})
            </span>
          )}
        </div>
        {item && (
          <p className="text-xs">
            Checked {relativeTime(item.checkedAt, now).toLowerCase()}
            {item.seller && ' · ' + item.seller}
            {item.feedback && ' · ' + item.feedback + '%'}
          </p>
        )}
        {url && (
          <a
            className="inline-flex items-center gap-1 font-bold text-blue-300 hover:underline"
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            View on eBay <ArrowUpRight size={15} aria-hidden />
          </a>
        )}
      </div>
      <Bookmark type={EBAY} externalId={externalId || listing?.itemId} igdbId={game.igdbId} />
    </div>
  );
}
Listing.propTypes = {
  entry: PropTypes.object.isRequired,
  now: PropTypes.number.isRequired,
  compact: PropTypes.bool,
  enlarge: PropTypes.func,
};
