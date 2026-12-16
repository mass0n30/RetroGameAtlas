import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu } from '@base-ui-components/react/menu';
import { CircleUserRound, Funnel, LogIn, LogOut, Search, Settings } from 'lucide-react';
import FilterDrop from './FilterDrop';

const menuItemClass =
  'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm outline-none data-[highlighted]:bg-zinc-800 data-[highlighted]:text-white';

// eslint-disable-next-line react/prop-types
export default function Navbar({ ui, setUi, filters, setFilters, gameData, setGameData, setStatus, guest, setMount, setActiveButton }) {
  const [searchInput, setSearchInput] = useState(filters.search || '');
  const navigate = useNavigate();
  const isGuest = guest ?? !localStorage.getItem('usertoken');

  function handleSearch(value) {
    setFilters((prev) => ({
      ...prev,
      platform: undefined,
      developer: undefined,
      genre: undefined,
      year: { min: 1974, max: 2012 },
      order: { data: 'Rating', order: true },
      discover: false,
      search: value,
    }));

    setUi((prev) => ({
      ...prev,
      screenshotMode: false,
      open: new Set(),
      activeButton: 'discover',
    }));

    setActiveButton('discover');

    navigate('/home/discover');
  }

  function handleSettingsNav() {
    setMount?.(false);
    navigate('/home/settings');
  }

  function handleLogOut() {
    localStorage.removeItem('usertoken');
    navigate('/', { replace: true });
  }

  return (
    // Measure the content column so the fixed bar fits beside the sidebar.
    <div className="w-full min-w-0 [container-type:inline-size]">
      <div className="fixed top-0 z-50 w-[100cqw] border-b border-border bg-background">
        <nav className="relative flex h-20 w-full items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <form
            className="flex min-w-0 flex-1 items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch(searchInput);
            }}
          >
            <input
              className="min-w-0 w-[clamp(140px,75vw,1400px)] rounded-md border border-border bg-foreground p-2 text-text"
              type="text"
              aria-label="Search games"
              placeholder="Search games..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);

                if (e.target.value === '') {
                  setFilters((prev) => ({ ...prev, search: '' }));
                }
              }}
            />

            <div className="flex shrink-0 items-center gap-2">
              <button
                className="flex shrink-0 items-center justify-center p-2 text-text"
                type="submit"
                aria-label="Search games"
              >
                <Search size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Filters"
                aria-expanded={ui.toggle}
                onClick={() => setUi((prev) => ({ ...prev, toggle: !prev.toggle }))}
                className="flex shrink-0 items-center gap-2 p-2 text-sm text-zinc-400"
              >
                <Funnel size={18} aria-hidden="true" />
                <span className="hidden sm:inline">Filters</span>
              </button>
            </div>
          </form>

          <Menu.Root>
            <Menu.Trigger
              type="button"
              aria-label="Account menu"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-text transition-colors hover:bg-zinc-800 hover:text-white focus-visible:ring-2 focus-visible:ring-zinc-400 aria-expanded:bg-zinc-800 aria-expanded:text-white"
            >
              <CircleUserRound size={24} className="shrink-0" aria-hidden="true" />
            </Menu.Trigger>

            <Menu.Portal>
              <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-[60]">
                <Menu.Popup className="min-w-44 rounded-lg border border-border bg-background p-1 text-text shadow-xl outline-none">
                  {isGuest ? (
                    <Menu.Item className={menuItemClass} onClick={() => navigate('/log-in')}>
                      <LogIn size={16} aria-hidden="true" />
                      Sign In
                    </Menu.Item>
                  ) : (
                    <>
                      <Menu.Item className={menuItemClass} onClick={handleSettingsNav}>
                        <Settings size={16} aria-hidden="true" />
                        Settings
                      </Menu.Item>
                      <Menu.Separator className="my-1 h-px bg-border" />
                      <Menu.Item className={menuItemClass} onClick={handleLogOut}>
                        <LogOut size={16} aria-hidden="true" />
                        Sign Out
                      </Menu.Item>
                    </>
                  )}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </nav>

        <section className={`filter ${ui.toggle ? 'open' : 'closed'}`}>
          {ui.toggle && gameData.categoryData && (
            <FilterDrop
              filters={filters}
              setFilters={setFilters}
              ui={ui}
              setUi={setUi}
              categoryData={gameData.categoryData.allData}
              setStatus={setStatus}
              setGameData={setGameData}
              gameData={gameData}
            />
          )}
        </section>
      </div>
    </div>
  );
}
