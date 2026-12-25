'use client';

/**
 * Tema natalino discreto: neve leve ao fundo. Os enfeites (fio no topo, estrela
 * dourada no logo, saudação) são só CSS, ligados por <html data-season="natal">.
 *
 *  - fica atrás de tudo e não recebe cliques;
 *  - some com "Reduzir animações" do sistema ou do Insight;
 *  - poucos flocos, só CSS (sem canvas nem JS por quadro).
 */
import { useEffect, useState } from 'react';
import './season.css';

// posições fixas (sem Math.random): o mesmo desenho no servidor e no navegador
const FLAKES = Array.from({ length: 22 }, (_, i) => {
  const left = (i * 37 + 11) % 100;
  const size = 2 + ((i * 7) % 4);
  const duration = 14 + ((i * 5) % 12);
  const delay = -((i * 3.7) % duration);
  const drift = ((i % 5) - 2) * 14;
  const opacity = 0.25 + ((i * 13) % 40) / 100;
  return { left, size, duration, delay, drift, opacity };
});

// pisca-pisca: cores e ritmos alternados (sem Math.random, igual no servidor e no navegador)
const BULB_COLORS = ['#e0453a', '#e8b54a', '#3aa169', '#4f8fe6'];
const BULBS = Array.from({ length: 48 }, (_, i) => ({
  color: BULB_COLORS[i % BULB_COLORS.length],
  delay: -((i * 0.53) % 2.4),
  duration: 1.6 + ((i * 7) % 5) * 0.35,
  sag: i % 2 ? 5 : 2,
}));

export function SeasonalEffects() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setOn(root.getAttribute('data-season') === 'natal');
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ['data-season'] });
    return () => mo.disconnect();
  }, []);

  if (!on) return null;
  return (
    <>
    {/* pisca-pisca no topo da tela */}
    <div aria-hidden className="season-lights">
      {BULBS.map((b, i) => (
        <span
          key={i}
          style={
            {
              ['--bulb' as string]: b.color,
              ['--sag' as string]: `${b.sag}px`,
              animationDuration: `${b.duration}s`,
              animationDelay: `${b.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
    <div aria-hidden className="season-snow">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              ['--drift' as string]: `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
    </>
  );
}

/** "Boas festas", pequena, abaixo do logo (só na temporada). */
export function SeasonGreeting({ className = '' }: { className?: string }) {
  return (
    <span className={`season-greeting ${className}`} aria-hidden>
      Boas festas
    </span>
  );
}
