import { useEffect, useRef, useState } from 'react';

// Expand immediately, but defer third-party requests until the section approaches the screen.
export default function useMediaSection() {
  const ref = useRef(null);
  const [open, setOpen] = useState(true);
  const [reached, setReached] = useState(() => !window.IntersectionObserver);

  useEffect(() => {
    if (!open || reached) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setReached(true);
      },
      { rootMargin: '300px' },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [open, reached]);

  return {
    active: open && reached,
    details: { ref, open, onToggle: (event) => setOpen(event.currentTarget.open) },
  };
}
