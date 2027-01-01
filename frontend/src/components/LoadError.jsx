import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';

export default function LoadError({ message, onRetry, retryAt }) {
  const [now, setNow] = useState(Date.now);
  const seconds = Math.ceil((retryAt - now) / 1000);
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  return (
    <div className="space-y-3">
      <p role="alert">{message}</p>
      <button className="secondary" disabled={waiting} onClick={onRetry}>
        {waiting
          ? 'Try again in ' + (seconds > 60 ? Math.ceil(seconds / 60) + ' min' : seconds + 's')
          : 'Try again'}
      </button>
    </div>
  );
}
LoadError.propTypes = {
  message: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
  retryAt: PropTypes.number,
};
