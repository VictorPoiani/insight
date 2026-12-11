'use client';

import { useEffect, useRef } from 'react';

/** Fecha com Esc (modais e painéis). `enabled: false` desliga, ex.: durante um envio. */
export function useEscape(onEscape: () => void, enabled = true) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      cb.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
