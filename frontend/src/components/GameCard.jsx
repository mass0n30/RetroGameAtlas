import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2 } from 'lucide-react';
import PropTypes from 'prop-types';
import { image, year } from '../helpers';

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
          <GameImage
            className={shots ? 'aspect-video' : 'aspect-[3/4]'}
            src={shots ? image(game.screenshot) : game.coverUrl}
          />
          <span
            className="mt-2 font-bold max-sm:line-clamp-2 max-sm:leading-snug max-sm:[overflow-wrap:anywhere] sm:block sm:truncate"
            title={game.name}
          >
            {game.name}
          </span>
          <span className="block truncate text-xs text-muted">
            {[year(game), game.originalPlatform].filter(Boolean).join('  ·  ')}
          </span>
        </Link>
      ))}
    </div>
  );
}
GameGrid.propTypes = { games: PropTypes.array.isRequired, shots: PropTypes.bool };
