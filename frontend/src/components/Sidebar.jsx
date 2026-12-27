import { NavLink, Link } from 'react-router-dom';
import { House, Compass, LibraryBig } from 'lucide-react';
import PropTypes from 'prop-types';
import { libraryTabs } from './library/library';
import { readOnly } from '../api';

const links = [
  ['/home', House, 'Dashboard'],
  ['/home/discover', Compass, 'Discover'],
  ['/home/collection', LibraryBig, 'Collection'],
];

export default function Sidebar({ profile }) {
  return (
    <aside className="sidebar">
      <Link className="brand max-md:hidden" to="/home">
        <img src="/logo/originallogo.png" alt="" />
        RetroGameAtlas
      </Link>
      <nav aria-label="Main" className="flex flex-1 md:flex-col md:gap-2">
        {links.map(([to, Icon, label]) => (
          <NavLink end={to === '/home'} to={to} key={to}>
            <Icon size={20} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="hidden space-y-4 border-t border-border pt-5 text-sm md:block">
        {profile ? (
          <>
            <div className="eyebrow">My library</div>
            {libraryTabs(profile).map(({ key, title, icon: Icon, count }) => (
              <Link
                key={key}
                to={'/home/collection?tab=' + key}
                className="flex items-center gap-2 hover:text-blue-300"
              >
                <Icon size={17} className="text-blue-300" aria-hidden />
                {title}
                <span className="ml-auto tabular-nums">{count}</span>
              </Link>
            ))}
          </>
        ) : readOnly ? (
          <p>Read-only catalog. Sign in to view an existing collection.</p>
        ) : (
          <>
            <div className="eyebrow">Your collection</div>
            <p>Save favorites and track the games you’ve beaten.</p>
            <Link className="primary w-full" to="/sign-up">
              Create account
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}
Sidebar.propTypes = { profile: PropTypes.object };
