
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import {
  Home,
  Compass,
  Gamepad2,
  Bookmark,
  ChartNoAxesColumnIncreasing,
  BookOpen,
  Play,
  Heart
} from "lucide-react";

const Sidebar = () => {
  const navigate = useNavigate();
  const buttonClass =
    "flex items-center gap-3 rounded-lg px-md py-3 text-left bg-backgroundAlt hover:bg-primary focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-backgroundAlt";
  const iconClass = "h-5 w-5 shrink-0";

  const [activeButton, setActiveButton] = useState("dashboard");

  return (
      <aside style={{ borderRight: "2px solid var(--color-border-subtle)" }} className="fixed inset-y-0 left-0 w-60 flex-col justify-between bg-backgroundAlt p-lg pt-md md:flex">      
        <div className="flex flex-col gap-lg">
          <div className="flex items-center gap-sm">
            <img
              src="/logo/originallogo.png"
              alt=""
              className="h-10 w-10 shrink-0 object-contain"
            />
            <span className="text-lg font-bold text-primary-light">
              RetroGameAtlas
            </span>
          </div>

          <nav className="flex flex-col gap-sm">
            <button 
            onClick={() => { navigate("/home"); setActiveButton("dashboard"); }}
            className={buttonClass + (activeButton === "dashboard" ? " bg-primary" : "")}>
              <Home className={iconClass} />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => { navigate("/home/discover"); setActiveButton("discover"); }}
              className={`${buttonClass} ${activeButton === "discover" ? " bg-primary" : ""}`}
            >
              <Compass className={iconClass} />
              <span>Discover</span>
            </button>

            <button  
              onClick={() => { navigate("/home/collection"); setActiveButton("collection"); }}
              className={buttonClass + (activeButton === "collection" ? " bg-primary" : "")}>
              <Gamepad2 className={iconClass} />
              <span>My collection</span>
            </button>

            <button
              onClick={() => { navigate("/home/watchlist"); setActiveButton("watchlist"); }} 
              className={`${buttonClass + (activeButton === "watchlist" ? " bg-primary" : "")} text-muted`}>
              <Bookmark className={iconClass} />
              <span>Watchlist</span>
            </button>

            <button
              onClick={() => { navigate("/home/speedruns"); setActiveButton("speedruns"); }}
              className={`${buttonClass + (activeButton === "speedruns" ? " bg-primary" : "")} text-muted`}>
              <ChartNoAxesColumnIncreasing className={iconClass} />
              <span>Speedruns</span>
            </button>

            <button
              onClick={() => { navigate("/home/eras"); setActiveButton("eras"); }}
              className={`${buttonClass + (activeButton === "eras" ? " bg-primary" : "")} text-muted`}>
              <BookOpen className={iconClass} />
              <span>Eras & Platforms</span>
            </button>

          </nav>
        </div>
      <section className="text-text">

        <div className="space-y-md">
          <div className="flex items-center gap-3">
            <Bookmark className="h-5 w-5 shrink-0 text-primary" />
            <span className="text-sm text-muted">In Collection</span>
            <span className="ml-auto text-sm text-muted">0</span>
          </div>

          <div className="flex items-center gap-3">
            <Play className="h-5 w-5 shrink-0 text-primary" />
            <span className="text-sm text-muted">Currently Playing</span>
            <span className="ml-auto text-sm text-muted">0</span>
          </div>

          <div className="flex items-center gap-3">
            <Heart className="h-5 w-5 shrink-0 text-primary" />
            <span className="text-sm text-muted">Want to Play</span>
            <span className="ml-auto text-sm text-muted">0</span>
          </div>
        </div>
      </section>
    </aside>
  );
};

export default Sidebar;

