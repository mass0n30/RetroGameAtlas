import { Gamepad2 } from 'lucide-react';
import PropTypes from 'prop-types';

// Cards and guest history carry the original console name, not a Platform record.
const consoles = [
  ['atari2600', 'Atari 2600'],
  ['nes', 'NES', 'Nintendo Entertainment System'],
  ['genesis', 'Genesis', 'Sega Mega Drive/Genesis'],
  ['gb', 'Game Boy'],
  ['snes', 'SNES', 'Super Nintendo Entertainment System'],
  ['ps1', 'PlayStation', 'PS1'],
  ['saturn', 'Saturn', 'Sega Saturn'],
  ['n64', 'Nintendo 64', 'N64'],
  ['gbc', 'Game Boy Color'],
  ['dreamcast', 'Dreamcast'],
  ['ps2', 'PS2', 'PlayStation 2'],
  ['gamecube', 'GameCube', 'Nintendo GameCube'],
  ['gba', 'GBA', 'Game Boy Advance'],
  ['xbox', 'Xbox'],
  ['nds', 'Nintendo DS'],
  ['psp', 'PSP', 'PlayStation Portable'],
  ['xbox360', 'Xbox 360'],
  ['wii', 'Wii'],
  ['ps3', 'PS3', 'PlayStation 3'],
  ['3ds', '3DS', 'Nintendo 3DS'],
];
const byName = new Map();
for (const [icon, label, name] of consoles) {
  const entry = { icon, label };
  byName.set(label, entry);
  if (name) byName.set(name, entry);
}

export default function Platform({ name, label }) {
  if (!name) return null;
  const platform = byName.get(name);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 align-middle" title={name}>
      {platform ? (
        <img
          src={'/consoles/' + platform.icon + '.png'}
          className="size-[1.15rem] shrink-0 object-contain"
          alt=""
        />
      ) : (
        <Gamepad2 size={17} className="shrink-0" aria-hidden />
      )}
      <span className="truncate">{label || platform?.label || name}</span>
    </span>
  );
}
Platform.propTypes = { name: PropTypes.string, label: PropTypes.string };
