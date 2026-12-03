'use client';

import { useEffect, useState } from 'react';
import { NOTEBOOK_NAME } from '@/lib/notebook/copy';
import { SonnetMark } from './SonnetMark';

const SEEN_KEY = 'insight-nb-intro';

function Panel({ leaving = false }: { leaving?: boolean }) {
  return (
    <div className="nb-splash" data-leaving={leaving} role="status" aria-label={`Abrindo o ${NOTEBOOK_NAME}`}>
      <div className="nb-splash-inner">
        <SonnetMark motion="draw" className="nb-splash-mark" />
        <p className="nb-splash-name sn-word">{NOTEBOOK_NAME}</p>
        <span className="nb-splash-bar" aria-hidden="true" />
      </div>
    </div>
  );
}

/** Tela de abertura enquanto confere o acesso. */
export function NotebookSplash() {
  return <Panel />;
}

/**
 * Saída da abertura quando a área de trabalho monta: na primeira visita da
 * sessão a marca termina de desenhar e a tela se abre; depois, só um fade curto.
 */
export function NotebookSplashExit() {
  const [state, setState] = useState<'show' | 'leaving' | 'gone'>('show');
  useEffect(() => {
    let first = true;
    try {
      first = sessionStorage.getItem(SEEN_KEY) !== '1';
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignora */
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = reduce ? 0 : first ? 1500 : 120;
    const t1 = window.setTimeout(() => setState('leaving'), hold);
    const t2 = window.setTimeout(() => setState('gone'), hold + (reduce ? 0 : 520));
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);
  if (state === 'gone') return null;
  return <Panel leaving={state === 'leaving'} />;
}
