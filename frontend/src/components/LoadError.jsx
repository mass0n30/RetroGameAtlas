import PropTypes from 'prop-types';

export default function LoadError({ message, onRetry }) {
  return (
    <div className="space-y-3">
      <p role="alert">{message}</p>
      <button className="secondary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
LoadError.propTypes = { message: PropTypes.string.isRequired, onRetry: PropTypes.func.isRequired };
