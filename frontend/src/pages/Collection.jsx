import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import GameGrid from '../components/GameCard';
import { libraryTabs } from '../components/library/library';
import SavedContent from '../components/library/SavedContent';

export default function Collection() {
  const { session, signedIn, accountLoadFailed } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const tabs = libraryTabs(session?.userProfile);
  const tab = tabs.find((t) => t.key === params.get('tab')) || tabs[0];
  return (
    <>
      <h1>My collection</h1>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 min-[1440px]:flex min-[1440px]:flex-wrap">
        {tabs.map(({ key, icon: Icon, title, count }) => (
          <button
            key={key}
            className="mode max-sm:justify-start max-sm:text-xs xs:text-sm"
            aria-pressed={tab.key === key}
            onClick={() => setParams({ tab: key })}
          >
            <Icon
              size={16}
              className="shrink-0"
              fill={
                tab.key === key && (key === 'saved' || key === 'completed') ? 'currentColor' : 'none'
              }
              aria-hidden
            />
            {title}
            {session && ' (' + count + ')'}
          </button>
        ))}
      </div>
      {!signedIn ? (
        <section className="panel space-y-5 p-8 text-center">
          <p>Sign in to track games you own, save videos and speedruns, and watch eBay listings.</p>
          <Link className="primary" to="/log-in" state={{ from: '/home/collection?tab=' + tab.key }}>
            Sign in to your library
          </Link>
        </section>
      ) : !session ? (
        !accountLoadFailed && <p role="status">Loading your collection…</p>
      ) : !tab.count ? (
        <section className="panel space-y-3 px-5 py-12 text-center">
          <tab.icon size={28} className="mx-auto text-blue-300" aria-hidden />
          <h2>
            {tab.key === 'ebay' ? 'Your watchlist is empty' : 'No ' + tab.title.toLowerCase() + ' yet'}
          </h2>
          <p>
            {
              {
                ebay: 'Open eBay listings on a game page and tap the heart to watch a listing.',
                speedruns: 'Tap the bookmark beside a speedrun to keep it here.',
                owned: 'Choose “Add to collection” on a game page to track games you own.',
                videos: 'Tap the bookmark beside a video in the video archive to save it here.',
                completed: 'Mark a game as completed on its details page.',
                saved: 'Tap the heart on a game page to add it here.',
              }[tab.key]
            }
          </p>
          <Link className="primary" to="/home/discover">
            Explore games
          </Link>
        </section>
      ) : tab.games ? (
        <GameGrid games={tab.games} />
      ) : (
        <SavedContent key={session.user.id + tab.key} type={tab.type} count={tab.count} />
      )}
    </>
  );
}
