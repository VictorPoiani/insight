'use client';

/**
 * "S" que troca de estilo: ao passar o mouse no botão do Sonnet, o ícone
 * passa por 14 letras S diferentes (colagem, gótica, neon, pixel, caderno…):
 * as muitas formas possíveis de escrever. Os contornos vêm prontos em
 * sonnetGlyphs.ts (carregado só no primeiro hover), sem baixar fonte nenhuma.
 */
import { useEffect, useRef, useState } from 'react';
import type { SonnetGlyph } from './sonnetGlyphs';

let cache: SonnetGlyph[] | null = null;
let loading: Promise<SonnetGlyph[]> | null = null;
function loadGlyphs() {
  if (cache) return Promise.resolve(cache);
  loading ??= import('./sonnetGlyphs').then((m) => (cache = m.SONNET_GLYPHS));
  return loading;
}

/** Uma letra S estilizada (viewBox 32×32). */
export function SonnetGlyphArt({ g, className = '' }: { g: SonnetGlyph; className?: string }) {
  const paper =
    g.paper === 'card' ? <rect x="3" y="3" width="26" height="26" rx="4" fill={g.bg} />
    : g.paper === 'circle' ? <circle cx="16" cy="16" r="13.5" fill={g.bg} />
    : g.paper === 'lined' ? (
      <g>
        <rect x="3.5" y="3" width="25" height="26" rx="1.5" fill={g.bg} />
        {[9, 13.5, 18, 22.5, 27].map((y) => (
          <line key={y} x1="3.5" x2="28.5" y1={y} y2={y} stroke="#9cc3f0" strokeWidth="0.5" />
        ))}
        <line x1="8" x2="8" y1="3" y2="29" stroke="#f08a8a" strokeWidth="0.5" />
      </g>
    )
    : g.paperPath ? <path d={g.paperPath} fill={g.bg} />
    : null;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="snGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a5a20" />
          <stop offset="0.35" stopColor="#f3d98b" />
          <stop offset="0.6" stopColor="#c99a3d" />
          <stop offset="1" stopColor="#f6e2a6" />
        </linearGradient>
        <filter id="snGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.9" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g transform={`rotate(${g.rot} 16 16)`}>
        {paper && <g style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.35))' }}>{paper}</g>}
        {g.shadow && <path d={g.d} fill={g.shadow} transform="translate(1.2 1.2)" />}
        <path
          d={g.d}
          fill={g.fg}
          stroke={g.stroke}
          strokeWidth={g.stroke ? 1.4 : undefined}
          paintOrder="stroke"
          strokeLinejoin="round"
          filter={g.glow ? 'url(#snGlow)' : undefined}
        />
      </g>
    </svg>
  );
}

/**
 * Enquanto `active`, troca de S a cada ~130 ms (ordem embaralhada, sem repetir
 * em seguida). Fora do hover não renderiza nada: o ícone normal aparece.
 */
export function SonnetShuffle({ active, className = '' }: { active: boolean; className?: string }) {
  const [glyphs, setGlyphs] = useState<SonnetGlyph[] | null>(cache);
  const [i, setI] = useState(0);
  const order = useRef<number[]>([]);
  const last = useRef(-1);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    void loadGlyphs().then((g) => alive && setGlyphs(g));
    return () => {
      alive = false;
    };
  }, [active]);

  useEffect(() => {
    if (!active || !glyphs) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = () => {
      if (!order.current.length) {
        const o = glyphs.map((_, k) => k);
        for (let k = o.length - 1; k > 0; k--) {
          const j = Math.floor(Math.random() * (k + 1));
          [o[k], o[j]] = [o[j], o[k]];
        }
        order.current = o;
      }
      // fora do setState: o updater roda duas vezes no modo estrito
      let n = order.current.shift() ?? 0;
      if (n === last.current && order.current.length) n = order.current.shift() ?? 0;
      last.current = n;
      setI(n);
    };
    next();
    if (reduce) return;
    const t = window.setInterval(next, 130);
    return () => window.clearInterval(t);
  }, [active, glyphs]);

  if (!active || !glyphs) return null;
  const g = glyphs[i % glyphs.length] ?? glyphs[0];
  return (
    <span className={`sn-shuffle ${className}`} aria-hidden="true">
      <SonnetGlyphArt key={g.id} g={g} className="sn-shuffle-art" />
    </span>
  );
}
