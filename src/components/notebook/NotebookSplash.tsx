'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NOTEBOOK_NAME } from '@/lib/notebook/copy';
import { SonnetPen } from './SonnetMark';

/** a abertura dura sempre isto */
export const SPLASH_MS = 3000;

declare global {
  interface Window {
    __snOpenAt?: number;
  }
}

/** quando a abertura começou nesta visita (a tela de "carregando" e a de "pronto" dividem o mesmo relógio) */
function openedAt() {
  if (typeof window === 'undefined') return 0;
  if (!window.__snOpenAt || performance.now() - window.__snOpenAt > SPLASH_MS + 1500) window.__snOpenAt = performance.now();
  return window.__snOpenAt;
}

function Panel({ leaving = false }: { leaving?: boolean }) {
  const name = useRef<HTMLSpanElement>(null);
  const [vars, setVars] = useState<Record<string, string>>({});
  useLayoutEffect(() => {
    const off = Math.min(SPLASH_MS, performance.now() - openedAt());
    setVars({ '--sn-off': `-${Math.round(off)}ms`, '--sn-w': `${name.current?.offsetWidth || 230}px` });
  }, []);
  return (
    <div className="nb-splash" data-leaving={leaving} role="status" aria-label={`Abrindo o ${NOTEBOOK_NAME}`}>
      <div className="nb-splash-inner sn-open" style={vars as React.CSSProperties}>
        <div className="sn-stage">
          <span ref={name} className="sn-name">
            {NOTEBOOK_NAME}
          </span>
          <svg className="sn-flourish" viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true">
            <path pathLength={1} d="M4 9c30-7 60 6 96 1s62-7 86-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="195" cy="9" r="3" fill="currentColor" />
          </svg>
          <span className="sn-penbox" aria-hidden="true">
            <SonnetPen />
          </span>
        </div>
        <span className="sn-progress" aria-hidden="true">
          <i />
        </span>
        <p className="sn-caption">Preparando sua mesa</p>
      </div>
    </div>
  );
}

/** Tela de abertura enquanto confere o acesso. */
export function NotebookSplash() {
  return <Panel />;
}

/**
 * Saída da abertura: a área de trabalho já montou por baixo; a abertura
 * completa os 3 segundos e se desfaz.
 */
export function NotebookSplashExit() {
  const [state, setState] = useState<'show' | 'leaving' | 'gone'>('show');
  useEffect(() => {
    const hold = Math.max(0, SPLASH_MS - (performance.now() - openedAt()));
    const t1 = window.setTimeout(() => setState('leaving'), hold);
    const t2 = window.setTimeout(() => {
      setState('gone');
      window.__snOpenAt = undefined;
    }, hold + 520);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);
  if (state === 'gone') return null;
  return <Panel leaving={state === 'leaving'} />;
}
