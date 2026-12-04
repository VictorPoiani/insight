/**
 * Marca do Sonnet: uma caneta-tinteiro clássica (corpo, anel, seção e pena
 * com fenda) e o traço de tinta que ela deixa.
 *
 *  - SonnetMark: ícone de traço (24px, currentColor) para menus. Ao passar o
 *    mouse no elemento pai .sn-host, a caneta desliza e escreve a onda.
 *  - SonnetPen: a caneta grande e colorida (laca escura e ouro) da abertura.
 */
import { useId } from 'react';
import './sonnet.css';

export function SonnetMark({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`sn-mark ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* o traço de tinta */}
      <path className="sn-ink" pathLength={1} d="M8 20.6c1.4-1.3 2.7-1.3 4 0s2.6 1.3 4 0 2.6-1.3 4 0" />
      {/* a caneta, desenhada em pé e inclinada a 45° */}
      <g className="sn-pen">
        <g transform="rotate(45 12 12)">
          <path d="M9.6 12.6V4.6a2.4 2.4 0 0 1 4.8 0v8" />
          <path d="M9 12.6h6" />
          <path d="M9.9 12.6l.4 2.6h3.4l.4-2.6" />
          <path d="M10.3 15.2 12 22l1.7-6.8" />
          <path d="M12 18.4v1.8" strokeWidth={1.2} />
        </g>
      </g>
    </svg>
  );
}

/** Caneta-tinteiro da abertura: a ponta fica no canto de baixo à esquerda (≈ 17%, 83%). */
export function SonnetPen({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}l`} x1="0" x2="1">
          <stop offset="0" stopColor="#0f0e17" />
          <stop offset="0.45" stopColor="#3a3552" />
          <stop offset="0.6" stopColor="#24213a" />
          <stop offset="1" stopColor="#0b0a12" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" x2="1">
          <stop offset="0" stopColor="#8a6a2b" />
          <stop offset="0.45" stopColor="#f3d98b" />
          <stop offset="0.7" stopColor="#c99a3d" />
          <stop offset="1" stopColor="#7a5a20" />
        </linearGradient>
      </defs>
      <g transform="rotate(45 32 32)">
        {/* corpo em laca */}
        <rect x="26" y="-2" width="12" height="36" rx="6" fill={`url(#${id}l)`} stroke="rgba(255,255,255,0.22)" strokeWidth="0.6" />
        {/* clipe e anel dourados */}
        <rect x="37.2" y="3" width="2.2" height="19" rx="1.1" fill={`url(#${id}g)`} />
        <rect x="25.6" y="29.5" width="12.8" height="3" rx="0.8" fill={`url(#${id}g)`} />
        {/* seção */}
        <path d="M27 34h10l-1.2 8h-7.6z" fill="#17151f" />
        {/* pena de ouro com fenda e respiro */}
        <path d="M28.2 42h7.6l.6 3.4L32 62l-4.4-16.6z" fill={`url(#${id}g)`} />
        <circle cx="32" cy="48.4" r="1.1" fill="#2a2113" />
        <path d="M32 49.5V61" stroke="#2a2113" strokeWidth="0.7" strokeLinecap="round" />
      </g>
    </svg>
  );
}
