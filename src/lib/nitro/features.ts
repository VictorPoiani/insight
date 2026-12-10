/**
 * Recursos do Nitro além do catálogo: conjuntos, temporadas, rotação diária
 * de favoritos e reações animadas.
 *
 * Datas seguem o fuso de Brasília (UTC−3, sem horário de verão desde 2019),
 * o mesmo usado em public.nitro_season_ok().
 */
import {
  NITRO_SLOTS,
  getNitroItem,
  type NitroCosmetics,
  type NitroItem,
  type NitroSeason,
  type NitroSlot,
} from './catalog';

const BR_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

/** "MM-DD" de hoje em Brasília. */
export function brMonthDay(now = new Date()): string {
  const d = new Date(now.getTime() - BR_OFFSET_MS);
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Número do dia em Brasília (muda à meia-noite de lá). */
export function brDayIndex(now = new Date()): number {
  return Math.floor((now.getTime() - BR_OFFSET_MS) / DAY_MS);
}

export function inSeason(season: NitroSeason, now = new Date()): boolean {
  const md = brMonthDay(now);
  return season.from <= season.to ? md >= season.from && md <= season.to : md >= season.from || md <= season.to;
}

function formatMonthDay(md: string): string {
  const [m, d] = md.split('-').map(Number);
  return `${d === 1 ? '1º' : d} de ${MONTHS[m - 1]}`;
}

/** Texto curto para o card: "Até 6 de jan." ou "Volta em 1º de dez.". */
export function seasonHint(season: NitroSeason, now = new Date()): string {
  return inSeason(season, now) ? `Até ${formatMonthDay(season.to)}` : `Volta em ${formatMonthDay(season.from)}`;
}

/** Itens da estação (para a prateleira "Da temporada"). */
export function seasonalNow(items: NitroItem[], now = new Date()): NitroItem[] {
  return items.filter((i) => i.season && inSeason(i.season, now));
}

// ============================================================================
// ROTAÇÃO DIÁRIA DOS FAVORITOS
// ============================================================================

export const MAX_FAVORITES = 7;

/**
 * Com a rotação ligada, cada espaço com 2+ favoritos mostra um por dia, em ordem.
 * O resultado ainda passa por filterCosmetics (quem perdeu acesso não exibe).
 */
export function resolveRotation(c: NitroCosmetics | null, now = new Date()): NitroCosmetics | null {
  if (!c?.rotate || !c.favorites) return c;
  const day = brDayIndex(now);
  let out: NitroCosmetics | null = null;
  for (const slot of NITRO_SLOTS) {
    // sazonal só entra na roda dentro da janela
    const favs = (c.favorites[slot] || []).filter((id) => {
      const item = getNitroItem(id, slot);
      return !!item && (!item.season || inSeason(item.season, now));
    });
    if (favs.length < 2) continue;
    out = out || { ...c };
    (out as Record<string, unknown>)[slot] = favs[((day % favs.length) + favs.length) % favs.length];
  }
  return out || c;
}

export function toggleFavorite(c: NitroCosmetics, slot: NitroSlot, id: string): NitroCosmetics {
  const cur = c.favorites?.[slot] || [];
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-MAX_FAVORITES);
  return { ...c, favorites: { ...(c.favorites || {}), [slot]: next } };
}

// ============================================================================
// CONJUNTOS — moldura, título e tag (e às vezes mais) da mesma história
// ============================================================================

export interface NitroSet {
  id: string;
  name: string;
  /** Uma linha de história, aparece no card do conjunto e no cartão Nitro. */
  lore: string;
  items: Partial<Record<NitroSlot, string>>;
  /** Cores do bônus (órbita de faíscas em volta da moldura). */
  colors: [string, string];
}

export const NITRO_SETS: NitroSet[] = [
  { id: 'set-inverno-real', name: 'Inverno Real', colors: ['#bae6fd', '#e0f2fe'],
    lore: 'A guarda que protege o palácio de gelo, onde a neve nunca derrete.',
    items: { frame: 'frame-royal-snowflake', title: 'title-christmas-frost', tag: 'tag-frost-guardian', font: 'font-gelo', banner: 'banner-cristal' } },
  { id: 'set-pacto-infernal', name: 'Pacto Infernal', colors: ['#f97316', '#fde047'],
    lore: 'Assinado em brasa, sem letras miúdas — só miúdas chamas.',
    items: { frame: 'frame-flame-crown', title: 'title-infernal-embers', tag: 'tag-infernal-pact', font: 'font-fogo-vivo', banner: 'banner-brasas' } },
  { id: 'set-imperio', name: 'Império Dourado', colors: ['#facc15', '#fef9c3'],
    lore: 'Louros, coroa e caligrafia: tudo o que um decreto imperial pede.',
    items: { frame: 'frame-imperial-laurel', title: 'title-imperial-crown', tag: 'tag-royal-blood', font: 'font-caligrafia-dourada' } },
  { id: 'set-celestial', name: 'Céu Aberto', colors: ['#5eead4', '#c4b5fd'],
    lore: 'Nascido de poeira de estrela, coroado de aurora.',
    items: { frame: 'frame-aurora-halo', title: 'title-celestial-aurora', tag: 'tag-star-born', banner: 'banner-aurora' } },
  { id: 'set-sakura', name: 'Hanami', colors: ['#f9a8d4', '#fdf2f8'],
    lore: 'O piquenique sob as cerejeiras, quando o senpai finalmente notou.',
    items: { frame: 'frame-sakura-petals', title: 'title-sakura', tag: 'tag-senpai' } },
  { id: 'set-princesa', name: 'Conto de Fadas', colors: ['#f0abfc', '#e9d5ff'],
    lore: 'Tiara de cristal, sangue azul e um final feliz garantido.',
    items: { frame: 'frame-crystal-tiara', title: 'title-royal-princess', tag: 'tag-highness', banner: 'banner-biblioteca' } },
  { id: 'set-cyberpunk', name: 'Night City', colors: ['#22d3ee', '#f472b6'],
    lore: 'Cromo, circuito e um netrunner que nunca dorme.',
    items: { frame: 'frame-neon-circuit', title: 'title-cyber-chrome', tag: 'tag-netrunner', font: 'font-glitch-rgb', banner: 'banner-neon' } },
  { id: 'set-cosmico', name: 'Viajante Cósmico', colors: ['#a78bfa', '#38bdf8'],
    lore: 'Passaporte carimbado em Saturno e mochila cheia de neon.',
    items: { frame: 'frame-saturn-ring', title: 'title-cosmic-neon', tag: 'tag-cosmic-voyager', banner: 'banner-galaxia' } },
  { id: 'set-super-nitro', name: 'Super Nitro', colors: ['#7dd3fc', '#f472b6'],
    lore: 'A aura lendária de quem liberou o Nitro.',
    items: { frame: 'frame-aura-lendaria', title: 'title-super-nitro', tag: 'tag-super-nitro', banner: 'banner-plasma' } },
];

/** Conjunto que o perfil está usando completo (ou null). */
export function completedSet(c: NitroCosmetics | null | undefined): NitroSet | null {
  if (!c) return null;
  return NITRO_SETS.find((s) => Object.entries(s.items).every(([slot, id]) => c[slot as NitroSlot] === id)) || null;
}

/** Quantas peças do conjunto estão equipadas. */
export function setProgress(set: NitroSet, c: NitroCosmetics | null | undefined): { have: number; total: number } {
  const entries = Object.entries(set.items);
  return { have: entries.filter(([slot, id]) => c?.[slot as NitroSlot] === id).length, total: entries.length };
}

export function setOfItem(id: string): NitroSet | null {
  return NITRO_SETS.find((s) => Object.values(s.items).includes(id)) || null;
}

// ============================================================================
// REAÇÕES ANIMADAS (exclusivas do Nitro para reagir; todo mundo vê)
// ============================================================================

/**
 * A chave é o texto gravado em post_reactions.reaction (emoji + ✨, para caber na
 * regra "sem letras nem números"). O banco só aceita essas chaves de quem tem Nitro.
 */
export const NITRO_REACTIONS: { key: string; label: string; anim: string }[] = [
  { key: '🔥✨', label: 'Pegou fogo', anim: 'fire' },
  { key: '💖✨', label: 'Coração explodindo', anim: 'heart' },
  { key: '🚀✨', label: 'Decolou', anim: 'rocket' },
  { key: '🌈✨', label: 'Arco-íris', anim: 'rainbow' },
  { key: '👑✨', label: 'Coroado', anim: 'crown' },
  { key: '📖✨', label: 'Página virada', anim: 'book' },
];

export const NITRO_REACTION_KEYS = new Set(NITRO_REACTIONS.map((r) => r.key));

export function nitroReaction(key: string) {
  return NITRO_REACTIONS.find((r) => r.key === key) || null;
}
