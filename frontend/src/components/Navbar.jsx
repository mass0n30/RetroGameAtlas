import { Link, useNavigate } from 'react-router-dom';
import { Search, LogOut, UserRound } from 'lucide-react';
import PropTypes from 'prop-types';
import { freshFilters } from '../helpers';

export default function Navbar({ search, setFilters, session, signOut, signedIn }) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:h-20 sm:gap-6 sm:px-7 lg:px-10">
        <Link to="/home" className="shrink-0 md:hidden">
          <img src="/logo/originallogo.png" alt="RetroGameAtlas home" className="size-9" />
        </Link>
        <form
          role="search"
          className="relative mr-auto min-w-0 flex-1 max-w-xl"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters(freshFilters(e.currentTarget.elements.search.value.trim()));
            navigate('/home/discover');
          }}
        >
          <button
            aria-label="Search"
            className="absolute inset-y-0 left-0 grid w-11 place-items-center text-muted"
          >
            <Search size={18} />
          </button>
          <input
            type="search"
            name="search"
            aria-label="Search games"
            defaultValue={search}
            placeholder="Search…"
            className="pl-11"
          />
        </form>
        {signedIn ? (
          <button className="secondary max-w-[36%]" aria-label="Sign out" onClick={() => signOut()}>
            <span className="hidden truncate sm:block">{session?.user.alias || 'Sign out'}</span>
            <LogOut size={17} />
          </button>
        ) : (
          <Link to="/log-in" className="secondary shrink-0">
            <UserRound size={16} className="hidden sm:block" />
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
Navbar.propTypes = {
  search: PropTypes.string,
  setFilters: PropTypes.func,
  session: PropTypes.object,
  signOut: PropTypes.func,
  signedIn: PropTypes.bool,
};
