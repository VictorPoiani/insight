/**
 * Molduras ilustradas — pacote 4 (dez/2026).
 * Ateliê: Vitral Gótico, Polaroid Rabiscada, Origami, Mapa do Tesouro, Fita Cassete.
 * Bichinhos: Corujinha Leitora, Polvo Abraço, Pinguim de Cachecol, Axolote.
 * Feito no Brasil: Chita, Azulejo Português, Arara-Azul, Ipê Amarelo, Fita do Bonfim,
 * Bandeirinhas (homenagem a Volpi).
 *
 * viewBox 0–100; avatar = círculo (50,50) r 36.8; `back` atrás da foto,
 * `front` por cima; animação só com transform/opacity (classes cr-* em nitro.css).
 */

const L = '#241a2e';
const R = 36.8;

const pt = (deg: number, r = R) => {
  const a = (deg * Math.PI) / 180;
  return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] as const;
};
const f = (n: number) => n.toFixed(2);
/** transform-origin em px de um ponto polar. */
const O = (deg: number, r: number) => {
  const [x, y] = pt(deg, r);
  return `${f(x)}px ${f(y)}px`;
};
const P = (deg: number, r: number) => {
  const [x, y] = pt(deg, r);
  return `${f(x)} ${f(y)}`;
};

/** Setor de coroa circular (graus, 0 = direita, 90 = baixo). */
function sector(a0: number, a1: number, r0: number, r1: number) {
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${P(a0, r1)} A ${r1} ${r1} 0 ${large} 1 ${P(a1, r1)} L ${P(a1, r0)} A ${r0} ${r0} 0 ${large} 0 ${P(a0, r0)} Z`;
}
/** Coroa circular completa (use fill-rule="evenodd"). */
function annulus(r0: number, r1: number) {
  return `M50 ${f(50 - r1)} A ${r1} ${r1} 0 1 1 50 ${f(50 + r1)} A ${r1} ${r1} 0 1 1 50 ${f(50 - r1)} Z M50 ${f(50 - r0)} A ${r0} ${r0} 0 1 0 50 ${f(50 + r0)} A ${r0} ${r0} 0 1 0 50 ${f(50 - r0)} Z`;
}
function arcPath(a0: number, a1: number, r: number) {
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${P(a0, r)} A ${r} ${r} 0 ${large} ${sweep} ${P(a1, r)}`;
}
function sparkle(x: number, y: number, s: number, color: string, delay = 0) {
  return `<path class="nx-a cr-tw" style="transform-origin:${f(x)}px ${f(y)}px;animation-delay:${delay}s" d="M${f(x)} ${f(y - s)} Q ${f(x + s * 0.18)} ${f(y - s * 0.18)} ${f(x + s)} ${f(y)} Q ${f(x + s * 0.18)} ${f(y + s * 0.18)} ${f(x)} ${f(y + s)} Q ${f(x - s * 0.18)} ${f(y + s * 0.18)} ${f(x - s)} ${f(y)} Q ${f(x - s * 0.18)} ${f(y - s * 0.18)} ${f(x)} ${f(y - s)} Z" fill="${color}"/>`;
}
/** Pseudo-aleatório determinístico (mesma arte em todo render). */
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Faixa que gira um brilho pela coroa (clip + gradiente). */
function glassGlint(id: string, r0: number, r1: number, color = '#ffffff', op = 0.55) {
  return `
  <defs>
    <clipPath id="${id}C"><path d="${annulus(r0, r1)}" clip-rule="evenodd"/></clipPath>
    <linearGradient id="${id}G" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="0.5" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>
  </defs>
  <g clip-path="url(#${id}C)"><g transform="rotate(18 50 50)"><rect class="nx-a cr-glint" x="-10" y="-5" width="16" height="110" fill="url(#${id}G)"/></g></g>`;
}

// ============================================================================
// 1. VITRAL GÓTICO — rosácea de vidro colorido com chumbo e luz atravessando
// ============================================================================

const stainedGlass = (() => {
  const jewel = ['#b91c1c', '#1d4ed8', '#047857', '#b45309', '#7e22ce', '#0e7490'];
  const light = ['#f87171', '#60a5fa', '#34d399', '#fbbf24', '#c084fc', '#22d3ee'];
  const n = 18;
  const r0 = R + 0.6, rm = R + 4.4, r1 = R + 8.6;
  let cells = '';
  for (let i = 0; i < n; i++) {
    const a0 = -90 + (360 / n) * i, a1 = a0 + 360 / n;
    cells += `<path d="${sector(a0, a1, r0, rm)}" fill="${jewel[i % jewel.length]}"/>`;
    cells += `<path d="${sector(a0, a1, rm, r1)}" fill="${light[(i + 3) % light.length]}"/>`;
    // reflexo dentro de cada vidro
    cells += `<path d="${sector(a0 + 3, a1 - 7, rm + 0.9, rm + 2)}" fill="#fff" fill-opacity="0.35"/>`;
  }
  let lead = '';
  for (let i = 0; i < n; i++) {
    const a = -90 + (360 / n) * i;
    lead += `<path d="M${P(a, r0)} L ${P(a, r1)}" />`;
  }
  // rosácea no topo
  const rx = 50, ry = 50 - r1 - 2.2;
  let petals = '';
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    petals += `<ellipse cx="${f(rx + Math.cos((a * Math.PI) / 180) * 4)}" cy="${f(ry + Math.sin((a * Math.PI) / 180) * 4)}" rx="2.3" ry="1.5" transform="rotate(${a} ${f(rx + Math.cos((a * Math.PI) / 180) * 4)} ${f(ry + Math.sin((a * Math.PI) / 180) * 4)})" fill="${light[i % light.length]}" stroke="#1c1917" stroke-width="0.7"/>`;
  }
  const gems = [-30, -150, 30, 150].map((a, i) => {
    const [x, y] = pt(a, r1 + 1.6);
    return `<g class="nx-a cr-pulse2" style="transform-origin:${f(x)}px ${f(y)}px;animation-delay:${i * 0.5}s"><path d="M${f(x)} ${f(y - 2.6)} L ${f(x + 2)} ${f(y)} L ${f(x)} ${f(y + 2.6)} L ${f(x - 2)} ${f(y)} Z" fill="${light[i + 1]}" stroke="#1c1917" stroke-width="0.7"/></g>`;
  }).join('');
  return {
    back: `
  <defs><radialGradient id="sgHalo" cx="50" cy="50" r="52" gradientUnits="userSpaceOnUse"><stop offset="0.6" stop-color="#a855f7" stop-opacity="0.5"/><stop offset="0.8" stop-color="#3b82f6" stop-opacity="0.25"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/></radialGradient></defs>
  <circle class="nx-a cr-pulse2" style="transform-origin:50px 50px" cx="50" cy="50" r="52" fill="url(#sgHalo)"/>`,
    front: `
  ${cells}
  <g fill="none" stroke="#1c1917" stroke-width="1.1" stroke-linecap="round">${lead}</g>
  <path d="${annulus(r0, r1)}" fill-rule="evenodd" fill="none" stroke="#1c1917" stroke-width="1.2"/>
  <circle cx="50" cy="50" r="${f(rm)}" fill="none" stroke="#1c1917" stroke-width="0.8"/>
  ${glassGlint('sg', r0, r1)}
  <circle cx="${rx}" cy="${f(ry)}" r="7" fill="#1c1917"/>
  ${petals}
  <circle cx="${rx}" cy="${f(ry)}" r="1.9" fill="#fde047" stroke="#1c1917" stroke-width="0.6"/>
  ${gems}`,
  };
})();

// ============================================================================
// 2. POLAROID RABISCADA — foto instantânea com fita, legenda e rabiscos
// ============================================================================

const polaroid = {
  back: `
  <defs><linearGradient id="plPaper" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#efece4"/></linearGradient></defs>
  <g transform="rotate(-4 50 56)">
    <rect x="7.2" y="5.6" width="88" height="101" rx="1.4" fill="#000" fill-opacity="0.22"/>
    <rect x="6" y="4" width="88" height="101" rx="1.4" fill="url(#plPaper)" stroke="#d6d3d1" stroke-width="0.4"/>
    <rect x="11" y="9" width="78" height="80" fill="#3f3a36"/>
  </g>`,
  front: `
  <g transform="rotate(-4 50 56)">
    <text x="50" y="99.5" text-anchor="middle" font-size="8" fill="#1e3a8a" style="font-family:var(--nf-manuscrito),'Caveat',cursive;font-weight:700">melhor dia ♥</text>
  </g>
  <!-- fita adesiva -->
  <g transform="rotate(6 50 4)">
    <path d="M38 1 l1 -1 l1 1 l1 -1 l1 1 h18 l1 -1 l1 1 l1 -1 l1 1 v6 l-1 1 l-1 -1 l-1 1 l-1 -1 h-18 l-1 1 l-1 -1 l-1 1 l-1 -1 Z" fill="#f9a8d4" fill-opacity="0.82"/>
    <path d="M42 1 l3 6 M48 1 l3 6 M54 1 l3 6 M60 1 l3 6" stroke="#fff" stroke-opacity="0.55" stroke-width="1.1"/>
  </g>
  <!-- rabiscos de caneta -->
  <path class="nx-a cr-scribble" d="M86 20 C 82 14, 88 10, 90 15 C 92 10, 98 14, 94 20 L 90 25 Z" fill="none" stroke="#e11d48" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="nx-a cr-scribble" style="animation-delay:-2s" d="M8 30 l1.4 3.4 l3.6 0.4 l-2.8 2.4 l0.9 3.6 l-3.1 -2 l-3.1 2 l0.9 -3.6 l-2.8 -2.4 l3.6 -0.4 Z" fill="none" stroke="#eab308" stroke-width="1.1" stroke-linejoin="round"/>
  <path class="nx-a cr-scribble" style="animation-delay:-4s" d="M10 80 C 6 74, 14 70, 16 76 C 18 82, 10 84, 12 78 M 18 84 L 24 80 M 24 80 l-3.6 -0.4 M 24 80 l-1.2 3.4" fill="none" stroke="#2563eb" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>
  ${sparkle(92, 34, 2.2, '#f59e0b')}${sparkle(6, 60, 1.8, '#ec4899', 0.8)}`,
};

// ============================================================================
// 3. ORIGAMI — tsurus de papel dobrado e leque sanfonado
// ============================================================================

function crane(x: number, y: number, s: number, c1: string, c2: string, flip = false, cls = 'cr-bob', delay = 0) {
  const tf = `translate(${x} ${y}) scale(${flip ? -s : s} ${s})`;
  return `<g class="nx-a ${cls}" style="transform-origin:${x}px ${y}px;animation-delay:${delay}s"><g transform="${tf}" stroke="${L}" stroke-width="${f(0.5 / s)}" stroke-linejoin="round">
    <path d="M-1 1 L 6 -9 L 4 1.5 Z" fill="${c2}"/>
    <path d="M-9 -4 L -8 -4.8 L -2 1.6 L -4 2 Z" fill="${c2}"/>
    <path d="M2 2 L 6 -6 L 7 -6 L 4.4 2.2 Z" fill="${c1}"/>
    <path d="M6 -6 L 9 -6.6 L 7 -5 Z" fill="${c2}"/>
    <path d="M-6 2 L 0 -1 L 6 2 L 0 4.4 Z" fill="${c1}"/>
    <path d="M-6 2 L 0 4.4 L 0 -1 Z" fill="${c2}" fill-opacity="0.55"/>
    <path d="M-3.4 1 L 2 -10.4 L 3 1.4 Z" fill="${c1}"/>
    <path d="M2 -10.4 L 3 1.4 L 0.2 1.2 Z" fill="#fff" fill-opacity="0.25"/>
  </g></g>`;
}

const origami = (() => {
  let fan = '';
  const pal = ['#fde68a', '#fcd34d', '#fbcfe8', '#f9a8d4', '#bae6fd', '#7dd3fc'];
  for (let i = 0, a = 30; a < 150; i++, a += 6) {
    fan += `<path d="M${P(a, R + 0.6)} L ${P(a, R + 10)} L ${P(a + 3, R + 10.6)} L ${P(a + 3, R + 1.2)} Z" fill="${pal[(i * 2) % pal.length]}" stroke="${L}" stroke-width="0.4" stroke-linejoin="round"/>`;
    fan += `<path d="M${P(a + 3, R + 1.2)} L ${P(a + 3, R + 10.6)} L ${P(a + 6, R + 10)} L ${P(a + 6, R + 0.6)} Z" fill="${pal[(i * 2 + 1) % pal.length]}" stroke="${L}" stroke-width="0.4" stroke-linejoin="round"/>`;
  }
  return {
    front: `
  ${fan}
  <circle cx="50" cy="${f(50 + R + 2)}" r="2.2" fill="#b91c1c" stroke="${L}" stroke-width="0.5"/>
  ${crane(15, 20, 1.75, '#ef4444', '#b91c1c')}
  ${crane(89, 34, 1.4, '#2dd4bf', '#0f766e', true, 'cr-bob', -1.2)}
  ${crane(58, 3, 1.15, '#fbbf24', '#d97706', true, 'cr-float', -0.6)}
  ${sparkle(30, 6, 1.6, '#fcd34d')}${sparkle(95, 70, 1.4, '#f9a8d4', 0.7)}`,
  };
})();

// ============================================================================
// 4. MAPA DO TESOURO — pergaminho rasgado, trilha pontilhada, rosa dos ventos e X
// ============================================================================

const treasureMap = (() => {
  // borda rasgada: raio irregular determinístico
  const pts: string[] = [];
  for (let i = 0; i < 72; i++) {
    const a = i * 5;
    const r = R + 11 + (rnd(i) - 0.5) * 3.4 + (i % 2 ? 0.6 : -0.4);
    pts.push(P(a, r));
  }
  const torn = `M${pts.join(' L ')} Z`;
  const [xx, xy] = pt(35, R + 6.4);
  const [cx, cy] = pt(-45, R + 8);
  const [sx, sy] = pt(178, R + 6);
  let rose = '';
  for (let i = 0; i < 8; i++) {
    const a = i * 45 - 90, long = i % 2 === 0;
    const len = long ? 6 : 3.6, w = long ? 1.3 : 1;
    const [tx, ty] = [cx + Math.cos((a * Math.PI) / 180) * len, cy + Math.sin((a * Math.PI) / 180) * len];
    const [lx, ly] = [cx + Math.cos(((a - 90) * Math.PI) / 180) * w, cy + Math.sin(((a - 90) * Math.PI) / 180) * w];
    const [rx2, ry2] = [cx + Math.cos(((a + 90) * Math.PI) / 180) * w, cy + Math.sin(((a + 90) * Math.PI) / 180) * w];
    rose += `<path d="M${f(lx)} ${f(ly)} L ${f(tx)} ${f(ty)} L ${f(cx)} ${f(cy)} Z" fill="${long ? '#7c2d12' : '#a16207'}"/><path d="M${f(rx2)} ${f(ry2)} L ${f(tx)} ${f(ty)} L ${f(cx)} ${f(cy)} Z" fill="${long ? '#fde68a' : '#fef3c7'}" stroke="#7c2d12" stroke-width="0.3"/>`;
  }
  return {
    back: `
  <defs><radialGradient id="tmP" cx="50" cy="50" r="${f(R + 13)}" gradientUnits="userSpaceOnUse"><stop offset="0.7" stop-color="#f3e2b3"/><stop offset="0.88" stop-color="#dcbc7c"/><stop offset="1" stop-color="#8a5a2b"/></radialGradient></defs>
  <path d="${torn}" fill="url(#tmP)" stroke="#6b3e17" stroke-width="0.8" stroke-linejoin="round"/>
  <path d="M8 66 q4 -3 8 0 t8 0 M84 84 q3 -2 6 0 t6 0 M12 24 q3 -2 6 0" fill="none" stroke="#3b82f6" stroke-opacity="0.45" stroke-width="0.6"/>`,
    front: `
  <path d="${arcPath(-150, 30, R + 6.4)}" fill="none" stroke="#7f1d1d" stroke-width="0.9" stroke-dasharray="2.2 1.8" stroke-linecap="round"/>
  <g class="nx-a cr-pulse2" style="transform-origin:${f(xx)}px ${f(xy)}px">
    <path d="M${f(xx - 3)} ${f(xy - 3)} L ${f(xx + 3)} ${f(xy + 3)} M${f(xx + 3)} ${f(xy - 3)} L ${f(xx - 3)} ${f(xy + 3)}" stroke="#b91c1c" stroke-width="1.9" stroke-linecap="round"/>
  </g>
  <!-- ilhota com coqueiro perto do X -->
  <path d="M${f(xx + 2)} ${f(xy + 7)} q5 -3.4 10 0 Z" fill="#d6b56d" stroke="#7c2d12" stroke-width="0.4"/>
  <path d="M${f(xx + 7)} ${f(xy + 6)} q-0.6 -4 1.2 -7" fill="none" stroke="#7c2d12" stroke-width="0.7"/>
  <g class="nx-a cr-sway" style="transform-origin:${f(xx + 8.2)}px ${f(xy - 1)}px"><path d="M${f(xx + 8.2)} ${f(xy - 1)} q-3 -1.6 -5 0.6 M${f(xx + 8.2)} ${f(xy - 1)} q3 -2 5 0.2 M${f(xx + 8.2)} ${f(xy - 1)} q0.4 -3 -1.6 -4" fill="none" stroke="#15803d" stroke-width="1.1" stroke-linecap="round"/></g>
  <!-- rosa dos ventos -->
  <circle cx="${f(cx)}" cy="${f(cy)}" r="7.2" fill="#f5e6c4" stroke="#7c2d12" stroke-width="0.6"/>
  <circle cx="${f(cx)}" cy="${f(cy)}" r="5.4" fill="none" stroke="#7c2d12" stroke-width="0.3" stroke-dasharray="0.6 0.6"/>
  <g class="nx-a cr-sway" style="transform-origin:${f(cx)}px ${f(cy)}px">${rose}</g>
  <circle cx="${f(cx)}" cy="${f(cy)}" r="0.9" fill="#7c2d12"/>
  <text x="${f(cx)}" y="${f(cy - 8.2)}" text-anchor="middle" font-size="3.6" font-weight="700" fill="#7c2d12" style="font-family:Georgia,serif">N</text>
  <!-- barquinho -->
  <g class="nx-a cr-rock" style="transform-origin:${f(sx)}px ${f(sy + 2)}px">
    <path d="M${f(sx - 4)} ${f(sy)} h8 l-1.6 2.4 h-4.8 Z" fill="#92400e" stroke="${L}" stroke-width="0.4"/>
    <path d="M${f(sx)} ${f(sy)} v-7 l4 5 Z" fill="#fef3c7" stroke="${L}" stroke-width="0.4"/>
    <path d="M${f(sx)} ${f(sy - 7)} l-1.6 -1 v1.6 Z" fill="#b91c1c"/>
  </g>`,
  };
})();

// ============================================================================
// 5. FITA CASSETE — a fita marrom dá a volta na foto, carretéis girando e o lápis
// ============================================================================

const cassette = (() => {
  const cy = 95;
  const reel = (x: number, d: number) => `
    <circle cx="${x}" cy="${cy}" r="3.4" fill="#3f2a1d"/>
    <g class="nx-a cr-spin" style="transform-origin:${x}px ${cy}px;animation-duration:2.4s;animation-delay:${d}s">
      <circle cx="${x}" cy="${cy}" r="1.9" fill="#f8fafc" stroke="${L}" stroke-width="0.4"/>
      ${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="${f(x - 0.25)}" y="${f(cy - 1.9)}" width="0.5" height="0.9" fill="${L}" transform="rotate(${a} ${x} ${cy})"/>`).join('')}
    </g>`;
  return {
    back: `
  <path d="M40 ${cy} C 36 ${cy - 6}, 28 ${cy - 10}, 22 ${cy - 16}" fill="none" stroke="#4a2f1f" stroke-width="2.2"/>
  <path d="M60 ${cy} C 64 ${cy - 6}, 72 ${cy - 10}, 78 ${cy - 16}" fill="none" stroke="#4a2f1f" stroke-width="2.2"/>`,
    front: `
  <defs><linearGradient id="csTape" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c4a2a"/><stop offset="0.5" stop-color="#3f2416"/><stop offset="1" stop-color="#6b3f22"/></linearGradient></defs>
  <circle cx="50" cy="50" r="${f(R + 2.4)}" fill="none" stroke="url(#csTape)" stroke-width="3.6"/>
  <g class="nx-a cr-spin-slow" style="transform-origin:50px 50px">
    <circle cx="50" cy="50" r="${f(R + 2.4)}" fill="none" stroke="#d6a77a" stroke-opacity="0.5" stroke-width="0.6" stroke-dasharray="14 34 6 40"/>
  </g>
  <!-- cassete -->
  <rect x="31" y="${cy - 13}" width="38" height="24" rx="2.2" fill="#1f2937" stroke="${L}" stroke-width="0.8"/>
  <rect x="33.4" y="${cy - 10.6}" width="33.2" height="8.4" rx="0.8" fill="#fef3c7"/>
  <rect x="33.4" y="${cy - 10.6}" width="33.2" height="2" fill="#f472b6"/>
  <text x="50" y="${cy - 4}" text-anchor="middle" font-size="4.6" fill="#1e3a8a" style="font-family:var(--nf-manuscrito),'Caveat',cursive;font-weight:700">mixtape ♥</text>
  <rect x="38" y="${cy - 1.4}" width="24" height="7.6" rx="3.8" fill="#0b1020" stroke="#475569" stroke-width="0.4"/>
  ${reel(43.4, 0)}${reel(56.6, -0.7)}
  <path d="M36 ${cy + 11} l2 -3 h24 l2 3" fill="#374151" stroke="${L}" stroke-width="0.4"/>
  ${[[33, cy - 11], [67, cy - 11], [33, cy + 9], [67, cy + 9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.6" fill="#9ca3af"/>`).join('')}
  <!-- o lápis de rebobinar -->
  <g transform="rotate(-38 24 92)">
    <rect x="8" y="90.6" width="18" height="2.8" fill="#facc15" stroke="${L}" stroke-width="0.4"/>
    <rect x="5" y="90.6" width="3" height="2.8" rx="0.6" fill="#f9a8d4" stroke="${L}" stroke-width="0.4"/>
    <rect x="7.6" y="90.6" width="1" height="2.8" fill="#9ca3af"/>
    <path d="M26 90.6 L 30 92 L 26 93.4 Z" fill="#f5deb3" stroke="${L}" stroke-width="0.4"/>
    <path d="M29 91.65 L 30 92 L 29 92.35 Z" fill="#374151"/>
  </g>
  <!-- notas subindo -->
  ${[[91, 40, 0], [96, 50, -1.2], [88, 30, -2.4]].map(([x, y, d]) => `<path class="nx-a cr-bubble" style="animation-delay:${d}s" d="M${x} ${y} a1.4 1.1 0 1 1 1.3 -1 V${y - 8} l3 -0.8 V${y - 6}" fill="none" stroke="#f472b6" stroke-width="0.9"/>`).join('')}`,
  };
})();

// ============================================================================
// 6. CORUJINHA LEITORA — de óculos redondos, lendo no alto da moldura à noite
// ============================================================================

const owlReader = (() => {
  const ox = 75, oy = 14;
  return {
    back: `
  <path d="M20 6 A 7 7 0 1 0 27 16 A 5.6 5.6 0 1 1 20 6 Z" fill="#fde68a"/>
  ${sparkle(10, 22, 1.6, '#fef9c3')}${sparkle(32, 4, 1.2, '#fef9c3', 0.6)}${sparkle(6, 8, 1, '#fef9c3', 1.2)}`,
    front: `
  <defs>
    <radialGradient id="owB" cx="0.5" cy="0.35" r="0.7"><stop offset="0" stop-color="#a47148"/><stop offset="1" stop-color="#6b4226"/></radialGradient>
  </defs>
  <!-- livros empilhados -->
  <g transform="rotate(-8 18 84)">
    <rect x="6" y="84" width="22" height="5" rx="0.6" fill="#1e3a8a" stroke="${L}" stroke-width="0.6"/>
    <rect x="7" y="79" width="20" height="5" rx="0.6" fill="#b91c1c" stroke="${L}" stroke-width="0.6"/>
    <rect x="9" y="74.4" width="17" height="4.6" rx="0.6" fill="#15803d" stroke="${L}" stroke-width="0.6"/>
    <path d="M8 86.5 h19 M9 81.5 h17 M11 76.7 h14" stroke="#fef3c7" stroke-width="0.5"/>
  </g>
 <g transform="translate(${ox} ${oy + 20}) scale(1.2) translate(${-ox} ${-oy - 20})">
  <!-- coruja -->
  <g class="nx-a cr-breathe" style="transform-origin:${ox}px ${oy + 14}px">
    <path d="M${ox - 9} ${oy - 4} l-1.4 -6 l5 3.4 Z M${ox + 9} ${oy - 4} l1.4 -6 l-5 3.4 Z" fill="#6b4226" stroke="${L}" stroke-width="0.6" stroke-linejoin="round"/>
    <ellipse cx="${ox}" cy="${oy + 4}" rx="10.4" ry="12" fill="url(#owB)" stroke="${L}" stroke-width="0.8"/>
    <ellipse cx="${ox}" cy="${oy + 9}" rx="6.4" ry="6.6" fill="#ead7b7"/>
    ${[0, 1, 2].map((r) => [-1, 1].map((s) => `<path d="M${f(ox + s * 2.6 - 1.2)} ${f(oy + 7 + r * 2.4)} l1.2 1 l1.2 -1" fill="none" stroke="#a47148" stroke-width="0.5"/>`).join('')).join('')}
    <path d="M${ox - 8} ${oy - 2} C ${ox - 8} ${oy - 8}, ${ox - 1} ${oy - 8}, ${ox} ${oy - 4} C ${ox + 1} ${oy - 8}, ${ox + 8} ${oy - 8}, ${ox + 8} ${oy - 2} C ${ox + 8} ${oy + 3}, ${ox + 2} ${oy + 5}, ${ox} ${oy + 3} C ${ox - 2} ${oy + 5}, ${ox - 8} ${oy + 3}, ${ox - 8} ${oy - 2} Z" fill="#f5e6c8" stroke="${L}" stroke-width="0.5"/>
    <g class="nx-a cr-blink" style="transform-origin:${ox}px ${oy - 1.6}px">
      <circle cx="${ox - 3.6}" cy="${oy - 1.6}" r="2.7" fill="#fff" stroke="${L}" stroke-width="0.4"/>
      <circle cx="${ox + 3.6}" cy="${oy - 1.6}" r="2.7" fill="#fff" stroke="${L}" stroke-width="0.4"/>
      <circle cx="${ox - 3.2}" cy="${oy - 0.9}" r="1.5" fill="${L}"/>
      <circle cx="${ox + 3.2}" cy="${oy - 0.9}" r="1.5" fill="${L}"/>
      <circle cx="${ox - 2.7}" cy="${oy - 1.5}" r="0.5" fill="#fff"/>
      <circle cx="${ox + 3.7}" cy="${oy - 1.5}" r="0.5" fill="#fff"/>
    </g>
    <circle cx="${ox - 3.6}" cy="${oy - 1.6}" r="3.4" fill="none" stroke="#b45309" stroke-width="0.8"/>
    <circle cx="${ox + 3.6}" cy="${oy - 1.6}" r="3.4" fill="none" stroke="#b45309" stroke-width="0.8"/>
    <path d="M${ox - 0.4} ${oy - 2.2} q0.4 -0.6 0.8 0" fill="none" stroke="#b45309" stroke-width="0.7"/>
    <path d="M${ox - 1.1} ${oy + 1} L ${ox + 1.1} ${oy + 1} L ${ox} ${oy + 3} Z" fill="#f59e0b" stroke="${L}" stroke-width="0.4"/>
  </g>
  <!-- livro aberto nas asas -->
  <g class="nx-a cr-bob" style="transform-origin:${ox}px ${oy + 16}px">
    <path d="M${ox - 9} ${oy + 13} Q ${ox - 4.5} ${oy + 11} ${ox} ${oy + 13.4} Q ${ox + 4.5} ${oy + 11} ${ox + 9} ${oy + 13} L ${ox + 9} ${oy + 19} Q ${ox + 4.5} ${oy + 17} ${ox} ${oy + 19.4} Q ${ox - 4.5} ${oy + 17} ${ox - 9} ${oy + 19} Z" fill="#fffbeb" stroke="${L}" stroke-width="0.6"/>
    <path d="M${ox - 9.8} ${oy + 19.4} Q ${ox - 4.5} ${oy + 17.6} ${ox} ${oy + 20.2} Q ${ox + 4.5} ${oy + 17.6} ${ox + 9.8} ${oy + 19.4}" fill="none" stroke="#7f1d1d" stroke-width="1.1"/>
    <path d="M${ox} ${oy + 13.4} V ${oy + 19.4}" stroke="${L}" stroke-width="0.4"/>
    ${[0, 1, 2].map((i) => `<path d="M${ox - 7.4} ${f(oy + 14.4 + i * 1.3)} q3 -0.8 6 0 M${ox + 1.4} ${f(oy + 14.4 + i * 1.3)} q3 -0.8 6 0" fill="none" stroke="#a8a29e" stroke-width="0.35"/>`).join('')}
    <path d="M${ox - 11} ${oy + 12} q-1 4 2 7.4 M${ox + 11} ${oy + 12} q1 4 -2 7.4" fill="none" stroke="#6b4226" stroke-width="2.2" stroke-linecap="round"/>
  </g></g>`,
  };
})();

// ============================================================================
// 7. POLVO ABRAÇO — cabeça espiando atrás e tentáculos abraçando a moldura
// ============================================================================

function tentacle(d: string, w: number, suckers: [number, number][]) {
  return `<path d="${d}" fill="none" stroke="${L}" stroke-width="${f(w + 1)}" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="url(#opT)" stroke-width="${f(w)}" stroke-linecap="round"/>
    ${suckers.map(([x, y], i) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Math.max(0.55, w * 0.2 - i * 0.04))}" fill="#fecdd3" stroke="#be123c" stroke-width="0.25"/>`).join('')}`;
}

const octopus = (() => {
  const suck = (a0: number, a1: number, r: number, n: number) =>
    Array.from({ length: n }, (_, i) => pt(a0 + ((a1 - a0) * i) / (n - 1), r) as unknown as [number, number]);
  return {
    back: `
  <defs><radialGradient id="opH" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#fda4af"/><stop offset="0.7" stop-color="#f43f5e"/><stop offset="1" stop-color="#be123c"/></radialGradient></defs>
  <g class="nx-a cr-breathe" style="transform-origin:22px 30px">
    <ellipse cx="20" cy="16" rx="18" ry="16.4" transform="rotate(-24 20 16)" fill="url(#opH)" stroke="${L}" stroke-width="0.9"/>
    <circle cx="12" cy="9" r="2.2" fill="#fecdd3" fill-opacity="0.7"/><circle cx="23" cy="4" r="1.5" fill="#fecdd3" fill-opacity="0.7"/><circle cx="8" cy="18" r="1.3" fill="#fecdd3" fill-opacity="0.7"/><circle cx="30" cy="9" r="1" fill="#fecdd3" fill-opacity="0.7"/>
  </g>`,
    front: `
  <defs><linearGradient id="opT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset="1" stop-color="#e11d48"/></linearGradient></defs>
  <!-- olhinhos e bochechas na frente -->
  <g class="nx-a cr-blink" style="transform-origin:20px 20px">
    <ellipse cx="14.6" cy="21.6" rx="2.5" ry="3.1" fill="${L}"/><ellipse cx="25.4" cy="18.4" rx="2.5" ry="3.1" fill="${L}"/>
    <circle cx="15.3" cy="20.4" r="0.9" fill="#fff"/><circle cx="26.1" cy="17.2" r="0.9" fill="#fff"/>
  </g>
  <ellipse cx="11.8" cy="26.6" rx="2.2" ry="1.2" fill="#fb7185" fill-opacity="0.85"/><ellipse cx="29.4" cy="22.4" rx="2.2" ry="1.2" fill="#fb7185" fill-opacity="0.85"/>
  <path d="M18.4 25.4 q2.2 2 4.4 -0.8" fill="none" stroke="${L}" stroke-width="0.8" stroke-linecap="round"/>
  <!-- tentáculo pela direita (por cima) -->
  ${tentacle(`M30 30 C 40 ${f(50 - R - 2)}, 62 ${f(50 - R - 3)}, ${P(-45, R + 1.6)} S ${P(-8, R + 1.8)} ${P(4, R)}`, 6.4, suck(-75, -15, R + 0.4, 6))}
  <path class="nx-a cr-wag" style="transform-origin:${O(4, R)}" d="M${P(4, R)} c 3 3, 6 1.4, 5.4 -1.8 c -0.6 -2.4, -3.6 -2, -3.2 0.4" fill="none" stroke="#e11d48" stroke-width="3" stroke-linecap="round"/>
  <!-- tentáculo pela esquerda (descendo) -->
  ${tentacle(`M20 31 C ${P(-160, R + 2)} ${P(-175, R + 3)}, ${P(170, R + 1.6)} S ${P(130, R + 1)} ${P(118, R + 0.4)}`, 5.8, suck(178, 130, R + 0.5, 5))}
  <path class="nx-a cr-wag" style="transform-origin:${O(118, R + 0.4)};animation-delay:-0.6s" d="M${P(118, R + 0.4)} c 3 2.4, 5.2 -0.6, 3.4 -3 c -1.4 -1.8, -4 -0.6, -3 1.2" fill="none" stroke="#e11d48" stroke-width="2.8" stroke-linecap="round"/>
  <!-- ponta solta balançando embaixo à direita -->
  <g class="nx-a cr-sway" style="transform-origin:${O(55, R + 1)}">
    ${tentacle(`M${P(30, R + 1.4)} A ${R + 1.4} ${R + 1.4} 0 0 1 ${P(70, R + 1.4)} c -2 4, -6 4, -6 1`, 4.6, suck(36, 64, R + 0.4, 4))}
  </g>
  ${[[92, 64, 0], [88, 72, -1.2], [95, 54, -2.4]].map(([x, y, d]) => `<circle class="nx-a cr-bubble" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="1.4" fill="none" stroke="#7dd3fc" stroke-width="0.6"/>`).join('')}`,
  };
})();

// ============================================================================
// 8. PINGUIM DE CACHECOL — gorro, cachecol listrado e neve no topo da moldura
// ============================================================================

const penguin = (() => {
  const px = 82, py = 80;
  let snowCap = '';
  for (let i = 0; i < 12; i++) {
    const a = -150 + i * 10.9;
    const [x, y] = pt(a, R + 3.4);
    snowCap += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2 + rnd(i) * 1.4)}" fill="#f8fafc"/>`;
  }
  const flakes = [[20, 6, 0], [44, 2, -1], [66, 4, -2], [90, 18, -3], [8, 34, -1.6], [30, 12, -2.6]]
    .map(([x, y, d]) => `<g class="nx-a cr-snow" style="animation-delay:${d}s"><path d="M${x} ${y - 1.4} v2.8 M${x - 1.2} ${y - 0.7} l2.4 1.4 M${x - 1.2} ${y + 0.7} l2.4 -1.4" stroke="#e0f2fe" stroke-width="0.5" stroke-linecap="round"/></g>`).join('');
  return {
    front: `
  <path d="${arcPath(-162, -18, R + 1.6)}" fill="none" stroke="#94a3b8" stroke-width="4.6" stroke-linecap="round"/>
  <path d="${arcPath(-162, -18, R + 1.8)}" fill="none" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="round"/>
  ${snowCap}
  <path d="${arcPath(-150, -30, R + 1)}" fill="none" stroke="#bae6fd" stroke-width="0.8" stroke-opacity="0.9"/>
  ${flakes}
 <g transform="translate(${px} ${py + 14}) scale(1.3) translate(${-px} ${-py - 14})">
  <g class="nx-a cr-breathe" style="transform-origin:${px}px ${py + 14}px">
    <ellipse cx="${px - 4}" cy="${py + 13.6}" rx="3" ry="1.2" fill="#f59e0b" stroke="${L}" stroke-width="0.4"/>
    <ellipse cx="${px + 4}" cy="${py + 13.6}" rx="3" ry="1.2" fill="#f59e0b" stroke="${L}" stroke-width="0.4"/>
    <ellipse cx="${px}" cy="${py + 2}" rx="11" ry="12.6" fill="#1f2937" stroke="${L}" stroke-width="0.8"/>
    <ellipse cx="${px}" cy="${py + 5}" rx="7.4" ry="9" fill="#f8fafc"/>
    <path d="M${px - 10.4} ${py} q-4 5 -1.6 10" fill="#111827" stroke="${L}" stroke-width="0.6"/>
    <g class="nx-a cr-wag" style="transform-origin:${px + 10}px ${py}px"><path d="M${px + 10.4} ${py} q4 5 1.6 10" fill="#111827" stroke="${L}" stroke-width="0.6"/></g>
    <path d="M${px - 6} ${py - 6} C ${px - 6} ${py - 2}, ${px - 2} ${py - 1}, ${px} ${py - 3} C ${px + 2} ${py - 1}, ${px + 6} ${py - 2}, ${px + 6} ${py - 6} C ${px + 4} ${py - 9}, ${px - 4} ${py - 9}, ${px - 6} ${py - 6} Z" fill="#f8fafc"/>
    <g class="nx-a cr-blink" style="transform-origin:${px}px ${py - 5}px"><circle cx="${px - 3}" cy="${py - 5}" r="1.1" fill="${L}"/><circle cx="${px + 3}" cy="${py - 5}" r="1.1" fill="${L}"/></g>
    <path d="M${px - 1.6} ${py - 3.4} L ${px + 1.6} ${py - 3.4} L ${px} ${py - 1.2} Z" fill="#f59e0b" stroke="${L}" stroke-width="0.3"/>
    <ellipse cx="${px - 5}" cy="${py - 2.6}" rx="1.2" ry="0.6" fill="#fda4af"/><ellipse cx="${px + 5}" cy="${py - 2.6}" rx="1.2" ry="0.6" fill="#fda4af"/>
    <!-- gorro -->
    <path d="M${px - 8} ${py - 8} C ${px - 8} ${py - 16}, ${px + 8} ${py - 16}, ${px + 8} ${py - 8} Z" fill="#dc2626" stroke="${L}" stroke-width="0.6"/>
    <rect x="${px - 8.6}" y="${py - 9.4}" width="17.2" height="2.8" rx="1.4" fill="#f8fafc" stroke="${L}" stroke-width="0.5"/>
    <circle cx="${px}" cy="${py - 15.6}" r="2.2" fill="#f8fafc" stroke="${L}" stroke-width="0.5"/>
    <!-- cachecol -->
    <path d="M${px - 8.4} ${py + 0.4} q8.4 3.6 16.8 0 l0 2.8 q-8.4 3.6 -16.8 0 Z" fill="#dc2626" stroke="${L}" stroke-width="0.5"/>
    <path d="M${px - 4} ${py + 2.2} v2.6 M${px} ${py + 2.8} v2.6 M${px + 4} ${py + 2.2} v2.6" stroke="#fde047" stroke-width="1"/>
    <g class="nx-a cr-flutter" style="transform-origin:${px - 5}px ${py + 3}px">
      <path d="M${px - 6} ${py + 2.6} l-6 7 l3 1.6 l5 -7 Z" fill="#dc2626" stroke="${L}" stroke-width="0.5"/>
      <path d="M${px - 9} ${py + 6.2} l2.2 1.2 M${px - 10.6} ${py + 8} l2.2 1.2" stroke="#fde047" stroke-width="0.9"/>
      <path d="M${px - 12} ${py + 9.6} l-0.8 1.4 M${px - 10.8} ${py + 10.2} l-0.6 1.4 M${px - 9.6} ${py + 10.8} l-0.4 1.4" stroke="#dc2626" stroke-width="0.6"/>
    </g>
  </g></g>`,
  };
})();

// ============================================================================
// 9. AXOLOTE — deitado no topo, guelras de pena balançando e bolhinhas
// ============================================================================

const axolotl = (() => {
  const body = arcPath(-158, -50, R + 4.2);
  const [hx, hy] = pt(-42, R + 5.2);
  const gill = (x: number, y: number, rot: number, d: number) => `
    <g class="nx-a cr-gill" style="transform-origin:${f(x)}px ${f(y)}px;animation-delay:${d}s"><g transform="rotate(${rot} ${f(x)} ${f(y)})">
      <path d="M${f(x)} ${f(y)} q 4 -1.4, 8.6 -0.6" fill="none" stroke="#db2777" stroke-width="1.6" stroke-linecap="round"/>
      ${[1.8, 3.4, 5, 6.6, 8].map((t) => `<path d="M${f(x + t)} ${f(y - 0.4)} l0.8 -1.9 M${f(x + t)} ${f(y - 0.1)} l0.8 1.7" stroke="#f472b6" stroke-width="0.9" stroke-linecap="round"/>`).join('')}
    </g></g>`;
  const leg = (deg: number) => {
    const [x, y] = pt(deg, R + 2);
    return `<path d="M${f(x)} ${f(y)} l-0.6 2.2 M${f(x)} ${f(y)} l0.8 2.1 M${f(x)} ${f(y)} l1.8 1.4" stroke="#f472b6" stroke-width="0.9" stroke-linecap="round"/><ellipse cx="${f(x)}" cy="${f(y - 0.6)}" rx="1.6" ry="1.2" fill="#f9a8d4" stroke="${L}" stroke-width="0.35"/>`;
  };
  return {
    back: `
  ${[[12, 30, 0], [8, 50, -1.4], [92, 40, -2.2], [90, 58, -0.8]].map(([x, y, d]) => `<circle class="nx-a cr-bubble" style="animation-delay:${d}s" cx="${x}" cy="${y}" r="1.5" fill="#e0f2fe" fill-opacity="0.35" stroke="#7dd3fc" stroke-width="0.5"/>`).join('')}`,
    front: `
  <!-- cauda descendo pela esquerda -->
  <g class="nx-a cr-sway" style="transform-origin:${O(-158, R + 4.2)}">
    <path d="M${P(-158, R + 4.2)} C ${P(-170, R + 5)} ${P(-182, R + 4)}, ${P(-190, R + 2.2)}" fill="none" stroke="${L}" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M${P(-158, R + 4.2)} C ${P(-170, R + 5)} ${P(-182, R + 4)}, ${P(-190, R + 2.2)}" fill="none" stroke="#f9a8d4" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M${P(-160, R + 6.4)} Q ${P(-178, R + 9)} ${P(-192, R + 4.4)} L ${P(-190, R + 2.2)} Z" fill="#fbcfe8" fill-opacity="0.85" stroke="#f472b6" stroke-width="0.4"/>
  </g>
  <path d="${body}" fill="none" stroke="${L}" stroke-width="8.4" stroke-linecap="round"/>
  <path d="${body}" fill="none" stroke="#f9a8d4" stroke-width="7.4" stroke-linecap="round"/>
  <path d="${arcPath(-150, -56, R + 2.4)}" fill="none" stroke="#fdf2f8" stroke-width="2.4" stroke-linecap="round"/>
  ${[-140, -120, -100, -80].map((a, i) => { const [x, y] = pt(a, R + 6); return `<circle cx="${f(x)}" cy="${f(y)}" r="${0.6 + (i % 2) * 0.2}" fill="#ec4899" fill-opacity="0.45"/>`; }).join('')}
  ${leg(-135)}${leg(-72)}
  <!-- cabeça -->
  ${gill(hx - 4.4, hy - 3, -150, 0)}${gill(hx - 5.2, hy, 180, -0.4)}${gill(hx - 4.4, hy + 3, 150, -0.8)}
  ${gill(hx + 4.4, hy - 3, -30, -0.2)}${gill(hx + 5.2, hy, 0, -0.6)}${gill(hx + 4.4, hy + 3, 30, -1)}
  <ellipse cx="${f(hx)}" cy="${f(hy)}" rx="8.4" ry="7" fill="#f9a8d4" stroke="${L}" stroke-width="0.7"/>
  <g class="nx-a cr-blink" style="transform-origin:${f(hx)}px ${f(hy - 0.6)}px"><circle cx="${f(hx - 3.6)}" cy="${f(hy - 0.6)}" r="1" fill="${L}"/><circle cx="${f(hx + 3.6)}" cy="${f(hy - 0.6)}" r="1" fill="${L}"/></g>
  <path d="M${f(hx - 2.4)} ${f(hy + 1.6)} q2.4 2 4.8 0" fill="none" stroke="${L}" stroke-width="0.6" stroke-linecap="round"/>
  <ellipse cx="${f(hx - 4.6)}" cy="${f(hy + 1.6)}" rx="1.3" ry="0.7" fill="#f472b6"/><ellipse cx="${f(hx + 4.6)}" cy="${f(hy + 1.6)}" rx="1.3" ry="0.7" fill="#f472b6"/>`,
  };
})();

// ============================================================================
// 10. CHITA — o tecido florido das festas: flores grandes vermelhas, amarelas e azuis
// ============================================================================

function chitaFlower(x: number, y: number, s: number, petal: string, ring: string, core: string, rot = 0) {
  let p = '';
  for (let i = 0; i < 6; i++) {
    const a = rot + i * 60;
    p += `<ellipse cx="${f(x + Math.cos((a * Math.PI) / 180) * s * 0.62)}" cy="${f(y + Math.sin((a * Math.PI) / 180) * s * 0.62)}" rx="${f(s * 0.52)}" ry="${f(s * 0.4)}" transform="rotate(${a} ${f(x + Math.cos((a * Math.PI) / 180) * s * 0.62)} ${f(y + Math.sin((a * Math.PI) / 180) * s * 0.62)})" fill="${petal}" stroke="${L}" stroke-width="0.35"/>`;
  }
  const dots = Array.from({ length: 8 }, (_, i) => {
    const a = (i * 45 * Math.PI) / 180;
    return `<circle cx="${f(x + Math.cos(a) * s * 0.36)}" cy="${f(y + Math.sin(a) * s * 0.36)}" r="${f(s * 0.06)}" fill="#fff"/>`;
  }).join('');
  return `${p}<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.48)}" fill="${ring}" stroke="${L}" stroke-width="0.3"/>${dots}<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.22)}" fill="${core}"/>`;
}
function leaf(x: number, y: number, s: number, rot: number, c = '#15803d') {
  return `<g transform="rotate(${rot} ${f(x)} ${f(y)})"><path d="M${f(x)} ${f(y)} q ${f(s * 0.5)} ${f(-s * 0.45)} ${f(s)} 0 q ${f(-s * 0.5)} ${f(s * 0.45)} ${f(-s)} 0 Z" fill="${c}" stroke="${L}" stroke-width="0.3"/><path d="M${f(x)} ${f(y)} h ${f(s * 0.85)}" stroke="#86efac" stroke-width="0.35"/></g>`;
}

const chita = (() => {
  const r0 = R + 0.4, r1 = R + 10.4, rc = (r0 + r1) / 2;
  const big = [
    ['#facc15', '#2563eb', '#dc2626'],
    ['#f8fafc', '#dc2626', '#facc15'],
    ['#60a5fa', '#facc15', '#dc2626'],
    ['#f472b6', '#fde047', '#1d4ed8'],
  ];
  let art = '';
  for (let i = 0; i < 18; i++) {
    const a = i * 20 + 10;
    const [lx, ly] = pt(a + 10, rc + (i % 2 ? 2.6 : -2.6));
    art += leaf(lx, ly, 4.4, a + 100 + (i % 2) * 60);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 40 - 90;
    const [x, y] = pt(a, rc + (i % 2 ? 0.8 : -0.6));
    const c = big[i % big.length];
    art += chitaFlower(x, y, 4.6, c[0], c[1], c[2], i * 13);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 40 - 70;
    const [x, y] = pt(a, rc + (i % 2 ? -3 : 3));
    art += chitaFlower(x, y, 1.8, '#fde047', '#16a34a', '#fff', i * 20);
  }
  for (let i = 0; i < 36; i++) {
    const [x, y] = pt(i * 10 + 5, rc + (rnd(i) - 0.5) * 7);
    art += `<circle cx="${f(x)}" cy="${f(y)}" r="0.45" fill="#fff" fill-opacity="0.85"/>`;
  }
  return {
    front: `
  <defs><clipPath id="chC"><path d="${annulus(r0, r1)}" clip-rule="evenodd"/></clipPath></defs>
  <path d="${annulus(r0, r1)}" fill-rule="evenodd" fill="#c81d25"/>
  <g clip-path="url(#chC)">${art}</g>
  <path d="${annulus(r0, r1)}" fill-rule="evenodd" fill="none" stroke="${L}" stroke-width="0.8"/>
  <circle cx="50" cy="50" r="${f(r1 - 1)}" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="0.4" stroke-dasharray="1.2 1"/>
  <circle cx="50" cy="50" r="${f(r0 + 1)}" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="0.4" stroke-dasharray="1.2 1"/>
  ${glassGlint('chG', r0, r1, '#fff7ed', 0.3)}`,
  };
})();

// ============================================================================
// 11. AZULEJO PORTUGUÊS — coroa de azulejos azul e branco com flor central
// ============================================================================

const azulejo = (() => {
  const r0 = R + 0.5, r1 = R + 11, n = 16, rc = (r0 + r1) / 2;
  let tiles = '';
  for (let i = 0; i < n; i++) {
    const a0 = -90 + (360 / n) * i, a1 = a0 + 360 / n, am = (a0 + a1) / 2;
    tiles += `<path d="${sector(a0, a1, r0, r1)}" fill="${i % 2 ? '#f8fafc' : '#eef2ff'}"/>`;
    const [cx, cy] = pt(am, rc);
    const rot = am + 90;
    tiles += `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(rot)})">
      ${[0, 90, 180, 270].map((q) => `<ellipse cx="0" cy="-2.3" rx="1.25" ry="2.3" transform="rotate(${q})" fill="#1e40af"/>`).join('')}
      ${[45, 135, 225, 315].map((q) => `<ellipse cx="0" cy="-2.6" rx="0.6" ry="1.4" transform="rotate(${q})" fill="#60a5fa"/>`).join('')}
      <circle r="1.1" fill="#f8fafc" stroke="#1e3a8a" stroke-width="0.35"/>
      <circle r="0.4" fill="#1e3a8a"/>
      ${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => `<path d="M${f(sx * 7.6)} ${f(sy * 4.6)} m ${f(-sx * 2.4)} 0 a 2.4 2.4 0 0 ${sx * sy > 0 ? 0 : 1} ${f(sx * 2.4)} ${f(-sy * 2.4)}" fill="none" stroke="#2563eb" stroke-width="0.6"/>`).join('')}
    </g>`;
  }
  let grout = '';
  for (let i = 0; i < n; i++) grout += `<path d="M${P(-90 + (360 / n) * i, r0)} L ${P(-90 + (360 / n) * i, r1)}"/>`;
  return {
    front: `
  <defs><clipPath id="azC"><path d="${annulus(r0, r1)}" clip-rule="evenodd"/></clipPath></defs>
  <g clip-path="url(#azC)">${tiles}</g>
  <g stroke="#94a3b8" stroke-width="0.5">${grout}</g>
  <circle cx="50" cy="50" r="${f(r0)}" fill="none" stroke="#1e3a8a" stroke-width="1.2"/>
  <circle cx="50" cy="50" r="${f(r1)}" fill="none" stroke="#1e3a8a" stroke-width="1.4"/>
  <circle cx="50" cy="50" r="${f(r1 - 1.2)}" fill="none" stroke="#3b82f6" stroke-width="0.4"/>
  ${glassGlint('azG', r0, r1, '#ffffff', 0.65)}`,
  };
})();

// ============================================================================
// 12. ARARA-AZUL — pousada no alto da moldura, cauda longa e folhas do Pantanal
// ============================================================================

const arara = (() => {
  const bx = 76, by = 16;
  const palm = (x: number, y: number, rot: number, s: number, d: number) => `<g class="nx-a cr-sway" style="transform-origin:${x}px ${y}px;animation-delay:${d}s"><g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(${-x} ${-y})">
    <path d="M${x} ${y} q 10 -4 22 -1" fill="none" stroke="#166534" stroke-width="0.9"/>
    ${[3, 6, 9, 12, 15, 18].map((t, i) => `<path d="M${x + t} ${f(y - 0.6 - t * 0.05)} q 2 -5 ${f(5 - i * 0.4)} -7" fill="none" stroke="#16a34a" stroke-width="1.8" stroke-linecap="round"/><path d="M${x + t} ${f(y - 0.6 - t * 0.05)} q 3 3 ${f(6 - i * 0.5)} 5" fill="none" stroke="#22c55e" stroke-width="1.8" stroke-linecap="round"/>`).join('')}
  </g></g>`;
  return {
    back: `
  <defs><linearGradient id="arTail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d4ed8"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs>
  <g class="nx-a cr-sway" style="transform-origin:84px 28px">
    <path d="M82 26 C 92 40, 96 56, 94 78 L 92 78 C 92 58, 86 42, 79 28 Z" fill="url(#arTail)" stroke="${L}" stroke-width="0.6"/>
    <path d="M85 26 C 97 38, 102 54, 102 72 L 100 72 C 99 56, 92 42, 82 28 Z" fill="#2563eb" stroke="${L}" stroke-width="0.6"/>
    <path d="M86 32 C 92 44, 95 58, 94 72" fill="none" stroke="#60a5fa" stroke-width="0.5"/>
  </g>`,
    front: `
  ${palm(4, 92, -60, 1, 0)}${palm(8, 96, -30, 0.85, -1)}
  <g transform="translate(${bx} ${by + 17}) scale(1.3) translate(${-bx} ${-by - 17})">
  <g class="nx-a cr-bob" style="transform-origin:${bx}px ${by + 12}px">
    <!-- corpo e asa -->
    <ellipse cx="${bx + 2}" cy="${by + 7}" rx="7.4" ry="9.6" transform="rotate(-18 ${bx + 2} ${by + 7})" fill="#2563eb" stroke="${L}" stroke-width="0.8"/>
    <path d="M${bx + 4} ${by + 1} C ${bx + 12} ${by + 4}, ${bx + 12} ${by + 14}, ${bx + 7} ${by + 18} C ${bx + 5} ${by + 12}, ${bx + 3} ${by + 6}, ${bx + 4} ${by + 1} Z" fill="#1e40af" stroke="${L}" stroke-width="0.6"/>
    ${[0, 1, 2].map((i) => `<path d="M${bx + 6 + i * 1.2} ${by + 6 + i * 3} q 2 1 3 3" fill="none" stroke="#60a5fa" stroke-width="0.5"/>`).join('')}
    <!-- cabeça -->
    <circle cx="${bx - 3}" cy="${by - 1}" r="6" fill="#2563eb" stroke="${L}" stroke-width="0.8"/>
    <path d="M${bx - 9} ${by + 0.2} C ${bx - 13} ${by - 2}, ${bx - 12} ${by + 6}, ${bx - 8} ${by + 5} C ${bx - 7} ${by + 3}, ${bx - 7} ${by + 1}, ${bx - 9} ${by + 0.2} Z" fill="#1f2937" stroke="${L}" stroke-width="0.5"/>
    <path d="M${bx - 9.2} ${by - 1} C ${bx - 15} ${by - 2}, ${bx - 14} ${by + 6}, ${bx - 10} ${by + 5.4} C ${bx - 12} ${by + 3}, ${bx - 11} ${by}, ${bx - 7.4} ${by - 0.4} Z" fill="#111827" stroke="${L}" stroke-width="0.5"/>
    <path d="M${bx - 8.8} ${by + 2.6} q 1 1.6 2.6 1.2" fill="none" stroke="#facc15" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="${bx - 4}" cy="${by - 2.6}" r="1.9" fill="#facc15" stroke="${L}" stroke-width="0.4"/>
    <g class="nx-a cr-blink" style="transform-origin:${bx - 4}px ${by - 2.6}px"><circle cx="${bx - 4}" cy="${by - 2.6}" r="1" fill="${L}"/><circle cx="${bx - 3.6}" cy="${by - 3}" r="0.35" fill="#fff"/></g>
  </g>
  <!-- patas no aro -->
  <path d="M${bx - 1} ${by + 15.4} q 0 2 1.6 2.4 M${bx + 3} ${by + 15.6} q 0 2 1.6 2.4" fill="none" stroke="#6b7280" stroke-width="1.2" stroke-linecap="round"/></g>`,
  };
})();

// ============================================================================
// 13. IPÊ AMARELO — galhos floridos no alto e pétalas caindo no chão
// ============================================================================

function ipeFlower(x: number, y: number, s: number, rot: number) {
  return `<g transform="rotate(${rot} ${f(x)} ${f(y)})">
    ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${f(x)}" cy="${f(y - s * 0.55)}" rx="${f(s * 0.42)}" ry="${f(s * 0.55)}" transform="rotate(${a} ${f(x)} ${f(y)})" fill="#fde047" stroke="#a16207" stroke-width="0.25"/>`).join('')}
    <circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.32)}" fill="#ca8a04"/>
    <path d="M${f(x)} ${f(y)} l ${f(s * 0.18)} ${f(-s * 0.4)}" stroke="#7c2d12" stroke-width="0.25"/>
  </g>`;
}

const ipe = (() => {
  const branch = `M${P(-178, R + 2)} C ${P(-160, R + 8)} ${P(-140, R + 6)}, ${P(-120, R + 7)} S ${P(-80, R + 4)} ${P(-60, R + 7)} S ${P(-20, R + 5)} ${P(-4, R + 3)}`;
  const twigs = [
    `M${P(-150, R + 7)} q -2 -6 1 -10`, `M${P(-118, R + 7)} q 2 -5 -1 -9`, `M${P(-90, R + 5)} q 3 -4 2 -9`,
    `M${P(-62, R + 7)} q 2 -5 6 -7`, `M${P(-36, R + 6)} q 4 -3 6 -7`,
  ];
  const clusters = [[-160, 10, 7], [-136, 12, 8], [-112, 11, 8], [-88, 12, 9], [-66, 13, 8], [-42, 12, 8], [-18, 8, 6]];
  let flowers = '';
  clusters.forEach(([a, dr, n], ci) => {
    for (let k = 0; k < n; k++) {
      const [x, y] = pt(a + (rnd(ci * 10 + k) - 0.5) * 14, R + dr + (rnd(ci * 7 + k) - 0.5) * 6);
      flowers += ipeFlower(x, y, 1.6 + rnd(k + ci) * 0.7, rnd(k * 3 + ci) * 360);
    }
  });
  let carpet = '';
  for (let i = 0; i < 26; i++) {
    const [x, y] = pt(55 + rnd(i) * 70, R + 2 + rnd(i + 30) * 6);
    carpet += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="1" ry="0.6" transform="rotate(${Math.round(rnd(i + 60) * 180)} ${f(x)} ${f(y)})" fill="${i % 3 ? '#fde047' : '#facc15'}" stroke="#a16207" stroke-width="0.2"/>`;
  }
  const falling = [[-140, 0], [-100, -1.4], [-70, -2.6], [-30, -0.8], [-120, -3.4], [-50, -2]]
    .map(([a, d]) => {
      const [x, y] = pt(a, R + 9);
      return `<ellipse class="nx-a cr-petal" style="animation-delay:${d}s" cx="${f(x)}" cy="${f(y)}" rx="1.1" ry="0.65" fill="#fde047" stroke="#a16207" stroke-width="0.2"/>`;
    }).join('');
  return {
    front: `
  ${carpet}
  <path d="${branch}" fill="none" stroke="${L}" stroke-width="3.2" stroke-linecap="round"/>
  <path d="${branch}" fill="none" stroke="#6b4226" stroke-width="2.3" stroke-linecap="round"/>
  <g fill="none" stroke="#6b4226" stroke-width="1.1" stroke-linecap="round">${twigs.map((d) => `<path d="${d}"/>`).join('')}</g>
  <g class="nx-a cr-sway" style="transform-origin:50px 10px">${flowers}</g>
  ${falling}`,
  };
})();

// ============================================================================
// 14. FITA DO BONFIM — fitinhas coloridas enroladas, três nós e pontas ao vento
// ============================================================================

const bonfim = (() => {
  const cols = ['#16a34a', '#facc15', '#2563eb', '#dc2626', '#f8fafc', '#ec4899', '#7c3aed', '#f97316'];
  const r0 = R + 0.6, r1 = R + 5.6;
  let wrap = '';
  for (let i = 0; i < 40; i++) {
    const a = i * 9;
    wrap += `<path d="M${P(a, r0)} L ${P(a + 5, r1)} L ${P(a + 14.2, r1)} L ${P(a + 9.2, r0)} Z" fill="${cols[i % cols.length]}" stroke="${L}" stroke-width="0.3"/>`;
    wrap += `<path d="M${P(a + 3.6, r0 + 1)} L ${P(a + 8.6, r1 - 1)}" stroke="${i % cols.length === 4 ? '#94a3b8' : '#fff'}" stroke-opacity="0.75" stroke-width="0.35" stroke-dasharray="0.6 0.5"/>`;
  }
  const kx = 50, ky = 50 - r1 - 0.6;
  const tails = cols.map((c, i) => {
    const dx = (i - 3.5) * 2.4;
    const len = 12 + (i % 3) * 4;
    return `<g class="nx-a cr-ribbon" style="transform-origin:${f(kx + dx * 0.3)}px ${f(ky)}px;animation-delay:${(-i * 0.27).toFixed(2)}s">
      <path d="M${f(kx + dx * 0.3)} ${f(ky)} C ${f(kx + dx)} ${f(ky - len * 0.4)}, ${f(kx + dx * 1.8)} ${f(ky - len * 0.6)}, ${f(kx + dx * 2.2 + 2)} ${f(ky - len)} L ${f(kx + dx * 2.2 + 4.4)} ${f(ky - len + 0.8)} C ${f(kx + dx * 1.8 + 2.2)} ${f(ky - len * 0.6)}, ${f(kx + dx + 2.2)} ${f(ky - len * 0.4)}, ${f(kx + dx * 0.3 + 2.2)} ${f(ky)} Z" fill="${c}" stroke="${L}" stroke-width="0.35"/>
    </g>`;
  }).join('');
  return {
    front: `
  ${wrap}
  <path d="${annulus(r0, r1)}" fill-rule="evenodd" fill="none" stroke="${L}" stroke-width="0.5"/>
  ${tails}
  ${[-4, 0, 4].map((dx, i) => `<ellipse cx="${kx + dx}" cy="${f(ky + 0.6)}" rx="2.2" ry="1.7" fill="${cols[i * 2]}" stroke="${L}" stroke-width="0.5"/><path d="M${kx + dx - 1.2} ${f(ky + 0.2)} q1.2 1 2.4 0" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="0.4"/>`).join('')}`,
  };
})();

// ============================================================================
// 15. BANDEIRINHAS (homenagem a Volpi) — têmpera, geometria e cores de terra
// ============================================================================

const volpi = (() => {
  const pal = ['#d97a6c', '#e9c46a', '#6a8eae', '#8ab17d', '#c0504d', '#f2e8cf', '#9c6644', '#b5838d'];
  const r0 = R + 0.5, r1 = R + 12, rm = (r0 + r1) / 2;
  const n = 20, step = 360 / n;
  let flags = '';
  for (let i = 0; i < n; i++) {
    const a0 = -90 + i * step, a1 = a0 + step, am = a0 + step / 2;
    // fileira externa: bandeirinha pendurada da borda, bico para dentro
    flags += `<path d="M${P(a0 + 0.8, r1)} L ${P(a1 - 0.8, r1)} L ${P(a1 - 0.8, rm - 2.6)} L ${P(am, rm + 1.6)} L ${P(a0 + 0.8, rm - 2.6)} Z" fill="${pal[i % pal.length]}"/>`;
    // fileira interna: encaixada, bico para fora
    const b0 = a0 + step / 2, b1 = b0 + step, bm = b0 + step / 2;
    flags += `<path d="M${P(b0 + 0.8, r0)} L ${P(b1 - 0.8, r0)}  L ${P(b1 - 0.8, rm + 2.4)} L ${P(bm, rm - 1.8)} L ${P(b0 + 0.8, rm + 2.4)} Z" fill="${pal[(i + 3) % pal.length]}" fill-opacity="0.92"/>`;
  }
  // pinceladas de têmpera (textura)
  let brush = '';
  for (let i = 0; i < 30; i++) {
    const a = i * 12 + rnd(i) * 8;
    brush += `<path d="M${P(a, r0 + 1 + rnd(i + 3) * 9)} l ${f(1.4 + rnd(i) * 2)} ${f(0.6 - rnd(i + 5))}" stroke="#fff" stroke-opacity="0.22" stroke-width="0.5" stroke-linecap="round"/>`;
  }
  return {
    front: `
  <defs><clipPath id="vpC"><path d="${annulus(r0, r1)}" clip-rule="evenodd"/></clipPath></defs>
  <path d="${annulus(r0, r1)}" fill-rule="evenodd" fill="#e8dcc0"/>
  <g clip-path="url(#vpC)"><g class="nx-a cr-rock" style="transform-origin:50px 50px;animation-duration:9s">${flags}</g>${brush}</g>
  <circle cx="50" cy="50" r="${f(r1)}" fill="none" stroke="#9c6644" stroke-width="0.8"/>
  <circle cx="50" cy="50" r="${f(r0)}" fill="none" stroke="#9c6644" stroke-width="0.6"/>`,
  };
})();

// ============================================================================

export type Critter4Id =
  | 'stained-glass'
  | 'polaroid'
  | 'origami'
  | 'treasure-map'
  | 'cassette'
  | 'owl-reader'
  | 'octopus-hug'
  | 'penguin-scarf'
  | 'axolotl'
  | 'chita'
  | 'azulejo'
  | 'arara'
  | 'ipe'
  | 'bonfim'
  | 'volpi';

export const CRITTERS4: Record<Critter4Id, { back?: string; front: string }> = {
  'stained-glass': stainedGlass,
  polaroid,
  origami,
  'treasure-map': treasureMap,
  cassette,
  'owl-reader': owlReader,
  'octopus-hug': octopus,
  'penguin-scarf': penguin,
  axolotl,
  chita,
  azulejo,
  arara,
  ipe,
  bonfim,
  volpi,
};
