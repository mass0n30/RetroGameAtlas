import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Gamepad2, LockKeyhole, Mail } from 'lucide-react';
import PropTypes from 'prop-types';
import { api, readOnly } from '../api';

const passwordHint =
  'Use at least 10 characters with uppercase and lowercase letters, a number and a symbol.';
const signupUnavailable =
  'Sign-up is currently unavailable. You can still sign in or browse as a guest.';

function accountError({ status, field }, signup) {
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (status === 400 && field === 'username') return 'Enter a valid email address.';
  if (!signup) {
    if (status === 401 && readOnly)
      return 'Incorrect email or password. Use an account from this development database. Your live account may be separate.';
    if (status === 401) return 'Incorrect email or password. Please try again.';
    return 'Failed to sign in. Please try again.';
  }

  if (status === 403) return signupUnavailable;
  if (status === 409) return 'This email is already registered. Try signing in instead.';
  if (status === 400) {
    if (field === 'passwordconfirm')
      return 'Passwords don’t match. Please enter the same password twice.';
    if (field === 'password') return passwordHint;
    if (['firstname', 'lastname', 'alias'].includes(field))
      return 'Enter a first name, last name and username, each up to 24 characters.';
    return 'Check your account details and try again.';
  }
  return 'Failed to create your account. Please try again.';
}

export default function Account({ signup = false }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const from = state?.from?.startsWith('/home/') ? state.from : '/home';
  const unavailable = signup && readOnly;

  async function submit(event) {
    event.preventDefault();
    if (busy || unavailable) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    if (signup && body.password !== body.passwordconfirm) {
      setError('Passwords don’t match. Please enter the same password twice.');
      return;
    }
    if (signup && new TextEncoder().encode(body.password).length > 72) {
      setError('That password is too long. Try a shorter one.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await api(signup ? '/sign-up' : '/', { method: 'POST', body });
      if (signup) {
        navigate('/log-in', { replace: true, state: { created: true, from } });
      } else {
        if (typeof result.token !== 'string' || !result.token.trim()) throw new Error();
        localStorage.setItem('usertoken', result.token);
        navigate(from, { replace: true });
      }
    } catch (error) {
      setError(accountError(error, signup));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4 sm:p-8">
      <div className="panel grid w-full max-w-[32rem] overflow-hidden shadow-2xl min-[900px]:max-w-5xl min-[900px]:grid-cols-2">
        <div className="relative h-36 sm:h-56 min-[900px]:h-auto min-[900px]:min-h-[36rem]">
          <img
            className="absolute inset-0 size-full object-cover object-[50%_44%]"
            src="/valley.webp"
            alt="A pixel art traveler looks across a valley toward a castle at sunset."
          />
        </div>
        <form
          className={`grid min-w-0 content-center px-5 py-6 sm:px-10 lg:px-14 ${signup ? 'gap-3' : 'gap-5'}`}
          onSubmit={submit}
        >
          <Link className="brand -ml-2 w-fit gap-0 text-xl" to="/home">
            <img className="size-12" src="/logo/originallogo.png" alt="" />
            RetroGameAtlas
          </Link>
          <div className="space-y-2">
            <h1 className="sm:text-[2.1rem]">{signup ? 'Create your account' : 'Welcome back'}</h1>
            <p className="text-sm">
              {signup ? 'Already have an account?' : 'New to RetroGameAtlas?'}{' '}
              <Link
                className="font-bold text-blue-300 hover:underline"
                to={signup ? '/log-in' : '/sign-up'}
                state={{ from }}
              >
                {signup ? 'Sign in' : 'Sign up'}
              </Link>
            </p>
          </div>
          {state?.created && !error && (
            <p role="status" className="text-sm text-emerald-300">
              Account created. Sign in to start your collection.
            </p>
          )}
          {unavailable && (
            <p role="status" className="text-sm text-blue-200">
              {signupUnavailable}
            </p>
          )}
          <fieldset
            disabled={unavailable}
            className={signup ? 'grid min-w-0 gap-3' : 'grid min-w-0 gap-4'}
          >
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
              <span className="relative">
                <Mail
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                  size={18}
                  aria-hidden
                />
                <input
                  className="pl-10"
                  type="email"
                  name="username"
                  required
                  autoComplete="username"
                  maxLength="254"
                  placeholder="you@example.com"
                />
              </span>
            </label>
            <div className="space-y-1">
              <label htmlFor="password">Password</label>
              <div className="relative">
                <LockKeyhole
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                  size={18}
                  aria-hidden
                />
                <input
                  id="password"
                  className="px-10"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder={signup ? 'Create a password' : 'Enter your password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  aria-describedby={signup ? 'password-hint' : undefined}
                  minLength={signup ? 10 : undefined}
                  required
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {signup && (
                <p id="password-hint" className="text-sm">
                  {passwordHint}
                </p>
              )}
            </div>
            {signup && (
              <label>
                Confirm password
                <input name="passwordconfirm" type="password" autoComplete="new-password" required />
              </label>
            )}
            {error && (
              <p role="alert" className="text-sm">
                {error}
              </p>
            )}
            <button className="primary mt-1 min-h-12 text-base" disabled={busy || unavailable}>
              {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
              <ArrowRight size={18} aria-hidden />
            </button>
          </fieldset>
          <Link
            className="flex items-center justify-center gap-2 border-t border-border pt-5 text-sm font-semibold text-muted hover:text-white"
            to={from}
          >
            <Gamepad2 size={19} aria-hidden />
            Continue as guest
          </Link>
        </form>
      </div>
    </main>
  );
}
Account.propTypes = { signup: PropTypes.bool };
