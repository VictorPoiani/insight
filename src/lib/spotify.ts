/** Extrai o ID de links do Spotify (inclui /intl-pt/track/…) ou de "spotify:track:…". */
export function extractSpotifyTrackId(urlOrId: string): string | null {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();
  const m = /track[/:]([A-Za-z0-9]{22})/.exec(trimmed);
  if (m) return m[1];
  return /^[A-Za-z0-9]{22}$/.test(trimmed) ? trimmed : null;
}
