import { Link } from 'react-router-dom';
import { Gamepad2 } from 'lucide-react';
import PropTypes from 'prop-types';
import { image, year } from '../helpers';

export function GameImage({ src, alt = '', className = '', eager = false }) {
  return <span className={'media ' + className}>
    <Gamepad2 size={36} aria-hidden/>
    {src && <img key={src} src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={e => {e.currentTarget.hidden = true;}}/>}
  </span>;
}
GameImage.propTypes = { src: PropTypes.string, alt: PropTypes.string, className: PropTypes.string, eager: PropTypes.bool };

export default function GameGrid({ games, shots = false }) {
  return <div className={shots ? 'shot-grid' : 'game-grid'}>
    {games.map(game => <Link key={game.igdbId} to={'/home/details/' + game.igdbId} className="game-card">
      <GameImage className={shots ? 'aspect-video' : 'aspect-[3/4]'} src={shots ? image(game.screenshot) : game.coverUrl}/>
      <span className="mt-2 block truncate font-bold" title={game.name}>{game.name}</span>
      <span className="block truncate text-xs text-muted">{[year(game), game.originalPlatform].filter(Boolean).join('  ·  ')}</span>
    </Link>)}
  </div>;
}
GameGrid.propTypes = { games: PropTypes.array.isRequired, shots: PropTypes.bool };
