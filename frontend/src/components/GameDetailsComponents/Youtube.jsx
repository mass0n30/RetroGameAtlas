import { useState } from 'react';
import { ArrowUpRight, Play, VideoOff } from 'lucide-react';
import PropTypes from 'prop-types';

export default function Video({ title, source, opened = false }) {
  const [active, setActive] = useState(opened);
  const [failed, setFailed] = useState(false);
  const unavailable = (
    <p
      className="flex aspect-video items-center justify-center gap-2 rounded-xl bg-surface text-sm"
      role="status"
    >
      <VideoOff size={18} aria-hidden /> Video unavailable
    </p>
  );
  if (!source) return unavailable;

  const { youtube, twitch } = source;
  const provider = twitch ? 'Twitch' : 'YouTube';
  const src = twitch
    ? 'https://player.twitch.tv/?video=' + twitch + '&parent=' + location.hostname + '&autoplay=false'
    : 'https://www.youtube-nocookie.com/embed/' + youtube + '?autoplay=0';
  if (active)
    return (
      <div className="min-w-0">
        {failed ? (
          unavailable
        ) : (
          <iframe
            title={title}
            src={src}
            allowFullScreen
            onErrorCapture={() => setFailed(true)}
            className="block aspect-video w-full rounded-xl"
          />
        )}
        <a
          className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-blue-300 hover:underline"
          href={
            twitch
              ? 'https://www.twitch.tv/videos/' + twitch
              : 'https://www.youtube.com/watch?v=' + youtube
          }
          target="_blank"
          rel="noreferrer"
        >
          Watch on {provider} <ArrowUpRight size={16} aria-hidden />
        </a>
      </div>
    );
  return (
    <button
      className="group relative grid aspect-video w-full place-items-center overflow-hidden rounded-xl bg-surface-elevated"
      aria-label={`Play ${provider} video: ${title}`}
      onClick={() => setActive(true)}
    >
      {youtube && (
        <img
          className="absolute size-full object-cover brightness-90 transition duration-300 group-hover:brightness-100"
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          src={'https://i.ytimg.com/vi/' + youtube + '/hqdefault.jpg'}
        />
      )}
      <span className="relative opacity-85 drop-shadow-lg transition duration-200 group-hover:scale-110 group-hover:opacity-100 group-focus-visible:scale-110 group-active:scale-95">
        {twitch ? (
          <span className="flex items-center gap-2 font-bold">
            <Play fill="currentColor" size={20} /> Twitch
          </span>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 160 110" className="w-16">
            <path
              d="M154.3 17.5c-1.8-6.7-7.1-12-13.8-13.8C128.4.4 79.7.4 79.7.4S31 .5 18.9 3.8c-6.7 1.8-12 7.1-13.8 13.8C1.9 29.7 1.9 55 1.9 55s0 25.3 3.3 37.5c1.8 6.7 7.1 12 13.8 13.8 12.1 3.3 60.8 3.3 60.8 3.3s48.7 0 60.8-3.3c6.7-1.8 12-7.1 13.8-13.8 3.3-12.1 3.3-37.5 3.3-37.5s-.1-25.3-3.4-37.5z"
              fill="red"
            />
            <path d="M104.6 55L64.2 31.6v46.8z" fill="#fff" />
          </svg>
        )}
      </span>
    </button>
  );
}
Video.propTypes = {
  opened: PropTypes.bool,
  title: PropTypes.string,
  source: PropTypes.shape({ youtube: PropTypes.string, twitch: PropTypes.string }),
};
