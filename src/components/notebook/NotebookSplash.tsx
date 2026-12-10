'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { NOTEBOOK_NAME } from '@/lib/notebook/copy';
import { SonnetMark } from './SonnetMark';
import { SonnetGlyphArt } from './SonnetShuffle';
import { SONNET_GLYPHS } from './sonnetGlyphs';

/** a abertura dura sempre isto */
export const SPLASH_MS = 5000;

/**
 * Linha do tempo da colagem (ms desde o início): o S passa pelos 14 estilos,
 * rápido no começo e desacelerando como uma roleta; em CHIP_AT bate a logo
 * oficial e o resto do nome cai no lugar, letra por letra.
 */
const GAPS = [0, 110, 110, 115, 120, 130, 140, 155, 170, 190, 215, 245, 280, 320];
const STEPS = GAPS.reduce<number[]>((acc, g, i) => [...acc, (i ? acc[i - 1] : 350) + g], []);
const CHIP_AT = STEPS[STEPS.length - 1] + 380;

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

/** ordem dos estilos sorteada uma vez por abertura (mesma semente nas duas telas) */
function orderFor(seed: number) {
  const o = SONNET_GLYPHS.map((_, i) => i);
  let s = Math.floor(seed * 1000) % 2147483647 || 1;
  for (let i = o.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}

function Panel({ leaving = false }: { leaving?: boolean }) {
  const [vars, setVars] = useState<Record<string, string>>({});
  const [step, setStep] = useState(-1);
  const [order, setOrder] = useState<number[]>([]);

  useLayoutEffect(() => {
    const t0 = openedAt();
    const off = Math.min(SPLASH_MS, performance.now() - t0);
    setVars({ '--sn-off': `-${Math.round(off)}ms` });
    setOrder(orderFor(t0));
  }, []);

  // a roleta de S: continua de onde estava se a tela foi trocada no meio
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elapsed = performance.now() - openedAt();
    const timers: number[] = [];
    STEPS.forEach((at, i) => {
      if (at + 150 < elapsed) return;
      timers.push(window.setTimeout(() => setStep(i), Math.max(0, at - elapsed)));
    });
    timers.push(window.setTimeout(() => setStep(-2), Math.max(0, CHIP_AT - elapsed)));
    if (elapsed >= CHIP_AT) setStep(-2);
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const g = step >= 0 && order.length ? SONNET_GLYPHS[order[step % order.length]] : null;
  return (
    <div className="nb-splash" data-leaving={leaving} role="status" aria-label={`Abrindo o ${NOTEBOOK_NAME}`}>
      <div className="nb-splash-inner sn-open" style={vars as React.CSSProperties}>
        <div className="sn-stage">
          <span className="sn-chip" aria-hidden="true">
            {g && <SonnetGlyphArt key={step} g={g} className="sn-chip-roll" />}
            <SonnetMark className="sn-chip-final" />
          </span>
          <span className="sn-name" aria-hidden="true">
            {NOTEBOOK_NAME.slice(1)
              .split('')
              .map((c, i) => (
                <i key={i} style={{ '--k': i } as React.CSSProperties}>
                  {c}
                </i>
              ))}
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
 * completa os 5 segundos e se desfaz.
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
