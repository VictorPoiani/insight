'use client';

import { useEffect, useRef, useState } from 'react';
import { getNitroItem, type BannerItem, type NitroCosmetics } from '@/lib/nitro/catalog';
import { prefersReducedMotion, useProfileCosmetics } from './NitroProvider';
import type { NitroEntitlementInput } from '@/lib/nitro/entitlement';

const BASE = '/nitro/banner';

/**
 * Banner animado (loop em vídeo). Toca mudo e só enquanto está na tela;
 * com "reduzir movimento" fica no pôster parado.
 *  - parallax: a imagem desliza mais devagar que a página ao rolar (cabeçalho do perfil).
 *  - no tema claro, ganha um véu suave para casar com o fundo (ver .nx-banner no CSS).
 */
export function BannerArt({
  item,
  still = false,
  parallax = false,
  className = '',
}: {
  item: BannerItem;
  still?: boolean;
  parallax?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    setMotion(!still && !prefersReducedMotion());
  }, [still]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !motion) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    });
    io.observe(v);
    return () => io.disconnect();
  }, [motion]);

  useEffect(() => {
    const el = box.current;
    const inner = layer.current;
    if (!parallax || !el || !inner || prefersReducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      // só reage enquanto o banner sobe para fora da tela (até 40% da altura dele)
      const shift = Math.max(0, Math.min(-r.top, r.height)) * 0.4;
      inner.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scale(1.04)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [parallax]);

  const [a, b, c] = item.colors;
  return (
    <div
      ref={box}
      className={`nx-banner absolute inset-0 overflow-hidden ${className}`}
      style={{ background: `linear-gradient(120deg, ${a}, ${b} 55%, ${c})` }}
      aria-hidden
    >
      <div ref={layer} className="absolute inset-0 will-change-transform">
      {motion ? (
        <video
          ref={ref}
          className="w-full h-full object-cover block"
          src={`${BASE}/${item.video}.mp4`}
          poster={`${BASE}/${item.video}.webp`}
          muted
          loop
          playsInline
          preload="metadata"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="w-full h-full object-cover block" src={`${BASE}/${item.video}.webp`} alt="" loading="lazy" />
      )}
      </div>
    </div>
  );
}

/** Banner equipado no perfil (ou null quando não há). */
export function ProfileNitroBanner({
  profile,
  preview,
  still = false,
}: {
  profile: ({ id: string; cosmetics?: NitroCosmetics | null } & NitroEntitlementInput) | null | undefined;
  preview?: NitroCosmetics | null;
  /** Só o pôster (listas e cartões pequenos). */
  still?: boolean;
}) {
  const saved = useProfileCosmetics(profile);
  const cosmetics = preview !== undefined ? preview : saved;
  const item = getNitroItem(cosmetics?.banner, 'banner');
  if (!item) return null;
  return <BannerArt item={item} still={still} />;
}

export function useProfileBanner(
  profile: ({ id: string; cosmetics?: NitroCosmetics | null } & NitroEntitlementInput) | null | undefined
): BannerItem | null {
  const cosmetics = useProfileCosmetics(profile);
  return getNitroItem(cosmetics?.banner, 'banner');
}
