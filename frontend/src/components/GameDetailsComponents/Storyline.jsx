import { useEffect, useRef, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import PropTypes from 'prop-types';

export default function Storyline({ text }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    if (!open) return;
    panel.current.focus({ preventScroll: true });

    function dismiss(event) {
      if (!panel.current.contains(event.target) && !toggle.current.contains(event.target))
        setOpen(false);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current.focus({ preventScroll: true });
      }
    }
    document.addEventListener('click', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('click', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <>
      <button
        ref={toggle}
        className="absolute top-4 right-4 z-10 flex min-h-11 items-center gap-2 rounded-lg border border-white/15 bg-background/75 px-4 text-sm font-bold backdrop-blur-sm transition-colors hover:bg-surface-elevated"
        aria-expanded={open}
        aria-controls="game-storyline"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={18} aria-hidden /> : <BookOpen size={18} aria-hidden />}
        Storyline
      </button>
      <section
        id="game-storyline"
        ref={panel}
        role="region"
        aria-label="Storyline"
        aria-hidden={!open}
        tabIndex={open ? 0 : -1}
        className={`absolute top-[4.5rem] right-4 left-4 z-10 ml-auto max-h-[min(60dvh,calc(100%-5.5rem))] max-w-[36rem] overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-background/85 p-5 shadow-2xl backdrop-blur-md duration-200 sm:p-6 sm:left-[32%] sm:max-w-[46rem] [scrollbar-width:thin] ${open ? 'visible translate-y-0 opacity-100 transition-[opacity,translate]' : 'pointer-events-none invisible -translate-y-2 opacity-0 transition-[opacity,translate,visibility]'}`}
      >
        <p className="leading-7 whitespace-pre-line text-slate-100 [overflow-wrap:anywhere]">{text}</p>
      </section>
    </>
  );
}
Storyline.propTypes = { text: PropTypes.string.isRequired };
