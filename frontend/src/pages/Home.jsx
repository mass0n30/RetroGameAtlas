import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api';
import { freshFilters } from '../helpers';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';

export default function Home() {
  const [token, setToken] = useState(() => localStorage.getItem('usertoken'));
  const [session, setSession] = useState(null);
  const [notice, setNotice] = useState('');
  const [filters, setFilters] = useState(freshFilters);
  const [results, setResults] = useState(null);
  const [featured, setFeatured] = useState(null);
  const [categories, setCategories] = useState(null);
  const { pathname } = useLocation();
  const current = useRef(token);

  const signOut = useCallback((message = '') => {
    localStorage.removeItem('usertoken');
    current.current = null;
    setToken(null);
    setSession(null);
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
  }, [token, request]);

  useEffect(() => {
    function sync(event) {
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

  function updateLibrary(game, flags) {
    if (token !== current.current) return;
    setSession((previous) => {
      if (!previous) return previous;
      const profile = { ...previous.userProfile };
      for (const [field, list] of [
        ['isSaved', 'savedGames'],
        ['isCompleted', 'completedGames'],
      ]) {
        const rest = profile[list].filter((g) => g.igdbId !== game.igdbId);
        profile[list] = flags[field] ? [game, ...rest] : rest;
      }
      return { ...previous, userProfile: profile };
    });
  }

  const remember = useCallback((game) => {
    setSession((prev) => {
      if (!prev) return prev;
      const recent = prev.userProfile.recentGames.filter((g) => g.igdbId !== game.igdbId);
      return {
        ...prev,
        userProfile: { ...prev.userProfile, recentGames: [game, ...recent].slice(0, 12) },
      };
    });
  }, []);

  return (
    <>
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
