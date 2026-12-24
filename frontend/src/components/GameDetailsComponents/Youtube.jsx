import { useState } from 'react';
import { Play } from 'lucide-react';
import PropTypes from 'prop-types';

export default function Video({ title, url, id }) {
  const [active, setActive] = useState(false);
  let twitch;
  if (url) {
    try {
      const parsed = new URL(url);
      if (/^(www\.|m\.)?youtube\.com$/.test(parsed.hostname)) id = parsed.searchParams.get('v');
      if (parsed.hostname === 'youtu.be') id = parsed.pathname.slice(1);
      if (/^(www\.)?twitch\.tv$/.test(parsed.hostname))
        twitch = parsed.pathname.match(/^\/videos\/(\d+)/)?.[1];
    } catch {
      return null;
    }
  }
  if (!twitch && (!id || !/^[\w-]{11}$/.test(id))) return null;
  const src = twitch
    ? 'https://player.twitch.tv/?video=' + twitch + '&parent=' + location.hostname
    : 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1';
  if (active)
    return (
      <iframe
        title={title}
        src={src}
        allow="autoplay; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-xl"
      />
    );
  return (
    <button
      className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-xl bg-surface-elevated"
      onClick={() => setActive(true)}
    >
      {!twitch && (
        <img
          className="absolute size-full object-cover opacity-60"
          alt=""
          loading="lazy"
          src={'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'}
        />
      )}
      <span className="primary relative">
        <Play size={16} />
        Play {twitch ? 'Twitch' : 'YouTube'} video
      </span>
    </button>
  );
}
Video.propTypes = { title: PropTypes.string, url: PropTypes.string, id: PropTypes.string };
