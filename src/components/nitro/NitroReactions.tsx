'use client';

import { nitroReaction } from '@/lib/nitro/features';

/**
 * Reação animada do Nitro (todo mundo vê a animação; só quem tem Nitro usa).
 * A chave gravada é "emoji + ✨"; aqui vira o emoji com uma cena em CSS.
 */
export function NitroReactionGlyph({ reaction, size = 15 }: { reaction: string; size?: number }) {
  const r = nitroReaction(reaction);
  if (!r) return <span style={{ fontSize: size }} className="leading-none">{reaction}</span>;
  // arte 3D renderizada no Blender (scripts/nitro-blender/react.py); um pouco maior que o emoji
  const px = Math.round(size * 1.45);
  return (
    <span className="nx-react3d" style={{ width: px, height: px, margin: -Math.round(size * 0.22) }} role="img" aria-label={r.label}>
      <picture>
        <source srcSet={`/nitro/react/${r.anim}-still.webp`} media="(prefers-reduced-motion: reduce)" />
        <img src={`/nitro/react/${r.anim}.webp`} alt="" width={px} height={px} draggable={false} loading="lazy" decoding="async" />
      </picture>
    </span>
  );
}

/** Emoji comum ou reação Nitro, no tamanho pedido. */
export function ReactionGlyph({ reaction, size = 15 }: { reaction: string; size?: number }) {
  if (nitroReaction(reaction)) return <NitroReactionGlyph reaction={reaction} size={size} />;
  return (
    <span style={{ fontSize: size }} className="leading-none">
      {reaction}
    </span>
  );
}
