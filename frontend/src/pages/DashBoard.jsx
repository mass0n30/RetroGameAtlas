import { useState, useEffect } from 'react';
import { useOutletContext, Outlet } from 'react-router-dom';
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

function DashboardBanner({ gameData }) {
  const featuredGame = normalizeGameData(gameData?.gameDetails);

  return (
    <section className="relative isolate flex min-h-[300px] w-full items-center overflow-hidden rounded-xl border border-solid border-white/10 bg-[#0d1017] sm:min-h-[320px]">
      {/* Screenshot */}
      {featuredGame?.randomScreenshot?.url && (
        <img
          src={featuredGame.randomScreenshot.url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Dark left side for text, fading toward the screenshot */}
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
              rgba(10, 13, 19, 0.38) 68%,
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

      {/* Featured content */}
      <div className="relative z-10 w-full p-6 sm:max-w-[75%] sm:p-8 lg:max-w-[65%]">
        <span className="inline-flex rounded-md border border-solid border-blue-400/50 bg-[#0d1017]/70 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-400">
          Featured classic
        </span>

        <h2
          className="mt-3 break-words text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl"
          style={{
            textShadow: "0 2px 12px rgba(0, 0, 0, 0.45)",
          }}
        >
          {featuredGame?.name || "Your next classic awaits"}
        </h2>

        {/* Platform / year / genre placeholders */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-slate-200">
          <span>{featuredGame?.originalPlatform || "Platform"}</span>
          <span aria-hidden="true" className="text-slate-500">
            •
          </span>
          <span>{featuredGame?.firstReleaseDate || "Year"}</span>
          <span aria-hidden="true" className="text-slate-500">
            •
          </span>
          <span>{featuredGame?.genre || "Genre"}</span>
        </div>

        {/* Description placeholder */}
        <p className="mt-3 max-w-[360px] text-sm leading-6 text-slate-300">
          Rediscover a timeless adventure, explore its world, and see what
          made it a classic.
        </p>

        <a
          href="#browse-games"
          className="mt-5 inline-flex min-h-11 items-center justify-center gap-3 rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
        >
          Explore the library
          <ArrowRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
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