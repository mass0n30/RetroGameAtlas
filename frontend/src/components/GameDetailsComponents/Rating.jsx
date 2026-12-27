import { useState } from 'react';
import PropTypes from 'prop-types';

// The catalog also uses C for the retired Early Childhood rating.
const ratings = {
  EC: ['Crating.png', 'Early Childhood'],
  E: ['Erating.png', 'Everyone'],
  'E10+': ['E10rating.png', 'Everyone 10+'],
  T: ['Trating.png', 'Teen'],
  M: ['Mrating.png', 'Mature 17+'],
  AO: ['AOrating.svg', 'Adults Only 18+'],
  RP: ['RPrating.svg', 'Rating Pending'],
};

export default function Rating({ rating }) {
  const [failed, setFailed] = useState(null);
  const code = typeof rating === 'string' ? rating.trim().toUpperCase() : '';
  const entry = ratings[code === 'C' ? 'EC' : code];
  if (!entry) return <span className="max-w-24 text-xs text-muted">ESRB rating unavailable</span>;

  const [file, label] = entry;
  if (failed === file) return <span>ESRB {label}</span>;
  return (
    <img
      className="h-14 w-auto shrink-0"
      src={'/ratings/' + file}
      alt={'ESRB ' + label}
      title={'ESRB ' + label}
      onError={() => setFailed(file)}
    />
  );
}
Rating.propTypes = { rating: PropTypes.string };
