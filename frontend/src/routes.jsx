import App from './App';
import Home from './pages/Home';
import ErrorPage from './pages/ErrorPage';
import Account from './pages/Account';
import Discover from './pages/Discover';
import GameDetails from './pages/GameDetails';
import Collection from './pages/Collection';
import Dashboard from './pages/DashBoard';
import { Navigate } from 'react-router-dom';

export default [
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      { path: 'login', element: <Navigate to="/log-in" replace /> },
      { path: 'log-in', element: <Account key="login" /> },
      { path: 'sign-up', element: <Account key="signup" signup /> },
      {
        path: 'home',
        element: <Home />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'discover', element: <Discover /> },
          { path: 'details/:gameIgdbId', element: <GameDetails /> },
          { path: 'collection', element: <Collection /> },
          { path: 'saved', element: <Navigate to="/home/collection" replace /> },
          { path: 'dashboard', element: <Navigate to="/home" replace /> },
        ],
      },
    ],
  },
];
