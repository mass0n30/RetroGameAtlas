import { Menu } from '@base-ui-components/react/menu';
import { useNavigate, Outlet, useOutletContext } from 'react-router-dom';
import { useState } from 'react';
import { Ellipsis } from 'lucide-react';
import SnackBarAlert from './Alerts';

// eslint-disable-next-line react/prop-types
export default function NavMenu({setMount, guest}) {

  const [alertGuest, SetAlertGuest] = useState(false);

  const navigate = useNavigate();


  //setting mount to keep loader cards upon nav back?
  function handleNavigate(dashboard) {
    if (guest) { SetAlertGuest(true) 

    } else if (dashboard) {
      navigate('/home/dashboard');  
      setMount(false);
    } else {
      navigate('/home/saved');
      setMount(false);
    }
  };

  function handleSettingsNav() {
    navigate('home/settings');
    setMount(false);
  };

  function handleLogOut() {
    localStorage.removeItem("usertoken");
    navigate("/log-in");
  };


return (
    <Menu.Root>
      <Menu.Trigger className="cursor-pointer rounded-full p-2 hover:bg-zinc-800">
        <Ellipsis size={24} />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="z-50">
          <Menu.Popup className="min-w-40 rounded-lg border border-zinc-700 bg-zinc-900 p-1 text-sm text-white shadow-xl">

            {!guest && (
              <Menu.Item
                onClick={handleSettingsNav}
                className="cursor-pointer rounded-md px-4 py-2 outline-none data-[highlighted]:bg-zinc-800"
              >
                Settings
              </Menu.Item>
            )}

            <Menu.Item
              onClick={guest ? () => navigate("/log-in") : handleLogOut}
              className="cursor-pointer rounded-md px-4 py-2 outline-none data-[highlighted]:bg-zinc-800"
            >
              {guest ? "Sign In" : "Sign Out"}
            </Menu.Item>

          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

