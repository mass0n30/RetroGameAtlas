import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  LibraryBig,
  Layers,
  Share2,
  Trophy,
  X,
} from 'lucide-react';
import { GameImage } from '../components/GameCard';
import Platform from '../components/Platform';
import { detailsRead } from '../components/GameDetailsComponents/detailsRead';
import Rating from '../components/GameDetailsComponents/Rating';
import Storyline from '../components/GameDetailsComponents/Storyline';
import { image, year } from '../helpers';

const Extras = lazy(() => import('../components/GameDetailsComponents/GameDetailsData'));

export default function GameDetails() {
  const { gameIgdbId } = useParams();
  return <Details key={gameIgdbId} />;
}

function Details() {
  const { gameIgdbId } = useParams();
  const { session, request, signedIn, updateLibrary, remember } = useOutletContext();
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState(0);
  const [bannerSeed] = useState(Math.random);
  const [artwork, setArtwork] = useState([]);
  const [loadedArt, setLoadedArt] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [zoom, setZoom] = useState('');
  const modal = useRef(null);
  const viewed = useRef(false);
  const userId = session?.user.id;

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    detailsRead('/home/details/' + encodeURIComponent(gameIgdbId), controller.signal, request)
      .then(({ game }) => {
        if (!controller.signal.aborted) setGame(game);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e.status === 404 ? 'Game not found' : 'We couldn’t load this game.');
      });
    return () => controller.abort();
  }, [gameIgdbId, request, retry]);

  useEffect(() => {
    if (!game || (signedIn && !userId) || viewed.current) return;
    function record() {
      if (document.visibilityState === 'hidden' || viewed.current) return;
      viewed.current = true;
      remember(game);
    }
    record();
    document.addEventListener('visibilitychange', record);
    return () => document.removeEventListener('visibilitychange', record);
  }, [game, signedIn, userId, remember]);

  useEffect(() => {
    if (!game) return;
    document.title = game.name + ' · RetroGameAtlas';
    return () => {
      document.title = 'RetroGameAtlas';
    };
  }, [game]);

  function enlarge(url) {
    setZoom(url);
    modal.current.showModal();
  }

  async function change(field, value) {
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      await updateLibrary(game, field, value);
      setFeedback('Collection updated');
    } catch {
      setFeedback('Could not update your collection. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: game.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setFeedback('Link copied');
      }
    } catch (e) {
      if (e.name !== 'AbortError')
        setFeedback('Couldn’t share this game. Copy this link instead. ' + url);
    }
  }

  if (error)
    return (
      <div role="alert" className="space-y-4">
        <h1>{error}</h1>
        <button className="secondary" onClick={() => setRetry((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  if (!game)
    return (
      <div role="status" className="hero skeleton">
        Loading game…
      </div>
    );
  const shots = game.screenshots.filter((s) => s.url);
  // Keep one backdrop per visit, independent of the gallery's opening slide and controls.
  const alternatives = shots.filter((shot) => shot.url !== shots[0].url);
  const backdrop = alternatives[Math.floor(bannerSeed * alternatives.length)] || shots[0];
  const banner = image(artwork[Math.floor(bannerSeed * artwork.length)], 't_1080p');
  const profile = session?.userProfile;
  const saved = !!profile?.savedGames.some((g) => g.igdbId === game.igdbId);
  const owned = !!profile?.ownedGames?.some((g) => g.igdbId === game.igdbId);
  const completed = !!profile?.completedGames.some((g) => g.igdbId === game.igdbId);
  return (
    <>
      <dialog
        aria-label="Enlarged image"
        ref={modal}
        onClose={() => setZoom('')}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <button
          className="secondary absolute right-3 top-3"
          onClick={() => modal.current.close()}
          aria-label="Close image"
        >
          <X size={18} />
        </button>
        {zoom && (
          <img src={zoom} className="max-h-[90dvh] max-w-[95vw] object-contain" alt={game.name} />
        )}
      </dialog>
      <Link to="/home/discover" className="inline-flex items-center gap-2 text-sm text-muted">
        <ArrowLeft size={16} />
        Discover games
      </Link>
      <section className={game.storyline ? 'hero detail-hero group/story sm:pt-20' : 'hero detail-hero'}>
        <GameImage
          eager
          fallback={game.coverUrl}
          className="backdrop-art"
          src={image(backdrop?.url, 't_1080p') || game.coverUrl}
        />
        {banner && (
          <img
            alt=""
            src={banner}
            onLoad={() => setLoadedArt(banner)}
            className={`absolute inset-0 -z-10 size-full object-cover transition-opacity duration-300 ${loadedArt === banner ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
        <button
          className="cover"
          disabled={!game.coverUrl}
          aria-label="Enlarge cover"
          onClick={() => enlarge(image(game.coverUrl, 't_cover_big_2x'))}
        >
          <GameImage eager src={game.coverUrl} className="aspect-[3/4]" alt={game.name + ' cover'} />
        </button>
        <div className="hero-copy transition-opacity group-has-[[aria-expanded=true]]/story:invisible group-has-[[aria-expanded=true]]/story:opacity-0">
          <div className="eyebrow flex items-center gap-2">
            <Platform name={game.originalPlatform} />
            {game.originalPlatform && year(game) && ' · '}
            {year(game)}
          </div>
          <h1>{game.name}</h1>
          <div className="flex items-center gap-3 text-sm">
            <Rating rating={game.ageRating?.rating} />
            <div className="flex min-w-0 flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
              {game.rating > 0 && (
                <span className="rounded-md bg-emerald-400/15 px-2 py-1 font-bold text-emerald-300">
                  {Math.round(game.rating)} / 100
                </span>
              )}
              {game.developer?.name}
              {game.genres.map((g) => (
                <span key={g.id} className="rounded-md bg-white/10 px-2 py-1">
                  {g.name}
                </span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 max-sm:[&>button]:min-h-11 max-sm:[&>button]:gap-1 max-sm:[&>button]:px-1 max-sm:[&>button]:text-xs sm:flex sm:flex-wrap">
            {signedIn ? (
              <>
                <button
                  className="primary library-action border border-transparent"
                  disabled={!profile || busy}
                  aria-pressed={saved}
                  onClick={() => change('isSaved', !saved)}
                >
                  <Heart size={18} aria-hidden />
                  {saved ? 'Saved' : 'Save game'}
                </button>
                <button
                  className="secondary library-action"
                  disabled={!profile || busy}
                  aria-pressed={completed}
                  onClick={() => change('isCompleted', !completed)}
                >
                  <Trophy size={18} aria-hidden />
                  {completed ? 'Completed' : 'Mark complete'}
                  {completed && <Check size={15} strokeWidth={3} aria-hidden />}
                </button>
                <button
                  className="secondary library-action"
                  disabled={!profile || busy}
                  aria-pressed={owned}
                  title={owned ? 'Remove from owned games' : 'Mark this game as owned'}
                  onClick={() => change('inCollection', !owned)}
                >
                  {owned ? <Layers size={18} aria-hidden /> : <LibraryBig size={18} aria-hidden />}
                  {owned ? 'In collection' : 'Add to collection'}
                  {owned && <Check size={15} strokeWidth={3} aria-hidden />}
                </button>
              </>
            ) : (
              <Link className="primary" to="/log-in" state={{ from: '/home/details/' + game.igdbId }}>
                <Heart size={16} />
                Sign in to save
              </Link>
            )}
            <button className="secondary" onClick={share}>
              <Share2 size={16} />
              Share
            </button>
          </div>
          {feedback ? (
            <p role="status" className="text-xs text-slate-300">
              {feedback}
            </p>
          ) : null}
        </div>
        {game.storyline && <Storyline text={game.storyline} />}
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
        {shots.length > 0 && (
          <section className="relative overflow-hidden rounded-xl max-sm:-mx-1.5">
            <button
              className="block w-full"
              onClick={() => enlarge(image(shots[active].url, 't_1080p'))}
              aria-label="Enlarge screenshot"
            >
              <GameImage
                className="aspect-video"
                src={image(shots[active].url, 't_screenshot_huge')}
                alt={game.name + ' gameplay'}
              />
              <Expand className="absolute top-4 right-4 drop-shadow-lg" size={18} />
            </button>
            {shots.length > 1 && (
              <div className="absolute right-3 bottom-3 flex items-center gap-2 rounded-lg bg-black/75 text-sm">
                <button
                  className="p-3"
                  aria-label="Previous screenshot"
                  onClick={() => setActive((active + shots.length - 1) % shots.length)}
                >
                  <ChevronLeft size={18} />
                </button>
                {active + 1} / {shots.length}
                <button
                  className="p-3"
                  aria-label="Next screenshot"
                  onClick={() => setActive((active + 1) % shots.length)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </section>
        )}
        <article className="space-y-4">
          <h2>About the game</h2>
          <p>{game.summary || 'No description available.'}</p>
          {game.platforms.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <strong className="text-white">Platforms</strong>
              {game.platforms.map((p) => (
                <Platform key={p.id ?? p.name} name={p.name} label={p.displayabbrev} />
              ))}
            </p>
          )}
        </article>
      </div>
      <Suspense fallback={null}>
        <Extras game={game} id={game.igdbId} enlarge={enlarge} onArtwork={setArtwork} />
      </Suspense>
    </>
  );
}
