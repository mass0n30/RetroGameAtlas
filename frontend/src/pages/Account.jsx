import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { api } from '../api';

export default function Account({ signup = false }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const from = state?.from?.startsWith('/home/') ? state.from : '/home';

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api(signup ? '/sign-up' : '/', { method: 'POST', body });
      if (signup) {
        navigate('/log-in', { replace: true, state: { created: true, from } });
      } else {
        if (!result.token) throw new Error('Unable to sign in');
        localStorage.setItem('usertoken', result.token);
        navigate(from, { replace: true });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-content-center p-5">
      <form
        key={String(signup)}
        className="panel grid w-[min(26rem,88vw)] gap-4 p-6 sm:p-8"
        onSubmit={submit}
      >
        <Link className="brand" to="/home">
          <img src="/logo/originallogo.png" alt="" />
          RetroGameAtlas
        </Link>
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        {state?.created && <p role="status">Account created. Sign in to start your collection.</p>}
        {signup && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label>
                First name
                <input autoComplete="given-name" name="firstname" required maxLength="24" />
              </label>
              <label>
                Last name
                <input autoComplete="family-name" name="lastname" required maxLength="24" />
              </label>
            </div>
            <label>
              Username
              <input autoComplete="nickname" name="alias" required maxLength="24" />
            </label>
          </>
        )}
        <label>
          Email
          <input type="email" name="username" required autoComplete="username" />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 10 : undefined}
            required
          />
        </label>
        {signup && (
          <>
            <p className="text-sm">
              Use 10 or more characters with uppercase, lowercase, a number and a symbol.
            </p>
            <label>
              Confirm password
              <input name="passwordconfirm" type="password" autoComplete="new-password" required />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
        </button>
        <Link
          className="text-center text-blue-300"
          onClick={() => setError('')}
          to={signup ? '/log-in' : '/sign-up'}
          state={{ from }}
        >
          {signup ? 'Already registered? Sign in' : 'Create a free account'}
        </Link>
        <Link className="text-center text-sm text-muted" to={from}>
          Continue as guest
        </Link>
      </form>
    </main>
  );
}
Account.propTypes = { signup: PropTypes.bool };
