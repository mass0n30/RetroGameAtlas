import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { api } from '../../api';
import GameDetailsData from './GameDetailsData';
import Rating from './Rating';
import Storyline from './Storyline';
import Speedruns from './Speedruns';

vi.mock('../../api', () => ({ api: vi.fn() }));
afterEach(() => {
  vi.resetAllMocks();
});

it.each([
  ['C', 'Crating.png'],
  ['E', 'Erating.png'],
  ['E10+', 'E10rating.png'],
  ['T', 'Trating.png'],
  ['M', 'Mrating.png'],
  ['AO', 'AOrating.svg'],
  ['RP', 'RPrating.svg'],
])('maps ESRB %s to its logo and falls back if the image fails', (rating, filename) => {
  render(<Rating rating={rating} />);
  const image = screen.getByRole('img', { name: /ESRB/ });
  expect(image).toHaveAttribute('src', '/ratings/' + filename);
  fireEvent.error(image);
  expect(screen.getByText(image.alt)).toBeVisible();
});

it('does not guess the rating when it is missing', () => {
  render(<Rating />);
  expect(screen.getByText('ESRB rating unavailable')).toBeVisible();
});

it('keeps storyline open while reading, and closes on toggle, outside click or Escape', () => {
  render(<Storyline text="A long time ago" />);
  const toggle = screen.getByRole('button', { name: 'Storyline' });
  fireEvent.click(toggle);
  const panel = screen.getByRole('region', { name: 'Storyline' });
  expect(panel).toHaveFocus();
  fireEvent.click(screen.getByText('A long time ago'));
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  fireEvent.click(document.body);
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  fireEvent.keyDown(panel, { key: 'Escape' });
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

it('loads a YouTube frame only on request and clears it on switching clips', async () => {
  api.mockImplementation(async (path) => {
    if (path.endsWith('section=listings')) return { listings: [] };
    if (path.endsWith('section=runs')) return { runs: [] };
    return {
      related: {
        gameVideos: [
          { id: 1, name: 'Trailer', video_id: 'abcdefghijk' },
          { id: 2, name: 'Gameplay', video_id: 'lmnopqrstuv' },
        ],
      },
    };
  });
  render(<GameDetailsData id={42} />);
  const play = await screen.findByRole('button', { name: 'Play YouTube video: Trailer' });
  expect(document.querySelector('iframe')).toBeNull();
  expect(play).toHaveTextContent('');
  fireEvent.click(play);
  expect(screen.getByTitle('Trailer').src).toContain('/embed/abcdefghijk?autoplay=0');
  fireEvent.error(screen.getByTitle('Trailer'));
  expect(screen.getByText('Video unavailable')).toBeVisible();
  expect(screen.getByText('Watch on YouTube')).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=abcdefghijk',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Gameplay' }));
  expect(document.querySelector('iframe')).toBeNull();
  expect(screen.getByRole('button', { name: 'Play YouTube video: Gameplay' })).toBeVisible();
});

const categories = {
  runs: [
    { id: 'any', name: 'Any%' },
    { id: 'all', name: '100%' },
  ],
};
const noVideo = {
  runId: '1',
  username: 'Alex',
  videoLink: 'bad link',
  runLink: 'https://example.org/1',
};
const youtube = { runId: '2', username: 'Sam', videoLink: 'https://youtu.be/abcdefghijk?t=4' };
const twitch = { runId: '3', username: 'Kim', videoLink: 'https://www.twitch.tv/videos/1234' };

it('opens on the first supported replay, keeps other ranks accessible and respects category changes', async () => {
  api
    .mockResolvedValueOnce(categories)
    .mockResolvedValueOnce({ records: [noVideo, youtube, twitch] })
    .mockResolvedValueOnce({ records: [noVideo] });
  render(<Speedruns id={42} />);
  expect(screen.getByText('Speedrun records').closest('details')).toHaveAttribute('open');
  expect(await screen.findByRole('button', { name: /Play YouTube video/ })).toBeVisible();
  expect(api).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('button', { name: /#2 Sam/ })).toHaveAttribute('aria-pressed', 'true');
  expect(document.querySelector('iframe')).toBeNull();
  fireEvent.click(screen.getByText('Kim'));
  fireEvent.click(screen.getByRole('button', { name: /Play Twitch video/ }));
  expect(screen.getByTitle('Speedrun replay by Kim').src).toContain('autoplay=false');
  fireEvent.change(screen.getByLabelText('Run category'), { target: { value: 'all' } });
  expect(await screen.findByText('Video unavailable')).toBeVisible();
  expect(screen.getByText('View run')).toHaveAttribute('href', noVideo.runLink);
  expect(document.querySelector('iframe')).toBeNull();
});

it('continues past an empty category and stops searching once a replay is found', async () => {
  api
    .mockResolvedValueOnce(categories)
    .mockResolvedValueOnce({ records: [] })
    .mockResolvedValueOnce({ records: [youtube] });
  render(<Speedruns id={42} />);
  expect(await screen.findByText('Sam')).toBeVisible();
  expect(screen.getByLabelText('Run category')).toHaveValue('all');
});

it('handles no available speedrun categories', async () => {
  api.mockResolvedValueOnce({ runs: [] });
  render(<Speedruns id={42} />);
  expect(await screen.findByText('No records available.')).toBeVisible();
});

it('keeps the first leaderboard when a later category fails to load', async () => {
  api
    .mockResolvedValueOnce(categories)
    .mockResolvedValueOnce({ records: [noVideo] })
    .mockRejectedValueOnce(new Error('Unavailable'));
  render(<Speedruns id={42} />);
  expect(await screen.findByText('Alex')).toBeVisible();
  expect(screen.getByText('Video unavailable')).toBeVisible();
});

it('retries the failed category without requesting earlier leaderboards again', async () => {
  api
    .mockResolvedValueOnce(categories)
    .mockResolvedValueOnce({ records: [] })
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ records: [youtube] });
  render(<Speedruns id={42} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Sam')).toBeVisible();
  expect(api.mock.calls.map(([path]) => path)).toEqual([
    '/home/details/data/42?section=runs',
    '/home/details/data/runs/any',
    '/home/details/data/runs/all',
    '/home/details/data/runs/all',
  ]);
});

it('cancels a queued retry when the user leaves the game', async () => {
  vi.useFakeTimers();
  try {
    api.mockRejectedValueOnce(new TypeError('Network interrupted'));
    const { unmount } = render(<Speedruns id={42} />);
    await vi.advanceTimersByTimeAsync(100);
    unmount();
    await vi.advanceTimersByTimeAsync(1000);
    expect(api).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
