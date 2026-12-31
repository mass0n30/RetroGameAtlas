import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { guestHistory, recentWith, withFlags, withBookmark } from '../components/library/library';
import { api } from '../api';
import { freshFilters } from '../helpers';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';

// Signal other tabs to reload their authenticated profile without transmitting it.
function notifyLibraryChange() {
  try {
    localStorage.setItem('rga.libraryUpdated', String(Date.now()));
  } catch {
    /* Storage disabled. */
  }
}

export default function Home() {
  const [token, setToken] = useState(() => localStorage.getItem('usertoken'));
  const [revision, setRevision] = useState(0);
  const [session, setSession] = useState(null);
  const [guestRecent, setGuestRecent] = useState(guestHistory);
  const [feedback, setFeedback] = useState(null);
  const [notice, setNotice] = useState('');
  const [filters, setFilters] = useState(freshFilters);
  const [results, setResults] = useState(null);
  const [featured, setFeatured] = useState(null);
  const [categories, setCategories] = useState(null);
  const { pathname } = useLocation();
  const current = useRef(token);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const signOut = useCallback((message = '') => {
    localStorage.removeItem('usertoken');
    current.current = null;
    setToken(null);
    setSession(null);
    setFeedback(null);
    setNotice(message);
  }, []);

  const request = useCallback(
    async (path, options = {}) => {
      try {
        return await api(path, { ...options, token });
      } catch (error) {
        if (error.status === 401 && current.current === token && token)
          signOut('Your session expired. Sign in again to access your collection.');
        throw error;
      }
    },
    [token, signOut],
  );

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    request('/home', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted && current.current === token) setSession(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.status !== 401)
          setNotice('We couldn’t load your account. Refresh the page to try again.');
      });
    return () => controller.abort();
  }, [token, request, revision]);

  useEffect(() => {
    function sync(event) {
      if (event.key === 'rga.libraryUpdated' && current.current) setRevision((n) => n + 1);
      if (event.key === 'rga.recent' || event.key === null) setGuestRecent(guestHistory());
      if (event.key !== 'usertoken' && event.key !== null) return;
      const latest = localStorage.getItem('usertoken');
      if (latest === current.current) return;
      current.current = latest;
      setSession(null);
      setNotice('');
      setToken(latest);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  async function updateLibrary(game, field, value) {
    const flags = await request('/home/details/' + game.igdbId, {
      method: 'PUT',
      body: { field, value },
    });
    if (token !== current.current) return;
    if (flags[field] !== value) throw new Error();
    notifyLibraryChange();
    setSession((prev) => prev && { ...prev, userProfile: withFlags(prev.userProfile, game, flags) });
  }

  async function setBookmark(body) {
    try {
      const result = await request('/home/library', { method: 'PUT', body });
      if (current.current !== token) return;
      const { type, externalId, saved } = body;
      if (result.saved !== saved || result.type !== type || result.externalId !== externalId)
        throw new Error();
      setSession((prev) => prev && { ...prev, userProfile: withBookmark(prev.userProfile, body) });
      notifyLibraryChange();
      setFeedback({ text: saved ? 'Saved to your collection' : 'Bookmark removed' });
    } catch {
      if (current.current === token)
        setFeedback({ error: true, text: 'Couldn’t update this bookmark. Please try again.' });
    }
  }

  const remember = useCallback(
    async (game) => {
      if (!token) {
        const next = recentWith(guestHistory(), game, new Date().toISOString());
        setGuestRecent(next);
        try {
          localStorage.setItem('rga.recent', JSON.stringify(next));
        } catch {
          /* Memory only. */
        }
        return;
      }
      try {
        const { lastViewedAt } = await request('/home/details/' + game.igdbId + '/view', {
          method: 'POST',
        });
        if (current.current !== token || !lastViewedAt) return;
        notifyLibraryChange();
        setSession((prev) => {
          if (!prev) return prev;
          const recentGames = recentWith(prev.userProfile.recentGames, game, lastViewedAt);
          return { ...prev, userProfile: { ...prev.userProfile, recentGames } };
        });
      } catch {
        if (current.current === token)
          setFeedback({ error: true, text: 'Couldn’t update your recent games.' });
      }
    },
    [token, request],
  );

  return (
    <>
      {feedback && (
        <div
          role={feedback.error ? 'alert' : 'status'}
          className="panel fixed inset-x-4 bottom-24 z-50 mx-auto w-fit px-5 py-3 text-sm font-bold shadow-2xl md:bottom-8"
        >
          {feedback.text}
        </div>
      )}
      <Sidebar profile={session?.userProfile} />
      <div className="md:ml-60">
        <Navbar
          key={filters.search}
          search={filters.search}
          setFilters={setFilters}
          session={session}
          signOut={signOut}
          signedIn={!!token}
        />
        <main className="mx-auto max-w-[1600px] space-y-7 px-4 pt-5 pb-28 sm:px-7 md:pb-14 lg:px-10 lg:pt-8">
          {notice && (
            <div className="panel p-4" role="alert">
              {notice}{' '}
              {!token && (
                <Link className="text-blue-300" to="/log-in" state={{ from: pathname }}>
                  Sign in
                </Link>
              )}
            </div>
          )}
          <Outlet
            context={{
              session,
              signedIn: !!token,
              accountLoadFailed: !!token && !!notice,
              request,
              updateLibrary,
              remember,
              guestRecent,
              setBookmark,
              filters,
              setFilters,
              results,
              setResults,
              featured,
              setFeatured,
              categories,
              setCategories,
            }}
          />
        </main>
      </div>
    </>
  );
}
