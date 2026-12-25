/**
 * Temporada de fim de ano: o tema natalino liga sozinho de 1º de dezembro a
 * 6 de janeiro (Dia de Reis) e some depois, sem precisar de deploy.
 * Quem não quiser desliga em Configurações (fica salvo neste aparelho).
 */
export const SEASON_OFF_KEY = 'insight-season-off';

export function isChristmasSeason(d = new Date()): boolean {
  const m = d.getMonth(); // 0 = janeiro
  const day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

/** Script inline (antes da pintura) que marca <html data-season="natal">. */
export const seasonInitScript = `
  (function() {
    try {
      var d = new Date(), m = d.getMonth(), day = d.getDate();
      var on = m === 11 || (m === 0 && day <= 6);
      if (on && localStorage.getItem('${SEASON_OFF_KEY}') !== '1') document.documentElement.setAttribute('data-season', 'natal');
    } catch (e) {}
  })();
`;
