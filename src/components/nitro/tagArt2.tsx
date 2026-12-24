/**
 * Tags ilustradas — pacote 2 (dez/2026): Memes BR, Games, Leitura & Escrita e Vibes.
 * Mesmo formato de tagArt.tsx: ícone 16×16 + cenário 120×20 animado (classes ta-*).
 */
import type { ReactNode } from 'react';
import type { TagArt } from './tagArt';

const K = '#0b1020';

/** Repete um padrão 2× na horizontal para rolar sem emenda. */
function Loop({ children, cls = 'ta-scroll' }: { children: ReactNode; cls?: string }) {
  return (
    <g className={cls}>
      {children}
      <g transform="translate(120 0)">{children}</g>
    </g>
  );
}

function star4(x: number, y: number, s: number) {
  return `M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z`;
}

function Twinkles({ pts, color }: { pts: [number, number, number][]; color: string }) {
  return (
    <>
      {pts.map(([x, y, s], i) => (
        <path key={i} className="ta-twinkle" style={{ animationDelay: `${i * 0.45}s`, transformOrigin: `${x}px ${y}px` }} d={star4(x, y, s)} fill={color} />
      ))}
    </>
  );
}

function Rise({ xs, color, shape = 'dot' }: { xs: number[]; color: string; shape?: 'dot' | 'heart' | 'note' | 'z' }) {
  return (
    <>
      {xs.map((x, i) => {
        const st = { animationDelay: `${(i * 0.55) % 2.8}s`, transformOrigin: `${x}px 16px` };
        if (shape === 'heart')
          return <path key={i} className="ta-rise" style={st} d={`M${x} 17.5 c-2.2 -1.4 -2.6 -2.8 -1.6 -3.6 c0.7 -0.5 1.4 -0.2 1.6 0.4 c0.2 -0.6 0.9 -0.9 1.6 -0.4 c1 0.8 0.6 2.2 -1.6 3.6 Z`} fill={color} />;
        if (shape === 'z')
          return <text key={i} className="ta-rise" style={st} x={x} y="17" fontSize="5" fontWeight="700" fill={color}>z</text>;
        if (shape === 'note')
          return <path key={i} className="ta-rise" style={st} d={`M${x} 17 a1.1 0.9 0 1 1 1 -0.8 V12 l2 -0.6 V13`} fill="none" stroke={color} strokeWidth="0.7" />;
        return <circle key={i} className="ta-rise" style={st} cx={x} cy="16" r="1" fill={color} />;
      })}
    </>
  );
}

function Book({ x, y, w, h, c, spine = '#fff' }: { x: number; y: number; w: number; h: number; c: string; spine?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="0.4" fill={c} stroke={K} strokeWidth="0.5" />
      <line x1={x + 0.8} x2={x + w - 0.8} y1={y + 1.4} y2={y + 1.4} stroke={spine} strokeOpacity="0.7" strokeWidth="0.4" />
      <line x1={x + 0.8} x2={x + w - 0.8} y1={y + h - 1.4} y2={y + h - 1.4} stroke={spine} strokeOpacity="0.7" strokeWidth="0.4" />
    </g>
  );
}

export const TAG_ART2: Record<string, TagArt> = {
  // ============================================================ MEMES BR
  'tag-aceita': {
    icon: (
      <g>
        <path d="M2.4 9 C2.4 5, 5 2.6, 8 2.6 C11 2.6, 13.6 5, 13.6 9 Z" fill="#fde68a" stroke={K} strokeWidth="0.9" />
        <path d="M5 13.6 C5 11, 11 11, 11 13.6" fill="none" stroke={K} strokeWidth="0.9" />
        <rect x="2" y="8.6" width="12" height="2.4" rx="1.2" fill="#f59e0b" stroke={K} strokeWidth="0.8" />
        <path d="M5.2 6.6 q0.8 -0.8 1.6 0 M9.2 6.6 q0.8 -0.8 1.6 0" fill="none" stroke={K} strokeWidth="0.7" strokeLinecap="round" />
        <path d="M4.6 7.6 v1.6" stroke="#38bdf8" strokeWidth="0.8" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[[64, 0], [78, 0.6], [92, 1.2], [104, 0.3], [114, 0.9]].map(([x, d]) => (
          <path key={x} className="ta-fall" style={{ animationDelay: `${d}s` }} d={`M${x} -3 q1 1.6 0 2.4 q-1 -0.8 0 -2.4 Z`} fill="#7dd3fc" />
        ))}
        <path className="ta-pulse" style={{ transformOrigin: '98px 10px' }} d="M90 10 c0 -4 6 -5 8 -1 c2 -4 8 -3 8 1 c0 4 -8 8 -8 8 c0 0 -8 -4 -8 -8 Z" fill="#fca5a5" opacity="0.3" />
      </g>
    ),
  },
  'tag-chama-pix': {
    icon: (
      <g>
        <path d="M8 1.4 L14.6 8 L8 14.6 L1.4 8 Z" fill="#32bcad" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M4.6 8 L8 4.6 L11.4 8 L8 11.4 Z" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" />
        <circle cx="8" cy="8" r="1" fill="#fff" />
      </g>
    ),
    scene: (
      <g>
        <Rise xs={[66, 80, 94, 106, 116]} color="#5eead4" />
        {[0, 1, 2].map((i) => (
          <text key={i} className="ta-rise" style={{ animationDelay: `${i * 0.9}s`, transformOrigin: `${72 + i * 18}px 16px` }} x={72 + i * 18} y="17" fontSize="5.4" fontWeight="800" fill="#ccfbf1">$</text>
        ))}
      </g>
    ),
  },
  'tag-ranco': {
    icon: (
      <g>
        <circle cx="8" cy="8" r="6.4" fill="#a3e635" stroke={K} strokeWidth="0.9" />
        <path d="M4.2 6 L6.8 7 M11.8 6 L9.2 7" stroke={K} strokeWidth="0.9" strokeLinecap="round" />
        <circle cx="5.8" cy="8" r="0.7" fill={K} />
        <circle cx="10.2" cy="8" r="0.7" fill={K} />
        <path d="M5.4 11.6 q2.6 -1.6 5.2 0" fill="none" stroke={K} strokeWidth="0.9" strokeLinecap="round" />
        <path d="M11.4 2.4 l1 1.6 l1.4 -1 l-0.4 1.8" fill="none" stroke="#dc2626" strokeWidth="0.8" />
      </g>
    ),
    scene: (
      <g>
        <g className="ta-glitch">
          {[70, 84, 98, 112].map((x, i) => (
            <path key={x} d={`M${x} ${6 + (i % 2) * 6} l2 -2 l2 2 l2 -2`} fill="none" stroke="#4d7c0f" strokeOpacity="0.6" strokeWidth="0.9" />
          ))}
        </g>
        <circle className="ta-pulse" style={{ transformOrigin: '100px 10px' }} cx="100" cy="10" r="8" fill="#84cc16" opacity="0.18" />
      </g>
    ),
  },
  'tag-ta-pago': {
    icon: (
      <g>
        <rect x="1" y="6.6" width="2.2" height="2.8" rx="0.5" fill="#334155" stroke={K} strokeWidth="0.6" />
        <rect x="3" y="5" width="2.2" height="6" rx="0.6" fill="#475569" stroke={K} strokeWidth="0.6" />
        <rect x="5.2" y="7.4" width="5.6" height="1.2" fill="#94a3b8" stroke={K} strokeWidth="0.5" />
        <rect x="10.8" y="5" width="2.2" height="6" rx="0.6" fill="#475569" stroke={K} strokeWidth="0.6" />
        <rect x="12.8" y="6.6" width="2.2" height="2.8" rx="0.5" fill="#334155" stroke={K} strokeWidth="0.6" />
        <path d="M5.4 13 l1.6 1.6 l3.6 -3.6" fill="none" stroke="#22c55e" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <path className="ta-draw" d="M60 14 L72 14 L75 6 L79 18 L83 10 L86 14 L120 14" fill="none" stroke="#4ade80" strokeWidth="0.9" />
        <Rise xs={[96, 110]} color="#86efac" />
      </g>
    ),
  },
  'tag-sem-condicoes': {
    icon: (
      <g>
        <circle cx="8" cy="8.4" r="6.2" fill="#facc15" stroke={K} strokeWidth="0.9" />
        <path d="M4 6.6 l2 1 l-2 1 M12 6.6 l-2 1 l2 1" fill="none" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M4.6 10.4 q3.4 4 6.8 0 Z" fill="#7f1d1d" stroke={K} strokeWidth="0.7" />
        <path d="M2.4 6 q-1.2 1.6 -0.6 3" fill="none" stroke="#38bdf8" strokeWidth="0.9" strokeLinecap="round" />
        <path d="M13.6 6 q1.2 1.6 0.6 3" fill="none" stroke="#38bdf8" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {['K', 'K', 'K', 'K', 'K'].map((c, i) => (
          <text key={i} className="ta-bob" style={{ animationDelay: `${i * 0.18}s` }} x={66 + i * 11} y={11 + (i % 2) * 4} fontSize="6" fontWeight="800" fill="#fde047" opacity="0.55">{c}</text>
        ))}
      </g>
    ),
  },
  'tag-faz-o-l': {
    icon: (
      <g>
        <path d="M3 2.6 h3.4 v8.2 h6.6 v3 H3 Z" fill="#f43f5e" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M8.6 3 h5 v6 h-5 Z" fill="#fff7ed" stroke={K} strokeWidth="0.7" />
        <path d="M9.6 4.6 h3 M9.6 6 h3 M9.6 7.4 h2" stroke="#9f1239" strokeWidth="0.5" />
      </g>
    ),
    scene: (
      <g>
        <Book x={78} y={6} w={4} h={12} c="#f43f5e" />
        <Book x={83} y={4} w={4.4} h={14} c="#fb923c" />
        <Book x={88.4} y={7} w={3.6} h={11} c="#facc15" />
        <g className="ta-swing" style={{ transformOrigin: '96px 18px' }}><Book x={93} y={5} w={4} h={13} c="#a78bfa" /></g>
        <Twinkles pts={[[106, 6, 1.6], [114, 12, 1.2]]} color="#fecdd3" />
      </g>
    ),
  },
  'tag-cringe': {
    icon: (
      <g>
        <circle cx="8" cy="8" r="6.4" fill="#fbbf24" stroke={K} strokeWidth="0.9" />
        <path d="M4.4 6.8 h2.4 M9.2 6.8 h2.4" stroke={K} strokeWidth="0.9" strokeLinecap="round" />
        <rect x="4.4" y="9.4" width="7.2" height="2.6" rx="0.6" fill="#fff" stroke={K} strokeWidth="0.7" />
        <path d="M6.2 9.4 v2.6 M8 9.4 v2.6 M9.8 9.4 v2.6" stroke={K} strokeWidth="0.4" />
        <path d="M12.6 3 q1.2 1 0.6 2.2" fill="none" stroke="#38bdf8" strokeWidth="0.8" />
      </g>
    ),
    scene: (
      <g>
        {[0, 1, 2].map((i) => (
          <g key={i} className="ta-rise" style={{ animationDelay: `${i * 0.9}s`, transformOrigin: `${70 + i * 18}px 16px` }}>
            <circle cx={70 + i * 18} cy="15" r="2.6" fill="#fde047" stroke={K} strokeWidth="0.4" />
            <path d={`M${68.6 + i * 18} 15.8 q1.4 1.2 2.8 0`} fill="none" stroke={K} strokeWidth="0.4" />
          </g>
        ))}
        <rect className="ta-glow" x="104" y="5" width="12" height="7" rx="1" fill="#f9a8d4" opacity="0.4" />
      </g>
    ),
  },
  'tag-benca-vo': {
    icon: (
      <g>
        <circle cx="8" cy="4.6" r="2.6" fill="#e5e7eb" stroke={K} strokeWidth="0.8" />
        <circle cx="8" cy="8.4" r="3.6" fill="#fcd9b6" stroke={K} strokeWidth="0.8" />
        <circle cx="6.6" cy="8.2" r="1" fill="none" stroke={K} strokeWidth="0.5" />
        <circle cx="9.4" cy="8.2" r="1" fill="none" stroke={K} strokeWidth="0.5" />
        <path d="M7.6 8.2 h0.8" stroke={K} strokeWidth="0.5" />
        <path d="M6.8 10.4 q1.2 0.8 2.4 0" fill="none" stroke={K} strokeWidth="0.6" strokeLinecap="round" />
        <path d="M3.6 15 q4.4 -4.4 8.8 0" fill="#a855f7" stroke={K} strokeWidth="0.8" />
      </g>
    ),
    scene: (
      <g>
        <Rise xs={[70, 88, 106]} color="#f9a8d4" shape="heart" />
        <path className="ta-glow" d="M96 2 v6 M93 5 h6" stroke="#fde68a" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    ),
  },
  'tag-perdido': {
    icon: (
      <g>
        <circle cx="8" cy="8" r="6.4" fill="#e0f2fe" stroke={K} strokeWidth="0.9" />
        <path d="M8 2.6 L9.4 8 L8 13.4 L6.6 8 Z" fill="#ef4444" stroke={K} strokeWidth="0.5" />
        <circle cx="8" cy="8" r="0.9" fill={K} />
      </g>
    ),
    scene: (
      <g>
        {[[74, 6], [88, 14], [102, 7], [114, 13]].map(([x, y], i) => (
          <text key={i} className="ta-bob" style={{ animationDelay: `${i * 0.35}s` }} x={x} y={y + 2} fontSize="6" fontWeight="800" fill="#fca5a5" opacity="0.6">?</text>
        ))}
        <path className="ta-draw" d="M62 16 q8 -12 16 -2 t16 -4 t14 6" fill="none" stroke="#fcd34d" strokeDasharray="2 1.6" strokeWidth="0.7" />
      </g>
    ),
  },

  // ============================================================ GAMES
  'tag-gg-ez': {
    icon: (
      <g>
        <rect x="1" y="4.4" width="14" height="8" rx="4" fill="#1e293b" stroke={K} strokeWidth="0.9" />
        <path d="M4.4 7 v3 M2.9 8.5 h3" stroke="#e2e8f0" strokeWidth="1" strokeLinecap="round" />
        <circle cx="11" cy="7.4" r="0.9" fill="#22c55e" />
        <circle cx="12.6" cy="9" r="0.9" fill="#ef4444" />
        <circle cx="9.4" cy="9" r="0.9" fill="#3b82f6" />
      </g>
    ),
    scene: (
      <g>
        <text className="ta-blink" x="80" y="13" fontSize="7" fontWeight="900" fill="#4ade80" opacity="0.5" fontFamily="monospace">GG</text>
        <Twinkles pts={[[104, 6, 1.6], [112, 13, 1.2], [70, 5, 1]]} color="#bbf7d0" />
      </g>
    ),
  },
  'tag-lag-mental': {
    icon: (
      <g>
        <circle cx="8" cy="8" r="6.2" fill="none" stroke="#334155" strokeWidth="1.8" />
        <path d="M8 1.8 A6.2 6.2 0 0 1 14.2 8" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="8" cy="8" r="1.4" fill="#94a3b8" />
      </g>
    ),
    scene: (
      <g>
        <g className="ta-glitch">
          <rect x="62" y="6" width="20" height="2" fill="#38bdf8" opacity="0.25" />
          <rect x="90" y="12" width="26" height="2" fill="#f472b6" opacity="0.25" />
        </g>
        {[0, 1, 2].map((i) => (
          <circle key={i} className="ta-blink" style={{ animationDelay: `${i * 0.3}s` }} cx={96 + i * 6} cy="8" r="1.4" fill="#7dd3fc" />
        ))}
      </g>
    ),
  },
  'tag-side-quest': {
    icon: (
      <g>
        <path d="M3 2 h8.4 a2 2 0 0 1 0 4 H4.6 v8.6" fill="#fde68a" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <rect x="4.6" y="6" width="8.6" height="7.4" rx="0.6" fill="#fef3c7" stroke={K} strokeWidth="0.9" />
        <text x="8.9" y="12" fontSize="6" fontWeight="900" textAnchor="middle" fill="#f59e0b" stroke={K} strokeWidth="0.3">!</text>
      </g>
    ),
    scene: (
      <g>
        <path className="ta-draw" d="M58 15 q10 -10 20 -2 t22 -2 t18 4" fill="none" stroke="#fcd34d" strokeDasharray="2.4 1.6" strokeWidth="0.8" />
        <path className="ta-bob" d="M108 4 l3 0 l-1.5 4 Z" fill="#f59e0b" stroke={K} strokeWidth="0.4" />
        <path d="M86 13 l2 -2 M86 11 l2 2" stroke="#ef4444" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    ),
  },
  'tag-save-point': {
    icon: (
      <g>
        <rect x="2" y="2" width="12" height="12" rx="1.2" fill="#3b82f6" stroke={K} strokeWidth="0.9" />
        <rect x="4.4" y="2" width="7.2" height="4.4" fill="#e0e7ff" stroke={K} strokeWidth="0.6" />
        <rect x="9" y="2.8" width="1.6" height="2.8" fill="#1e3a8a" />
        <rect x="4" y="8.4" width="8" height="5.6" rx="0.4" fill="#dbeafe" stroke={K} strokeWidth="0.6" />
      </g>
    ),
    scene: (
      <g>
        <rect x="80" y="14" width="34" height="3" rx="1.5" fill="#0b1020" stroke="#3b82f6" strokeWidth="0.5" />
        <rect className="ta-grow" style={{ transformOrigin: '81px 15.5px' }} x="81" y="15" width="32" height="1" rx="0.5" fill="#60a5fa" />
        <path className="ta-glow" d="M96 3 l2.4 4 h-4.8 Z M96 8 v1" fill="#fde68a" />
      </g>
    ),
  },
  'tag-npc-luxo': {
    icon: (
      <g>
        <rect x="3.4" y="4" width="9.2" height="9.6" rx="1.2" fill="#cbd5e1" stroke={K} strokeWidth="0.9" />
        <rect x="5.4" y="7" width="1.6" height="1.6" fill={K} />
        <rect x="9" y="7" width="1.6" height="1.6" fill={K} />
        <path d="M5.8 11 h4.4" stroke={K} strokeWidth="0.8" />
        <path d="M3.6 4 L5 1.4 L6.6 3 L8 0.8 L9.4 3 L11 1.4 L12.4 4 Z" fill="#facc15" stroke={K} strokeWidth="0.6" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <rect x="76" y="3" width="30" height="8" rx="2" fill="#f8fafc" opacity="0.18" stroke="#e2e8f0" strokeOpacity="0.5" strokeWidth="0.4" />
        <text className="ta-blink" x="80" y="8.8" fontSize="4.2" fontWeight="700" fill="#e2e8f0" opacity="0.8">Olá, viajante…</text>
        <Twinkles pts={[[112, 14, 1.6], [68, 14, 1.2]]} color="#fde68a" />
      </g>
    ),
  },
  'tag-loot-lendario': {
    icon: (
      <g>
        <rect x="1.6" y="6.4" width="12.8" height="7.6" rx="1" fill="#92400e" stroke={K} strokeWidth="0.9" />
        <path d="M1.6 6.4 Q8 1 14.4 6.4 Z" fill="#b45309" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <rect x="6.6" y="6" width="2.8" height="3.4" rx="0.5" fill="#facc15" stroke={K} strokeWidth="0.6" />
        <path d="M1.6 10 h12.8" stroke="#fbbf24" strokeWidth="0.7" />
      </g>
    ),
    scene: (
      <g>
        <path className="ta-pulse" style={{ transformOrigin: '100px 20px' }} d="M86 20 L96 0 H104 L114 20 Z" fill="#fb923c" opacity="0.28" />
        <Rise xs={[92, 100, 108]} color="#fdba74" />
        <Twinkles pts={[[70, 6, 1.4], [78, 14, 1]]} color="#fed7aa" />
      </g>
    ),
  },

  // ============================================================ LEITURA & ESCRITA
  'tag-leitor-voraz': {
    icon: (
      <g>
        <path d="M1.4 4 Q4.8 2.4 8 4.4 Q11.2 2.4 14.6 4 V13 Q11.2 11.4 8 13.2 Q4.8 11.4 1.4 13 Z" fill="#fff7ed" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M8 4.4 V13.2" stroke={K} strokeWidth="0.7" />
        <path d="M3 6 q2 -0.8 3.6 0 M3 8 q2 -0.8 3.6 0 M9.4 6 q2 -0.8 3.6 0 M9.4 8 q2 -0.8 3.6 0" fill="none" stroke="#c2410c" strokeWidth="0.45" />
        <path d="M11 1 l1 1.6 l1.6 -0.6" fill="none" stroke="#f97316" strokeWidth="0.7" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {[0, 8, 14, 22, 30, 36, 44, 52, 58, 66, 74, 80, 88, 96, 102, 110].map((x, i) => (
            <rect key={x} x={x} y={8 + (i % 3)} width={i % 2 ? 4 : 5} height={12 - (i % 3)} rx="0.4" fill={['#f97316', '#fb923c', '#fdba74', '#c2410c'][i % 4]} opacity="0.35" />
          ))}
        </Loop>
      </g>
    ),
  },
  'tag-rato-biblioteca': {
    icon: (
      <g>
        <circle cx="4.4" cy="5" r="2.4" fill="#d6d3d1" stroke={K} strokeWidth="0.8" />
        <circle cx="11.6" cy="5" r="2.4" fill="#d6d3d1" stroke={K} strokeWidth="0.8" />
        <ellipse cx="8" cy="9" rx="5" ry="4.4" fill="#a8a29e" stroke={K} strokeWidth="0.9" />
        <circle cx="6.2" cy="8.6" r="1.3" fill="none" stroke={K} strokeWidth="0.6" />
        <circle cx="9.8" cy="8.6" r="1.3" fill="none" stroke={K} strokeWidth="0.6" />
        <path d="M7.5 8.6 h1" stroke={K} strokeWidth="0.6" />
        <circle cx="8" cy="11" r="0.7" fill="#f9a8d4" />
      </g>
    ),
    scene: (
      <g>
        <rect x="60" y="17" width="60" height="1" fill="#78716c" opacity="0.6" />
        <Book x={64} y={8} w={4} h={9} c="#78350f" spine="#fde68a" />
        <Book x={68.4} y={6} w={4.6} h={11} c="#1e3a8a" spine="#fde68a" />
        <Book x={73.4} y={9} w={3.6} h={8} c="#14532d" spine="#fde68a" />
        <Book x={104} y={7} w={4.4} h={10} c="#7f1d1d" spine="#fde68a" />
        <Book x={108.8} y={9} w={4} h={8} c="#44403c" spine="#fde68a" />
        <g className="ta-sweep" style={{ animationDuration: '7s' }}>
          <ellipse cx="-10" cy="15.4" rx="3" ry="1.6" fill="#a8a29e" />
          <circle cx="-7.4" cy="14.6" r="0.9" fill="#d6d3d1" />
          <path d="M-13 15.6 q-3 -1 -4 1" fill="none" stroke="#a8a29e" strokeWidth="0.5" />
        </g>
      </g>
    ),
  },
  'tag-spoiler': {
    icon: (
      <g>
        <path d="M8 1.6 L15 14 H1 Z" fill="#facc15" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <rect x="7.1" y="5.4" width="1.8" height="4.8" rx="0.9" fill={K} />
        <circle cx="8" cy="12" r="1" fill={K} />
      </g>
    ),
    scene: (
      <g>
        <Loop cls="ta-scroll-fast">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M${i * 10} 20 L${i * 10 + 6} 0 H${i * 10 + 11} L${i * 10 + 5} 20 Z`} fill="#0b1020" opacity="0.22" />
          ))}
        </Loop>
        <rect className="ta-blink" x="84" y="6" width="28" height="8" rx="1.6" fill="#0b1020" opacity="0.45" />
      </g>
    ),
  },
  'tag-fanfiqueiro': {
    icon: (
      <g>
        <path d="M13.8 1.6 C8 3, 4.4 7.4, 3 13.6 L4.6 12.4 C6 9, 9.6 5, 13.8 1.6 Z" fill="#f0abfc" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M3 13.6 L2.2 15" stroke={K} strokeWidth="0.9" strokeLinecap="round" />
        <path d="M11 6 C9 7, 7.4 8.8, 6 11" fill="none" stroke="#a21caf" strokeWidth="0.5" />
        <path d="M9 14.4 c-1.4 -0.9 -1.6 -1.8 -1 -2.3 c0.5 -0.3 0.9 -0.1 1 0.3 c0.1 -0.4 0.5 -0.6 1 -0.3 c0.6 0.5 0.4 1.4 -1 2.3 Z" fill="#f43f5e" />
      </g>
    ),
    scene: (
      <g>
        <path className="ta-draw" d="M62 13 c4 -6 6 6 10 0 s6 6 10 0 s6 6 10 0 s6 6 10 0" fill="none" stroke="#f0abfc" strokeWidth="0.8" />
        <Rise xs={[108, 116]} color="#fb7185" shape="heart" />
      </g>
    ),
  },
  'tag-capitulo-novo': {
    icon: (
      <g>
        <path d="M3 1.4 h7 l3 3 v10.2 H3 Z" fill="#f8fafc" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M10 1.4 v3 h3" fill="#e2e8f0" stroke={K} strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M5 7 h6 M5 9 h6 M5 11 h4" stroke="#64748b" strokeWidth="0.6" />
        <circle cx="12.6" cy="12.6" r="2.6" fill="#22c55e" stroke={K} strokeWidth="0.6" />
        <path d="M12.6 11.2 v2.8 M11.2 12.6 h2.8" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[0, 1, 2].map((i) => (
          <rect key={i} className="ta-rise" style={{ animationDelay: `${i * 0.9}s`, transformOrigin: `${80 + i * 14}px 16px` }} x={78 + i * 14} y="12" width="5" height="6" rx="0.4" fill="#f1f5f9" opacity="0.7" />
        ))}
        <circle className="ta-pulse" style={{ transformOrigin: '110px 8px' }} cx="110" cy="8" r="3" fill="#4ade80" opacity="0.6" />
      </g>
    ),
  },
  'tag-bloqueio-criativo': {
    icon: (
      <g>
        <rect x="2" y="3" width="12" height="10" rx="1" fill="#f8fafc" stroke={K} strokeWidth="0.9" />
        <rect x="4" y="5" width="1" height="3.6" fill="#0f172a" />
        <path d="M9 9 l3 3 M12 9 l-3 3" stroke="#ef4444" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <g className="ta-drift">
          {[[76, 6], [92, 12], [106, 5]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y} c-2 -1 -1 -4 2 -3 c1 -2 4 -1 4 1 c2 0 2 3 0 3 Z`} fill="#94a3b8" opacity="0.45" />
          ))}
        </g>
        <path className="ta-flicker" d="M66 16 l3 -6 l1 3 l3 -5" fill="none" stroke="#fbbf24" strokeWidth="0.8" />
      </g>
    ),
  },

  // ============================================================ VIBES
  'tag-insone': {
    icon: (
      <g>
        <path d="M11 2.4 A6 6 0 1 0 13.6 11 A5 5 0 1 1 11 2.4 Z" fill="#fde68a" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <circle cx="7.6" cy="7.6" r="0.8" fill={K} />
        <circle cx="9.8" cy="9.2" r="0.6" fill={K} />
        <path d="M12.4 5.4 h2.2 l-2.2 2.2 h2.2" fill="none" stroke="#a5b4fc" strokeWidth="0.6" />
      </g>
    ),
    scene: (
      <g>
        <Twinkles pts={[[66, 5, 1.2], [80, 13, 1], [96, 4, 1.4], [108, 12, 1.1], [116, 5, 0.9]]} color="#c7d2fe" />
        <text className="ta-glow" x="84" y="11" fontSize="5" fontWeight="800" fill="#a5b4fc" fontFamily="monospace" opacity="0.6">03:33</text>
      </g>
    ),
  },
  'tag-movido-cafe': {
    icon: (
      <g>
        <path d="M2.4 6 h9 v5 a3 3 0 0 1 -3 3 h-3 a3 3 0 0 1 -3 -3 Z" fill="#fef3c7" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M11.4 7.4 h1.2 a1.8 1.8 0 0 1 0 3.6 h-1.2" fill="none" stroke={K} strokeWidth="0.9" />
        <ellipse cx="6.9" cy="6.6" rx="4" ry="0.8" fill="#78350f" />
        <path d="M5 1.6 q-1 1.2 0 2.4 M8 1.2 q-1 1.2 0 2.4" fill="none" stroke="#a8a29e" strokeWidth="0.7" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[0, 1, 2, 3].map((i) => (
          <path key={i} className="ta-rise" style={{ animationDelay: `${i * 0.7}s`, transformOrigin: `${76 + i * 11}px 16px` }} d={`M${76 + i * 11} 18 q-2 -3 0 -6 q2 -3 0 -6`} fill="none" stroke="#d6d3d1" strokeOpacity="0.6" strokeWidth="0.8" />
        ))}
        <path className="ta-flicker" d="M110 4 l-3 6 h3 l-2 6 l5 -8 h-3 l2 -4 Z" fill="#fde047" opacity="0.7" />
      </g>
    ),
  },
  'tag-main-character': {
    icon: (
      <g>
        <path d="M8 1.2 l1.9 4.2 4.6 0.5 -3.4 3.1 1 4.5 L8 11.2 3.9 13.5l1-4.5L1.5 5.9l4.6-0.5Z" fill="#fde047" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M6 7.2 q2 1.6 4 0" fill="none" stroke={K} strokeWidth="0.6" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <path className="ta-pulse" style={{ transformOrigin: '100px 0px' }} d="M92 0 H108 L118 20 H82 Z" fill="#fef9c3" opacity="0.25" />
        <ellipse cx="100" cy="18" rx="10" ry="1.6" fill="#fef08a" opacity="0.4" />
        <Twinkles pts={[[70, 6, 1.4], [78, 14, 1]]} color="#fef08a" />
      </g>
    ),
  },
  'tag-plot-armor': {
    icon: (
      <g>
        <path d="M8 1.4 L14 3.6 V8 C14 11.4, 11.4 13.8, 8 14.8 C4.6 13.8, 2 11.4, 2 8 V3.6 Z" fill="#94a3b8" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M8 1.4 V14.8 M2 7.4 H14" stroke="#e2e8f0" strokeWidth="0.6" />
        <path d="M4.6 4.6 L7 4" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.7" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[0, 1, 2].map((i) => (
          <g key={i} className="ta-sweep" style={{ animationDelay: `${i * 1.6}s`, animationDuration: '4.8s' }}>
            <path d={`M${-10 + i * 0} ${6 + i * 4} h6 l2 -1 l-2 -1`} fill="none" stroke="#fca5a5" strokeWidth="0.8" />
          </g>
        ))}
        <path className="ta-pulse" style={{ transformOrigin: '104px 10px' }} d="M98 4 q6 6 0 12" fill="none" stroke="#e2e8f0" strokeWidth="1.2" opacity="0.6" />
      </g>
    ),
  },
  'tag-modo-aviao': {
    icon: (
      <g>
        <path d="M8 1.2 c0.9 0 1.2 1 1.2 2 V6.4 L14.6 9.6 V11 L9.2 9.4 V12.4 L10.8 13.6 V14.8 L8 14 L5.2 14.8 V13.6 L6.8 12.4 V9.4 L1.4 11 V9.6 L6.8 6.4 V3.2 C6.8 2.2 7.1 1.2 8 1.2 Z" fill="#e0f2fe" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <g className="ta-drift">
          <path d="M70 8 c-2 0 -2 -3 1 -3 c1 -2 4 -2 5 0 c2 0 2 3 0 3 Z" fill="#f0f9ff" opacity="0.4" />
          <path d="M100 14 c-2 0 -2 -3 1 -3 c1 -2 4 -2 5 0 c2 0 2 3 0 3 Z" fill="#f0f9ff" opacity="0.35" />
        </g>
        <path className="ta-draw" d="M60 15 q20 -10 56 -8" fill="none" stroke="#bae6fd" strokeDasharray="1.6 1.6" strokeWidth="0.6" />
      </g>
    ),
  },

  // ------------------------------------------------------------ CONQUISTAS
  'tag-centenario': {
    icon: (
      <g>
        <circle cx="8" cy="7" r="5.6" fill="#facc15" stroke={K} strokeWidth="0.8" />
        <circle cx="8" cy="7" r="4" fill="none" stroke="#a16207" strokeWidth="0.5" />
        <text x="8" y="8.9" textAnchor="middle" fontSize="4.6" fontWeight="900" fill="#713f12">100</text>
        <path d="M4.6 11.6 L3.4 15.4 L5.4 14.6 L6.4 16 L7.4 12.4 Z M11.4 11.6 L12.6 15.4 L10.6 14.6 L9.6 16 L8.6 12.4 Z" fill="#2563eb" stroke={K} strokeWidth="0.5" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {[62, 74, 86, 98, 110].map((x, i) => (
            <g key={x} opacity={0.35 + (i % 3) * 0.2}>
              <rect x={x} y={6 + (i % 2) * 2} width="7" height="9" rx="0.8" fill="#1e40af" stroke="#93c5fd" strokeWidth="0.4" />
              <line x1={x + 1.2} x2={x + 5.8} y1={9 + (i % 2) * 2} y2={9 + (i % 2) * 2} stroke="#bfdbfe" strokeWidth="0.4" />
              <line x1={x + 1.2} x2={x + 4.6} y1={11 + (i % 2) * 2} y2={11 + (i % 2) * 2} stroke="#bfdbfe" strokeWidth="0.4" />
            </g>
          ))}
        </Loop>
        <Twinkles pts={[[70, 4, 1.4], [94, 16, 1.2], [112, 5, 1.5]]} color="#fde68a" />
      </g>
    ),
  },
  'tag-coracao-cheio': {
    icon: (
      <g>
        <path className="ta-pulse" style={{ transformOrigin: '8px 8.5px' }} d="M8 14.4 C2.4 10.6 1.4 7.4 3 5 C4.4 3 7 3.4 8 5.4 C9 3.4 11.6 3 13 5 C14.6 7.4 13.6 10.6 8 14.4 Z" fill="#f43f5e" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M4.6 6.2 q0.8 -1.4 2.2 -0.8" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="0.8" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <Rise xs={[64, 72, 81, 90, 99, 108, 116]} color="#fda4af" shape="heart" />
        <path className="ta-draw" d="M58 12 L76 12 L79 8 L82 15 L85 12 L120 12" fill="none" stroke="#fecdd3" strokeOpacity="0.6" strokeWidth="0.7" />
      </g>
    ),
  },
  'tag-voz-da-galera': {
    icon: (
      <g>
        <path d="M2.4 6.4 h2.6 l5 -3.4 v10 l-5 -3.4 h-2.6 Z" fill="#a78bfa" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path className="ta-blink" d="M11.4 5.6 q1.6 2.4 0 4.8" fill="none" stroke="#ede9fe" strokeWidth="0.9" strokeLinecap="round" />
        <path className="ta-blink" style={{ animationDelay: '0.4s' }} d="M13 4.2 q2.6 3.8 0 7.6" fill="none" stroke="#ede9fe" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[0, 1, 2].map((i) => (
          <circle key={i} className="ta-pulse" style={{ animationDelay: `${i * 0.6}s`, transformOrigin: '64px 10px' }} cx="64" cy="10" r={6 + i * 6} fill="none" stroke="#c4b5fd" strokeOpacity={0.5 - i * 0.12} strokeWidth="0.6" />
        ))}
        {[86, 94, 102, 110, 118].map((x, i) => (
          <g key={x} className="ta-bob" style={{ animationDelay: `${i * 0.3}s` }}>
            <circle cx={x} cy="11" r="1.8" fill="#7c3aed" stroke="#ddd6fe" strokeWidth="0.4" />
            <path d={`M${x - 2.6} 18 q2.6 -5 5.2 0`} fill="#6d28d9" stroke="#ddd6fe" strokeWidth="0.4" />
          </g>
        ))}
      </g>
    ),
  },
  'tag-veterano': {
    icon: (
      <g>
        <path d="M8 1.6 L13.4 4 V8.4 C13.4 11.6 11 13.8 8 14.8 C5 13.8 2.6 11.6 2.6 8.4 V4 Z" fill="#a16207" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M8 3.2 L12 5 V8.4 C12 10.8 10.3 12.5 8 13.3 Z" fill="#fbbf24" />
        <path d="M5.4 7.6 l1.8 1.8 l3.4 -3.6" fill="none" stroke="#fef3c7" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop cls="ta-scroll">
          {[60, 76, 92, 108].map((x) => (
            <g key={x} opacity="0.55">
              <path d={`M${x} 16 q4 -9 8 -12`} fill="none" stroke="#fcd34d" strokeWidth="0.6" />
              {[0, 1, 2, 3].map((k) => (
                <ellipse key={k} cx={x + 1.6 + k * 1.8} cy={14 - k * 2.6} rx="1.4" ry="0.7" transform={`rotate(-40 ${x + 1.6 + k * 1.8} ${14 - k * 2.6})`} fill="#d97706" />
              ))}
            </g>
          ))}
        </Loop>
        <path className="ta-sweep" d="M56 0 h10 l-8 20 h-10 Z" fill="#fff7ed" opacity="0.25" />
      </g>
    ),
  },
};

