import { readOnly } from '../api';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import GameGrid from '../components/GameCard';

export default function Collection() {
  const { session, signedIn, accountLoadFailed } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const completed = params.get('tab') === 'completed';
  const games = session?.userProfile[completed ? 'completedGames' : 'savedGames'];
  return (
    <>
      <h1>My collection</h1>
      {!signedIn ? (
        <section className="panel space-y-5 p-8 text-center">
          <p>
            {readOnly
              ? 'Sign in to view your saved and completed games.'
              : 'Sign in to save games and track your completed titles.'}
          </p>
          <Link className="primary" to="/log-in" state={{ from: '/home/collection' }}>
            Sign in to your library
          </Link>
        </section>
      ) : !games ? (
        !accountLoadFailed && <p role="status">Loading your collection…</p>
      ) : (
        <>
          <div className="flex gap-2">
            <button className="secondary" aria-pressed={!completed} onClick={() => setParams({})}>
              Saved ({session.userProfile.savedGames.length})
            </button>
            <button
              className="secondary"
              aria-pressed={completed}
              onClick={() => setParams({ tab: 'completed' })}
            >
              Completed ({session.userProfile.completedGames.length})
            </button>
          </div>
          {games.length ? (
            <GameGrid games={games} />
          ) : (
            <p>
              No {completed ? 'completed' : 'saved'} games yet.{' '}
              <Link className="text-blue-300" to="/home/discover">
                Explore games
              </Link>
            </p>
          )}
        </>
      )}
    </>
  );
}
