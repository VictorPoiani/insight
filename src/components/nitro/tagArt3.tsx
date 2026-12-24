/**
 * Tags ilustradas — pacote 3 (dez/2026): patentes, tags clássicas que ainda usavam
 * ícone genérico e as tags novas (Escrita, Games, Memes BR, Internet).
 * Mesmo formato de tagArt.tsx: ícone 16×16 + cenário 120×20 animado (classes ta-*).
 * Todos os desenhos são originais, feitos à mão em SVG para ficarem nítidos a 16 px.
 */
import type { ReactNode } from 'react';
import type { TagArt } from './tagArt';

const K = '#0b1020';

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

function star5(cx: number, cy: number, r: number, ri = r * 0.45) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? ri : r;
    d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)} `;
  }
  return d + 'Z';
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

function Embers({ xs, color, r = 0.8 }: { xs: number[]; color: string; r?: number }) {
  return (
    <>
      {xs.map((x, i) => (
        <circle key={i} className="ta-rise" style={{ animationDelay: `${(i * 0.47) % 2.8}s` }} cx={x} cy="17" r={r} fill={color} />
      ))}
    </>
  );
}

function Flakes({ xs, color }: { xs: number[]; color: string }) {
  return (
    <>
      {xs.map((x, i) => (
        <g key={i} className="ta-fall" style={{ animationDelay: `${(i * 0.37) % 2.2}s` }}>
          <path d={`M${x} -4 v3 M${x - 1.3} -3.25 l2.6 1.5 M${x - 1.3} -1.75 l2.6 -1.5`} stroke={color} strokeWidth="0.45" strokeLinecap="round" />
        </g>
      ))}
    </>
  );
}

/** Pétala/folha caindo. */
function Petals({ xs, color }: { xs: number[]; color: string }) {
  return (
    <>
      {xs.map((x, i) => (
        <path key={i} className="ta-fall" style={{ animationDelay: `${(i * 0.41) % 2.2}s` }} d={`M${x} -4 q1.6 0.4 1.2 2 q-1.6 -0.2 -1.2 -2 Z`} fill={color} />
      ))}
    </>
  );
}

export const TAG_ART3: Record<string, TagArt> = {
  // ============================================================ PATENTES
  // Nível 1 — divisa de recruta em cobre recém-forjado
  'tag-tier-1': {
    icon: (
      <g>
        <path d="M2.2 4.2 L8 8.6 L13.8 4.2 L13.8 7.4 L8 11.8 L2.2 7.4 Z" fill="#c2703a" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M3.4 5.9 L8 9.4 L12.6 5.9" fill="none" stroke="#fed7aa" strokeOpacity="0.8" strokeWidth="0.6" />
        <circle cx="8" cy="13.9" r="1.2" fill="#fdba74" stroke={K} strokeWidth="0.6" />
      </g>
    ),
    scene: (
      <g>
        <path d="M86 20 h18 l-2 -4 h-14 Z" fill="#431407" opacity="0.55" />
        <rect x="84" y="13.5" width="22" height="3" rx="0.8" fill="#57534e" opacity="0.7" />
        <Embers xs={[78, 86, 92, 98, 104, 110, 116]} color="#fdba74" r={0.7} />
        <circle className="ta-glow" cx="95" cy="13" r="9" fill="#f97316" />
      </g>
    ),
  },
  // Nível 2 — escudo de escudeiro, aço polido
  'tag-tier-2': {
    icon: (
      <g>
        <path d="M8 1.4 L13.6 3.4 V8 C13.6 11.4 11.2 13.6 8 14.8 C4.8 13.6 2.4 11.4 2.4 8 V3.4 Z" fill="#94a3b8" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M8 1.4 L13.6 3.4 V8 C13.6 11.4 11.2 13.6 8 14.8 Z" fill="#64748b" />
        <path d="M3.2 4.6 L12.6 12.2" stroke="#0284c7" strokeWidth="2.1" />
        <path d="M8 1.4 L13.6 3.4 V8 C13.6 11.4 11.2 13.6 8 14.8 C4.8 13.6 2.4 11.4 2.4 8 V3.4 Z" fill="none" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M4 4.2 V7.8" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.7" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} opacity="0.32" fill="none" stroke="#e2e8f0" strokeWidth="0.45">
              <circle cx={i * 10 + 5} cy="6" r="2.6" />
              <circle cx={i * 10} cy="10.5" r="2.6" />
              <circle cx={i * 10 + 5} cy="15" r="2.6" />
            </g>
          ))}
        </Loop>
        <path className="ta-sweep" d="M40 0 h6 l-6 20 h-6 Z" fill="#e0f2fe" opacity="0.4" />
      </g>
    ),
  },
  // Nível 3 — elmo de cavaleiro com pluma
  'tag-tier-3': {
    icon: (
      <g>
        <path d="M8 2.6 C8.4 0.4 11.8 -0.2 14 1.4 C12.2 1.4 10.6 2 9.6 3.2" fill="#dc2626" stroke={K} strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M3 9.2 C3 5 5.2 2.4 8 2.4 C10.8 2.4 13 5 13 9.2 L12.2 14.6 H3.8 Z" fill="#eab308" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M8 2.4 V14.6" stroke="#a16207" strokeWidth="0.7" />
        <path d="M3.6 7.4 H7.2 M8.8 7.4 H12.4" stroke={K} strokeWidth="1.3" strokeLinecap="round" />
        {[10.2, 11.8].map((y) => [5.6, 10.4].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.45" fill="#713f12" />))}
        <path d="M4.4 6 C4.6 4.4 5.6 3.4 6.8 3.1" stroke="#fef9c3" strokeWidth="0.7" fill="none" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[70, 88, 106].map((x, i) => (
          <g key={x} className={i % 2 ? 'ta-swing-rev' : 'ta-swing'} style={{ transformOrigin: `${x}px 2px` }}>
            <line x1={x} x2={x} y1="0" y2="2" stroke="#fef08a" strokeWidth="0.5" />
            <path d={`M${x - 4} 2 h8 v9 l-4 -2.4 l-4 2.4 Z`} fill={i === 1 ? '#b91c1c' : '#1e3a8a'} stroke="#fef08a" strokeWidth="0.5" opacity="0.85" />
            <path d={star5(x, 5.6, 1.6)} fill="#fde047" />
          </g>
        ))}
      </g>
    ),
  },
  // Nível 4 — coroa imperial com safira
  'tag-tier-4': {
    icon: (
      <g>
        <path d="M1.8 5 L4.6 8 L8 2.6 L11.4 8 L14.2 5 L13 12.2 H3 Z" fill="#facc15" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <rect x="2.8" y="12.2" width="10.4" height="2.2" rx="0.6" fill="#ca8a04" stroke={K} strokeWidth="0.8" />
        <path d="M8 6.8 L9.6 8.8 L8 10.8 L6.4 8.8 Z" fill="#0284c7" stroke={K} strokeWidth="0.6" strokeLinejoin="round" />
        <path d="M8 6.8 L9.6 8.8 H6.4 Z" fill="#7dd3fc" />
        {[1.8, 8, 14.2].map((x, i) => (
          <circle key={x} cx={x} cy={i === 1 ? 2.2 : 4.6} r="0.9" fill="#38bdf8" stroke={K} strokeWidth="0.5" />
        ))}
      </g>
    ),
    scene: (
      <g>
        <circle className="ta-pulse" cx="100" cy="10" r="10" fill="#38bdf8" opacity="0.3" />
        <Loop cls="ta-scroll">
          {[8, 38, 68, 98].map((x) => (
            <path key={x} d={`M${x} 16 q6 -2 12 0 M${x + 2} 15.4 l-1 -1.6 M${x + 5} 14.8 l-0.6 -1.8 M${x + 8} 14.8 l0.4 -1.8 M${x + 11} 15.4 l1 -1.6`} stroke="#bae6fd" strokeOpacity="0.45" strokeWidth="0.6" fill="none" strokeLinecap="round" />
          ))}
        </Loop>
        <Twinkles pts={[[76, 5, 1.6], [92, 13, 1.2], [110, 6, 1.8], [118, 14, 1]]} color="#e0f2fe" />
      </g>
    ),
  },
  // Nível 5 — rei do xadrez prismático (grande mestre)
  'tag-tier-5': {
    icon: (
      <g>
        <path d="M8 0.6 V3.4 M6.6 2 H9.4" stroke={K} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M8 0.6 V3.4 M6.6 2 H9.4" stroke="#fff" strokeWidth="0.6" strokeLinecap="round" />
        <path d="M4.6 4.2 H11.4 L10.2 8 H5.8 Z" fill="#4285F4" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M5.8 8 H10.2 L11 12 H5 Z" fill="#34A853" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M3.8 12 H12.2 L12.8 13.4 H3.2 Z" fill="#FBBC05" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <rect x="2.6" y="13.4" width="10.8" height="1.8" rx="0.5" fill="#EA4335" stroke={K} strokeWidth="0.8" />
        <path d="M6.4 5 L6 7.4" stroke="#fff" strokeOpacity="0.6" strokeWidth="0.6" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {Array.from({ length: 30 }, (_, i) => (
            <rect key={i} x={(i % 15) * 8} y={i < 15 ? (i % 2) * 4 + 12 : ((i + 1) % 2) * 4 + 12} width="4" height="4" fill="#fff" opacity="0.14" />
          ))}
        </Loop>
        <path className="ta-sweep" d="M30 0 h10 l-8 20 h-10 Z" fill="#fff" opacity="0.22" />
        <Twinkles pts={[[72, 5, 1.6], [90, 8, 1.2], [104, 4, 1.8], [116, 9, 1.2]]} color="#ffffff" />
      </g>
    ),
  },

  // ============================================================ CLÁSSICAS
  'tag-nitro-founder': {
    icon: (
      <g>
        <path d={star5(8, 8.4, 7.2, 4.6)} fill="#f59e0b" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <circle cx="8" cy="8.4" r="4.1" fill="#7c3aed" stroke={K} strokeWidth="0.7" />
        <path d="M8.8 5.4 L6.4 8.8 H8 L7.4 11.6 L9.8 8 H8.2 Z" fill="#fff" stroke={K} strokeWidth="0.45" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <circle className="ta-breathe" style={{ transformOrigin: '100px 10px' }} cx="100" cy="10" r="8" fill="none" stroke="#fde68a" strokeWidth="0.8" />
        <circle className="ta-breathe" style={{ transformOrigin: '100px 10px', animationDelay: '1.6s' }} cx="100" cy="10" r="8" fill="none" stroke="#f0abfc" strokeWidth="0.8" />
        <Twinkles pts={[[70, 6, 1.4], [84, 15, 1.1], [114, 5, 1.6]]} color="#fff7ed" />
      </g>
    ),
  },
  'tag-honorary-santa': {
    icon: (
      <g>
        <path d="M3 11.4 C3.6 6 6.6 2.4 10.4 2.6 C12.6 2.8 13.6 4.4 13.4 7 C12.4 5.6 11.4 5.2 10.4 5.6 C11.6 7.4 12.4 9.4 12.8 11.4 Z" fill="#dc2626" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <circle cx="13.4" cy="7.8" r="1.6" fill="#fff" stroke={K} strokeWidth="0.7" />
        <rect x="1.6" y="11" width="12.8" height="3.4" rx="1.7" fill="#fff" stroke={K} strokeWidth="0.85" />
        <path d="M5.4 7 C6.2 5.2 7.6 4 9 3.8" stroke="#fca5a5" strokeWidth="0.7" fill="none" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <Flakes xs={[60, 70, 80, 90, 100, 110, 118]} color="#fff" />
        {[[82, '#16a34a', '#fde047'], [100, '#fde047', '#dc2626']].map(([x, c, r]) => (
          <g key={x as number} className="ta-bob" style={{ animationDelay: `${(x as number) / 60}s` }}>
            <rect x={x as number} y="12" width="7" height="6" rx="0.6" fill={c as string} stroke="#fff" strokeWidth="0.4" opacity="0.9" />
            <path d={`M${(x as number) + 3.5} 12 v6 M${x} 14.6 h7`} stroke={r as string} strokeWidth="0.9" />
          </g>
        ))}
      </g>
    ),
  },
  'tag-frost-guardian': {
    icon: (
      <g>
        <path d="M8 1.2 L14 4 V8.2 C14 11.4 11.4 13.8 8 14.8 C4.6 13.8 2 11.4 2 8.2 V4 Z" fill="#e0f2fe" fillOpacity="0.92" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <g stroke="#0284c7" strokeWidth="0.9" strokeLinecap="round">
          <path d="M8 4.2 V12.2 M4.6 6.2 L11.4 10.2 M11.4 6.2 L4.6 10.2" />
          <path d="M8 4.2 l-1 1 M8 4.2 l1 1 M8 12.2 l-1 -1 M8 12.2 l1 -1" strokeWidth="0.6" />
        </g>
        <circle cx="8" cy="8.2" r="0.9" fill="#38bdf8" />
      </g>
    ),
    scene: (
      <g>
        <Flakes xs={[58, 66, 76, 86, 96, 106, 116]} color="#e0f2fe" />
        <Loop>
          <path d="M0 20 L4 15 L7 18 L11 13 L15 18 L19 15 L23 20 Z M30 20 L34 16 L38 19 L42 14 L46 20 Z M56 20 L60 15 L64 18 L68 14 L72 20 Z M84 20 L88 16 L92 19 L96 13 L100 20 Z M106 20 L110 16 L115 20 Z" fill="#bae6fd" opacity="0.45" />
        </Loop>
      </g>
    ),
  },
  'tag-infernal-pact': {
    icon: (
      <g>
        <path d="M3 2.4 H12 C12.8 2.4 13.2 3 13.2 3.6 V12.6 C13.2 13.6 12.6 14.4 11.6 14.4 H4.2" fill="#fde68a" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M3 2.4 C2 2.4 1.6 3.2 1.8 4 C2 4.8 2.8 5 3.6 4.8 V12.6 C3.6 13.6 4.2 14.4 5 14.4" fill="#fcd34d" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        {[5.6, 7.4, 9.2].map((y) => (
          <path key={y} d={`M5.4 ${y} H11.4`} stroke="#92400e" strokeWidth="0.55" strokeLinecap="round" />
        ))}
        <circle cx="10.4" cy="11.8" r="2.3" fill="#b91c1c" stroke={K} strokeWidth="0.7" />
        <path d="M10.4 10.4 C11.4 11.2 11.2 12.4 10.4 13 C9.6 12.4 9.4 11.2 10.4 10.4 Z" fill="#fb923c" />
      </g>
    ),
    scene: (
      <g>
        {[62, 72, 82, 92, 102, 112].map((x, i) => (
          <path key={x} className="ta-flicker" style={{ animationDelay: `${i * 0.17}s` }} d={`M${x - 4} 20 C${x - 4} 15 ${x - 1} 13 ${x} ${8 + (i % 3) * 2} C${x + 1} 13 ${x + 4} 15 ${x + 4} 20 Z`} fill={i % 2 ? '#ea580c' : '#f97316'} opacity="0.7" />
        ))}
        <Embers xs={[66, 78, 90, 104, 116]} color="#fdba74" r={0.6} />
      </g>
    ),
  },
  'tag-royal-blood': {
    icon: (
      <g>
        <path d="M8 4.6 C10.6 7.8 12.4 10 12.4 11.8 C12.4 14.2 10.4 15.4 8 15.4 C5.6 15.4 3.6 14.2 3.6 11.8 C3.6 10 5.4 7.8 8 4.6 Z" fill="#1d4ed8" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M5.6 11.4 C5.8 10.2 6.6 9 7.4 8.2" stroke="#93c5fd" strokeWidth="0.8" fill="none" strokeLinecap="round" />
        <path d="M4.8 1 L6.4 2.6 L8 0.6 L9.6 2.6 L11.2 1 L10.6 4 H5.4 Z" fill="#fde047" stroke={K} strokeWidth="0.6" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {[0, 24, 48, 72, 96].map((x) => (
            <path key={x} d={`M${x + 12} 4 l1.4 2 l2 -0.6 l-0.8 2 l1.6 1.4 l-2 0.4 l0 2 l-2.2 -1.2 l-2.2 1.2 l0 -2 l-2 -0.4 l1.6 -1.4 l-0.8 -2 l2 0.6 Z`} fill="#fde68a" opacity="0.18" />
          ))}
        </Loop>
        {[78, 94, 110].map((x, i) => (
          <path key={x} className="ta-fall" style={{ animationDelay: `${i * 0.7}s` }} d={`M${x} -4 c1.2 1.6 1.8 2.6 1.8 3.4 a1.8 1.8 0 0 1 -3.6 0 c0 -0.8 0.6 -1.8 1.8 -3.4 Z`} fill="#3b82f6" opacity="0.8" />
        ))}
      </g>
    ),
  },
  'tag-star-born': {
    icon: (
      <g>
        <path d="M1 15 L7.6 8.4" stroke="#fde68a" strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
        <path d="M2.6 14.6 L7.6 9.4" stroke="#fef9c3" strokeWidth="1" strokeLinecap="round" />
        <path d={star5(10, 6, 5.2, 2.3)} fill="#facc15" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <circle cx="9.2" cy="5.4" r="0.9" fill="#fff" />
      </g>
    ),
    scene: (
      <g>
        <path className="ta-comet" d="M-20 4 l14 3" stroke="#fef9c3" strokeWidth="0.8" strokeLinecap="round" />
        <path className="ta-comet" style={{ animationDelay: '1.8s' }} d="M-10 12 l10 2" stroke="#fef9c3" strokeWidth="0.6" strokeLinecap="round" />
        <Twinkles pts={[[66, 4, 1.2], [80, 14, 1], [94, 6, 1.6], [108, 12, 1.1], [117, 4, 1.3]]} color="#fef9c3" />
      </g>
    ),
  },
  'tag-senpai': {
    icon: (
      <g>
        <path d="M1.4 8.4 C3.4 4.4 12.6 4.4 14.6 8.4 C12.6 12.4 3.4 12.4 1.4 8.4 Z" fill="#fff" stroke={K} strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M1.2 7.6 C3.6 3.6 12.4 3.6 14.8 7.6" stroke={K} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <circle cx="8" cy="8.4" r="3.1" fill="#db2777" />
        <path d="M8 10.4 c-1.6 -1 -2 -2 -1.2 -2.7 c0.5 -0.4 1 -0.2 1.2 0.3 c0.2 -0.5 0.7 -0.7 1.2 -0.3 c0.8 0.7 0.4 1.7 -1.2 2.7 Z" fill="#fff" />
        <circle cx="9.6" cy="6.8" r="0.8" fill="#fff" />
        <path d={star4(14, 2.4, 1.6)} fill="#f472b6" />
      </g>
    ),
    scene: (
      <g>
        <Petals xs={[58, 68, 78, 88, 98, 108, 117]} color="#f9a8d4" />
        <path className="ta-pulse" d="M96 12 c-4 -2.6 -5 -5 -3 -6.6 c1.4 -1 2.6 -0.4 3 0.8 c0.4 -1.2 1.6 -1.8 3 -0.8 c2 1.6 1 4 -3 6.6 Z" fill="#f472b6" opacity="0.35" />
      </g>
    ),
  },
  'tag-highness': {
    icon: (
      <g>
        <path d="M1.6 12 C2.8 8 5 5.6 8 5.6 C11 5.6 13.2 8 14.4 12 C12 10.8 10 10.4 8 10.4 C6 10.4 4 10.8 1.6 12 Z" fill="#e5e7eb" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M8 1.6 L9.6 4.2 L8 6.8 L6.4 4.2 Z" fill="#ec4899" stroke={K} strokeWidth="0.6" strokeLinejoin="round" />
        <path d="M8 1.6 L9.6 4.2 H6.4 Z" fill="#fbcfe8" />
        {[3.8, 12.2].map((x) => (
          <circle key={x} cx={x} cy="9.4" r="0.85" fill="#c084fc" stroke={K} strokeWidth="0.45" />
        ))}
        <circle cx="5.8" cy="7.4" r="0.6" fill="#f9a8d4" />
        <circle cx="10.2" cy="7.4" r="0.6" fill="#f9a8d4" />
      </g>
    ),
    scene: (
      <g>
        <Twinkles pts={[[64, 5, 1.3], [76, 14, 1.1], [90, 6, 1.6], [102, 13, 1.2], [114, 5, 1.5]]} color="#fff" />
        <circle className="ta-glow" cx="96" cy="10" r="11" fill="#f9a8d4" />
      </g>
    ),
  },
  'tag-netrunner': {
    icon: (
      <g>
        <rect x="4.2" y="2" width="7.6" height="7.4" rx="1" fill="#0f172a" stroke="#22d3ee" strokeWidth="0.85" />
        <rect x="6.2" y="4" width="3.6" height="3.4" rx="0.4" fill="#22d3ee" />
        {[5.4, 8, 10.6].map((x) => (
          <path key={x} d={`M${x} 2 V0.6 M${x} 9.4 V10.8`} stroke="#22d3ee" strokeWidth="0.6" />
        ))}
        <path d="M8 10.8 C8 13 6 13.2 4 13.6 C2.6 13.9 2 14.6 2 15.4" fill="none" stroke="#e879f9" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="12.6" cy="13.4" r="1.4" fill="none" stroke="#22d3ee" strokeWidth="0.6" />
        <path d="M11.2 13.4 H8" stroke="#22d3ee" strokeWidth="0.6" />
      </g>
    ),
    scene: (
      <g>
        <Loop cls="ta-scroll-fast">
          {Array.from({ length: 8 }, (_, i) => (
            <text key={i} x={i * 15} y={i % 2 ? 8 : 16} fontSize="4.2" fontFamily="monospace" fill="#22d3ee" opacity="0.38">
              {i % 3 ? '0110' : '1001'}
            </text>
          ))}
        </Loop>
        <rect className="ta-glitch" x="70" y="9" width="40" height="2" fill="#e879f9" />
      </g>
    ),
  },
  'tag-cosmic-voyager': {
    icon: (
      <g>
        <path d="M1 15 L6.6 10.4 M15 15 L9.4 10.4" stroke="#cbd5e1" strokeWidth="0.7" strokeLinecap="round" />
        <circle cx="1.4" cy="14.6" r="0.9" fill="#f472b6" />
        <rect x="5.6" y="9" width="4.8" height="3.4" rx="0.5" fill="#94a3b8" stroke={K} strokeWidth="0.7" />
        <circle cx="8" cy="10.7" r="1.1" fill="#fbbf24" stroke={K} strokeWidth="0.45" />
        <ellipse cx="8" cy="5" rx="6" ry="3.6" fill="#f1f5f9" stroke={K} strokeWidth="0.8" />
        <ellipse cx="8" cy="5" rx="3.6" ry="2" fill="none" stroke="#cbd5e1" strokeWidth="0.5" />
        <path d="M8 5 V1" stroke={K} strokeWidth="0.6" />
        <circle cx="8" cy="1" r="0.6" fill={K} />
        <path d="M8 8.6 V9" stroke={K} strokeWidth="0.8" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {[[6, 4], [18, 14], [31, 7], [44, 16], [57, 3], [70, 11], [83, 5], [96, 15], [109, 8]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="0.45" fill="#fdf4ff" opacity="0.8" />
          ))}
        </Loop>
        <circle cx="104" cy="12" r="1" fill="#60a5fa" />
        <circle className="ta-pulse" cx="104" cy="12" r="2.6" fill="#93c5fd" opacity="0.3" />
      </g>
    ),
  },

  // ============================================================ REMODELADAS
  // Aceita que Dói Menos — coração com curativo em X
  'tag-aceita': {
    icon: (
      <g>
        <path d="M8 14.4 C3.4 11.4 1.4 8.8 1.6 6 C1.8 3.6 3.6 2.2 5.4 2.4 C6.6 2.5 7.5 3.2 8 4.2 C8.5 3.2 9.4 2.5 10.6 2.4 C12.4 2.2 14.2 3.6 14.4 6 C14.6 8.8 12.6 11.4 8 14.4 Z" fill="#fb7185" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <rect x="3.6" y="6.4" width="8.8" height="2.8" rx="1.1" transform="rotate(-35 8 7.8)" fill="#fde68a" stroke={K} strokeWidth="0.6" />
        <rect x="3.6" y="6.4" width="8.8" height="2.8" rx="1.1" transform="rotate(35 8 7.8)" fill="#fcd34d" stroke={K} strokeWidth="0.6" />
        <rect x="6.6" y="6.6" width="2.8" height="2.4" rx="0.4" fill="#fef3c7" />
        <path d="M3.6 4.8 C3.9 4 4.4 3.6 5 3.5" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.6" fill="none" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[[64, 0], [78, 0.6], [92, 1.2], [104, 0.3], [114, 0.9]].map(([x, d]) => (
          <path key={x} className="ta-fall" style={{ animationDelay: `${d}s` }} d={`M${x} -3 q1 1.6 0 2.4 q-1 -0.8 0 -2.4 Z`} fill="#7dd3fc" />
        ))}
        <path className="ta-pulse" d="M90 10 c0 -4 6 -5 8 -1 c2 -4 8 -3 8 1 c0 4 -8 8 -8 8 c0 0 -8 -4 -8 -8 Z" fill="#fca5a5" opacity="0.3" />
      </g>
    ),
  },
  // (antiga "Complicado Isso Aí") — Luíza, que está no Canadá
  'tag-complicado': {
    icon: (
      <g>
        <path d="M8 1 L9.2 3.6 L10.6 2.8 L10.2 6 L12.4 4.4 L12.8 6 L15 5.6 L13.8 8 L14.8 8.8 L11.4 11.2 L11.8 12.6 L8.6 12 V15.2 H7.4 V12 L4.2 12.6 L4.6 11.2 L1.2 8.8 L2.2 8 L1 5.6 L3.2 6 L3.6 4.4 L5.8 6 L5.4 2.8 L6.8 3.6 Z" fill="#dc2626" stroke={K} strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M8 4 V11" stroke="#fecaca" strokeOpacity="0.7" strokeWidth="0.5" />
      </g>
    ),
    scene: (
      <g>
        <Flakes xs={[60, 72, 84, 96, 108, 118]} color="#ffffff" />
        <g className="ta-sweep">
          <path d="M-24 8 h10 l3 -2.4 h1.4 l-1.6 2.4 h3 l1.2 -1 h1 l-0.6 1.6 l0.6 1.6 h-1 l-1.2 -1 h-3 l1.6 2.4 h-1.4 l-3 -2.4 h-10 Z" fill="#fff" opacity="0.9" />
          <path d="M-34 8.8 h9" stroke="#fff" strokeOpacity="0.5" strokeWidth="0.5" strokeDasharray="1.5 1.5" />
        </g>
      </g>
    ),
  },

  // ============================================================ NOVAS — ESCRITA
  'tag-cliffhanger': {
    icon: (
      <g>
        <path d="M0.8 1 H12.4 L11.2 4.4 L12.6 7.2 L10.4 9.6 H0.8 Z" fill="#a8a29e" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M2 2.6 H9.6" stroke="#e7e5e4" strokeWidth="0.6" strokeLinecap="round" />
        <path d="M10.8 9 C11.4 10.4 11.4 12 11 13.6" stroke="#fcd34d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M9.4 8.2 C10 7.4 11.6 7.4 12.2 8.4 C12.6 9.2 12 9.8 11.2 9.8 C10.2 9.8 9.4 9.2 9.4 8.2 Z" fill="#fcd34d" stroke={K} strokeWidth="0.6" />
        <path d="M11 13.6 C11 14.8 10.4 15.4 9.6 15.4" stroke={K} strokeWidth="0.6" fill="none" />
        <circle cx="4" cy="13.6" r="0.6" fill="#78716c" />
        <circle cx="6.2" cy="15" r="0.45" fill="#78716c" />
      </g>
    ),
    scene: (
      <g>
        <path d="M60 0 H120 V6 L114 8 L108 5 L100 9 L92 6 L84 10 L76 7 L68 9 L60 6 Z" fill="#57534e" opacity="0.5" />
        {[70, 86, 102, 114].map((x, i) => (
          <circle key={x} className="ta-fall" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy="8" r={0.7 + (i % 2) * 0.3} fill="#a8a29e" />
        ))}
        <text x="94" y="17" fontSize="5" fontWeight="800" fill="#fff" opacity="0.35">CONTINUA…</text>
      </g>
    ),
  },
  'tag-deus-ex-machina': {
    icon: (
      <g>
        <path d="M1.4 1.4 H11.4 M3 1.4 L1.4 5" stroke="#78350f" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M10.4 1.4 V4.6" stroke={K} strokeWidth="0.6" />
        <ellipse cx="10.4" cy="5.6" rx="2.6" ry="0.8" fill="none" stroke="#fde047" strokeWidth="0.9" />
        <circle cx="10.4" cy="8.4" r="1.7" fill="#fef3c7" stroke={K} strokeWidth="0.7" />
        <path d="M7.6 15 C7.6 12 8.6 10.4 10.4 10.4 C12.2 10.4 13.2 12 13.2 15 Z" fill="#fff" stroke={K} strokeWidth="0.75" strokeLinejoin="round" />
        <path d="M9.6 11.4 L10.4 15 L11.2 11.4" stroke="#d4d4d8" strokeWidth="0.5" fill="none" />
        <path d="M2.6 9 L4 11 L3 11.2 L4.6 14" stroke="#facc15" strokeWidth="0.9" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <g className="ta-swing" style={{ transformOrigin: '98px 0px' }}>
          <line x1="98" x2="98" y1="0" y2="9" stroke="#e7e5e4" strokeWidth="0.45" />
          <circle cx="98" cy="11" r="2.4" fill="#fde047" opacity="0.8" />
          <circle className="ta-pulse" cx="98" cy="11" r="5" fill="#fef08a" opacity="0.35" />
        </g>
        {[64, 76, 112].map((x) => (
          <path key={x} d={`M${x} 20 V12 h2 V20`} fill="#fef3c7" opacity="0.18" />
        ))}
      </g>
    ),
  },
  'tag-lorem-ipsum': {
    icon: (
      <g>
        <path d="M3 1.4 H10.4 L13 4 V14.6 H3 Z" fill="#fff" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M10.4 1.4 V4 H13" fill="#e5e7eb" stroke={K} strokeWidth="0.6" strokeLinejoin="round" />
        <rect x="4.4" y="3.2" width="3.6" height="3.6" rx="0.4" fill="#7c3aed" />
        <text x="5" y="6.3" fontSize="3.6" fontWeight="800" fill="#fff" fontFamily="Georgia, serif">L</text>
        {[5, 6.8].map((y) => (
          <rect key={y} x="8.8" y={y - 0.4} width="2.8" height="0.8" rx="0.4" fill="#9ca3af" />
        ))}
        {[8.8, 10.6, 12.4].map((y, i) => (
          <rect key={y} x="4.4" y={y - 0.4} width={i === 2 ? 4.4 : 7.2} height="0.8" rx="0.4" fill="#9ca3af" />
        ))}
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {[[4, 5, 14], [22, 5, 9], [35, 5, 18], [57, 5, 11], [72, 5, 16], [92, 5, 8], [104, 5, 13],
            [0, 10, 10], [14, 10, 17], [35, 10, 8], [47, 10, 14], [65, 10, 19], [88, 10, 10], [102, 10, 15],
            [6, 15, 12], [22, 15, 8], [34, 15, 16], [54, 15, 12], [70, 15, 9], [83, 15, 17], [104, 15, 11]].map(([x, y, w]) => (
            <rect key={`${x}-${y}`} x={x} y={y - 0.8} width={w} height="1.6" rx="0.8" fill="#fff" opacity="0.2" />
          ))}
        </Loop>
        <rect className="ta-blink" x="104" y="12" width="0.9" height="5" fill="#fff" />
      </g>
    ),
  },
  'tag-ctrl-z': {
    icon: (
      <g>
        <rect x="1.4" y="1.4" width="13.2" height="13.2" rx="2.6" fill="#e5e7eb" stroke={K} strokeWidth="0.85" />
        <rect x="2.8" y="2.6" width="10.4" height="9.8" rx="1.8" fill="#f9fafb" />
        <path d="M11 10.2 C11 7.2 9.2 5.6 6.4 5.6 H4.6" fill="none" stroke="#0ea5e9" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M6.4 3.4 L4 5.6 L6.4 7.8" fill="none" stroke="#0ea5e9" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop cls="ta-scroll-rev">
          {[6, 30, 54, 78, 102].map((x) => (
            <path key={x} d={`M${x + 10} 10 a4 4 0 1 0 -1.2 2.8 M${x + 10} 10 l-1.6 -1 M${x + 10} 10 l0.4 -1.8`} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.7" strokeLinecap="round" />
          ))}
        </Loop>
      </g>
    ),
  },
  'tag-pomodoro': {
    icon: (
      <g>
        <circle cx="8" cy="9" r="6" fill="#ef4444" stroke={K} strokeWidth="0.85" />
        <path d="M8 3 C6.6 1.6 5 2.2 4.6 3.2 C6 3 6.8 3.4 8 4.2 C9.2 3.4 10 3 11.4 3.2 C11 2.2 9.4 1.6 8 3 Z" fill="#22c55e" stroke={K} strokeWidth="0.6" strokeLinejoin="round" />
        <path d="M8 3 V1.2" stroke="#15803d" strokeWidth="0.9" strokeLinecap="round" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <line key={a} x1="8" x2="8" y1="4.4" y2="5.2" transform={`rotate(${a} 8 9)`} stroke="#fecaca" strokeWidth="0.6" />
        ))}
        <path d="M8 9 L10.4 6.8" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
        <circle cx="8" cy="9" r="0.8" fill="#fff" />
        <path d="M3.8 8 C4 6.8 4.6 6 5.4 5.6" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.6" fill="none" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {Array.from({ length: 24 }, (_, i) => (
            <line key={i} x1={i * 5} x2={i * 5} y1={i % 5 === 0 ? 13 : 15} y2="18" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.5" />
          ))}
        </Loop>
        <path d="M100 2 V18" stroke="#fef08a" strokeWidth="0.7" />
        <circle className="ta-pulse" cx="100" cy="10" r="6" fill="#fca5a5" opacity="0.3" />
      </g>
    ),
  },

  // ============================================================ NOVAS — GAMES / TELAS
  'tag-easter-egg': {
    icon: (
      <g>
        <path d="M8 1.2 C11.4 1.2 13.4 6 13.4 9.4 C13.4 12.6 11 14.8 8 14.8 C5 14.8 2.6 12.6 2.6 9.4 C2.6 6 4.6 1.2 8 1.2 Z" fill="#a78bfa" stroke={K} strokeWidth="0.85" />
        <path d="M3.2 7 L5 5.6 L6.8 7 L8.6 5.6 L10.4 7 L12.2 5.6 L12.9 6.4" fill="none" stroke="#fde047" strokeWidth="1" strokeLinejoin="round" />
        <path d="M2.8 10.4 H13.2" stroke="#34d399" strokeWidth="1.2" />
        {[4.8, 8, 11.2].map((x) => (
          <rect key={x} x={x - 0.7} y="11.9" width="1.4" height="1.4" fill="#f472b6" />
        ))}
        <path d="M5 4 C5.4 3 6 2.4 6.8 2.2" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.6" fill="none" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        {[[66, 6], [80, 14], [94, 4], [106, 12], [116, 6]].map(([x, y], i) => (
          <rect key={x} className="ta-blink" style={{ animationDelay: `${i * 0.33}s` }} x={x} y={y} width="1.6" height="1.6" fill={['#fde047', '#34d399', '#f472b6', '#60a5fa', '#fde047'][i]} />
        ))}
        <path className="ta-glow" d="M92 20 V10 h7 V20 Z" fill="#fff" />
      </g>
    ),
  },
  'tag-konami': {
    icon: (
      <g>
        <path d="M5.6 1.6 H10.4 V5.6 H14.4 V10.4 H10.4 V14.4 H5.6 V10.4 H1.6 V5.6 H5.6 Z" fill="#374151" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M8 2.8 L9.2 4.4 H6.8 Z M8 13.2 L6.8 11.6 H9.2 Z M2.8 8 L4.4 6.8 V9.2 Z M13.2 8 L11.6 9.2 V6.8 Z" fill="#e5e7eb" />
        <circle cx="8" cy="8" r="1.1" fill="#1f2937" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {['↑', '↑', '↓', '↓', '←', '→', '←', '→', 'B', 'A'].map((c, i) => (
            <text key={i} x={i * 12 + 3} y="13.5" fontSize="7" fontWeight="800" fill="#fff" opacity="0.22">{c}</text>
          ))}
        </Loop>
        <text className="ta-blink" x="98" y="18" fontSize="4" fontWeight="800" fill="#fde047">+30</text>
      </g>
    ),
  },
  'tag-maratonando': {
    icon: (
      <g>
        <path d="M5.6 1 L8 3.4 L10.4 1" stroke={K} strokeWidth="0.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="1" y="3.4" width="14" height="10" rx="2" fill="#1f2937" stroke={K} strokeWidth="0.85" />
        <rect x="2.4" y="4.8" width="11.2" height="7.2" rx="1" fill="#4f46e5" />
        <path d="M6.6 6.4 L10.2 8.4 L6.6 10.4 Z" fill="#fff" />
        <rect x="2.4" y="11.4" width="11.2" height="0.6" fill="#312e81" />
        <rect x="2.4" y="11.4" width="8" height="0.6" fill="#f43f5e" />
        <path d="M3.4 13.4 V15 M12.6 13.4 V15" stroke={K} strokeWidth="0.8" strokeLinecap="round" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          {[2, 26, 50, 74, 98].map((x, i) => (
            <g key={x} opacity="0.4">
              <rect x={x} y="4" width="20" height="12" rx="1.4" fill="#fff" fillOpacity="0.18" stroke="#fff" strokeWidth="0.4" />
              <text x={x + 2} y="14.4" fontSize="3.4" fontWeight="800" fill="#fff">EP {i + 1}</text>
            </g>
          ))}
        </Loop>
      </g>
    ),
  },

  // ============================================================ NOVAS — MEMES BR / INTERNET
  'tag-nazare-confusa': {
    icon: (
      <g>
        <circle cx="8" cy="8" r="6.8" fill="#fef3c7" stroke={K} strokeWidth="0.85" />
        <path d="M5.8 6.2 C5.8 4.6 6.8 3.8 8.2 3.8 C9.6 3.8 10.6 4.6 10.6 5.8 C10.6 7.4 8.4 7.6 8.4 9.4" fill="none" stroke="#b45309" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8.4" cy="11.8" r="1" fill="#b45309" />
        <text x="1.4" y="5" fontSize="3" fontWeight="800" fill="#7c3aed">π</text>
        <text x="11.4" y="13.6" fontSize="3" fontWeight="800" fill="#0284c7">√</text>
      </g>
    ),
    scene: (
      <g>
        {[['x²', 62, 7], ['π', 72, 15], ['∑', 84, 6], ['√2', 96, 14], ['∫', 106, 8], ['sin θ', 102, 3], ['e^iπ', 112, 16]].map(([t, x, y], i) => (
          <text key={i} className="ta-blink" style={{ animationDelay: `${i * 0.27}s` }} x={x} y={y} fontSize="4.2" fontWeight="700" fill="#fff" opacity="0.6">{t}</text>
        ))}
      </g>
    ),
  },
  'tag-bom-dia-grupo': {
    icon: (
      <g>
        <path d="M8 9.4 V15.2" stroke="#16a34a" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M8 12.6 C6 12.6 4.8 11.6 4.4 10.4 C6 10.2 7.2 10.8 8 12" fill="#22c55e" stroke={K} strokeWidth="0.55" strokeLinejoin="round" />
        <path d="M8 2.2 C10.8 2.2 12.4 4.4 12.2 6.6 C12 8.8 10.2 10 8 10 C5.8 10 4 8.8 3.8 6.6 C3.6 4.4 5.2 2.2 8 2.2 Z" fill="#e11d48" stroke={K} strokeWidth="0.8" />
        <path d="M6 5.2 C6.8 4 9 4 9.6 5.4 C10.2 6.8 8.6 8 7.4 7.2 C6.6 6.6 7.2 5.6 8 5.8" fill="none" stroke="#9f1239" strokeWidth="0.7" strokeLinecap="round" />
        <path d={star4(13.4, 2.4, 1.8)} fill="#fde047" />
        <path d={star4(2.4, 10.4, 1.3)} fill="#fde047" />
      </g>
    ),
    scene: (
      <g>
        <g className="ta-spin" style={{ transformOrigin: '100px 10px' }}>
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d="M100 10 L98.6 -8 L101.4 -8 Z" transform={`rotate(${i * 36} 100 10)`} fill="#fde047" opacity="0.22" />
          ))}
        </g>
        <circle cx="100" cy="10" r="4" fill="#facc15" opacity="0.7" />
        <Twinkles pts={[[66, 5, 1.6], [76, 14, 1.2], [86, 6, 1.4], [114, 14, 1.6], [118, 4, 1]]} color="#fffbeb" />
      </g>
    ),
  },
  'tag-capivara': {
    icon: (
      <g>
        <path d="M2 10.4 C2 7 4.6 5 8.4 5 C11.8 5 14.4 6.8 14.4 9.8 C14.4 12.6 12.2 14.4 9 14.4 H5.4 C3.4 14.4 2 12.8 2 10.4 Z" fill="#a16207" stroke={K} strokeWidth="0.85" strokeLinejoin="round" />
        <path d="M11.4 8.6 C12.6 8.4 14.4 9 14.4 10.4 C14.4 11.8 12.8 12.4 11.6 12" fill="#854d0e" stroke={K} strokeWidth="0.6" />
        <circle cx="13.4" cy="10" r="0.5" fill={K} />
        <path d="M8.6 8.6 h1.8" stroke={K} strokeWidth="0.8" strokeLinecap="round" />
        <ellipse cx="5" cy="5.6" rx="1.1" ry="0.8" fill="#854d0e" stroke={K} strokeWidth="0.6" />
        <circle cx="8.2" cy="3" r="2.2" fill="#fb923c" stroke={K} strokeWidth="0.7" />
        <path d="M8.2 0.8 C8.8 0.2 9.8 0.2 10.2 0.6 C9.6 1 9 1.1 8.2 0.8 Z" fill="#22c55e" />
      </g>
    ),
    scene: (
      <g>
        <Loop>
          <path d="M0 15 Q 7.5 13 15 15 T 30 15 T 45 15 T 60 15 T 75 15 T 90 15 T 105 15 T 120 15 V20 H0 Z" fill="#0d9488" opacity="0.5" />
        </Loop>
        {[74, 96, 112].map((x, i) => (
          <circle key={x} className="ta-bob" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy="14.6" r="1.8" fill="#fb923c" />
        ))}
      </g>
    ),
  },
  'tag-orkut': {
    icon: (
      <g>
        <path d="M2 3 H14 C14.6 3 15 3.4 15 4 V10.6 C15 11.2 14.6 11.6 14 11.6 H7 L4 14.4 V11.6 H2 C1.4 11.6 1 11.2 1 10.6 V4 C1 3.4 1.4 3 2 3 Z" fill="#fbcfe8" stroke={K} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M8 10 c-2.4 -1.5 -3 -3 -1.8 -4 c0.8 -0.6 1.5 -0.3 1.8 0.5 c0.3 -0.8 1 -1.1 1.8 -0.5 c1.2 1 0.6 2.5 -1.8 4 Z" fill="#db2777" />
      </g>
    ),
    scene: (
      <g>
        {/* as três notas antigas de amigo: confiável, legal e sexy */}
        {[[70, 'smile'], [86, 'ice'], [102, 'heart'], [116, 'smile']].map(([x, k], i) => (
          <g key={i} className="ta-bob" style={{ animationDelay: `${i * 0.35}s` }} opacity="0.75">
            {k === 'smile' && (
              <g>
                <circle cx={x as number} cy="10" r="3.2" fill="#facc15" />
                <path d={`M${(x as number) - 1.6} 10.8 q1.6 1.4 3.2 0`} stroke={K} strokeWidth="0.5" fill="none" />
                <circle cx={(x as number) - 1.1} cy="9" r="0.4" fill={K} />
                <circle cx={(x as number) + 1.1} cy="9" r="0.4" fill={K} />
              </g>
            )}
            {k === 'ice' && <rect x={(x as number) - 3} y="7" width="6" height="6" rx="1.2" fill="#bae6fd" stroke="#fff" strokeWidth="0.4" />}
            {k === 'heart' && <path d={`M${x} 13.4 c-3.4 -2.1 -4.2 -4.2 -2.5 -5.6 c1.1 -0.8 2.1 -0.4 2.5 0.7 c0.4 -1.1 1.4 -1.5 2.5 -0.7 c1.7 1.4 0.9 3.5 -2.5 5.6 Z`} fill="#f43f5e" />}
          </g>
        ))}
      </g>
    ),
  },
};
