import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import routes from './routes';

const game = {
  igdbId: 42,
  name: 'Sky Racer',
  genres: [],
  platforms: [],
  screenshots: [],
  coverUrl: null,
};
const extra = { related: {}, artwork: [], listings: [], runs: [] };
const session = () => ({
  user: { id: 1, alias: 'Sam' },
  userProfile: { savedGames: [], completedGames: [], recentGames: [] },
});
const response = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const calls = [];
let router;
function open(path, handler = () => undefined) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      const path = new URL(url, 'https://mock.invalid').pathname.replace(/^\/mock/, '');
      calls.push({ path, url, options });
      const custom = handler(path, options, url);
      if (custom) return custom;
      if (path === '/home/details/data/42') return response(extra);
      if (path === '/home/details/42') return response({ game });
      if (path === '/home') return response(session());
      if (path === '/home/games') return response({ games: [game], hasMore: false });
      throw new Error('Unexpected mock route ' + path);
    }),
  );
  router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}
const button = (name) => screen.getByRole('button', { name });
beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
  router.dispose();
  vi.unstubAllGlobals();
});

it('opens guest game deep links without loading an unrelated catalog or requiring media', async () => {
  open('/home/details/42', (path) => path.includes('/data/') && response({}, 503));
  expect(await screen.findByRole('heading', { name: game.name })).toBeVisible();
  expect(screen.getByText('Sign in to save')).toBeVisible();
  expect(await screen.findByText(/Extra media is unavailable/)).toBeVisible();
  expect(calls.map((c) => c.path)).toEqual(['/home/details/42', '/home/details/data/42']);
});

it('displays missing-game errors instead of an empty page', async () => {
  open('/home/details/42', () => response({}, 404));
  expect(await screen.findByText('Game not found')).toBeVisible();
});

it('removes expired tokens and retries public details as guest', async () => {
  localStorage.setItem('usertoken', 'expired');
  open('/home/details/42', (path, options) => options.headers.Authorization && response({}, 401));
  expect(await screen.findByText('Sign in to save')).toBeVisible();
  expect(localStorage.getItem('usertoken')).toBeNull();
});

it('shows failure and never marks a game saved after a failed write', async () => {
  localStorage.setItem('usertoken', 'mock');
  open('/home/details/42', (path, options) => options.method === 'PUT' && response({}, 500));
  await screen.findByText('Save game');
  fireEvent.click(button('Save game'));
  expect(await screen.findByText(/Could not update/)).toBeVisible();
  expect(button('Save game')).toHaveAttribute('aria-pressed', 'false');
  expect(screen.queryByText('Collection updated')).toBeNull();
});

it('synchronizes independent saved and completed flags across navigation', async () => {
  localStorage.setItem('usertoken', 'mock');
  const flags = { isSaved: false, isCompleted: false };
  open('/home/details/42', (path, options) => {
    if (options.method !== 'PUT') return;
    const { field, value } = JSON.parse(options.body);
    flags[field] = value;
    return response({ ...flags });
  });
  await screen.findByText('Save game');
  fireEvent.click(button('Save game'));
  await waitFor(() => expect(button('Saved')).toHaveAttribute('aria-pressed', 'true'));
  fireEvent.click(button('Mark complete'));
  await waitFor(() => expect(button('Completed')).toHaveAttribute('aria-pressed', 'true'));
  fireEvent.click(screen.getByText('Collection'));
  expect(await screen.findByText('Saved (1)')).toBeVisible();
  fireEvent.click(button('Completed (1)'));
  expect(screen.getByText(game.name)).toBeVisible();
});

it('loads the persisted library via its old URL', async () => {
  localStorage.setItem('usertoken', 'mock');
  const account = session();
  account.userProfile.savedGames.push(game);
  open('/home/saved', () => response(account));
  expect(await screen.findByText(game.name)).toBeVisible();
  expect(router.state.location.pathname).toBe('/home/collection');
});

it('renders screenshot cards, resets pagination and ignores obsolete results', async () => {
  let resolveOld;
  open('/home/discover', (path, options, url) => {
    if (url.includes('screenshots=true'))
      return response({ games: [{ ...game, screenshot: '//example.org/shot' }], hasMore: false });
    if (url.includes('offset=1'))
      return new Promise((resolve) => {
        resolveOld = resolve;
      });
    return response({ games: [game], hasMore: true });
  });
  fireEvent.click(await screen.findByText('Load more'));
  await waitFor(() => expect(resolveOld).toBeDefined());
  fireEvent.click(button('Screenshots'));
  await waitFor(() =>
    expect(document.querySelector('.shot-grid img')).toHaveAttribute('src', 'https://example.org/shot'),
  );
  resolveOld(response({ games: [{ ...game, igdbId: 1, name: 'Old game' }] }));
  expect(calls.at(-1).url).toContain('offset=0');
  expect(screen.queryByText('Old game')).toBeNull();
  fireEvent.click(button('Shuffle'));
  await waitFor(() => expect(calls.at(-1).url).toContain('discover=true'));
});

it('supports an empty result and retrying a new search', async () => {
  open(
    '/home/discover',
    (path, options, url) => !url.includes('search=sky') && response({ games: [], hasMore: false }),
  );
  expect(await screen.findByText(/No games found/)).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sky' } });
  fireEvent.submit(screen.getByRole('search'));
  expect(await screen.findByText(game.name)).toBeVisible();
});

it('rejects malformed login responses without storing a token', async () => {
  open('/log-in', () => response({}));
  fireEvent.submit(button('Sign in').closest('form'));
  expect(await screen.findByText('Unable to sign in')).toBeVisible();
  expect(localStorage.getItem('usertoken')).toBeNull();
});

it('loads marketplace listings on demand and allows screenshot navigation', async () => {
  open('/home/details/42', (path, options, url) => {
    if (url.includes('section=listings')) return response({ listings: [] });
    if (path === '/home/details/42')
      return response({
        game: {
          ...game,
          screenshots: [{ url: '//images.example/first' }, { url: '//images.example/second' }],
        },
      });
  });
  const listings = await screen.findByText(/physical copy/);
  expect(calls.some((c) => c.url.includes('section='))).toBe(false);
  fireEvent.click(button('Next screenshot'));
  expect(screen.getByAltText('Sky Racer gameplay')).toHaveAttribute(
    'src',
    'https://images.example/second',
  );
  fireEvent.click(listings);
  expect(await screen.findByText('No listings available.')).toBeVisible();
});

it('keeps a guest’s game destination through registration and login', async () => {
  open('/home/details/42', (path) => {
    if (path === '/sign-up') return response({ message: 'Created' }, 201);
    if (path === '/') return response({ token: 'mock' });
  });
  fireEvent.click(await screen.findByText('Sign in to save'));
  fireEvent.click(await screen.findByText('Create a free account'));
  fireEvent.submit(button('Create account').closest('form'));
  await screen.findByText(/Account created/);
  fireEvent.submit(button('Sign in').closest('form'));
  expect(await screen.findByText('Save game')).toBeVisible();
  expect(router.state.location.pathname).toBe('/home/details/42');
});
