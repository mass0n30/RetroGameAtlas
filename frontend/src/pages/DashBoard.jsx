import { useState, useEffect, useRef} from 'react';
import { useOutletContext,useNavigate} from 'react-router-dom';
import normalizeGameData from '../helpers';
import CustomSpinner from '../components/Spinner';
import { DashBoardContainerSkeleton } from '../components/Skeleton';
import { ArrowRight, Bell, Clock3, Gamepad2, Bookmark } from 'lucide-react';

const stableId = 'dashboard_game_card';


function DashboardSection() {
  const { session, dashboardGame, gameData, activeButton, setActiveButton } = useOutletContext();

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);
    setActiveButton("dashboard");

    window.scrollTo({ top: 0, behavior: "smooth" });

    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <section>
        <DashBoardContainerSkeleton />
      </section>
    );
  }

  return (
    <div className="min-w-0 text-slate-100">
      {/* Dashboard layout */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,2.15fr)_minmax(300px,1fr)]">
        {/* Left column */}
        <div className="min-w-0 space-y-7">
          <DashboardBanner gameData={dashboardGame} />

          <ExploreSection />
        </div>

        {/* Right column */}
        <aside className="grid min-w-0 grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-1">
          <WatchlistAlerts session={session} />

          <HistoryAlerts session={session} />
        </aside>
      </div>
    </div>
  );
}

import { Link } from "react-router-dom";
// Keep your existing normalizeGameData import.

function DashboardBanner({ gameData }) {
  const [artworkSeed] = useState(() => Math.random());

  const navigate = useNavigate();

  const handleNavigate = () => {
    navigate(`/home/details/${featuredGame.igdbId}` );
  }

  const featuredGame = normalizeGameData(
    gameData?.gameDetails?.gameDetails
  );

  const summary =
    featuredGame?.summary ||
    "Rediscover a timeless adventure, explore its world, and see what made it a classic.";

  const characterLimit = 220;
  const isLongSummary = summary.length > characterLimit;

  const displayedSummary = isLongSummary
    ? `${summary.slice(0, characterLimit).trimEnd()}…`
    : summary;

  const artwork = gameData?.gameArtwork ? gameData.gameArtwork.map((art) => art.url) : [];
  const randomArtworkIndex = Math.floor(artworkSeed * artwork.length);

  const featuredBannerImg =
    (
      artwork[randomArtworkIndex] ||
      featuredGame?.screenshots?.[0]?.url
    )?.replace(/\/t_[^/]+\//, "/t_original/") || null;

  const bannerSources = [
    ...artwork,
    ...(featuredGame?.screenshots ?? []).map((shot) => shot.url),
  ]
    .filter(Boolean)
    .map((url) => url.replace(/\/t_[^/]+\//, "/t_original/"));

  return (
    <section className="relative isolate flex min-h-[340px] w-full items-center overflow-hidden rounded-xl border border-solid border-white/10 bg-[#0d1017] sm:min-h-[400px]">
      <BannerArtwork
        primarySrc={featuredBannerImg}
        sources={bannerSources}
      />

      {/* Dark overlay for readable text */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `
            linear-gradient(
              90deg,
              rgba(10, 13, 19, 0.98) 0%,
              rgba(10, 13, 19, 0.94) 28%,
              rgba(10, 13, 19, 0.80) 46%,
              rgba(10, 13, 19, 0.21) 68%,
              rgba(10, 13, 19, 0.08) 100%
            ),
            linear-gradient(
              0deg,
              rgba(10, 13, 19, 0.65) 0%,
              rgba(10, 13, 19, 0) 55%
            )
          `,
        }}
      />

      <div className="relative z-10 w-full px-6 sm:max-w-[75%] sm:p-8 lg:max-w-[65%]">
      <span className="rounded-md border border-solid border-blue-400/50 bg-[#0d1017]/70 pb-3 text-[11px] font-bold uppercase tracking-wider text-blue-400">
        Featured classic
      </span>
        <h2
          className="mt-3 break-words text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-[40px] lg:text-5xl"
          style={{
            textShadow: "0 2px 12px rgba(0, 0, 0, 0.45)",
          }}
        >
          {featuredGame?.name || "Your next classic awaits"}
        </h2>

        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-slate-200">
          <span>{featuredGame?.originalPlatform || "Platform"}</span>

          <span aria-hidden="true" className="text-slate-500">
            •
          </span>

          <span>{new Date(featuredGame?.releaseDate).toLocaleDateString() || " "}</span>

          <span aria-hidden="true" className="text-slate-500">
            •
          </span>

          <span>{featuredGame?.developer?.name || " "}</span>
        </div>

        <p className="mt-3 max-w-[360px] text-sm leading-6 text-slate-300">
          {displayedSummary}
        </p>

        {isLongSummary && featuredGame?.igdbId != null && (
          <button
            onClick={handleNavigate}
            className="mt-1 inline-block text-sm font-medium text-blue-400 hover:text-blue-300"
          >
            Continue reading
          </button>
        )}

        <div>
          <a
            href="#browse-games"
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-3 rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
          >
            Explore the library
            <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

function BannerArtwork({ primarySrc, sources = [] }) {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loadedImage, setLoadedImage] = useState(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!primarySrc) return;

    let cancelled = false;
    const image = new Image();

    image.onload = () => {
      if (cancelled) return;

      setLoadedImage({
        src: primarySrc,
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    };

    image.src = primarySrc;

    return () => {
      cancelled = true;
      image.onload = null;
    };
  }, [primarySrc]);

  const ready =
    loadedImage?.src === primarySrc &&
    size.width > 0 &&
    size.height > 0;

  const fitsBanner =
    ready &&
    loadedImage.width >= size.width &&
    loadedImage.height >= size.height;

  const images = [...new Set([primarySrc, ...sources].filter(Boolean))];

  const panelCount = Math.max(
    2,
    Math.ceil(size.width / Math.max(size.height * 1.4, 1))
  );

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden"
    >
      {primarySrc && (
        <img
          src={primarySrc}
          alt=""
          className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
        />
      )}

      {ready && fitsBanner && (
        <img
          src={primarySrc}
          alt=""
          className="absolute inset-0 h-full w-full object-contain object-right transition-opacity duration-200"
        />
      )}

      {ready && !fitsBanner && images.length > 0 && (
        <div className="absolute inset-0 flex">
          {Array.from({ length: panelCount }, (_, index) => (
            <div key={index} className="relative h-full min-w-0 flex-1">
              <img
                src={images[index % images.length]}
                alt=""
                className="absolute inset-0 h-full w-full object-contain"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WatchlistAlerts({ session }) {
  return (
    <section className="min-w-0 rounded-xl border border-solid border-[#293241] bg-[#10151e] p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <Bell
          size={19}
          className="shrink-0 text-slate-400"
          aria-hidden="true"
        />
        <h2 className="text-lg font-semibold tracking-tight text-slate-100">
          Watchlist alerts
        </h2>
      </div>

      <p className="mt-2 text-sm leading-6 text-slate-400">
        Keep an eye on your next find.
      </p>

      {/* Replace this preview with your watchlist rows later. */}
      <div className="mt-5 flex min-h-[160px] flex-col items-center justify-center rounded-lg border border-solid border-[#222c3b] bg-[#0d1119] px-4 py-6 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
          <Bookmark size={19} aria-hidden="true" />
        </span>

        <p className="mt-3 text-sm font-medium text-slate-200">
          Keep your next find close
        </p>

        <p className="mt-1 max-w-[230px] text-xs leading-5 text-slate-400">
          Save listings to your watchlist to follow them here.
        </p>
      </div>
    </section>
  );
}

function HistoryAlerts({ session }) {
  return (
    <section className="min-w-0 rounded-xl border border-solid border-[#293241] bg-[#10151e] p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <Clock3
          size={19}
          className="shrink-0 text-slate-400"
          aria-hidden="true"
        />
        <h2 className="text-lg font-semibold tracking-tight text-slate-100">
          Jump back in
        </h2>
      </div>

      <p className="mt-2 text-sm leading-6 text-slate-400">
        Pick up where you left off.
      </p>

      {/* Replace this preview with your history rows later. */}
      <div className="mt-5 flex min-h-[112px] items-center gap-4 rounded-lg border border-solid border-[#222c3b] bg-[#0d1119] p-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#182132] text-slate-500">
          <Gamepad2 size={25} aria-hidden="true" />
        </span>

        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-200">
            Your recent discoveries
          </p>

          <p className="mt-1 text-xs leading-5 text-slate-400">
            Revisit the games you explore here.
          </p>
        </div>
      </div>
    </section>
  );
}

function ExploreSection() {
  return (
    <section id="browse-games" className="min-w-0 scroll-mt-24">
      <div className="mb-4">
        <h2 className="text-xl font-semibold tracking-tight text-slate-100">
          Explore the library
        </h2>

        <p className="mt-1 text-sm leading-6 text-slate-400">
          More worlds worth getting lost in.
        </p>
      </div>

      {/* Static placeholders to preview card sizing and spacing. */}
      <div
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5"
        role="img"
        aria-label="Preview of five game cards; game content has not been connected."
      >
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="min-w-0" aria-hidden="true">
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-solid border-[#293241] bg-[#141b27]">
              <Gamepad2 size={30} className="text-slate-600" />
            </div>

            <div className="mt-3 h-2.5 w-4/5 rounded bg-[#222c3b]" />
            <div className="mt-2 h-2 w-1/2 rounded bg-[#192230]" />
          </div>
        ))}
      </div>
    </section>
  );
}

export default DashboardSection;