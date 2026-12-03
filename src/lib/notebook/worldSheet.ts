/**
 * Worldbuilding · Ficha do mundo e Mesa (RPG).
 * Ficam no próprio projeto: item.data.worldSheet e item.data.rpg.
 */
import type { GenFlavor, NameStyle } from './worldgen';

export interface WorldSheet {
  genre: string;
  tone: string;
  /** o "agora" do mundo, usado para calcular idades */
  currentYear: number | null;
  era: string;
  themes: string;
  magic: '' | 'nenhuma' | 'rara' | 'comum' | 'onipresente';
  tech: '' | 'antiga' | 'medieval' | 'renascentista' | 'industrial' | 'moderna' | 'futurista';
  flavor: GenFlavor;
  nameStyle: NameStyle;
  /** para quem é este mundo */
  use: 'escrita' | 'mesa' | 'ambos';
}

export const GENRES = ['Alta fantasia', 'Fantasia sombria', 'Ficção científica', 'Space opera', 'Steampunk', 'Pós-apocalíptico', 'Horror', 'Contemporâneo com magia', 'Histórico', 'Outro'];
export const MAGIC_LEVELS: { id: WorldSheet['magic']; label: string }[] = [
  { id: 'nenhuma', label: 'Nenhuma' },
  { id: 'rara', label: 'Rara' },
  { id: 'comum', label: 'Comum' },
  { id: 'onipresente', label: 'Em todo lugar' },
];
export const TECH_LEVELS: { id: WorldSheet['tech']; label: string }[] = [
  { id: 'antiga', label: 'Antiga' },
  { id: 'medieval', label: 'Medieval' },
  { id: 'renascentista', label: 'Renascentista' },
  { id: 'industrial', label: 'Industrial' },
  { id: 'moderna', label: 'Moderna' },
  { id: 'futurista', label: 'Futurista' },
];

export function worldSheet(data: unknown): WorldSheet {
  const w = ((data as Record<string, unknown> | null)?.worldSheet || {}) as Partial<WorldSheet>;
  const futuristic = /ficção|space|futur/i.test(w.genre || '') || w.tech === 'futurista';
  return {
    genre: w.genre || '',
    tone: w.tone || '',
    currentYear: typeof w.currentYear === 'number' && Number.isFinite(w.currentYear) ? w.currentYear : null,
    era: w.era || '',
    themes: w.themes || '',
    magic: w.magic || '',
    tech: w.tech || '',
    flavor: w.flavor || (futuristic ? 'futuro' : 'fantasia'),
    nameStyle: w.nameStyle || 'imperial',
    use: w.use || 'ambos',
  };
}

// ------------------------------------------------------------------ mesa

export interface RpgAttr {
  key: string;
  label: string;
  /** recurso que se gasta (vida, mana): mostra atual / máximo */
  pool?: boolean;
}
export interface RpgPlayer {
  id: string;
  /** quem joga */
  player: string;
  /** nome do personagem */
  name: string;
  /** verbete do personagem no Codex */
  entryId?: string | null;
  /** ficha de personagem do Notebook */
  sheetId?: string | null;
  level: number;
  values: Record<string, number>;
  /** atual dos recursos (pool) */
  current: Record<string, number>;
  notes: string;
  active: boolean;
}
export interface RpgSession {
  id: string;
  n: number;
  /** data real, AAAA-MM-DD */
  date: string;
  /** ano no mundo (opcional) */
  worldYear: number | null;
  title: string;
  recap: string;
  /** anotações só do mestre */
  gmNotes: string;
  /** verbetes que apareceram */
  refs: { entryId: string }[];
  /** quem jogou */
  present: string[];
  loot: string;
  xp: number;
  done: boolean;
}
export interface RpgCampaign {
  id: string;
  name: string;
  system: string;
  pitch: string;
  attrs: RpgAttr[];
  players: RpgPlayer[];
  sessions: RpgSession[];
  /** linha do tempo onde as sessões viram acontecimentos */
  timelineId?: string | null;
  createdAt: string;
}
export interface RpgData {
  campaigns: RpgCampaign[];
}

export const ATTR_PRESETS: { id: string; label: string; attrs: RpgAttr[] }[] = [
  {
    id: 'classico',
    label: 'Clássico (seis atributos)',
    attrs: [
      { key: 'for', label: 'Força' },
      { key: 'des', label: 'Destreza' },
      { key: 'con', label: 'Constituição' },
      { key: 'int', label: 'Inteligência' },
      { key: 'sab', label: 'Sabedoria' },
      { key: 'car', label: 'Carisma' },
      { key: 'pv', label: 'Vida', pool: true },
    ],
  },
  {
    id: 'narrativo',
    label: 'Narrativo (cinco traços)',
    attrs: [
      { key: 'corpo', label: 'Corpo' },
      { key: 'agilidade', label: 'Agilidade' },
      { key: 'mente', label: 'Mente' },
      { key: 'vontade', label: 'Vontade' },
      { key: 'presenca', label: 'Presença' },
      { key: 'vigor', label: 'Vigor', pool: true },
      { key: 'foco', label: 'Foco', pool: true },
    ],
  },
  {
    id: 'investigacao',
    label: 'Investigação e horror',
    attrs: [
      { key: 'fisico', label: 'Físico' },
      { key: 'intelecto', label: 'Intelecto' },
      { key: 'percepcao', label: 'Percepção' },
      { key: 'social', label: 'Social' },
      { key: 'vida', label: 'Vida', pool: true },
      { key: 'sanidade', label: 'Sanidade', pool: true },
    ],
  },
];

export function rpgData(data: unknown): RpgData {
  const r = (data as Record<string, unknown> | null)?.rpg as Partial<RpgData> | undefined;
  return { campaigns: Array.isArray(r?.campaigns) ? r!.campaigns : [] };
}

export const rid = () => Math.random().toString(36).slice(2, 10);

export function newCampaign(name: string, presetId = 'narrativo'): RpgCampaign {
  const preset = ATTR_PRESETS.find((p) => p.id === presetId) || ATTR_PRESETS[0];
  return { id: rid(), name, system: '', pitch: '', attrs: preset.attrs.map((a) => ({ ...a })), players: [], sessions: [], timelineId: null, createdAt: new Date().toISOString() };
}

export function newPlayer(c: RpgCampaign): RpgPlayer {
  const values: Record<string, number> = {};
  const current: Record<string, number> = {};
  for (const a of c.attrs) {
    values[a.key] = a.pool ? 10 : 1;
    if (a.pool) current[a.key] = 10;
  }
  return { id: rid(), player: '', name: 'Novo personagem', entryId: null, sheetId: null, level: 1, values, current, notes: '', active: true };
}

export function newSession(c: RpgCampaign): RpgSession {
  const last = c.sessions[c.sessions.length - 1];
  return {
    id: rid(),
    n: (last?.n || 0) + 1,
    date: new Date().toISOString().slice(0, 10),
    worldYear: last?.worldYear ?? null,
    title: '',
    recap: '',
    gmNotes: '',
    refs: [],
    present: c.players.filter((p) => p.active).map((p) => p.id),
    loot: '',
    xp: 0,
    done: false,
  };
}

/** Ano de um campo de data do mundo ("312", "312 D.Q.", "-40"). */
export function yearOf(text: string | undefined | null): number | null {
  const m = (text || '').match(/-?\d{1,6}/);
  return m ? Number(m[0]) : null;
}
