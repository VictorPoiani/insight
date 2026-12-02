'use client';

import { CustomSpotifyPlayer } from './CustomSpotifyPlayer';

/** ID real do Spotify: 22 caracteres base62. */
export const isSpotifyId = (v: string) => /^[A-Za-z0-9]{22}$/.test(v);

/**
 * Faixa salva num post/resposta. Link do Spotify → player oficial; música escolhida
 * pela busca (nome "título artista" ou "it<ID>" do iTunes) → player do Insight.
 * Antes tudo ia para o embed do Spotify, que mostrava "Page not found".
 */
export function SpotifyTrack({ trackId, className = 'rounded-xl', autoPlayInView = true }: { trackId: string; className?: string; autoPlayInView?: boolean }) {
  if (!isSpotifyId(trackId)) return <CustomSpotifyPlayer trackId={trackId} autoPlayInView={autoPlayInView} />;
  return (
    <iframe
      src={`https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0`}
      width="100%"
      height="80"
      frameBorder="0"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      loading="lazy"
      className={className}
      title="Faixa do Spotify"
    />
  );
}
