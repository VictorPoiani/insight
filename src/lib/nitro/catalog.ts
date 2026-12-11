import type { CritterId } from '@/components/nitro/critters';

/**
 * Catálogo do Insight Nitro (beta fechada).
 * Fonte única dos itens: os efeitos são descritos por dados e renderizados por
 * um único motor CSS (src/components/nitro/nitro.css).
 * Especificação completa: docs/insight-nitro.md
 */

export type NitroKind = 'title' | 'tag' | 'frame' | 'intro' | 'font' | 'theme' | 'banner';
/** Espaços equipáveis do perfil (um item de cada tipo). */
export type NitroSlot = NitroKind;
export const NITRO_SLOTS: NitroSlot[] = ['frame', 'title', 'tag', 'intro', 'font', 'theme', 'banner'];

export type NitroCollectionId =
  | 'natal'
  | 'infernal'
  | 'imperial'
  | 'celestial'
  | 'anime'
  | 'princess'
  | 'cyber'
  | 'cosmico'
  | 'selva'
  | 'sombras'
  | 'oceano'
  | 'bichos'
  | 'memes'
  | 'kpop'
  | 'telas'
  | 'musica'
  | 'temas'
  | 'tipografia'
  | 'games'
  | 'animes'
  | 'datas'
  | 'pacote'
  | 'atelie'
  | 'letras'
  | 'brasil'
  | 'conquistas'
  | 'patentes';

export type NitroRarity = 'comum' | 'rara' | 'épica' | 'lendária';

export type NitroRequirement =
  | { type: 'nitro' }
  | { type: 'level'; min: number }
  | { type: 'event'; label: string }
  /** Conquistado pelo uso (não precisa de Nitro). Regra igual em public.nitro_achievement_ok(). */
  | { type: 'achievement'; key: AchievementKey };

export type AchievementKey = 'posts-100' | 'likes-500' | 'followers-100' | 'veteran-1y';

export const ACHIEVEMENTS: Record<AchievementKey, { label: string; goal: string }> = {
  'posts-100': { label: 'Centenário', goal: 'Publique 100 posts' },
  'likes-500': { label: 'Coração Cheio', goal: 'Receba 500 curtidas nos seus posts' },
  'followers-100': { label: 'Voz da Galera', goal: 'Chegue a 100 seguidores' },
  'veteran-1y': { label: 'Veterano', goal: 'Tenha a conta há mais de 1 ano' },
};

/** Janela anual (MM-DD, no fuso de Brasília). Pode virar o ano (ex.: 12-26 → 01-10). */
export interface NitroSeason {
  from: string;
  to: string;
  label: string;
}

export interface NitroCollection {
  id: NitroCollectionId;
  name: string;
  description: string;
  colors: [string, string];
}

interface BaseItem {
  id: string;
  kind: NitroKind;
  name: string;
  collection: NitroCollectionId;
  rarity: NitroRarity;
  requirement: NitroRequirement;
  /** Item sazonal: só dá para equipar dentro da janela (quem já usa continua usando). */
  season?: NitroSeason;
}

export type FrameOrnament =
  | 'crown'
  | 'tiara'
  | 'horns'
  | 'laurel'
  | 'circuit'
  | 'saturn'
  | 'wreath'
  | 'snowflake'
  | 'grid'
  | 'santa-hat'
  | 'vines'
  | 'jaguar'
  | 'fox'
  | 'lurking'
  | 'wave'
  | 'storm'
  | 'halo';

/** Efeitos renderizados por scripts/nitro-render (shader → WebP animado). */
export type FrameFx =
  | 'fire' | 'aurora' | 'electric' | 'ocean' | 'shadow' | 'spirit' | 'nebula'
  | 'magma' | 'frost' | 'gold' | 'neon' | 'sakura' | 'forest'
  | 'aura' | 'fireworks' | 'sapphire' | 'singularity'
  // só Blender (sem shader ao vivo)
  | 'plasma' | 'jellyfish' | 'sandstorm' | 'icecrown' | 'pocketnebula' | 'lavacool'
  | 'thunder' | 'witchfire' | 'copper' | 'steel' | 'goldflare' | 'stardust' | 'lovemist';

/**
 * Efeitos renderizados no Blender (scripts/nitro-blender). Têm também
 * <fx>-256.webp, que o perfil toca no lugar do shader ao vivo.
 */
export const BAKED_FX: ReadonlySet<FrameFx> = new Set<FrameFx>([
  'fire', 'plasma', 'jellyfish', 'sandstorm', 'icecrown', 'pocketnebula', 'lavacool',
  'spirit', 'thunder', 'witchfire', 'copper', 'steel', 'goldflare', 'stardust', 'lovemist',
]);

/** Camada desenhada ATRÁS do avatar (profundidade). */
export type FrameBackLayer = 'flames' | 'fox-tails' | 'smoke' | 'foliage' | 'storm-cloud';

export type ParticleMode = 'fall' | 'orbit' | 'rise' | 'twinkle';

export interface FrameItem extends BaseItem {
  kind: 'frame';
  ring: {
    colors: string[];
    anim: 'spin' | 'pulse' | 'flicker' | 'shimmer' | 'none';
    /** Espessura relativa ao tamanho do avatar (0–1). */
    width?: number;
  };
  glow?: string;
  ornament?: FrameOrnament;
  back?: FrameBackLayer;
  /** Efeito procedural pré-renderizado (public/nitro/frames/<fx>-*.webp). Substitui anel e brilho CSS. */
  fx?: FrameFx;
  /** Ilustração de bichinho (components/nitro/critters.ts), camadas atrás e na frente da foto. */
  critter?: CritterId;
  particles?: { glyph: string; mode: ParticleMode; count: number; color?: string };
  /** Molduras de patente 0–3 são sempre estáticas. */
  alwaysStatic?: boolean;
}

export interface TitleItem extends BaseItem {
  kind: 'title';
  colors: string[];
  anim: 'shine' | 'flow' | 'flicker' | 'pulse' | 'glitch';
  fallback: string;
  glow?: string;
  icon?: 'crown' | 'sparkle' | 'petal' | 'snow';
}

export type TagIcon =
  | 'zap'
  | 'gift'
  | 'snowflake'
  | 'flame'
  | 'crown'
  | 'star'
  | 'sparkles'
  | 'gem'
  | 'cpu'
  | 'orbit';

export interface TagItem extends BaseItem {
  kind: 'tag';
  label: string;
  icon: TagIcon;
  bg: string;
  fg: string;
  border: string;
  shimmer?: boolean;
  mono?: boolean;
  /** Subcategoria exibida no card (ex.: "Memes BR"). */
  category?: string;
}

export interface IntroItem extends BaseItem {
  kind: 'intro';
  reveal?: { kind: 'circle' | 'curtain' | 'split' | 'iris'; colors: string[] };
  particles?: {
    glyph: string;
    mode: 'fall' | 'burst' | 'streak' | 'cross';
    count: number;
    colors?: string[];
  };
  fx?: 'flash' | 'glitch' | 'speedlines';
  /** Cena dedicada (motor de cenas). Sem cena, usa o motor genérico em camadas. */
  scene?: IntroSceneId;
  /**
   * Vídeo renderizado no Blender (public/nitro/intro/video/<nome>-land.mp4 e -port.mp4).
   * Quando existe, substitui a cena; se não carregar a tempo, a cena toca no lugar.
   */
  video?: string;
  durationMs: number;
}

export type IntroSceneId =
  | 'monster'
  | 'jaguar'
  | 'storm'
  | 'tsunami'
  | 'portal'
  | 'anime-cut'
  | 'hyperspace'
  | 'blizzard'
  | 'gift'
  | 'decree'
  | 'star-shower'
  | 'eclipse'
  | 'fairy'
  | 'glitch-boot'
  | 'sapphire'
  | 'singularity'
  | 'power-up'
  | 'reveillon'
  | 'halloween';

/** Estilo de exibição do nome (fonte + efeito). Combina com o Título. */
export interface FontItem extends BaseItem {
  kind: 'font';
  /** id curto: vira as classes nf-<font> e nfx-<effect> (nitro.css). */
  font: string;
  effect?: 'block' | 'neon' | 'outline' | 'chrome' | 'drip' | 'street' | 'glow'
    | 'holo' | 'rgbsplit' | 'flicker' | 'gilded' | 'crt' | 'fire' | 'ice' | 'caret' | 'watercolor' | 'spray'
    | 'deco' | 'chalk' | 'bubble' | 'stencil' | 'vapor' | 'marquee';
}

/** Tema de aplicativo: muda as cores do Insight só para quem usa. */
export interface ThemeItem extends BaseItem {
  kind: 'theme';
  mode: 'dark' | 'light';
  /** 3 cores para a miniatura do card. */
  swatch: [string, string, string];
}

/** Banner animado do perfil: loop renderizado no Blender (public/nitro/banner/<video>.mp4 e .webp). */
export interface BannerItem extends BaseItem {
  kind: 'banner';
  video: string;
  /** Degradê enquanto o vídeo carrega (e no modo sem animação, sob o pôster). */
  colors: [string, string, string];
}

export type NitroItem = FrameItem | TitleItem | TagItem | IntroItem | FontItem | ThemeItem | BannerItem;

// ============================================================================
// COLEÇÕES
// ============================================================================

export const NITRO_COLLECTIONS: NitroCollection[] = [
  { id: 'natal', name: 'Natal', description: 'Neve, guirlandas e presentes.', colors: ['#c1121f', '#2d6a4f'] },
  { id: 'infernal', name: 'Infernal', description: 'Brasa, magma e pactos sombrios.', colors: ['#f97316', '#7f1d1d'] },
  { id: 'imperial', name: 'Imperial', description: 'Ouro, púrpura e coroas.', colors: ['#d4a72c', '#4c1d95'] },
  { id: 'celestial', name: 'Celestial', description: 'Auroras, estrelas e eclipses.', colors: ['#5eead4', '#a78bfa'] },
  { id: 'anime', name: 'Anime', description: 'Sakura, tinta e linhas de ação.', colors: ['#f9a8d4', '#111827'] },
  { id: 'princess', name: 'Princess', description: 'Pérolas, cristais e contos de fada.', colors: ['#fbcfe8', '#c4b5fd'] },
  { id: 'cyber', name: 'Cyber', description: 'Néon, cromo e circuitos.', colors: ['#22d3ee', '#e11d48'] },
  { id: 'cosmico', name: 'Cósmico', description: 'Nebulosas, órbitas e hiperespaço.', colors: ['#6d28d9', '#ec4899'] },
  { id: 'selva', name: 'Selva & Natureza', description: 'Onças, cipós, vaga-lumes e tempestades.', colors: ['#15803d', '#f59e0b'] },
  { id: 'sombras', name: 'Sombras & Monstros', description: 'O que espreita no escuro.', colors: ['#020617', '#a3e635'] },
  { id: 'oceano', name: 'Oceano', description: 'Ondas em xilogravura e marés.', colors: ['#1e3a5f', '#f7f3e8'] },
  { id: 'bichos', name: 'Bichinhos', description: 'Orelhas, patinhas e amigos ilustrados em volta da foto.', colors: ['#f9b8c6', '#f6a04d'] },
  { id: 'patentes', name: 'Patentes', description: 'Conquistadas pelos níveis de contribuinte.', colors: ['#4285F4', '#d4a72c'] },
  { id: 'memes', name: 'Memes BR & Internet', description: 'Clássicos da internet brasileira e mundial.', colors: ['#2563eb', '#facc15'] },
  { id: 'kpop', name: 'K-Pop & Cultura Pop', description: 'Lightsticks, comebacks e finais de MV.', colors: ['#c084fc', '#f472b6'] },
  { id: 'telas', name: 'Filmes, Séries & Sci-Fi', description: 'Multiversos, cometas e aventuras.', colors: ['#fb923c', '#6366f1'] },
  { id: 'musica', name: 'Música', description: 'Rock, pop, indie e clássicos.', colors: ['#ea580c', '#34d399'] },
  { id: 'temas', name: 'Temas de App', description: 'Seu Insight com outras cores — só você vê.', colors: ['#f472b6', '#38bdf8'] },
  { id: 'tipografia', name: 'Estilos de Nome', description: 'Fontes e efeitos para o seu nome.', colors: ['#facc15', '#22c55e'] },
  { id: 'games', name: 'Games, RPG & Geek', description: 'Barra de vida, crítico e chefão final.', colors: ['#ef4444', '#22c55e'] },
  { id: 'animes', name: 'Animes Clássicos', description: 'Auras, ninjas e garotas mágicas.', colors: ['#facc15', '#f472b6'] },
  { id: 'datas', name: 'Datas Comemorativas', description: 'Réveillon, Carnaval, Arraiá, Halloween e Namorados.', colors: ['#f97316', '#a855f7'] },
  { id: 'atelie', name: 'Ateliê Ilustrado', description: 'Molduras desenhadas à mão: flores, góticas, fofas e de atitude.', colors: ['#a855f7', '#6ee7b7'] },
  { id: 'letras', name: 'Leitura & Escrita', description: 'Para quem lê de madrugada e escreve capítulo novo.', colors: ['#c2410c', '#fef3c7'] },
  { id: 'brasil', name: 'Feito no Brasil', description: 'Chita, azulejo, ipê, arara e as fitinhas do Bonfim.', colors: ['#16a34a', '#facc15'] },
  { id: 'conquistas', name: 'Conquistas', description: 'Não se compra: se conquista usando o Insight.', colors: ['#f59e0b', '#0ea5e9'] },
  { id: 'pacote', name: 'Super Pacote', description: 'Exclusivos de quem libera o Nitro.', colors: ['#7dd3fc', '#f472b6'] },
];

const NITRO: NitroRequirement = { type: 'nitro' };

// ============================================================================
// ESTILOS DE TÍTULO (19)
// ============================================================================

const TITLES: TitleItem[] = [
  { id: 'title-super-nitro', kind: 'title', name: 'Super Nitro', collection: 'pacote', rarity: 'lendária', requirement: NITRO,
    colors: ['#7dd3fc', '#c084fc', '#f472b6', '#fbbf24', '#7dd3fc'], anim: 'flow', fallback: '#c084fc', glow: 'rgba(192,132,252,0.5)' },
  { id: 'title-gold-brushed', kind: 'title', name: 'Ouro Escovado', collection: 'imperial', rarity: 'rara', requirement: NITRO,
    colors: ['#a16207', '#facc15', '#fef08a', '#ca8a04'], anim: 'shine', fallback: '#d4a72c' },
  { id: 'title-celestial-aurora', kind: 'title', name: 'Celestial Aurora', collection: 'celestial', rarity: 'épica', requirement: NITRO,
    colors: ['#5eead4', '#38bdf8', '#a78bfa', '#5eead4'], anim: 'flow', fallback: '#5eead4', glow: 'rgba(94,234,212,0.45)' },
  { id: 'title-rainbow-prism', kind: 'title', name: 'Rainbow Prismático', collection: 'cosmico', rarity: 'lendária', requirement: NITRO,
    colors: ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444'], anim: 'flow', fallback: '#a78bfa' },
  { id: 'title-infernal-embers', kind: 'title', name: 'Brasas Infernais', collection: 'infernal', rarity: 'épica', requirement: NITRO,
    colors: ['#fde047', '#f97316', '#dc2626', '#f97316'], anim: 'flicker', fallback: '#f97316', glow: 'rgba(249,115,22,0.55)' },
  { id: 'title-christmas-frost', kind: 'title', name: 'Gelo Natalino', collection: 'natal', rarity: 'rara', requirement: NITRO,
    colors: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#e0f2fe'], anim: 'shine', fallback: '#7dd3fc', glow: 'rgba(186,230,253,0.6)', icon: 'snow' },
  { id: 'title-imperial-crown', kind: 'title', name: 'Coroa Imperial', collection: 'imperial', rarity: 'lendária', requirement: NITRO,
    colors: ['#facc15', '#c084fc', '#facc15'], anim: 'shine', fallback: '#d4a72c', icon: 'crown' },
  { id: 'title-sakura', kind: 'title', name: 'Sakura Anime', collection: 'anime', rarity: 'rara', requirement: NITRO,
    colors: ['#f9a8d4', '#fdf2f8', '#f472b6', '#f9a8d4'], anim: 'flow', fallback: '#f9a8d4', icon: 'petal' },
  { id: 'title-royal-princess', kind: 'title', name: 'Real Princess', collection: 'princess', rarity: 'rara', requirement: NITRO,
    colors: ['#f472b6', '#fbcfe8', '#c4b5fd', '#f472b6'], anim: 'shine', fallback: '#f472b6', icon: 'sparkle' },
  { id: 'title-cyber-chrome', kind: 'title', name: 'Cromo Cyberpunk', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    colors: ['#e2e8f0', '#64748b', '#f8fafc', '#94a3b8'], anim: 'glitch', fallback: '#94a3b8' },
  { id: 'title-cosmic-neon', kind: 'title', name: 'Néon Cósmico', collection: 'cosmico', rarity: 'épica', requirement: NITRO,
    colors: ['#e879f9', '#22d3ee', '#e879f9'], anim: 'pulse', fallback: '#e879f9', glow: 'rgba(232,121,249,0.7)' },
  // ---- Novos (dez/2026) ----
  { id: 'title-vidro-liquido', kind: 'title', name: 'Vidro Líquido', collection: 'cyber', rarity: 'lendária', requirement: NITRO,
    colors: ['#0a84ff', '#64d2ff', '#ff9ec7', '#bf5af2', '#0a84ff'], anim: 'flow', fallback: '#0a84ff', glow: 'rgba(10,132,255,0.45)' },
  { id: 'title-por-do-sol', kind: 'title', name: 'Pôr do Sol', collection: 'brasil', rarity: 'épica', requirement: NITRO,
    colors: ['#fb923c', '#f472b6', '#a855f7', '#fb923c'], anim: 'flow', fallback: '#f472b6', glow: 'rgba(244,114,182,0.45)' },
  { id: 'title-esmeralda', kind: 'title', name: 'Esmeralda Lapidada', collection: 'imperial', rarity: 'épica', requirement: NITRO,
    colors: ['#065f46', '#10b981', '#a7f3d0', '#059669'], anim: 'shine', fallback: '#10b981', icon: 'sparkle' },
  { id: 'title-mare-alta', kind: 'title', name: 'Maré Alta', collection: 'oceano', rarity: 'rara', requirement: NITRO,
    colors: ['#2dd4bf', '#0ea5e9', '#1e3a8a', '#2dd4bf'], anim: 'flow', fallback: '#0ea5e9' },
  { id: 'title-prata-lunar', kind: 'title', name: 'Prata Lunar', collection: 'celestial', rarity: 'rara', requirement: NITRO,
    colors: ['#94a3b8', '#e2e8f0', '#ffffff', '#cbd5e1'], anim: 'shine', fallback: '#cbd5e1', glow: 'rgba(226,232,240,0.5)', icon: 'sparkle' },
  { id: 'title-vaporwave', kind: 'title', name: 'Vaporwave', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    colors: ['#ff71ce', '#01cdfe', '#b967ff', '#ff71ce'], anim: 'glitch', fallback: '#ff71ce' },
  { id: 'title-coracao-batendo', kind: 'title', name: 'Coração Batendo', collection: 'princess', rarity: 'rara', requirement: NITRO,
    colors: ['#e11d48', '#fb7185', '#e11d48'], anim: 'pulse', fallback: '#e11d48', glow: 'rgba(225,29,72,0.6)' },
  { id: 'title-ipe-amarelo', kind: 'title', name: 'Ipê Amarelo', collection: 'brasil', rarity: 'rara', requirement: NITRO,
    colors: ['#facc15', '#fde68a', '#eab308', '#facc15'], anim: 'shine', fallback: '#eab308', icon: 'petal' },
];

// ============================================================================
// TAGS ESPECIAIS (10)
// ============================================================================

const TAGS: TagItem[] = [
  // ---- Patentes: uma tag por nível (exclusivas do nível; o Nitro não libera)
  { id: 'tag-tier-1', kind: 'tag', name: 'Recruta', label: 'Recruta', collection: 'patentes', category: 'Nível 1', rarity: 'comum', requirement: { type: 'level', min: 1 },
    icon: 'sparkles', bg: 'linear-gradient(90deg,#7c3f16,#b86b35)', fg: '#ffedd5', border: '#dc8b52' },
  { id: 'tag-tier-2', kind: 'tag', name: 'Escudeiro', label: 'Escudeiro', collection: 'patentes', category: 'Nível 2', rarity: 'rara', requirement: { type: 'level', min: 2 },
    icon: 'gem', bg: 'linear-gradient(90deg,#334155,#64748b,#0284c7)', fg: '#f1f5f9', border: '#cbd5e1' },
  { id: 'tag-tier-3', kind: 'tag', name: 'Cavaleiro', label: 'Cavaleiro', collection: 'patentes', category: 'Nível 3', rarity: 'rara', requirement: { type: 'level', min: 3 },
    icon: 'star', bg: 'linear-gradient(90deg,#854d0e,#ca8a04,#facc15)', fg: '#1c1917', border: '#fef08a' },
  { id: 'tag-tier-4', kind: 'tag', name: 'Imperador', label: 'Imperador', collection: 'patentes', category: 'Nível 4', rarity: 'épica', requirement: { type: 'level', min: 4 },
    icon: 'crown', bg: 'linear-gradient(90deg,#0c4a6e,#0284c7,#38bdf8)', fg: '#f0f9ff', border: '#7dd3fc', shimmer: true },
  { id: 'tag-tier-5', kind: 'tag', name: 'Grão-Mestre', label: 'Grão-Mestre', collection: 'patentes', category: 'Nível 5', rarity: 'lendária', requirement: { type: 'level', min: 5 },
    icon: 'orbit', bg: 'linear-gradient(90deg,#4285F4,#34A853,#FBBC05,#EA4335)', fg: '#ffffff', border: 'rgba(255,255,255,0.45)', shimmer: true },
  { id: 'tag-nitro-founder', kind: 'tag', name: 'Fundador Nitro', label: 'Fundador Nitro', collection: 'cosmico', rarity: 'lendária',
    requirement: { type: 'event', label: 'Beta fechada' }, icon: 'zap', bg: 'linear-gradient(90deg,#6d28d9,#db2777,#f59e0b)', fg: '#ffffff', border: 'rgba(255,255,255,0.25)', shimmer: true },
  { id: 'tag-honorary-santa', kind: 'tag', name: 'Noel Honorário', label: 'Noel Honorário', collection: 'natal', rarity: 'rara', requirement: NITRO,
    icon: 'gift', bg: '#991b1b', fg: '#fef2f2', border: '#16a34a' },
  { id: 'tag-frost-guardian', kind: 'tag', name: 'Guardião do Gelo', label: 'Guardião do Gelo', collection: 'natal', rarity: 'comum', requirement: NITRO,
    icon: 'snowflake', bg: 'rgba(125,211,252,0.15)', fg: '#7dd3fc', border: 'rgba(125,211,252,0.5)' },
  { id: 'tag-infernal-pact', kind: 'tag', name: 'Pacto Infernal', label: 'Pacto Infernal', collection: 'infernal', rarity: 'épica', requirement: NITRO,
    icon: 'flame', bg: '#1c1917', fg: '#fb923c', border: '#9a3412', shimmer: true },
  { id: 'tag-royal-blood', kind: 'tag', name: 'Sangue Real', label: 'Sangue Real', collection: 'imperial', rarity: 'rara', requirement: NITRO,
    icon: 'crown', bg: '#3b0764', fg: '#fde68a', border: '#d4a72c' },
  { id: 'tag-star-born', kind: 'tag', name: 'Filho das Estrelas', label: 'Filho das Estrelas', collection: 'celestial', rarity: 'rara', requirement: NITRO,
    icon: 'star', bg: '#0c1445', fg: '#fef9c3', border: 'rgba(254,249,195,0.4)', shimmer: true },
  { id: 'tag-senpai', kind: 'tag', name: 'Senpai', label: 'Senpai 先輩', collection: 'anime', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#ffffff', fg: '#111827', border: '#111827' },
  { id: 'tag-highness', kind: 'tag', name: 'Alteza', label: 'Alteza', collection: 'princess', rarity: 'rara', requirement: NITRO,
    icon: 'gem', bg: 'linear-gradient(90deg,#fbcfe8,#e9d5ff)', fg: '#831843', border: '#f9a8d4' },
  { id: 'tag-netrunner', kind: 'tag', name: 'Netrunner', label: 'NETRUNNER', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    icon: 'cpu', bg: '#020617', fg: '#22d3ee', border: '#22d3ee', mono: true },
  { id: 'tag-cosmic-voyager', kind: 'tag', name: 'Viajante Cósmico', label: 'Viajante Cósmico', collection: 'cosmico', rarity: 'rara', requirement: NITRO,
    icon: 'orbit', bg: 'linear-gradient(90deg,#4c1d95,#be185d)', fg: '#fdf4ff', border: 'rgba(244,114,182,0.5)' },
  // ---- tags ilustradas (arte em components/nitro/tagArt.tsx)
  { id: 'tag-super-nitro', kind: 'tag', name: 'Super Nitro', label: 'Super Nitro', collection: 'pacote', category: 'Super Pacote', rarity: 'lendária', requirement: NITRO,
    icon: 'zap', bg: 'linear-gradient(110deg,#4338ca,#a21caf,#db2777,#f59e0b)', fg: '#ffffff', border: '#f0abfc' },
  { id: 'tag-tranquilao', kind: 'tag', name: 'Tô Tranquilão', label: 'Tô Tranquilão', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#065f46,#0f766e,#b45309)', fg: '#ecfdf5', border: '#34d399' },
  { id: 'tag-nem-te-conto', kind: 'tag', name: 'Nem te Conto', label: 'Nem te Conto', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#831843,#be185d,#7e22ce)', fg: '#fdf2f8', border: '#f472b6' },
  { id: 'tag-calabreso', kind: 'tag', name: 'Calma, Calabreso', label: 'Calma, Calabreso', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#7f1d1d,#b91c1c,#0369a1)', fg: '#fff1f2', border: '#fca5a5' },
  { id: 'tag-sextou', kind: 'tag', name: 'Sextou de Verdade', label: 'Sextou de Verdade', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#4c1d95,#be185d,#ea580c)', fg: '#fff7ed', border: '#f9a8d4' },
  { id: 'tag-bigode', kind: 'tag', name: 'Bigode Grosso', label: 'Bigode Grosso', collection: 'memes', category: 'Internet', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#1c1917,#44403c,#a16207)', fg: '#fde68a', border: '#ca8a04' },
  { id: 'tag-ping', kind: 'tag', name: 'Ping 999ms', label: 'Ping 999ms', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#0f172a,#1e293b,#7f1d1d)', fg: '#fecaca', border: '#f87171' },
  { id: 'tag-hp-baixo', kind: 'tag', name: 'HP Baixo', label: 'HP Baixo', collection: 'games', category: 'Games', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#1f2937,#450a0a,#1f2937)', fg: '#fecaca', border: '#ef4444' },
  { id: 'tag-critical', kind: 'tag', name: 'Critical Hit', label: 'Critical Hit', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#7c2d12,#c2410c,#a16207)', fg: '#fef9c3', border: '#facc15' },
  { id: 'tag-speedrunner', kind: 'tag', name: 'Speedrunner', label: 'Speedrunner', collection: 'games', category: 'Games', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#0c4a6e,#0369a1,#4338ca)', fg: '#e0f2fe', border: '#38bdf8' },
  { id: 'tag-boss-final', kind: 'tag', name: 'Boss Final', label: 'Boss Final', collection: 'games', category: 'Games', rarity: 'lendária', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#0a0a0a,#450a0a,#1c1917)', fg: '#fecaca', border: '#dc2626' },
  { id: 'tag-respawn', kind: 'tag', name: 'Respawnando', label: 'Respawnando', collection: 'games', category: 'Games', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#052e16,#14532d,#065f46)', fg: '#dcfce7', border: '#4ade80' },
  { id: 'tag-main-vocal', kind: 'tag', name: 'Main Vocal', label: 'Main Vocal', collection: 'kpop', category: 'K-Pop', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#3b0764,#6b21a8,#be185d)', fg: '#fae8ff', border: '#d8b4fe' },
  { id: 'tag-stan', kind: 'tag', name: 'Stan Account', label: 'Stan Account', collection: 'kpop', category: 'K-Pop', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#4c1d95,#7c3aed,#db2777)', fg: '#f5f3ff', border: '#c084fc' },
  { id: 'tag-pos-creditos', kind: 'tag', name: 'Cena Pós-Créditos', label: 'Cena Pós-Créditos', collection: 'telas', category: 'Cinema', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#09090b,#27272a,#3f3f46)', fg: '#fafafa', border: '#facc15' },
  { id: 'tag-trilha', kind: 'tag', name: 'Trilha Sonora', label: 'Trilha Sonora', collection: 'musica', category: 'Música', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#022c22,#065f46,#155e75)', fg: '#d1fae5', border: '#34d399' },
  { id: 'tag-encore', kind: 'tag', name: 'Encore', label: 'Encore', collection: 'musica', category: 'Música', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(110deg,#1c1917,#78350f,#9a3412)', fg: '#fef3c7', border: '#fbbf24' },
  { id: 'tag-caneta-azul', kind: 'tag', name: 'Caneta Azul', label: 'Caneta Azul', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: '#dbeafe', fg: '#1e3a8a', border: '#3b82f6' },
  { id: 'tag-bora-bill', kind: 'tag', name: 'Bora Bill', label: 'Bora Bill', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#450a0a', fg: '#fef3c7', border: '#facc15' },
  { id: 'tag-receba', kind: 'tag', name: 'Receba!', label: 'Receba!', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#facc15,#f59e0b)', fg: '#422006', border: '#a16207' },
  { id: 'tag-ai-dentu', kind: 'tag', name: 'Tubarão Te Amo', label: 'Tubarão Te Amo', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#7dd3fc', fg: '#082f49', border: '#0369a1' },
  { id: 'tag-pave-pacume', kind: 'tag', name: 'É Pavê ou Pacumê?', label: 'É Pavê ou Pacumê?', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#fef3c7', fg: '#78350f', border: '#d97706' },
  { id: 'tag-complicado', kind: 'tag', name: 'Luíza no Canadá', label: 'Menos a Luíza', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#b91c1c,#ef4444,#b91c1c)', fg: '#ffffff', border: '#fecaca' },
  { id: 'tag-this-is-fine', kind: 'tag', name: 'This Is Fine', label: 'This Is Fine', collection: 'memes', category: 'Internet', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#c2410c,#9a3412)', fg: '#fef3c7', border: '#fb923c' },
  { id: 'tag-404', kind: 'tag', name: '404 Noção Not Found', label: '404 Noção Not Found', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: '#0f172a', fg: '#a5f3fc', border: '#22d3ee' },
  { id: 'tag-plot-twist', kind: 'tag', name: 'Plot Twist', label: 'Plot Twist', collection: 'memes', category: 'Internet', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#6d28d9,#a21caf)', fg: '#fdf4ff', border: '#c084fc' },
  { id: 'tag-bias-wrecked', kind: 'tag', name: 'Bias Wrecked', label: 'Bias Wrecked', collection: 'kpop', category: 'K-Pop', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: '#fce7f3', fg: '#9d174d', border: '#f472b6' },
  { id: 'tag-ending-fairy', kind: 'tag', name: 'Ending Fairy', label: 'Ending Fairy', collection: 'kpop', category: 'K-Pop', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#312e81,#6b21a8)', fg: '#fdf4ff', border: '#f0abfc' },
  { id: 'tag-lightstick', kind: 'tag', name: 'Lightstick Acesa', label: 'Lightstick Acesa', collection: 'kpop', category: 'K-Pop', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#2e1065', fg: '#f5d0fe', border: '#a855f7' },
  { id: 'tag-all-kill', kind: 'tag', name: 'All-Kill', label: 'All-Kill', collection: 'kpop', category: 'K-Pop', rarity: 'lendária', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#0a0a0a,#292524)', fg: '#fde68a', border: '#facc15' },
  { id: 'tag-full-combo', kind: 'tag', name: 'Full Combo', label: 'Full Combo', collection: 'kpop', category: 'Cultura Pop', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: '#0c4a6e', fg: '#e0f2fe', border: '#38bdf8' },
  { id: 'tag-inevitavel', kind: 'tag', name: 'Eu Sou Inevitável', label: 'Eu Sou Inevitável', collection: 'telas', category: 'Filmes', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#3b0764,#581c87)', fg: '#fde68a', border: '#ca8a04' },
  { id: 'tag-multiverso', kind: 'tag', name: 'Multiverso da Loucura', label: 'Multiverso da Loucura', collection: 'telas', category: 'Filmes', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: '#1e1b4b', fg: '#fdba74', border: '#fb923c' },
  { id: 'tag-nao-olhe', kind: 'tag', name: 'Não Olhe Para Cima', label: 'Não Olhe Para Cima', collection: 'telas', category: 'Filmes', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#020617', fg: '#e2e8f0', border: '#475569' },
  { id: 'tag-hora-aventura', kind: 'tag', name: 'Hora da Aventura', label: 'Hora da Aventura', collection: 'telas', category: 'Animação', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: '#7dd3fc', fg: '#052e16', border: '#16a34a' },
  { id: 'tag-modo-furtivo', kind: 'tag', name: 'Modo Furtivo', label: 'Modo Furtivo', collection: 'telas', category: 'Sci-Fi', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#18181b', fg: '#d4d4d8', border: '#52525b' },
  { id: 'tag-stairway', kind: 'tag', name: 'Stairway to Heaven', label: 'Stairway to Heaven', collection: 'musica', category: 'Música', rarity: 'lendária', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#bae6fd,#fef3c7)', fg: '#1e3a8a', border: '#facc15' },
  { id: 'tag-bohemian', kind: 'tag', name: 'Bohemian Rhapsody', label: 'Bohemian Rhapsody', collection: 'musica', category: 'Música', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: '#111111', fg: '#ffffff', border: '#a855f7' },
  { id: 'tag-solo-guitarra', kind: 'tag', name: 'Solo de Guitarra', label: 'Solo de Guitarra', collection: 'musica', category: 'Música', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: '#7c2d12', fg: '#fed7aa', border: '#ea580c' },
  { id: 'tag-replay', kind: 'tag', name: 'Replay Infinito', label: 'Replay Infinito', collection: 'musica', category: 'Música', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: '#064e3b', fg: '#d1fae5', border: '#34d399' },
  { id: 'tag-backstage', kind: 'tag', name: 'Backstage Pass', label: 'Backstage Pass', collection: 'musica', category: 'Música', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: '#18181b', fg: '#fef08a', border: '#facc15' },
  // ---- Novas (dez/2026): memes BR, games, leitura & escrita e vibes ----
  { id: 'tag-aceita', kind: 'tag', name: 'Aceita que Dói Menos', label: 'Aceita que Dói Menos', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#fef3c7,#fde68a)', fg: '#78350f', border: '#f59e0b' },
  { id: 'tag-chama-pix', kind: 'tag', name: 'Chama no Pix', label: 'Chama no Pix', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'zap', bg: 'linear-gradient(90deg,#134e4a,#0f766e,#32bcad)', fg: '#f0fdfa', border: '#5eead4', shimmer: true },
  { id: 'tag-ranco', kind: 'tag', name: 'Ranço', label: 'Ranço', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'flame', bg: 'linear-gradient(90deg,#365314,#4d7c0f)', fg: '#ecfccb', border: '#a3e635' },
  { id: 'tag-ta-pago', kind: 'tag', name: 'Tá Pago', label: 'Tá Pago', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'zap', bg: 'linear-gradient(90deg,#052e16,#166534)', fg: '#dcfce7', border: '#4ade80' },
  { id: 'tag-sem-condicoes', kind: 'tag', name: 'Sem Condições', label: 'Sem Condições', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#facc15,#fb923c)', fg: '#431407', border: '#c2410c' },
  { id: 'tag-faz-o-l', kind: 'tag', name: 'Faz o L… de Leitura', label: 'Faz o L… de Leitura', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'star', bg: 'linear-gradient(90deg,#881337,#e11d48)', fg: '#fff1f2', border: '#fb7185' },
  { id: 'tag-cringe', kind: 'tag', name: 'Cringe Assumido', label: 'Cringe Assumido', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#fbbf24,#f472b6)', fg: '#3b0764', border: '#a21caf' },
  { id: 'tag-benca-vo', kind: 'tag', name: 'Bença, Vó', label: 'Bença, Vó', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'gift', bg: 'linear-gradient(90deg,#f5d0fe,#e9d5ff)', fg: '#581c87', border: '#c084fc' },
  { id: 'tag-perdido', kind: 'tag', name: 'Mais Perdido que Cego em Tiroteio', label: 'Mais Perdido que Cego em Tiroteio', collection: 'memes', category: 'Memes BR', rarity: 'épica', requirement: NITRO,
    icon: 'orbit', bg: 'linear-gradient(90deg,#1e293b,#334155)', fg: '#fde68a', border: '#f59e0b' },
  { id: 'tag-gg-ez', kind: 'tag', name: 'GG EZ', label: 'GG EZ', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    icon: 'cpu', bg: 'linear-gradient(90deg,#052e16,#14532d)', fg: '#bbf7d0', border: '#22c55e' },
  { id: 'tag-lag-mental', kind: 'tag', name: 'Lag Mental', label: 'Lag Mental', collection: 'games', category: 'Games', rarity: 'comum', requirement: NITRO,
    icon: 'cpu', bg: 'linear-gradient(90deg,#0c4a6e,#1e293b)', fg: '#e0f2fe', border: '#38bdf8' },
  { id: 'tag-side-quest', kind: 'tag', name: 'Side Quest', label: 'Side Quest', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    icon: 'star', bg: 'linear-gradient(90deg,#78350f,#b45309)', fg: '#fef3c7', border: '#fbbf24' },
  { id: 'tag-save-point', kind: 'tag', name: 'Save Point', label: 'Save Point', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    icon: 'gem', bg: 'linear-gradient(90deg,#1e3a8a,#2563eb)', fg: '#dbeafe', border: '#60a5fa' },
  { id: 'tag-npc-luxo', kind: 'tag', name: 'NPC de Luxo', label: 'NPC de Luxo', collection: 'games', category: 'Games', rarity: 'épica', requirement: NITRO,
    icon: 'crown', bg: 'linear-gradient(90deg,#334155,#64748b)', fg: '#f8fafc', border: '#facc15', shimmer: true },
  { id: 'tag-loot-lendario', kind: 'tag', name: 'Loot Lendário', label: 'Loot Lendário', collection: 'games', category: 'Games', rarity: 'lendária', requirement: NITRO,
    icon: 'gem', bg: 'linear-gradient(90deg,#7c2d12,#ea580c,#fb923c)', fg: '#fff7ed', border: '#fdba74', shimmer: true },
  { id: 'tag-leitor-voraz', kind: 'tag', name: 'Leitor Voraz', label: 'Leitor Voraz', collection: 'letras', category: 'Leitura', rarity: 'rara', requirement: NITRO,
    icon: 'flame', bg: 'linear-gradient(90deg,#7c2d12,#c2410c)', fg: '#fff7ed', border: '#fb923c' },
  { id: 'tag-rato-biblioteca', kind: 'tag', name: 'Rato de Biblioteca', label: 'Rato de Biblioteca', collection: 'letras', category: 'Leitura', rarity: 'épica', requirement: NITRO,
    icon: 'gem', bg: 'linear-gradient(90deg,#292524,#57534e)', fg: '#fef3c7', border: '#d6d3d1' },
  { id: 'tag-spoiler', kind: 'tag', name: 'Spoiler Alert', label: 'Spoiler Alert', collection: 'letras', category: 'Leitura', rarity: 'comum', requirement: NITRO,
    icon: 'zap', bg: 'repeating-linear-gradient(135deg,#facc15 0 8px,#1c1917 8px 16px)', fg: '#1c1917', border: '#facc15' },
  { id: 'tag-fanfiqueiro', kind: 'tag', name: 'Fanfiqueiro', label: 'Fanfiqueiro', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#86198f,#c026d3)', fg: '#fdf4ff', border: '#f0abfc' },
  { id: 'tag-capitulo-novo', kind: 'tag', name: 'Capítulo Novo', label: 'Capítulo Novo', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    icon: 'star', bg: 'linear-gradient(90deg,#14532d,#15803d)', fg: '#f0fdf4', border: '#4ade80' },
  { id: 'tag-bloqueio-criativo', kind: 'tag', name: 'Bloqueio Criativo', label: 'Bloqueio Criativo', collection: 'letras', category: 'Escrita', rarity: 'comum', requirement: NITRO,
    icon: 'snowflake', bg: 'linear-gradient(90deg,#334155,#475569)', fg: '#f1f5f9', border: '#94a3b8' },
  { id: 'tag-insone', kind: 'tag', name: 'Insone Profissional', label: 'Insone Profissional', collection: 'memes', category: 'Vibes', rarity: 'rara', requirement: NITRO,
    icon: 'star', bg: 'linear-gradient(90deg,#1e1b4b,#312e81)', fg: '#e0e7ff', border: '#818cf8' },
  { id: 'tag-movido-cafe', kind: 'tag', name: 'Movido a Café', label: 'Movido a Café', collection: 'memes', category: 'Vibes', rarity: 'comum', requirement: NITRO,
    icon: 'flame', bg: 'linear-gradient(90deg,#3f2a1d,#78350f)', fg: '#fef3c7', border: '#d97706' },
  { id: 'tag-main-character', kind: 'tag', name: 'Main Character', label: 'Main Character', collection: 'memes', category: 'Vibes', rarity: 'épica', requirement: NITRO,
    icon: 'star', bg: 'linear-gradient(90deg,#fde047,#fef9c3)', fg: '#422006', border: '#eab308', shimmer: true },
  { id: 'tag-plot-armor', kind: 'tag', name: 'Plot Armor', label: 'Plot Armor', collection: 'memes', category: 'Vibes', rarity: 'épica', requirement: NITRO,
    icon: 'gem', bg: 'linear-gradient(90deg,#475569,#94a3b8)', fg: '#0f172a', border: '#e2e8f0' },
  { id: 'tag-modo-aviao', kind: 'tag', name: 'Modo Avião', label: 'Modo Avião', collection: 'memes', category: 'Vibes', rarity: 'comum', requirement: NITRO,
    icon: 'orbit', bg: 'linear-gradient(90deg,#0369a1,#38bdf8)', fg: '#f0f9ff', border: '#bae6fd' },
  // ---- pacote 3 (dez/2026): Escrita, Games, Séries e Memes BR — arte em tagArt3.tsx
  { id: 'tag-cliffhanger', kind: 'tag', name: 'Cliffhanger', label: 'Cliffhanger', collection: 'letras', category: 'Escrita', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#292524,#57534e)', fg: '#fafaf9', border: '#a8a29e' },
  { id: 'tag-deus-ex-machina', kind: 'tag', name: 'Deus Ex Machina', label: 'Deus Ex Machina', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#44403c,#a16207)', fg: '#fef9c3', border: '#fde047' },
  { id: 'tag-lorem-ipsum', kind: 'tag', name: 'Lorem Ipsum', label: 'Lorem Ipsum', collection: 'letras', category: 'Escrita', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#4c1d95,#6d28d9)', fg: '#f5f3ff', border: '#c4b5fd' },
  { id: 'tag-ctrl-z', kind: 'tag', name: 'Ctrl+Z', label: 'Ctrl+Z', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#0c4a6e,#0284c7)', fg: '#f0f9ff', border: '#7dd3fc' },
  { id: 'tag-pomodoro', kind: 'tag', name: 'Pomodoro', label: 'Pomodoro', collection: 'memes', category: 'Vibes', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#991b1b,#dc2626)', fg: '#fff1f2', border: '#fca5a5' },
  { id: 'tag-easter-egg', kind: 'tag', name: 'Easter Egg', label: 'Easter Egg', collection: 'games', category: 'Games', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#312e81,#7c3aed,#db2777)', fg: '#ffffff', border: '#c4b5fd' },
  { id: 'tag-konami', kind: 'tag', name: '↑↑↓↓←→←→BA', label: '↑↑↓↓←→←→BA', collection: 'games', category: 'Games', rarity: 'lendária', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#111827,#374151)', fg: '#fde047', border: '#fde047' },
  { id: 'tag-maratonando', kind: 'tag', name: 'Maratonando', label: 'Maratonando', collection: 'telas', category: 'Séries', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#1e1b4b,#4338ca)', fg: '#eef2ff', border: '#a5b4fc' },
  { id: 'tag-nazare-confusa', kind: 'tag', name: 'Nazaré Confusa', label: 'Nazaré Confusa', collection: 'memes', category: 'Memes BR', rarity: 'épica', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#78350f,#b45309)', fg: '#fffbeb', border: '#fcd34d' },
  { id: 'tag-bom-dia-grupo', kind: 'tag', name: 'Bom Dia, Grupo', label: 'Bom Dia, Grupo', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#be185d,#f59e0b)', fg: '#fff7ed', border: '#fde047' },
  { id: 'tag-capivara', kind: 'tag', name: 'Modo Capivara', label: 'Modo Capivara', collection: 'memes', category: 'Vibes', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#365314,#4d7c0f,#a16207)', fg: '#f7fee7', border: '#bef264' },
  { id: 'tag-orkut', kind: 'tag', name: 'Saudade do Orkut', label: 'Saudade do Orkut', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    icon: 'sparkles', bg: 'linear-gradient(90deg,#9d174d,#db2777,#f9a8d4)', fg: '#fff1f2', border: '#fbcfe8' },
];

// ============================================================================
// MOLDURAS (10 Nitro + 6 de patente)
// ============================================================================

const FRAMES: FrameItem[] = [
  { id: 'frame-xmas-wreath', kind: 'frame', name: 'Guirlanda Natalina', collection: 'natal', rarity: 'épica', requirement: NITRO,
    ring: { colors: ['#166534', '#15803d', '#dc2626', '#166534', '#22c55e', '#166534'], anim: 'none', width: 0.11 },
    ornament: 'wreath', particles: { glyph: '❄', mode: 'fall', count: 7, color: '#e0f2fe' } },
  { id: 'frame-royal-snowflake', kind: 'frame', name: 'Floco de Neve Real', collection: 'natal', rarity: 'rara', requirement: NITRO, fx: 'frost',
    ring: { colors: ['#e0f2fe', '#7dd3fc', '#bae6fd', '#e0f2fe'], anim: 'spin', width: 0.06 }, glow: 'rgba(125,211,252,0.55)' },
  { id: 'frame-flame-crown', kind: 'frame', name: 'Coroa de Chamas', collection: 'infernal', rarity: 'lendária', requirement: NITRO, fx: 'fire',
    ring: { colors: ['#fde047', '#f97316', '#dc2626', '#7f1d1d', '#f97316', '#fde047'], anim: 'flicker', width: 0.09 },
    glow: 'rgba(249,115,22,0.7)' },
  { id: 'frame-abyss-horns', kind: 'frame', name: 'Chifres do Abismo', collection: 'infernal', rarity: 'épica', requirement: NITRO, fx: 'magma',
    ring: { colors: ['#450a0a', '#991b1b', '#dc2626', '#450a0a'], anim: 'pulse', width: 0.07 }, glow: 'rgba(220,38,38,0.65)',
    ornament: 'horns' },
  { id: 'frame-imperial-laurel', kind: 'frame', name: 'Laurel Imperial', collection: 'imperial', rarity: 'lendária', requirement: NITRO, fx: 'gold',
    ring: { colors: ['#a16207', '#facc15', '#fef08a', '#ca8a04', '#a16207'], anim: 'shimmer', width: 0.06 },
    glow: 'rgba(250,204,21,0.45)' },
  { id: 'frame-aurora-halo', kind: 'frame', name: 'Halo Aurora', collection: 'celestial', rarity: 'épica', requirement: NITRO, fx: 'aurora',
    ring: { colors: ['#5eead4', '#38bdf8', '#a78bfa', '#f0abfc', '#5eead4'], anim: 'spin', width: 0.09 },
    glow: 'rgba(94,234,212,0.55)', ornament: 'halo' },
  { id: 'frame-sakura-petals', kind: 'frame', name: 'Pétalas de Sakura', collection: 'anime', rarity: 'rara', requirement: NITRO, fx: 'sakura',
    ring: { colors: ['#fbcfe8', '#f9a8d4', '#fdf2f8', '#f472b6', '#fbcfe8'], anim: 'none', width: 0.07 },
  },
  { id: 'frame-crystal-tiara', kind: 'frame', name: 'Tiara de Cristal', collection: 'princess', rarity: 'épica', requirement: NITRO,
    ring: { colors: ['#fbcfe8', '#e9d5ff', '#fdf2f8', '#c4b5fd', '#fbcfe8'], anim: 'shimmer', width: 0.06 },
    glow: 'rgba(244,114,182,0.45)', ornament: 'tiara', particles: { glyph: '✧', mode: 'twinkle', count: 6, color: '#fdf2f8' } },
  { id: 'frame-neon-circuit', kind: 'frame', name: 'Circuito Néon', collection: 'cyber', rarity: 'épica', requirement: NITRO, fx: 'neon',
    ring: { colors: ['#22d3ee', '#0e7490', '#e11d48', '#22d3ee'], anim: 'spin', width: 0.05 }, glow: 'rgba(34,211,238,0.6)' },
  { id: 'frame-saturn-ring', kind: 'frame', name: 'Anel de Saturno', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, fx: 'nebula',
    ring: { colors: ['#6d28d9', '#db2777', '#f59e0b', '#6d28d9'], anim: 'spin', width: 0.05 }, glow: 'rgba(219,39,119,0.5)',
    ornament: 'saturn' },

  // ---- Novas: chapéu, natureza, animais, monstros, oceano ----
  { id: 'frame-santa-hat', kind: 'frame', name: 'Gorro do Noel', collection: 'natal', rarity: 'épica', requirement: NITRO, fx: 'frost',
    ring: { colors: ['#dc2626', '#facc15', '#16a34a', '#38bdf8', '#dc2626', '#facc15', '#16a34a', '#38bdf8', '#dc2626'], anim: 'pulse', width: 0.06 },
    glow: 'rgba(250,204,21,0.35)', ornament: 'santa-hat' },
  { id: 'frame-living-forest', kind: 'frame', name: 'Floresta Viva', collection: 'selva', rarity: 'lendária', requirement: NITRO, fx: 'forest',
    ring: { colors: ['#14532d', '#15803d', '#65a30d', '#14532d'], anim: 'none', width: 0.06 },
    glow: 'rgba(132,204,22,0.35)' },
  { id: 'frame-jaguar', kind: 'frame', name: 'Onça-Pintada', collection: 'selva', rarity: 'lendária', requirement: NITRO,
    ring: { colors: ['#b45309', '#1c1917', '#f59e0b', '#1c1917', '#d97706', '#1c1917', '#fbbf24', '#1c1917', '#b45309'], anim: 'none', width: 0.08 },
    glow: 'rgba(245,158,11,0.45)', ornament: 'jaguar' },
  { id: 'frame-lurking-eyes', kind: 'frame', name: 'Olhos na Escuridão', collection: 'sombras', rarity: 'lendária', requirement: NITRO, fx: 'shadow',
    ring: { colors: ['#020617', '#1e293b', '#3f6212', '#020617'], anim: 'spin', width: 0.08 },
    glow: 'rgba(163,230,53,0.35)' },
  { id: 'frame-great-wave', kind: 'frame', name: 'Onda de Kanagawa', collection: 'oceano', rarity: 'lendária', requirement: NITRO, fx: 'ocean',
    ring: { colors: ['#1e3a5f', '#3b6e8f', '#9ec5d6', '#f7f3e8', '#1e3a5f'], anim: 'none', width: 0.07 },
    ornament: 'wave' },
  { id: 'frame-storm-cloud', kind: 'frame', name: 'Nuvem de Tempestade', collection: 'selva', rarity: 'épica', requirement: NITRO, fx: 'thunder', critter: 'storm-cloud',
    ring: { colors: ['#334155', '#64748b', '#93c5fd', '#334155'], anim: 'none', width: 0.06 } },

  // ---- Bichinhos ilustrados ----
  // ---- pacote 2: animes clássicos, datas comemorativas e bichos queridos
  { id: 'frame-aura-lendaria', kind: 'frame', name: 'Aura Lendária', collection: 'animes', rarity: 'lendária', requirement: NITRO, fx: 'aura',
    ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-pergaminho-ninja', kind: 'frame', name: 'Pergaminho Ninja', collection: 'animes', rarity: 'épica', requirement: NITRO, critter: 'ninja',
    ring: { colors: ['#334155'], anim: 'none' } },
  { id: 'frame-garota-magica', kind: 'frame', name: 'Garota Mágica', collection: 'animes', rarity: 'épica', requirement: NITRO, fx: 'stardust', critter: 'magical-girl',
    ring: { colors: ['#f472b6'], anim: 'none' } },
  { id: 'frame-reveillon', kind: 'frame', name: 'Fogos de Réveillon', collection: 'datas', rarity: 'lendária', requirement: NITRO, fx: 'fireworks',
    ring: { colors: ['#fde68a'], anim: 'none' } },
  { id: 'frame-carnaval', kind: 'frame', name: 'Carnaval', collection: 'datas', rarity: 'épica', requirement: NITRO, critter: 'carnaval',
    ring: { colors: ['#7c3aed'], anim: 'none' } },
  { id: 'frame-arraia', kind: 'frame', name: 'Arraiá', collection: 'datas', rarity: 'rara', requirement: NITRO, fx: 'fire', critter: 'junina',
    ring: { colors: ['#ca8a04'], anim: 'none' } },
  { id: 'frame-halloween', kind: 'frame', name: 'Noite das Bruxas', collection: 'datas', rarity: 'épica', requirement: NITRO, fx: 'witchfire', critter: 'halloween',
    ring: { colors: ['#f97316'], anim: 'none' } },
  { id: 'frame-cupido', kind: 'frame', name: 'Cupido', collection: 'datas', rarity: 'rara', requirement: NITRO, fx: 'lovemist', critter: 'cupido',
    ring: { colors: ['#fb7185'], anim: 'none' } },
  { id: 'frame-capivara', kind: 'frame', name: 'Capivara Zen', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'capivara',
    ring: { colors: ['#a16207'], anim: 'none' } },
  { id: 'frame-panda', kind: 'frame', name: 'Panda do Bambu', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'panda',
    ring: { colors: ['#4d7c0f'], anim: 'none' } },
  { id: 'frame-lirio', kind: 'frame', name: 'Lírio-do-vale', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'lily',
    ring: { colors: ['#7dd3fc'], anim: 'none' } },
  { id: 'frame-mana-preta', kind: 'frame', name: 'Mana Preta', collection: 'atelie', rarity: 'lendária', requirement: NITRO, critter: 'mana-preta',
    ring: { colors: ['#6d28d9'], anim: 'none' } },
  { id: 'frame-ametista', kind: 'frame', name: 'Gargantilha de Ametista', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'amethyst-choker',
    ring: { colors: ['#a855f7'], anim: 'none' } },
  { id: 'frame-morceguinha', kind: 'frame', name: 'Morceguinha', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'batgirl',
    ring: { colors: ['#4c3b9e'], anim: 'none' } },
  { id: 'frame-depresso', kind: 'frame', name: 'Depresso', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'depresso',
    ring: { colors: ['#64748b'], anim: 'none' } },
  { id: 'frame-patinha-chapeu', kind: 'frame', name: 'Patinha de Chapéu', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'duckling-hat',
    ring: { colors: ['#8b5cf6'], anim: 'none' } },
  { id: 'frame-querendo-briga', kind: 'frame', name: 'Querendo Briga', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'angry-fists',
    ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-lutador-arcade', kind: 'frame', name: 'Lutador de Arcade', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'arcade-fighter',
    ring: { colors: ['#f6c443'], anim: 'none' } },
  { id: 'frame-harmonia-floral', kind: 'frame', name: 'Harmonia Floral', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'floral-harmony',
    ring: { colors: ['#65a30d'], anim: 'none' } },
  { id: 'frame-cartao-amarelo', kind: 'frame', name: 'Cartão Amarelo', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'yellow-card',
    ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-coracao-coreano', kind: 'frame', name: 'Coração Coreano', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'finger-heart',
    ring: { colors: ['#f43f5e'], anim: 'none' } },
  { id: 'frame-abelhinha', kind: 'frame', name: 'Abelhinha Dorminhoca', collection: 'atelie', rarity: 'lendária', requirement: NITRO, critter: 'sleepy-bee',
    ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-cat-ribbon', kind: 'frame', name: 'Gatinho de Fita', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'cat-ribbon',
    ring: { colors: ['#f9b8c6'], anim: 'none' } },
  { id: 'frame-bunny-daisy', kind: 'frame', name: 'Coelhinho Algodão', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'bunny-daisy',
    ring: { colors: ['#ffd7e1'], anim: 'none' } },
  { id: 'frame-fox-shrine', kind: 'frame', name: 'Raposa do Santuário', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'fox-shrine',
    ring: { colors: ['#f7a15a'], anim: 'none' } },
  { id: 'frame-shiba-nap', kind: 'frame', name: 'Soneca do Shiba', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'shiba-nap',
    ring: { colors: ['#f3a352'], anim: 'none' } },
  { id: 'frame-ghost-hug', kind: 'frame', name: 'Abraço Fantasma', collection: 'bichos', rarity: 'épica', requirement: NITRO, fx: 'spirit', critter: 'ghost-hug',
    ring: { colors: ['#d9cbf5'], anim: 'none' } },
  { id: 'frame-bear-honey', kind: 'frame', name: 'Ursinho do Mel', collection: 'bichos', rarity: 'rara', requirement: NITRO, critter: 'bear-honey',
    ring: { colors: ['#b07a4c'], anim: 'none' } },
  { id: 'frame-frog-king', kind: 'frame', name: 'Sapo Rei', collection: 'bichos', rarity: 'rara', requirement: NITRO, critter: 'frog-king',
    ring: { colors: ['#9be15d'], anim: 'none' } },
  // ---- Novas (dez/2026) ----
  { id: 'frame-plasma-ring', kind: 'frame', name: 'Anel de Plasma', collection: 'cyber', rarity: 'lendária', requirement: NITRO, fx: 'plasma',
    ring: { colors: ['#c026d3'], anim: 'none' } },
  { id: 'frame-jellyfish-halo', kind: 'frame', name: 'Halo de Água-viva', collection: 'oceano', rarity: 'lendária', requirement: NITRO, fx: 'jellyfish',
    ring: { colors: ['#f0abfc'], anim: 'none' } },
  { id: 'frame-sand-vortex', kind: 'frame', name: 'Vórtice de Areia', collection: 'selva', rarity: 'épica', requirement: NITRO, fx: 'sandstorm',
    ring: { colors: ['#d4a35a'], anim: 'none' } },
  { id: 'frame-ice-crown', kind: 'frame', name: 'Coroa de Gelo Quebrando', collection: 'natal', rarity: 'lendária', requirement: NITRO, fx: 'icecrown',
    ring: { colors: ['#7dd3fc'], anim: 'none' } },
  { id: 'frame-pocket-nebula', kind: 'frame', name: 'Nebulosa de Bolso', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, fx: 'pocketnebula',
    ring: { colors: ['#2dd4bf'], anim: 'none' } },
  { id: 'frame-cooling-lava', kind: 'frame', name: 'Anel de Lava Resfriando', collection: 'infernal', rarity: 'épica', requirement: NITRO, fx: 'lavacool',
    ring: { colors: ['#ea580c'], anim: 'none' } },
  { id: 'frame-stained-glass', kind: 'frame', name: 'Vitral Gótico', collection: 'atelie', rarity: 'lendária', requirement: NITRO, critter: 'stained-glass',
    ring: { colors: ['#7e22ce'], anim: 'none' } },
  { id: 'frame-polaroid', kind: 'frame', name: 'Polaroid Rabiscada', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'polaroid',
    ring: { colors: ['#f9a8d4'], anim: 'none' } },
  { id: 'frame-origami', kind: 'frame', name: 'Origami', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'origami',
    ring: { colors: ['#ef4444'], anim: 'none' } },
  { id: 'frame-treasure-map', kind: 'frame', name: 'Mapa do Tesouro', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'treasure-map',
    ring: { colors: ['#a16207'], anim: 'none' } },
  { id: 'frame-cassette', kind: 'frame', name: 'Fita Cassete', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'cassette',
    ring: { colors: ['#78350f'], anim: 'none' } },
  { id: 'frame-owl-reader', kind: 'frame', name: 'Corujinha Leitora', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'owl-reader',
    ring: { colors: ['#8b5e3c'], anim: 'none' } },
  { id: 'frame-octopus-hug', kind: 'frame', name: 'Polvo Abraço', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'octopus-hug',
    ring: { colors: ['#fb7185'], anim: 'none' } },
  { id: 'frame-penguin-scarf', kind: 'frame', name: 'Pinguim de Cachecol', collection: 'bichos', rarity: 'rara', requirement: NITRO, critter: 'penguin-scarf',
    ring: { colors: ['#dc2626'], anim: 'none' } },
  { id: 'frame-axolotl', kind: 'frame', name: 'Axolote', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'axolotl',
    ring: { colors: ['#f9a8d4'], anim: 'none' } },
  { id: 'frame-chita', kind: 'frame', name: 'Chita', collection: 'brasil', rarity: 'épica', requirement: NITRO, critter: 'chita',
    ring: { colors: ['#c81d25'], anim: 'none' } },
  { id: 'frame-azulejo', kind: 'frame', name: 'Azulejo Português', collection: 'brasil', rarity: 'lendária', requirement: NITRO, critter: 'azulejo',
    ring: { colors: ['#1e40af'], anim: 'none' } },
  { id: 'frame-arara-azul', kind: 'frame', name: 'Arara-Azul', collection: 'brasil', rarity: 'lendária', requirement: NITRO, critter: 'arara',
    ring: { colors: ['#1d4ed8'], anim: 'none' } },
  { id: 'frame-ipe', kind: 'frame', name: 'Ipê Amarelo', collection: 'brasil', rarity: 'épica', requirement: NITRO, critter: 'ipe',
    ring: { colors: ['#eab308'], anim: 'none' } },
  { id: 'frame-bonfim', kind: 'frame', name: 'Fita do Bonfim', collection: 'brasil', rarity: 'rara', requirement: NITRO, critter: 'bonfim',
    ring: { colors: ['#16a34a'], anim: 'none' } },
  { id: 'frame-volpi', kind: 'frame', name: 'Bandeirinhas', collection: 'brasil', rarity: 'lendária', requirement: NITRO, critter: 'volpi',
    ring: { colors: ['#d97a6c'], anim: 'none' } },

  // ---- Patentes (todos os níveis; animadas só 4 e 5) ----
  { id: 'frame-tier-0', kind: 'frame', name: 'Observador', collection: 'patentes', rarity: 'comum', requirement: { type: 'level', min: 0 },
    ring: { colors: ['#64748b', '#475569', '#64748b'], anim: 'none', width: 0.05 }, alwaysStatic: true },
  { id: 'frame-tier-1', kind: 'frame', name: 'Recruta', collection: 'patentes', rarity: 'comum', requirement: { type: 'level', min: 1 }, fx: 'copper',
    ring: { colors: ['#b86b35', '#dc8b52', '#b86b35'], anim: 'none', width: 0.06 },
    glow: 'rgba(217,119,6,0.3)' },
  { id: 'frame-tier-2', kind: 'frame', name: 'Escudeiro', collection: 'patentes', rarity: 'rara', requirement: { type: 'level', min: 2 }, fx: 'steel',
    ring: { colors: ['#475569', '#cbd5e1', '#0284c7', '#e2e8f0', '#475569'], anim: 'none', width: 0.06 },
    glow: 'rgba(125,211,252,0.3)' },
  { id: 'frame-tier-3', kind: 'frame', name: 'Cavaleiro', collection: 'patentes', rarity: 'rara', requirement: { type: 'level', min: 3 }, fx: 'goldflare',
    ring: { colors: ['#b48219', '#eab308', '#fef08a', '#b48219'], anim: 'none', width: 0.07 },
    glow: 'rgba(234,179,8,0.35)', ornament: 'laurel' },
  { id: 'frame-tier-4', kind: 'frame', name: 'Imperador', collection: 'patentes', rarity: 'épica', requirement: { type: 'level', min: 4 },
    ring: { colors: ['#0c4a6e', '#0284c7', '#38bdf8', '#0284c7', '#0c4a6e'], anim: 'pulse', width: 0.07 },
    glow: 'rgba(56,189,248,0.55)', fx: 'sapphire' },
  { id: 'frame-tier-5', kind: 'frame', name: 'Grão-Mestre', collection: 'patentes', rarity: 'lendária', requirement: { type: 'level', min: 5 },
    ring: { colors: ['#4285F4', '#34A853', '#FBBC05', '#EA4335', '#4285F4'], anim: 'spin', width: 0.08 },
    glow: 'rgba(66,133,244,0.55)', fx: 'singularity' },
];

// ============================================================================
// ANIMAÇÕES DE ABERTURA (10 Nitro + 2 de patente)
// ============================================================================

const INTROS: IntroItem[] = [
  { id: 'intro-blizzard', kind: 'intro', video: 'blizzard', name: 'Nevasca', collection: 'natal', rarity: 'rara', requirement: NITRO,
    durationMs: 2200, scene: 'blizzard',
    reveal: { kind: 'curtain', colors: ['rgba(224,242,254,0.95)', 'rgba(125,211,252,0.85)'] },
    particles: { glyph: '❄', mode: 'fall', count: 28, colors: ['#ffffff', '#e0f2fe', '#bae6fd'] } },
  { id: 'intro-gift-unwrap', kind: 'intro', video: 'gift', name: 'Presente Aberto', collection: 'natal', rarity: 'épica', requirement: NITRO,
    durationMs: 2100, scene: 'gift',
    reveal: { kind: 'split', colors: ['#b91c1c', '#15803d'] }, particles: { glyph: '✦', mode: 'burst', count: 18, colors: ['#facc15', '#ffffff'] } },
  { id: 'intro-hell-portal', kind: 'intro', name: 'Portal Infernal', collection: 'infernal', rarity: 'lendária', requirement: NITRO,
    durationMs: 2000, scene: 'portal', video: 'portal',
    reveal: { kind: 'iris', colors: ['#1c0a00', '#7f1d1d', '#f97316'] }, particles: { glyph: '✦', mode: 'burst', count: 14 } },
  { id: 'intro-imperial-decree', kind: 'intro', video: 'decree', name: 'Decreto Imperial', collection: 'imperial', rarity: 'épica', requirement: NITRO,
    durationMs: 2300, scene: 'decree',
    reveal: { kind: 'curtain', colors: ['#3b0764', '#581c87'] }, particles: { glyph: '✦', mode: 'fall', count: 22, colors: ['#facc15', '#fde68a'] } },
  { id: 'intro-star-shower', kind: 'intro', video: 'starshower', name: 'Chuva de Estrelas', collection: 'celestial', rarity: 'rara', requirement: NITRO,
    durationMs: 2100, scene: 'star-shower',
    particles: { glyph: '★', mode: 'cross', count: 12, colors: ['#fef9c3', '#ffffff', '#a5f3fc'] } },
  { id: 'intro-eclipse', kind: 'intro', video: 'eclipse', name: 'Eclipse', collection: 'celestial', rarity: 'épica', requirement: NITRO,
    durationMs: 2300, scene: 'eclipse',
    reveal: { kind: 'circle', colors: ['#020617', '#0f172a'] }, fx: 'flash' },
  { id: 'intro-speedlines', kind: 'intro', video: 'animecut', name: 'Corte de Anime', collection: 'anime', rarity: 'épica', requirement: NITRO,
    durationMs: 1700, scene: 'anime-cut', fx: 'speedlines' },
  { id: 'intro-fairy-tale', kind: 'intro', video: 'fairy', name: 'Conto de Fadas', collection: 'princess', rarity: 'épica', requirement: NITRO,
    durationMs: 2300, scene: 'fairy',
    reveal: { kind: 'iris', colors: ['#fdf2f8', '#fbcfe8', '#e9d5ff'] }, particles: { glyph: '✧', mode: 'burst', count: 22, colors: ['#f472b6', '#c084fc', '#fde68a'] } },
  { id: 'intro-glitch-boot', kind: 'intro', video: 'glitchboot', name: 'Boot Glitch', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    durationMs: 1900, scene: 'glitch-boot',
    reveal: { kind: 'curtain', colors: ['#020617', '#0e7490'] }, fx: 'glitch' },
  { id: 'intro-hyperspace', kind: 'intro', name: 'Vórtice Cósmico', collection: 'cosmico', rarity: 'lendária', requirement: NITRO,
    durationMs: 1900, scene: 'hyperspace', video: 'hyperspace',
    reveal: { kind: 'iris', colors: ['#000000', '#1e1b4b'] }, particles: { glyph: '', mode: 'streak', count: 40, colors: ['#ffffff', '#c4b5fd', '#93c5fd'] } },

  // ---- Novas cenas ----
  { id: 'intro-lurking-monster', kind: 'intro', video: 'monster', name: 'Monstro à Espreita', collection: 'sombras', rarity: 'lendária', requirement: NITRO,
    durationMs: 2300, scene: 'monster' },
  { id: 'intro-jaguar-claw', kind: 'intro', video: 'jaguar', name: 'Garra de Onça', collection: 'selva', rarity: 'lendária', requirement: NITRO,
    durationMs: 1900, scene: 'jaguar' },
  { id: 'intro-storm', kind: 'intro', name: 'Tempestade', collection: 'selva', rarity: 'épica', requirement: NITRO,
    durationMs: 2200, scene: 'storm', video: 'storm' },
  { id: 'intro-ukiyo-tsunami', kind: 'intro', name: 'Tsunami Ukiyo-e', collection: 'oceano', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, scene: 'tsunami', video: 'tsunami' },

  { id: 'intro-comeback', kind: 'intro', name: 'Comeback', collection: 'kpop', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'comeback',
    reveal: { kind: 'circle', colors: ['#0f0520', '#581c87'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 24, colors: ['#c084fc', '#f472b6', '#e9d5ff'] } },
  { id: 'intro-aurora-borealis', kind: 'intro', name: 'Aurora Boreal', collection: 'celestial', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'aurora',
    reveal: { kind: 'circle', colors: ['#020617', '#064e3b'] },
    particles: { glyph: '✦', mode: 'burst', count: 20, colors: ['#5eead4', '#a78bfa', '#ecfeff'] } },
  { id: 'intro-arraia', kind: 'intro', name: 'Arraiá', collection: 'datas', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'arraia',
    reveal: { kind: 'circle', colors: ['#1e0a24', '#9a3412'] },
    particles: { glyph: '▼', mode: 'burst', count: 24, colors: ['#ef4444', '#facc15', '#3b82f6', '#22c55e'] } },
  { id: 'intro-abyss-dive', kind: 'intro', name: 'Mergulho Abissal', collection: 'oceano', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'abyss',
    reveal: { kind: 'circle', colors: ['#000814', '#0e7490'] },
    particles: { glyph: '●', mode: 'burst', count: 22, colors: ['#22d3ee', '#a78bfa', '#5eead4'] } },
  { id: 'intro-level-up', kind: 'intro', name: 'Level Up', collection: 'games', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'levelup',
    reveal: { kind: 'circle', colors: ['#0c0520', '#6d28d9'] }, fx: 'flash',
    particles: { glyph: '■', mode: 'burst', count: 24, colors: ['#facc15', '#4ade80', '#38bdf8'] } },

  // ---- Patentes 4 e 5 ----
  { id: 'intro-transformacao', kind: 'intro', video: 'powerup', name: 'Transformação', collection: 'animes', rarity: 'lendária', requirement: NITRO,
    durationMs: 2300, scene: 'power-up' },
  { id: 'intro-reveillon', kind: 'intro', video: 'reveillon', name: 'Virada de Ano', collection: 'datas', rarity: 'lendária', requirement: NITRO,
    durationMs: 2700, scene: 'reveillon' },
  { id: 'intro-halloween', kind: 'intro', video: 'halloween', name: 'Noite das Bruxas', collection: 'datas', rarity: 'épica', requirement: NITRO,
    durationMs: 2400, scene: 'halloween' },

  // ---- Novas (Blender) ----
  { id: 'intro-ancient-dragon', kind: 'intro', name: 'Dragão Ancestral', collection: 'games', rarity: 'lendária', requirement: NITRO,
    durationMs: 2600, video: 'dragon',
    reveal: { kind: 'circle', colors: ['#1c0503', '#7f1d1d'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 22, colors: ['#f97316', '#fbbf24', '#ef4444'] } },
  { id: 'intro-carnaval', kind: 'intro', name: 'Carnaval', collection: 'datas', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'carnaval',
    reveal: { kind: 'circle', colors: ['#3b0764', '#86198f'] },
    particles: { glyph: '●', mode: 'burst', count: 26, colors: ['#ec4899', '#facc15', '#2dd4bf', '#a855f7', '#22c55e'] } },
  { id: 'intro-golaco', kind: 'intro', name: 'Golaço', collection: 'memes', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'golaco',
    reveal: { kind: 'circle', colors: ['#052e16', '#15803d'] }, fx: 'flash',
    particles: { glyph: '■', mode: 'burst', count: 24, colors: ['#facc15', '#16a34a', '#2563eb', '#ffffff'] } },
  { id: 'intro-sakura-wind', kind: 'intro', name: 'Cerejeira ao Vento', collection: 'anime', rarity: 'lendária', requirement: NITRO,
    durationMs: 2400, video: 'sakura',
    reveal: { kind: 'circle', colors: ['#831843', '#f9a8d4'] },
    particles: { glyph: '❀', mode: 'burst', count: 22, colors: ['#f9a8d4', '#fbcfe8', '#ffffff'] } },
  { id: 'intro-tier-4', kind: 'intro', name: 'Ascensão Safira', collection: 'patentes', rarity: 'épica', requirement: { type: 'level', min: 4 },
    durationMs: 2300, scene: 'sapphire', video: 'sapphire',
    reveal: { kind: 'iris', colors: ['#020617', '#0c4a6e', '#0284c7'] }, fx: 'glitch',
    particles: { glyph: '◆', mode: 'burst', count: 16, colors: ['#38bdf8', '#e0f2fe'] } },
  { id: 'intro-tier-5', kind: 'intro', name: 'Singularidade Prismática', collection: 'patentes', rarity: 'lendária', requirement: { type: 'level', min: 5 },
    durationMs: 2600, scene: 'singularity', video: 'singularity',
    reveal: { kind: 'circle', colors: ['#000000', '#111827'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 26, colors: ['#4285F4', '#34A853', '#FBBC05', '#EA4335'] } },
  // pacote "alta fantasia" (120 quadros, 4 s)
  { id: 'intro-selo-arcano', kind: 'intro', video: 'arcano', name: 'Selo Arcano', collection: 'celestial', rarity: 'lendária', requirement: NITRO,
    durationMs: 4000, reveal: { kind: 'circle', colors: ['#020617', '#1e3a8a', '#3b82f6'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 20, colors: ['#7dd3fc', '#fbbf24', '#3b82f6'] } },
  { id: 'intro-chama-espectral', kind: 'intro', video: 'espectral', name: 'Chama Espectral', collection: 'sombras', rarity: 'épica', requirement: NITRO,
    durationMs: 4000, reveal: { kind: 'iris', colors: ['#09090b', '#2e1065', '#8b5cf6'] },
    particles: { glyph: '✧', mode: 'fall', count: 18, colors: ['#2dd4bf', '#8b5cf6'] } },
  { id: 'intro-grimorio-vivo', kind: 'intro', video: 'grimorio', name: 'Grimório Vivo', collection: 'letras', rarity: 'épica', requirement: NITRO,
    durationMs: 4000, reveal: { kind: 'curtain', colors: ['#1c1006', '#78350f', '#f59e0b'] },
    particles: { glyph: '✦', mode: 'fall', count: 20, colors: ['#f59e0b', '#fde68a'] } },
  { id: 'intro-cristais-eter', kind: 'intro', video: 'cristais', name: 'Cristais de Éter', collection: 'celestial', rarity: 'épica', requirement: NITRO,
    durationMs: 4000, reveal: { kind: 'iris', colors: ['#0b1024', '#0369a1', '#e879f9'] },
    particles: { glyph: '◆', mode: 'burst', count: 16, colors: ['#38bdf8', '#e879f9', '#ffffff'] } },
  { id: 'intro-eclipse-carmesim', kind: 'intro', video: 'carmesim', name: 'Eclipse Carmesim', collection: 'infernal', rarity: 'lendária', requirement: NITRO,
    durationMs: 4000, reveal: { kind: 'split', colors: ['#000000', '#7f1d1d', '#ef4444'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 22, colors: ['#ef4444', '#7c3aed', '#ffffff'] } },
];

// ============================================================================
// ÍNDICES E HELPERS
// ============================================================================


// ============================================================================
// ESTILOS DE NOME (30)
// ============================================================================

const FONTS: FontItem[] = [
  { id: 'font-blocos', kind: 'font', name: 'Bloco Pixel', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'blocos', effect: 'block' },
  { id: 'font-arcade', kind: 'font', name: 'Arcade 8-bit', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'arcade', effect: 'block' },
  { id: 'font-orbital', kind: 'font', name: 'Orbital', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'orbit', effect: 'glow' },
  { id: 'font-cursiva', kind: 'font', name: 'Cursiva', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    font: 'cursiva' },
  { id: 'font-imperial', kind: 'font', name: 'Imperial', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    font: 'imperial', effect: 'chrome' },
  { id: 'font-terror', kind: 'font', name: 'Terror', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'terror', effect: 'drip' },
  { id: 'font-rua', kind: 'font', name: 'Rua', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'rua', effect: 'street' },
  { id: 'font-neon', kind: 'font', name: 'Neon Retrô', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'neon', effect: 'neon' },
  { id: 'font-gibi', kind: 'font', name: 'Gibi', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    font: 'gibi', effect: 'outline' },
  { id: 'font-glitch', kind: 'font', name: 'Glitch', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'glitch' },
  { id: 'font-gotica', kind: 'font', name: 'Gótica', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'gotica' },
  { id: 'font-manuscrito', kind: 'font', name: 'Manuscrito', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    font: 'manuscrito' },
  // ---- Novos (dez/2026) ----
  { id: 'font-holografico', kind: 'font', name: 'Holográfico', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    font: 'holo', effect: 'holo' },
  { id: 'font-glitch-rgb', kind: 'font', name: 'Glitch RGB', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'crt', effect: 'rgbsplit' },
  { id: 'font-neon-piscando', kind: 'font', name: 'Néon Piscando', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'tubo', effect: 'flicker' },
  { id: 'font-caligrafia-dourada', kind: 'font', name: 'Caligrafia Dourada', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    font: 'caligrafia', effect: 'gilded' },
  { id: 'font-pixel-crt', kind: 'font', name: 'Pixel CRT', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'pixcrt', effect: 'crt' },
  { id: 'font-fogo-vivo', kind: 'font', name: 'Fogo Vivo', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    font: 'brasa', effect: 'fire' },
  { id: 'font-gelo', kind: 'font', name: 'Gelo', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'gelo', effect: 'ice' },
  { id: 'font-maquina-escrever', kind: 'font', name: 'Máquina de Escrever', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'datilo', effect: 'caret' },
  { id: 'font-aquarela', kind: 'font', name: 'Aquarela', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'aquarela', effect: 'watercolor' },
  { id: 'font-graffiti', kind: 'font', name: 'Graffiti', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'spray', effect: 'spray' },
  // ---- Novos (dez/2026, 2ª leva) ----
  { id: 'font-editorial', kind: 'font', name: 'Editorial', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'editorial' },
  { id: 'font-geometrica', kind: 'font', name: 'Geométrica', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    font: 'geo' },
  { id: 'font-art-deco', kind: 'font', name: 'Art Déco', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    font: 'deco', effect: 'deco' },
  { id: 'font-giz', kind: 'font', name: 'Giz de Lousa', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'giz', effect: 'chalk' },
  { id: 'font-chiclete', kind: 'font', name: 'Chiclete', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'bolha', effect: 'bubble' },
  { id: 'font-estencil', kind: 'font', name: 'Estêncil', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    font: 'estencil', effect: 'stencil' },
  { id: 'font-vaporwave', kind: 'font', name: 'Vaporwave', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'vapor', effect: 'vapor' },
  { id: 'font-letreiro', kind: 'font', name: 'Letreiro de Cinema', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    font: 'letreiro', effect: 'marquee' },
];

// ============================================================================
// TEMAS DE APP (16) — cores em components/nitro/themes.css
// ============================================================================

const THEMES: ThemeItem[] = [
  { id: 'theme-kwai', kind: 'theme', name: 'Laranja Elétrico', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'dark', swatch: ['#ff7a1a', '#ee0979', '#1a0b07'] },
  { id: 'theme-infernal', kind: 'theme', name: 'Infernal', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    mode: 'dark', swatch: ['#ef4444', '#7f1d1d', '#140303'] },
  { id: 'theme-blocos', kind: 'theme', name: 'Mundo de Blocos', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'dark', swatch: ['#5fbf3a', '#6b4423', '#2a1c0f'] },
  { id: 'theme-cafe', kind: 'theme', name: 'Café Expresso', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'dark', swatch: ['#c8915b', '#4a2f1f', '#1c120c'] },
  { id: 'theme-latte', kind: 'theme', name: 'Café com Leite', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'light', swatch: ['#a0673d', '#e9d5c1', '#fbf6f0'] },
  { id: 'theme-espacial', kind: 'theme', name: 'Espacial', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    mode: 'dark', swatch: ['#8b5cf6', '#1e1b4b', '#050816'] },
  { id: 'theme-soft-blue', kind: 'theme', name: 'Soft Blue Clean', collection: 'temas', rarity: 'comum', requirement: NITRO,
    mode: 'light', swatch: ['#3b82f6', '#dbeafe', '#f8fbff'] },
  { id: 'theme-algodao', kind: 'theme', name: 'Algodão Doce', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'light', swatch: ['#ec4899', '#fde2e4', '#fff1e6'] },
  { id: 'theme-menta', kind: 'theme', name: 'Menta Gelada', collection: 'temas', rarity: 'comum', requirement: NITRO,
    mode: 'light', swatch: ['#14b8a6', '#ccfbf1', '#eef6ff'] },
  { id: 'theme-lavanda', kind: 'theme', name: 'Lavanda', collection: 'temas', rarity: 'comum', requirement: NITRO,
    mode: 'light', swatch: ['#8b5cf6', '#ede9fe', '#f8f7ff'] },
  { id: 'theme-aurora', kind: 'theme', name: 'Aurora Boreal', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'dark', swatch: ['#2dd4bf', '#7c3aed', '#04111f'] },
  { id: 'theme-synthwave', kind: 'theme', name: 'Synthwave', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'dark', swatch: ['#f472b6', '#22d3ee', '#12001f'] },
  { id: 'theme-crepusculo', kind: 'theme', name: 'Crepúsculo', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'dark', swatch: ['#fb923c', '#9333ea', '#1a0b24'] },
  { id: 'theme-floresta', kind: 'theme', name: 'Floresta Noturna', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'dark', swatch: ['#4ade80', '#14532d', '#06140d'] },
  { id: 'theme-oceano', kind: 'theme', name: 'Mar Profundo', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'dark', swatch: ['#38bdf8', '#03346e', '#021526'] },
  { id: 'theme-terminal', kind: 'theme', name: 'Terminal', collection: 'temas', rarity: 'comum', requirement: NITRO,
    mode: 'dark', swatch: ['#22c55e', '#052e16', '#000000'] },
  // ---- Novos (dez/2026) ----
  { id: 'theme-sepia', kind: 'theme', name: 'Sépia Analógico', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'light', swatch: ['#8b5a2b', '#e6d2ac', '#f3e6cc'] },
  { id: 'theme-matcha', kind: 'theme', name: 'Matcha', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'light', swatch: ['#5b8a2e', '#e7ecd2', '#f6f5e8'] },
  { id: 'theme-vaporwave', kind: 'theme', name: 'Vaporwave', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'light', swatch: ['#d946ef', '#c4f1f9', '#fbe7ff'] },
  { id: 'theme-noir', kind: 'theme', name: 'Noir', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'dark', swatch: ['#e11d48', '#1c1c1c', '#050505'] },
  { id: 'theme-rio', kind: 'theme', name: 'Pôr do Sol no Rio', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    mode: 'dark', swatch: ['#fb923c', '#9d2b6a', '#1f0b1c'] },
  { id: 'theme-kraft', kind: 'theme', name: 'Papel Kraft', collection: 'temas', rarity: 'comum', requirement: NITRO,
    mode: 'light', swatch: ['#b91c1c', '#bf9a68', '#cfae7f'] },
  { id: 'theme-neon-tokyo', kind: 'theme', name: 'Neon Tokyo', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    mode: 'dark', swatch: ['#ff2e88', '#22d3ee', '#0b0820'] },
  { id: 'theme-vidro', kind: 'theme', name: 'Vidro', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    mode: 'light', swatch: ['#007aff', '#ff9ec7', '#eaf2ff'] },
  { id: 'theme-vidro-noite', kind: 'theme', name: 'Vidro Noturno', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    mode: 'dark', swatch: ['#0a84ff', '#bf5af2', '#0b1030'] },
  { id: 'theme-alto-contraste', kind: 'theme', name: 'Alto Contraste', collection: 'temas', rarity: 'comum', requirement: NITRO,
    mode: 'dark', swatch: ['#ffd60a', '#ffffff', '#000000'] },
  { id: 'theme-cerrado', kind: 'theme', name: 'Cerrado', collection: 'temas', rarity: 'épica', requirement: NITRO,
    mode: 'dark', swatch: ['#e8892f', '#a3432a', '#3a160a'] },
  { id: 'theme-dracula-soft', kind: 'theme', name: 'Dracula Soft', collection: 'temas', rarity: 'rara', requirement: NITRO,
    mode: 'dark', swatch: ['#bd93f9', '#ff79c6', '#282a36'] },
];

// ============================================================================
// SAZONAIS — janelas anuais (fuso de Brasília). Regra igual em public.nitro_item_season().
// ============================================================================

const S_NATAL: NitroSeason = { from: '12-01', to: '01-06', label: 'Natal' };
const S_REVEILLON: NitroSeason = { from: '12-26', to: '01-10', label: 'Réveillon' };
const S_CARNAVAL: NitroSeason = { from: '02-01', to: '03-10', label: 'Carnaval' };
const S_JUNINA: NitroSeason = { from: '06-01', to: '07-31', label: 'Festa Junina' };
const S_HALLOWEEN: NitroSeason = { from: '10-15', to: '11-05', label: 'Halloween' };
const S_NAMORADOS: NitroSeason = { from: '06-01', to: '06-20', label: 'Dia dos Namorados' };

export const SEASONAL: Record<string, NitroSeason> = {
  'frame-xmas-wreath': S_NATAL,
  'frame-santa-hat': S_NATAL,
  'intro-gift-unwrap': S_NATAL,
  'tag-honorary-santa': S_NATAL,
  'frame-reveillon': S_REVEILLON,
  'intro-reveillon': S_REVEILLON,
  'frame-carnaval': S_CARNAVAL,
  'intro-carnaval': S_CARNAVAL,
  'frame-arraia': S_JUNINA,
  'intro-arraia': S_JUNINA,
  'frame-halloween': S_HALLOWEEN,
  'intro-halloween': S_HALLOWEEN,
  'frame-cupido': S_NAMORADOS,
  'banner-neve': S_NATAL,
  'banner-reveillon': S_REVEILLON,
  'banner-saojoao': S_JUNINA,
  'banner-halloween': S_HALLOWEEN,
};

// ============================================================================
// CONQUISTAS — itens que não se compram
// ============================================================================

const ACHIEVEMENT_TAGS: TagItem[] = [
  { id: 'tag-centenario', kind: 'tag', name: 'Centenário', label: 'Centenário', collection: 'conquistas', category: 'Conquista', rarity: 'rara',
    requirement: { type: 'achievement', key: 'posts-100' },
    icon: 'star', bg: 'linear-gradient(90deg,#1e3a8a,#2563eb)', fg: '#dbeafe', border: '#93c5fd' },
  { id: 'tag-coracao-cheio', kind: 'tag', name: 'Coração Cheio', label: 'Coração Cheio', collection: 'conquistas', category: 'Conquista', rarity: 'épica',
    requirement: { type: 'achievement', key: 'likes-500' },
    icon: 'sparkles', bg: 'linear-gradient(90deg,#9f1239,#f43f5e)', fg: '#ffe4e6', border: '#fda4af' },
  { id: 'tag-voz-da-galera', kind: 'tag', name: 'Voz da Galera', label: 'Voz da Galera', collection: 'conquistas', category: 'Conquista', rarity: 'épica',
    requirement: { type: 'achievement', key: 'followers-100' },
    icon: 'zap', bg: 'linear-gradient(90deg,#4c1d95,#7c3aed)', fg: '#ede9fe', border: '#c4b5fd' },
  { id: 'tag-veterano', kind: 'tag', name: 'Veterano', label: 'Veterano', collection: 'conquistas', category: 'Conquista', rarity: 'lendária',
    requirement: { type: 'achievement', key: 'veteran-1y' },
    icon: 'crown', bg: 'linear-gradient(90deg,#713f12,#a16207,#713f12)', fg: '#fef3c7', border: '#fbbf24', shimmer: true },
];

const ACHIEVEMENT_FRAMES: FrameItem[] = [
  { id: 'frame-louros-veterano', kind: 'frame', name: 'Louros do Veterano', collection: 'conquistas', rarity: 'lendária',
    requirement: { type: 'achievement', key: 'veteran-1y' }, fx: 'goldflare',
    ring: { colors: ['#78350f', '#b45309', '#fcd34d', '#b45309', '#78350f'], anim: 'shimmer', width: 0.06 },
    glow: 'rgba(245,158,11,0.35)', ornament: 'laurel' },
];

// ============================================================================
// BANNERS — luz do Blender (banner.py) e cenas desenhadas (banner_scenes.py)
// ============================================================================

const BANNERS: BannerItem[] = [
  { id: 'banner-aurora', kind: 'banner', name: 'Aurora Boreal', collection: 'celestial', rarity: 'lendária', requirement: NITRO, video: 'aurora',
    colors: ['#022c22', '#0f766e', '#4c1d95'] },
  { id: 'banner-nebula', kind: 'banner', name: 'Berçário de Estrelas', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, video: 'nebula',
    colors: ['#0b0820', '#4c1d95', '#be185d'] },
  { id: 'banner-brasas', kind: 'banner', name: 'Mar de Brasas', collection: 'infernal', rarity: 'épica', requirement: NITRO, video: 'embers',
    colors: ['#1c0a05', '#7c2d12', '#f97316'] },
  { id: 'banner-abismo', kind: 'banner', name: 'Luz no Abismo', collection: 'oceano', rarity: 'épica', requirement: NITRO, video: 'abyss',
    colors: ['#020617', '#0c4a6e', '#22d3ee'] },
  { id: 'banner-plasma', kind: 'banner', name: 'Tempestade de Plasma', collection: 'cyber', rarity: 'épica', requirement: NITRO, video: 'plasma',
    colors: ['#0b0820', '#6d28d9', '#22d3ee'] },
  // ---- cenas (scripts/nitro-blender/banner_scenes.py) ----
  { id: 'banner-ipe', kind: 'banner', name: 'Ipê em Flor', collection: 'brasil', rarity: 'lendária', requirement: NITRO, video: 'ipe',
    colors: ['#1b1f4a', '#d66e6e', '#f5be1e'] },
  { id: 'banner-cerrado', kind: 'banner', name: 'Cerrado Dourado', collection: 'brasil', rarity: 'épica', requirement: NITRO, video: 'cerrado',
    colors: ['#22184a', '#e26e46', '#ffd27a'] },
  { id: 'banner-encontro', kind: 'banner', name: 'Encontro das Águas', collection: 'brasil', rarity: 'épica', requirement: NITRO, video: 'encontro',
    colors: ['#0e0906', '#3c2414', '#b48050'] },
  { id: 'banner-lencois', kind: 'banner', name: 'Lençóis ao Luar', collection: 'brasil', rarity: 'épica', requirement: NITRO, video: 'lencois',
    colors: ['#060a1e', '#28385f', '#c8d2ec'] },
  { id: 'banner-vagalumes', kind: 'banner', name: 'Floresta de Vaga-lumes', collection: 'selva', rarity: 'épica', requirement: NITRO, video: 'vagalumes',
    colors: ['#040c12', '#0c1e1e', '#c8ff5a'] },
  { id: 'banner-biolum', kind: 'banner', name: 'Mar Bioluminescente', collection: 'oceano', rarity: 'lendária', requirement: NITRO, video: 'biolum',
    colors: ['#02080e', '#0a3c5a', '#5af0ff'] },
  { id: 'banner-biblioteca', kind: 'banner', name: 'Biblioteca Flutuante', collection: 'letras', rarity: 'épica', requirement: NITRO, video: 'biblioteca',
    colors: ['#100906', '#3c2414', '#f0dcb4'] },
  { id: 'banner-cristal', kind: 'banner', name: 'Jardim de Cristal', collection: 'princess', rarity: 'épica', requirement: NITRO, video: 'cristal',
    colors: ['#06041a', '#3c2878', '#8cdcff'] },
  { id: 'banner-galaxia', kind: 'banner', name: 'Galáxia Espiral', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, video: 'galaxia',
    colors: ['#020310', '#1e2a6e', '#ffe6c8'] },
  { id: 'banner-horizonte', kind: 'banner', name: 'Horizonte de Eventos', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, video: 'horizonte',
    colors: ['#020206', '#78200a', '#ffd296'] },
  { id: 'banner-neon', kind: 'banner', name: 'Chuva de Neon', collection: 'cyber', rarity: 'épica', requirement: NITRO, video: 'neon',
    colors: ['#0a0614', '#c81e8c', '#28dcff'] },
  { id: 'banner-synthwave', kind: 'banner', name: 'Grade Synthwave', collection: 'cyber', rarity: 'épica', requirement: NITRO, video: 'synthwave',
    colors: ['#0a041e', '#ff46a0', '#ffe46e'] },
  { id: 'banner-reveillon', kind: 'banner', name: 'Céu de Réveillon', collection: 'datas', rarity: 'lendária', requirement: NITRO, video: 'reveillon',
    colors: ['#04040e', '#1a1c46', '#ffdc78'] },
  { id: 'banner-saojoao', kind: 'banner', name: 'Noite de São João', collection: 'datas', rarity: 'épica', requirement: NITRO, video: 'saojoao',
    colors: ['#08081e', '#3c1c3c', '#ff8c28'] },
  { id: 'banner-halloween', kind: 'banner', name: 'Névoa de Halloween', collection: 'datas', rarity: 'épica', requirement: NITRO, video: 'halloween',
    colors: ['#0a0416', '#3c1446', '#ffbe78'] },
  { id: 'banner-neve', kind: 'banner', name: 'Neve de Dezembro', collection: 'natal', rarity: 'épica', requirement: NITRO, video: 'neve',
    colors: ['#080e24', '#283c70', '#dce6fa'] },
  // ---- conquistas ----
  { id: 'banner-constelacao', kind: 'banner', name: 'Constelação Pessoal', collection: 'conquistas', rarity: 'épica',
    requirement: { type: 'achievement', key: 'followers-100' }, video: 'constelacao',
    colors: ['#03061a', '#3a3c82', '#dce6ff'] },
  { id: 'banner-arquivo', kind: 'banner', name: 'Arquivo Infinito', collection: 'conquistas', rarity: 'rara',
    requirement: { type: 'achievement', key: 'posts-100' }, video: 'arquivo',
    colors: ['#120c0a', '#46281a', '#ffc878'] },
];

export const NITRO_ITEMS: NitroItem[] = [
  ...TITLES, ...TAGS, ...ACHIEVEMENT_TAGS, ...FRAMES, ...ACHIEVEMENT_FRAMES, ...INTROS, ...FONTS, ...THEMES, ...BANNERS,
].map((i) => (SEASONAL[i.id] ? { ...i, season: SEASONAL[i.id] } : i));

const BY_ID = new Map<string, NitroItem>(NITRO_ITEMS.map((i) => [i.id, i]));

export function getNitroItem<K extends NitroKind>(
  id: string | null | undefined,
  kind: K
): Extract<NitroItem, { kind: K }> | null {
  if (!id) return null;
  const item = BY_ID.get(id);
  return item && item.kind === kind ? (item as Extract<NitroItem, { kind: K }>) : null;
}

export function getCollection(id: NitroCollectionId): NitroCollection {
  return NITRO_COLLECTIONS.find((c) => c.id === id) || NITRO_COLLECTIONS[0];
}

export function describeRequirement(req: NitroRequirement): string {
  if (req.type === 'nitro') return 'Insight Nitro';
  if (req.type === 'level') return req.min === 0 ? 'Todos os membros' : `Exclusivo do Nível ${req.min}`;
  if (req.type === 'achievement') return `Conquista: ${ACHIEVEMENTS[req.key].goal.toLowerCase()}`;
  return req.label;
}

export const KIND_LABELS: Record<NitroKind, { singular: string; plural: string }> = {
  frame: { singular: 'Moldura', plural: 'Molduras' },
  title: { singular: 'Título', plural: 'Títulos' },
  tag: { singular: 'Tag', plural: 'Tags' },
  intro: { singular: 'Abertura', plural: 'Aberturas' },
  font: { singular: 'Estilo de nome', plural: 'Estilos de nome' },
  theme: { singular: 'Tema do app', plural: 'Temas' },
  banner: { singular: 'Banner animado', plural: 'Banners' },
};

/** Snapshot salvo em profiles.cosmetics. */
export interface NitroCosmetics {
  v?: 1;
  title?: string | null;
  tag?: string | null;
  frame?: string | null;
  intro?: string | null;
  /** Estilo de nome (fonte). */
  font?: string | null;
  /** Tema de aplicativo (só quem usa vê). */
  theme?: string | null;
  frameEnabled?: boolean;
  frameAnimated?: boolean;
  introEnabled?: boolean;
  levelAnimation?: boolean;
  /** Rainbow na logo e nos asteriscos de carregamento (benefício Nitro). */
  rainbow?: boolean;
  /** Banner animado do perfil (no lugar da capa). */
  banner?: string | null;
  /** Favoritos por espaço, usados na rotação diária. */
  favorites?: Partial<Record<NitroSlot, string[]>>;
  /** Rotação: a cada dia (meia-noite de Brasília) equipa o próximo favorito de cada espaço. */
  rotate?: boolean;
  updatedAt?: string;
}


// ============================================================================
// PACOTES — um cosmético de cada tipo, equipados de uma vez
// ============================================================================

export interface NitroBundle {
  id: string;
  name: string;
  tagline: string;
  /** destaque: o Super Pacote de quem libera o Nitro */
  featured?: boolean;
  items: { frame: string; title: string; tag: string; intro: string; font: string; theme: string };
}

export const NITRO_BUNDLES: NitroBundle[] = [
  {
    id: 'bundle-super',
    name: 'Super Pacote Nitro',
    tagline: 'Quem libera o Nitro já começa com um de cada — com título e tag exclusivos.',
    featured: true,
    items: {
      frame: 'frame-aura-lendaria',
      title: 'title-super-nitro',
      tag: 'tag-super-nitro',
      intro: 'intro-transformacao',
      font: 'font-orbital',
      theme: 'theme-espacial',
    },
  },
  {
    id: 'bundle-festa',
    name: 'Pacote Festa',
    tagline: 'Fogos, neon e o refrão final.',
    items: {
      frame: 'frame-reveillon',
      title: 'title-rainbow-prism',
      tag: 'tag-encore',
      intro: 'intro-reveillon',
      font: 'font-neon',
      theme: 'theme-synthwave',
    },
  },
  {
    id: 'bundle-fofura',
    name: 'Pacote Fofura',
    tagline: 'Capivara, tons pastel e letra de caderno.',
    items: {
      frame: 'frame-capivara',
      title: 'title-sakura',
      tag: 'tag-stan',
      intro: 'intro-fairy-tale',
      font: 'font-manuscrito',
      theme: 'theme-algodao',
    },
  },
];
