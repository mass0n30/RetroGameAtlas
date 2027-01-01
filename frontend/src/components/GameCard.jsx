import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, Star } from 'lucide-react';
import PropTypes from 'prop-types';
import { image, year } from '../helpers';
import Platform from './Platform';

export function GameImage({ src, fallback, alt = '', className = '', eager = false }) {
  const [failed, setFailed] = useState(null);
  const url = failed === src ? fallback : src;
  return (
    <span className={'media ' + className}>
      <Gamepad2 size={36} aria-hidden />
      {url && (
        <img
          key={url}
          src={url}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={(e) => {
            if (url === src && fallback && fallback !== src) setFailed(src);
            else e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}
GameImage.propTypes = {
  src: PropTypes.string,
  fallback: PropTypes.string,
  alt: PropTypes.string,
  className: PropTypes.string,
  eager: PropTypes.bool,
};

export default function GameGrid({ games, shots = false }) {
  return (
    <div className={shots ? 'shot-grid' : 'game-grid'}>
      {games.map((game) => (
        <Link key={game.igdbId} to={'/home/details/' + game.igdbId} className="game-card">
          <span className="relative block">
            <GameImage
              className={shots ? 'aspect-video' : 'aspect-[3/4]'}
              src={shots ? image(game.screenshot) : game.coverUrl}
              fallback={shots ? game.coverUrl : undefined}
            />
            {Number.isFinite(game.rating) && game.rating > 0 && game.rating <= 100 && (
              <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-1 text-xs font-bold text-white tabular-nums backdrop-blur-sm">
                <Star size={13} fill="currentColor" className="text-amber-300" aria-hidden />
                <span className="sr-only">Rating </span>
                {Math.round(game.rating)}
                <span className="sr-only"> out of 100</span>
              </span>
            )}
          </span>
          <span
            className="mt-2 font-bold max-sm:line-clamp-2 max-sm:leading-snug max-sm:[overflow-wrap:anywhere] sm:block sm:truncate"
            title={game.name}
          >
            {game.name}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <Platform name={game.originalPlatform} />
            {game.originalPlatform && year(game) && <span aria-hidden>·</span>}
            {year(game)}
          </span>
        </Link>
      ))}
    </div>
  );
}
GameGrid.propTypes = { games: PropTypes.array.isRequired, shots: PropTypes.bool };
