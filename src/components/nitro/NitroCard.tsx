'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { KIND_LABELS, getNitroItem, type NitroCosmetics, type NitroSlot } from '@/lib/nitro/catalog';
import { completedSet } from '@/lib/nitro/features';
import { useProfileCosmetics } from './NitroProvider';
import { BannerArt } from './NitroBanner';
import { useItemViews, formatViews } from './useItemViews';
import type { NitroEntitlementInput } from '@/lib/nitro/entitlement';

type CardProfile = { id: string; username?: string | null; cosmetics?: NitroCosmetics | null } & NitroEntitlementInput;

const RARITY_DOT: Record<string, string> = {
  comum: '#94a3b8',
  rara: '#38bdf8',
  épica: '#c084fc',
  lendária: '#fbbf24',
};

const SHOWN: NitroSlot[] = ['frame', 'title', 'tag', 'intro', 'font', 'banner'];

/**
 * Selo do Nitro com o "cartão Nitro": ao passar o mouse (ou focar/tocar),
 * mostra o que a pessoa equipou, o conjunto completo e a estatística da abertura.
 */
export function NitroCardTrigger({ profile, children }: { profile: CardProfile; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const hideT = useRef<ReturnType<typeof setTimeout> | null>(null);

  function show() {
    if (hideT.current) clearTimeout(hideT.current);
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const below = r.top < 260;
    const x = Math.min(Math.max(r.left + r.width / 2, 150), window.innerWidth - 150);
    setPos({ x, y: below ? r.bottom + 8 : r.top - 8, below });
  }
  function hide() {
    if (hideT.current) clearTimeout(hideT.current);
    hideT.current = setTimeout(() => setPos(null), 140);
  }

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [pos]);

  return (
    <span
      ref={ref}
      className="inline-flex"
      tabIndex={0}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onClick={(e) => {
        // toque no celular abre o cartão em vez de seguir o link do card do post
        e.preventDefault();
        e.stopPropagation();
        if (pos) setPos(null);
        else show();
      }}
    >
      {children}
      {pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="nx-card-pop"
            style={{ left: pos.x, top: pos.y, transform: `translate(-50%, ${pos.below ? '0' : '-100%'})` }}
            onMouseEnter={show}
            onMouseLeave={hide}
            role="dialog"
            aria-label="Cartão Nitro"
          >
            <NitroCardBody profile={profile} />
          </div>,
          document.body
        )}
    </span>
  );
}

function NitroCardBody({ profile }: { profile: CardProfile }) {
  const cosmetics = useProfileCosmetics(profile);
  const set = completedSet(cosmetics);
  const intro = getNitroItem(profile.cosmetics?.intro, 'intro');
  const savedBanner = getNitroItem(profile.cosmetics?.banner, 'banner');
  const banner = getNitroItem(cosmetics?.banner as string | null | undefined, 'banner');
  const views = useItemViews(profile.id, [intro?.id, savedBanner?.id]);

  const items = SHOWN.map((slot) => getNitroItem(cosmetics?.[slot] as string | null | undefined, slot)).filter(
    (i): i is NonNullable<typeof i> => !!i
  );

  return (
    <div className={`nx-card${banner ? ' nx-card--banner' : ''}`}>
      {banner && (
        <div className="nx-card-banner" aria-hidden>
          <BannerArt item={banner} still />
        </div>
      )}
      <div className="nx-card-head">
        <span className="nx-card-spark" aria-hidden />
        <p className="nx-card-kicker">Insight Nitro</p>
        <p className="nx-card-name">{profile.username ? `@${profile.username}` : 'Membro Nitro'}</p>
      </div>

      {set && (
        <div className="nx-card-set" style={{ ['--s1' as string]: set.colors[0], ['--s2' as string]: set.colors[1] }}>
          <p className="nx-card-set-title">Conjunto completo · {set.name}</p>
          <p className="nx-card-set-lore">{set.lore}</p>
        </div>
      )}

      {items.length > 0 ? (
        <ul className="nx-card-list">
          {items.map((i) => (
            <li key={i.id}>
              <span className="nx-card-dot" style={{ background: RARITY_DOT[i.rarity] }} />
              <span className="nx-card-kind">{KIND_LABELS[i.kind].singular}</span>
              <span className="nx-card-item">{i.name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nx-card-empty">Ainda montando o visual.</p>
      )}

      {[intro, savedBanner].map((it) =>
        it && (views[it.id] ?? 0) > 0 ? (
          <p key={it.id} className="nx-card-stat">
            <strong>{formatViews(views[it.id])}</strong> {views[it.id] === 1 ? 'visita' : 'visitas'} com{' '}
            {it.kind === 'intro' ? 'a abertura' : 'o banner'} “{it.name}”
          </p>
        ) : null
      )}

      <Link href="/nitro" className="nx-card-cta" onClick={(e) => e.stopPropagation()}>
        Conhecer o Nitro
      </Link>
    </div>
  );
}
