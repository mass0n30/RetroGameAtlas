import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { act, render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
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
      if (path === '/home/details/42/view') return response({ lastViewedAt: new Date().toISOString() });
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('opens guest game deep links without loading an unrelated catalog or requiring media', async () => {
  open('/home/details/42', (path) => path.includes('/data/') && response({}, 503));
  expect(await screen.findByRole('heading', { name: game.name })).toBeVisible();
  expect(screen.getByText('Sign in to save')).toBeVisible();
  expect(await screen.findByText(/Extra media is unavailable/)).toBeVisible();
  expect(calls.filter((c) => !c.url.includes('section=')).map((c) => c.path)).toEqual([
    '/home/details/42',
    '/home/details/data/42',
    '/home/details/data/42',
  ]);
  expect(await screen.findByText(/couldn’t reach eBay/)).toBeVisible();
});

it('recovers temporary details and provider failures without repeating successful requests', async () => {
  const failures = new Set();
  open('/home/details/42', (path, options, url) => {
    const key = url.split('section=')[1] || path;
    if (!failures.has(key)) {
      failures.add(key);
      if (key === 'listings') return response({}, 502);
      if (key === '/home/details/42') throw new TypeError('Network offline');
      if (key === '/home/details/data/runs/any') return response({}, 504);
    }
    if (key === 'runs') return response({ runs: [{ id: 'any', name: 'Any%' }] });
    if (key === '/home/details/data/runs/any')
      return response({
        records: [{ runId: 'r1', username: 'Sam', videoLink: 'https://youtu.be/abcdefghijk' }],
      });
  });
  expect(await screen.findByText('Sam', {}, { timeout: 2500 })).toBeVisible();
  expect(await screen.findByText('No listings available.')).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(calls.filter((c) => c.path === '/home/details/42')).toHaveLength(2);
  expect(calls.filter((c) => c.url.includes('section=runs'))).toHaveLength(1);
  expect(calls.filter((c) => c.url.includes('section=listings'))).toHaveLength(2);
  expect(calls.filter((c) => c.path.endsWith('runs/any'))).toHaveLength(2);
  expect(document.querySelector('iframe')).toBeNull();
});

it('respects the provider cooldown and lets a user retry just the failed panel', async () => {
  let listings = 0;
  open('/home/details/42', (path, options, url) => {
    if (url.includes('section=listings') && ++listings === 1)
      return { ...response({}, 503), headers: new Headers({ 'Retry-After': '20' }) };
  });
  const retry = await screen.findByRole('button', { name: /Try again in/ });
  expect(retry).toBeDisabled();
  expect(listings).toBe(1);
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 21000);
  await waitFor(() => expect(retry).toBeEnabled(), { timeout: 2000 });
  fireEvent.click(retry);
  expect(await screen.findByText('No listings available.')).toBeVisible();
  expect(listings).toBe(2);
  expect(calls.filter((c) => c.url.includes('section=runs'))).toHaveLength(1);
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
  expect(await screen.findByText('Saved Games (1)')).toBeVisible();
  fireEvent.click(button('Completed Games (1)'));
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

it.each([
  ['network failure', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['server error', () => response({ message: 'Internal database failure' }, 500)],
  ['missing token', () => response({})],
  ['malformed token', () => response({ token: {} })],
])('shows a friendly sign-in error on %s without storing a token', async (_, reply) => {
  open('/log-in', reply);
  fireEvent.submit(button('Sign in').closest('form'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Failed to sign in. Please try again.');
  expect(localStorage.getItem('usertoken')).toBeNull();
});

it.each([
  ['/log-in', 401, /Incorrect email or password/],
  ['/log-in', 429, /Too many attempts/],
  ['/sign-up', 409, /email is already registered/],
  ['/sign-up', 403, /Sign-up is currently unavailable/],
  ['/sign-up', 500, /Failed to create your account/],
  ['/sign-up', 400, /Enter a valid email address/],
])('gives guidance for %s status %i without exposing server messages', async (path, status, message) => {
  open(path, () => response({ message: 'Internal details', errors: [{ path: 'username' }] }, status));
  fireEvent.submit(button(path === '/log-in' ? 'Sign in' : 'Create account').closest('form'));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByText(/Internal details/)).toBeNull();
});

it('keeps failed sign-ins anonymous and sends the original credentials', async () => {
  open('/log-in', () => response({}, 401));
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'Example@test.org' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Example123!' } });
  fireEvent.submit(button('Sign in').closest('form'));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Incorrect email or password/);
  expect(JSON.parse(calls[0].options.body)).toEqual({
    username: 'Example@test.org',
    password: 'Example123!',
  });
  expect(localStorage.getItem('usertoken')).toBeNull();
});

it('enables registration from the login page and submits to the API', async () => {
  open('/log-in', (path) => path === '/sign-up' && response({ message: 'Created' }, 201));
  fireEvent.click(screen.getByRole('link', { name: 'Sign up' }));
  const create = await screen.findByRole('button', { name: 'Create account' });
  expect(create).toBeEnabled();
  const form = create.closest('form');
  for (const [name, value] of Object.entries({
    firstname: 'Ann',
    lastname: 'Test',
    alias: 'ann',
    username: 'ann@example.org',
    password: 'Example123!',
    passwordconfirm: 'Example123!',
  }))
    fireEvent.change(form.elements.namedItem(name), { target: { value } });
  fireEvent.submit(form);
  expect(await screen.findByText(/Account created/)).toBeVisible();
  expect(calls[0]).toMatchObject({ path: '/sign-up', options: { method: 'POST' } });
  expect(JSON.parse(calls[0].options.body).username).toBe('ann@example.org');
});

it('clears a login error on sign-up and checks password confirmation before sending', async () => {
  open('/log-in', () => response({}, 401));
  fireEvent.submit(button('Sign in').closest('form'));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('link', { name: 'Sign up' }));
  const submit = await screen.findByRole('button', { name: 'Create account' });
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Example123!' } });
  fireEvent.submit(submit.closest('form'));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Passwords don’t match/);
  expect(calls).toHaveLength(1);
});

it('lets users retry a failed game search', async () => {
  open('/home/discover', () => calls.length === 1 && response({}, 503));
  expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t load the games/);
  fireEvent.click(button('Try again'));
  expect(await screen.findByText(game.name)).toBeVisible();
});

it('uses the existing artwork response for the banner without moving the gallery', async () => {
  open('/home/details/42', (path, options, url) => {
    if (path === '/home/details/42')
      return response({
        game: { ...game, screenshots: [{ url: '/first.jpg' }, { url: '/second.jpg' }] },
      });
    if (path === '/home/details/data/42' && !url.includes('section='))
      return response({ ...extra, artwork: ['//images.example/t_720p/art.jpg'] });
  });
  const gallery = await screen.findByAltText('Sky Racer gameplay');
  expect(gallery).toHaveAttribute('src', '/first.jpg');
  const fallback = document.querySelector('.detail-hero .backdrop-art img');
  expect(fallback).toHaveAttribute('src', '/second.jpg');
  const banner = () => document.querySelector('.detail-hero > img');
  await waitFor(() => expect(banner()).toHaveAttribute('src', 'https://images.example/t_1080p/art.jpg'));
  expect(banner()).toHaveClass('opacity-0');
  fireEvent.load(banner());
  expect(banner()).toHaveClass('opacity-100');
  fireEvent.click(button('Next screenshot'));
  expect(screen.getByAltText('Sky Racer gameplay')).toHaveAttribute('src', '/second.jpg');
  expect(banner()).toHaveClass('opacity-100');
  expect(calls.filter((c) => c.url.includes('section=artwork'))).toHaveLength(0);
});

it('keeps a screenshot behind failed artwork and falls back to the cover if needed', async () => {
  open('/home/details/42', (path) => {
    if (path === '/home/details/42')
      return response({
        game: { ...game, coverUrl: '/cover.jpg', screenshots: [{ url: '/only.jpg' }] },
      });
    if (path === '/home/details/data/42') return response({ ...extra, artwork: ['/broken.jpg'] });
  });
  await screen.findByAltText('Enlarge artwork 1');
  const banner = document.querySelector('.detail-hero > img');
  fireEvent.error(banner);
  expect(banner).toHaveClass('opacity-0');
  const fallback = () => document.querySelector('.detail-hero .backdrop-art img');
  expect(fallback()).toHaveAttribute('src', '/only.jpg');
  fireEvent.error(fallback());
  expect(fallback()).toHaveAttribute('src', '/cover.jpg');
});

it('expands both sections but defers requests until nearby and allows screenshot navigation', async () => {
  const observers = new Map();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        this.callback = callback;
      }
      observe(element) {
        observers.set(element, this.callback);
      }
      disconnect() {}
    },
  );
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
  const section = listings.closest('details');
  expect(section.open).toBe(true);
  expect(screen.getByText('Speedrun records').closest('details').open).toBe(true);
  act(() => observers.get(section)([{ isIntersecting: true }]));
  expect(await screen.findByText('No listings available.')).toBeVisible();
  expect(calls.some((c) => c.url.includes('section=runs'))).toBe(false);
  fireEvent.click(listings);
  await waitFor(() => expect(section.open).toBe(false));
});

it('keeps a guest’s game destination through registration and login', async () => {
  open('/home/details/42', (path) => {
    if (path === '/sign-up') return response({ message: 'Created' }, 201);
    if (path === '/') return response({ token: 'mock' });
  });
  fireEvent.click(await screen.findByText('Sign in to save'));
  fireEvent.click(await screen.findByRole('link', { name: 'Sign up' }));
  fireEvent.submit(button('Create account').closest('form'));
  await screen.findByText(/Account created/);
  fireEvent.submit(button('Sign in').closest('form'));
  expect(await screen.findByText('Save game')).toBeVisible();
  expect(router.state.location.pathname).toBe('/home/details/42');
});

it('records guest details locally but keeps dashboard previews out of history', async () => {
  open('/home', (path) => {
    if (path === '/home/featured') return response({ game });
    if (path === '/home/marketplace') return response({}, 503);
  });
  expect(await screen.findByText('Marketplace Activity')).toBeVisible();
  expect(await screen.findByText(/eBay is unavailable/)).toBeVisible();
  expect(localStorage.getItem('rga.recent')).toBeNull();
  fireEvent.click(screen.getByText('View game'));
  await screen.findByText('Sign in to save');
  await waitFor(() =>
    expect(JSON.parse(localStorage.getItem('rga.recent'))).toMatchObject([{ igdbId: 42 }]),
  );
  fireEvent.click(screen.getByText('Dashboard'));
  expect(await screen.findByText('Just now')).toBeVisible();
  expect(calls.some((c) => c.options.method !== 'GET')).toBe(false);
});

it('posts one view for a visible game and saves a listing independently of its game', async () => {
  localStorage.setItem('usertoken', 'mock');
  const listing = {
    itemId: 'v1|101|0',
    title: 'Racer boxed',
    price: { currency: 'USD', value: '9.99' },
    checkedAt: Date.now(),
  };
  open('/home/details/42', (path, options, url) => {
    if (url.includes('section=listings')) return response({ listings: [listing] });
    if (path === '/home/library') return response(JSON.parse(options.body));
    if (path === '/home/library/EBAY_LISTING')
      return response({ items: [{ game, externalId: listing.itemId, listing }] });
    if (path === '/home/featured') return response({ game });
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Save listing' }));
  await screen.findByRole('button', { name: 'Remove listing' });
  expect(button('Save game')).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(screen.getByText('Dashboard'));
  expect(await screen.findByText('Watchlist Alerts')).toBeVisible();
  expect(await screen.findByText('$9.99')).toBeVisible();
  expect(calls.some((c) => c.path === '/home/marketplace')).toBe(false);
  fireEvent.click(screen.getByText('View Watchlist'));
  expect(router.state.location.search).toBe('?tab=ebay');
  fireEvent.click(await screen.findByRole('button', { name: 'Remove listing' }));
  expect(await screen.findByText('Your watchlist is empty')).toBeVisible();
  expect(calls.filter((c) => c.path.endsWith('/view') && c.options.method === 'POST')).toHaveLength(1);
  expect(
    calls.filter((c) => c.options.method === 'PUT').map((c) => JSON.parse(c.options.body).saved),
  ).toEqual([true, false]);
});

it('plays a saved speedrun on demand and keeps unavailable bookmarks removable', async () => {
  localStorage.setItem('usertoken', 'mock');
  const account = session();
  const bookmarks = ['r1', 'r2'].map((externalId) => ({ type: 'SPEEDRUN', externalId }));
  account.userProfile.bookmarks = bookmarks;
  open('/home/collection?tab=speedruns', (path) => {
    if (path === '/home') return response(account);
    if (path === '/home/library/SPEEDRUN')
      return response({
        items: [
          {
            game,
            externalId: 'r1',
            run: {
              username: 'Kim',
              category: 'Any%',
              timeConverted: '0:12:03',
              videoLink: 'https://youtu.be/abcdefghijk',
            },
          },
          { game, externalId: 'r2', unavailable: true },
        ],
      });
  });
  expect(await screen.findByText('Kim · Any% · 0:12:03')).toBeVisible();
  expect(screen.getAllByRole('button', { name: 'Remove speedrun' })).toHaveLength(2);
  expect(screen.getByText('Video unavailable')).toBeVisible();
  expect(document.querySelector('iframe')).toBeNull();
  fireEvent.click(button('Play video'));
  expect(document.querySelector('iframe').src).toContain('autoplay=0');
});

it('waits until the details tab is visible before recording a visit', async () => {
  localStorage.setItem('usertoken', 'mock');
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  open('/home/details/42');
  await screen.findByText('Save game');
  const views = () => calls.filter((c) => c.path.endsWith('/view'));
  expect(views()).toHaveLength(0);
  visibility.mockReturnValue('visible');
  fireEvent(document, new Event('visibilitychange'));
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(views()).toHaveLength(1));
});

it('keeps owned, saved and completed independent and bookmarks individual archive videos', async () => {
  localStorage.setItem('usertoken', 'mock');
  const flags = { isSaved: false, isCompleted: false, inCollection: false };
  const video = { id: 1, name: 'Teaser', video_id: 'abc-_123456' };
  open('/home/details/42', (path, options, url) => {
    if (path === '/home/details/data/42' && !url.includes('section='))
      return response({ related: { gameVideos: [video] } });
    if (path === '/home/details/42' && options.method === 'PUT') {
      const { field, value } = JSON.parse(options.body);
      flags[field] = value;
      return response({ ...flags });
    }
    if (path === '/home/library') return response(JSON.parse(options.body));
    if (path === '/home/library/YOUTUBE')
      return response({ items: [{ game, externalId: video.video_id, title: video.name }] });
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Add to collection' }));
  expect(await screen.findByRole('button', { name: 'In collection' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(button('Save game')).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(button('Mark complete'));
  await screen.findByText('Completed');
  fireEvent.click(button('Save game'));
  await screen.findByText('Saved');
  fireEvent.click(button('Save video'));
  await screen.findByRole('button', { name: 'Remove video' });
  expect(document.querySelector('iframe')).toBeNull();
  fireEvent.click(screen.getByText('Collection'));
  fireEvent.click(await screen.findByText('Owned Games (1)'));
  expect(screen.getByText(game.name)).toBeVisible();
  fireEvent.click(button('Saved Videos (1)'));
  fireEvent.click(await screen.findByText('Play video'));
  expect(document.querySelector('iframe').src).toContain('abc-_123456?autoplay=0');
  fireEvent.click(button('Remove video'));
  expect(await screen.findByText('No saved videos yet')).toBeVisible();
  expect(button('Completed Games (1)')).toBeVisible();
  expect(button('Saved Games (1)')).toBeVisible();
});

it('restores authenticated flags and videos from the server, ignoring obsolete browser previews', async () => {
  localStorage.setItem('usertoken', 'mock');
  const preview = JSON.stringify({
    games: [{ game, field: 'isSaved', value: true }],
    bookmarks: [],
  });
  localStorage.setItem('rga.preview.1', preview);
  const account = session();
  const handler = (path, options, url) => {
    if (path === '/home') return response(structuredClone(account));
    if (options.method === 'PUT') {
      const body = JSON.parse(options.body);
      if (path === '/home/library') {
        account.userProfile.bookmarks = [{ type: body.type, externalId: body.externalId }];
        return response(body);
      }
      const list = {
        isSaved: 'savedGames',
        isCompleted: 'completedGames',
        inCollection: 'ownedGames',
      }[body.field];
      account.userProfile[list] = body.value ? [game] : [];
      return response({ [body.field]: body.value });
    }
    if (path === '/home/details/data/42' && !url.includes('section='))
      return response({
        related: { gameVideos: [{ id: 1, video_id: 'abcdefghijk', name: 'Trailer' }] },
      });
  };
  open('/home/details/42', handler);
  fireEvent.click(await screen.findByRole('button', { name: 'Save game' }));
  await screen.findByText('Saved');
  fireEvent.click(button('Mark complete'));
  await screen.findByText('Completed');
  fireEvent.click(button('Add to collection'));
  await screen.findByText('In collection');
  fireEvent.click(button('Save video'));
  await screen.findByRole('button', { name: 'Remove video' });
  fireEvent.click(button('Saved'));
  await screen.findByText('Save game');
  cleanup();
  router.dispose();
  open('/home/details/42', handler);
  await screen.findByRole('button', { name: 'Remove video' });
  expect(button('Completed')).toHaveAttribute('aria-pressed', 'true');
  expect(button('In collection')).toHaveAttribute('aria-pressed', 'true');
  expect(button('Remove video')).toHaveAttribute('aria-pressed', 'true');
  expect(button('Save game')).toHaveAttribute('aria-pressed', 'false');
  expect(calls.filter((c) => c.options.method === 'PUT')).toHaveLength(5);
  expect(calls.filter((c) => c.path.endsWith('/view') && c.options.method === 'POST')).toHaveLength(2);
  expect(localStorage.getItem('rga.preview.1')).toBe(preview);
});

it('shows real scores and console artwork, and keeps console shortcuts in sync with filters', async () => {
  const snes = { id: 19, name: 'Super Nintendo Entertainment System', displayabbrev: 'SNES' };
  const games = [
    { ...game, originalPlatform: snes.name, rating: 91.7 },
    { ...game, name: 'Unrated', igdbId: 43, originalPlatform: 'Other console', rating: null },
  ];
  open('/home/discover', (path) => {
    if (path === '/home/guest')
      return response({ categoryData: { allData: [{ category: 'Consoles', array: [snes] }] } });
    return response({ games, catalogSize: 25678, hasMore: false });
  });
  expect(await screen.findByText('Explore 25,678 games across generations.')).toBeVisible();
  expect(calls[0].url).toContain('feed=recommended');
  expect(calls[0].url).toContain('includeSize=true');
  const card = screen.getByRole('link', { name: /Rating 92 out of 100 Sky Racer/ });
  expect(card.querySelector('img')).toHaveAttribute('src', '/consoles/snes.png');
  expect(screen.getByRole('link', { name: /Unrated Other console/ })).not.toHaveTextContent('Rating');
  fireEvent.click(button('16-bit'));
  await waitFor(() => expect(calls.at(-1).url).toContain('platform=19&platform=29'));
  expect(calls.at(-1).url).not.toContain('includeSize');
  fireEvent.click(button('Filters 2'));
  fireEvent.click(await screen.findByText(/Original console/));
  expect(button('SNES')).toHaveAttribute('aria-pressed', 'true');
  expect(button('SNES').querySelector('img')).toHaveAttribute('src', '/consoles/snes.png');
  await act(async () => fireEvent.click(button('SNES')));
  expect(button('16-bit')).toHaveAttribute('aria-pressed', 'false');
});

it('shuffles within Hidden Gems but starts a fresh title search across all games', async () => {
  open('/home/discover');
  const feed = await screen.findByLabelText('Game selection');
  fireEvent.change(feed, { target: { value: 'gems' } });
  fireEvent.click(button('Shuffle'));
  await waitFor(() => expect(calls.at(-1).url).toContain('discover=true'));
  expect(calls.at(-1).url).toContain('feed=gems');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sky' } });
  fireEvent.submit(screen.getByRole('search'));
  await waitFor(() => expect(calls.at(-1).url).toContain('search=sky'));
  expect(calls.at(-1).url).toContain('feed=all');
  expect(calls.at(-1).url).not.toContain('discover=true');
});
