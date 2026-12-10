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
  description: string;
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
    description: 'Exclusivo do Super Pacote: azul, lilás, rosa e ouro fluindo com brilho.',
    colors: ['#7dd3fc', '#c084fc', '#f472b6', '#fbbf24', '#7dd3fc'], anim: 'flow', fallback: '#c084fc', glow: 'rgba(192,132,252,0.5)' },
  { id: 'title-gold-brushed', kind: 'title', name: 'Ouro Escovado', collection: 'imperial', rarity: 'rara', requirement: NITRO,
    description: 'Ouro em quatro tons com uma faixa de brilho atravessando o nome.',
    colors: ['#a16207', '#facc15', '#fef08a', '#ca8a04'], anim: 'shine', fallback: '#d4a72c' },
  { id: 'title-celestial-aurora', kind: 'title', name: 'Celestial Aurora', collection: 'celestial', rarity: 'épica', requirement: NITRO,
    description: 'Verde-água ao violeta, ondulando como uma aurora.',
    colors: ['#5eead4', '#38bdf8', '#a78bfa', '#5eead4'], anim: 'flow', fallback: '#5eead4', glow: 'rgba(94,234,212,0.45)' },
  { id: 'title-rainbow-prism', kind: 'title', name: 'Rainbow Prismático', collection: 'cosmico', rarity: 'lendária', requirement: NITRO,
    description: 'O espectro completo deslizando em loop.',
    colors: ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444'], anim: 'flow', fallback: '#a78bfa' },
  { id: 'title-infernal-embers', kind: 'title', name: 'Brasas Infernais', collection: 'infernal', rarity: 'épica', requirement: NITRO,
    description: 'Laranja e vermelho cintilando como brasa viva.',
    colors: ['#fde047', '#f97316', '#dc2626', '#f97316'], anim: 'flicker', fallback: '#f97316', glow: 'rgba(249,115,22,0.55)' },
  { id: 'title-christmas-frost', kind: 'title', name: 'Gelo Natalino', collection: 'natal', rarity: 'rara', requirement: NITRO,
    description: 'Azul-gelo com cristais brilhando.',
    colors: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#e0f2fe'], anim: 'shine', fallback: '#7dd3fc', glow: 'rgba(186,230,253,0.6)', icon: 'snow' },
  { id: 'title-imperial-crown', kind: 'title', name: 'Coroa Imperial', collection: 'imperial', rarity: 'lendária', requirement: NITRO,
    description: 'Ouro sobre púrpura, coroado.',
    colors: ['#facc15', '#c084fc', '#facc15'], anim: 'shine', fallback: '#d4a72c', icon: 'crown' },
  { id: 'title-sakura', kind: 'title', name: 'Sakura Anime', collection: 'anime', rarity: 'rara', requirement: NITRO,
    description: 'Rosa e branco com uma pétala que cai sobre o nome.',
    colors: ['#f9a8d4', '#fdf2f8', '#f472b6', '#f9a8d4'], anim: 'flow', fallback: '#f9a8d4', icon: 'petal' },
  { id: 'title-royal-princess', kind: 'title', name: 'Real Princess', collection: 'princess', rarity: 'rara', requirement: NITRO,
    description: 'Rosé perolado com faíscas nas pontas.',
    colors: ['#f472b6', '#fbcfe8', '#c4b5fd', '#f472b6'], anim: 'shine', fallback: '#f472b6', icon: 'sparkle' },
  { id: 'title-cyber-chrome', kind: 'title', name: 'Cromo Cyberpunk', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    description: 'Cromo metálico com glitch RGB ocasional.',
    colors: ['#e2e8f0', '#64748b', '#f8fafc', '#94a3b8'], anim: 'glitch', fallback: '#94a3b8' },
  { id: 'title-cosmic-neon', kind: 'title', name: 'Néon Cósmico', collection: 'cosmico', rarity: 'épica', requirement: NITRO,
    description: 'Magenta e ciano respirando em néon.',
    colors: ['#e879f9', '#22d3ee', '#e879f9'], anim: 'pulse', fallback: '#e879f9', glow: 'rgba(232,121,249,0.7)' },
  // ---- Novos (dez/2026) ----
  { id: 'title-vidro-liquido', kind: 'title', name: 'Vidro Líquido', collection: 'cyber', rarity: 'lendária', requirement: NITRO,
    description: 'Azul de sistema, rosa e lilás passando por baixo do nome como luz atravessando vidro. Combina com os temas Vidro.',
    colors: ['#0a84ff', '#64d2ff', '#ff9ec7', '#bf5af2', '#0a84ff'], anim: 'flow', fallback: '#0a84ff', glow: 'rgba(10,132,255,0.45)' },
  { id: 'title-por-do-sol', kind: 'title', name: 'Pôr do Sol', collection: 'brasil', rarity: 'épica', requirement: NITRO,
    description: 'Laranja de fim de tarde virando rosa e depois roxo, como o céu do Arpoador às seis da tarde.',
    colors: ['#fb923c', '#f472b6', '#a855f7', '#fb923c'], anim: 'flow', fallback: '#f472b6', glow: 'rgba(244,114,182,0.45)' },
  { id: 'title-esmeralda', kind: 'title', name: 'Esmeralda Lapidada', collection: 'imperial', rarity: 'épica', requirement: NITRO,
    description: 'Verde profundo de pedra lapidada, com um reflexo que corre pelas facetas.',
    colors: ['#065f46', '#10b981', '#a7f3d0', '#059669'], anim: 'shine', fallback: '#10b981', icon: 'sparkle' },
  { id: 'title-mare-alta', kind: 'title', name: 'Maré Alta', collection: 'oceano', rarity: 'rara', requirement: NITRO,
    description: 'Turquesa raso indo para o azul fundo e voltando, no ritmo da maré.',
    colors: ['#2dd4bf', '#0ea5e9', '#1e3a8a', '#2dd4bf'], anim: 'flow', fallback: '#0ea5e9' },
  { id: 'title-prata-lunar', kind: 'title', name: 'Prata Lunar', collection: 'celestial', rarity: 'rara', requirement: NITRO,
    description: 'Prata fria de lua cheia com um brilho que atravessa devagar e uma estrelinha na ponta.',
    colors: ['#94a3b8', '#e2e8f0', '#ffffff', '#cbd5e1'], anim: 'shine', fallback: '#cbd5e1', glow: 'rgba(226,232,240,0.5)', icon: 'sparkle' },
  { id: 'title-vaporwave', kind: 'title', name: 'Vaporwave', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    description: 'Rosa chiclete e ciano de fita VHS, com uma falha de sinal de vez em quando.',
    colors: ['#ff71ce', '#01cdfe', '#b967ff', '#ff71ce'], anim: 'glitch', fallback: '#ff71ce' },
  { id: 'title-coracao-batendo', kind: 'title', name: 'Coração Batendo', collection: 'princess', rarity: 'rara', requirement: NITRO,
    description: 'Vermelho-cereja que pulsa devagar, como batimento.',
    colors: ['#e11d48', '#fb7185', '#e11d48'], anim: 'pulse', fallback: '#e11d48', glow: 'rgba(225,29,72,0.6)' },
  { id: 'title-ipe-amarelo', kind: 'title', name: 'Ipê Amarelo', collection: 'brasil', rarity: 'rara', requirement: NITRO,
    description: 'Amarelo de ipê florido em agosto, com pétalas caindo sobre o nome.',
    colors: ['#facc15', '#fde68a', '#eab308', '#facc15'], anim: 'shine', fallback: '#eab308', icon: 'petal' },
];

// ============================================================================
// TAGS ESPECIAIS (10)
// ============================================================================

const TAGS: TagItem[] = [
  // ---- Patentes: uma tag por nível (exclusivas do nível; o Nitro não libera)
  { id: 'tag-tier-1', kind: 'tag', name: 'Recruta', label: 'Recruta', collection: 'patentes', category: 'Nível 1', rarity: 'comum', requirement: { type: 'level', min: 1 },
    description: 'A divisa de uma faixa só, primeira insígnia de quem acaba de se alistar. Cobre recém-saído da forja, ainda soltando faísca: todo grande escritor começou com a primeira página.', icon: 'sparkles', bg: 'linear-gradient(90deg,#7c3f16,#b86b35)', fg: '#ffedd5', border: '#dc8b52' },
  { id: 'tag-tier-2', kind: 'tag', name: 'Escudeiro', label: 'Escudeiro', collection: 'patentes', category: 'Nível 2', rarity: 'rara', requirement: { type: 'level', min: 2 },
    description: 'Na Idade Média, o escudeiro carregava o escudo e as armas do cavaleiro enquanto aprendia o ofício, por volta dos 14 anos. Aço polido com faixa azul: o aprendizado já virou proteção.', icon: 'gem', bg: 'linear-gradient(90deg,#334155,#64748b,#0284c7)', fg: '#f1f5f9', border: '#cbd5e1' },
  { id: 'tag-tier-3', kind: 'tag', name: 'Cavaleiro', label: 'Cavaleiro', collection: 'patentes', category: 'Nível 3', rarity: 'rara', requirement: { type: 'level', min: 3 },
    description: 'O elmo fechado com fenda para os olhos virou símbolo dos cavaleiros a partir do século XIII. Ouro escovado e pluma vermelha para quem já tem estandarte próprio no Insight.', icon: 'star', bg: 'linear-gradient(90deg,#854d0e,#ca8a04,#facc15)', fg: '#1c1917', border: '#fef08a' },
  { id: 'tag-tier-4', kind: 'tag', name: 'Imperador', label: 'Imperador', collection: 'patentes', category: 'Nível 4', rarity: 'épica', requirement: { type: 'level', min: 4 },
    description: 'Coroa de ouro com safira no centro, a pedra que reis medievais usavam como amuleto de sabedoria e boa sorte. Reservada a quem chegou ao Nível 4.', icon: 'crown', bg: 'linear-gradient(90deg,#0c4a6e,#0284c7,#38bdf8)', fg: '#f0f9ff', border: '#7dd3fc', shimmer: true },
  { id: 'tag-tier-5', kind: 'tag', name: 'Grão-Mestre', label: 'Grão-Mestre', collection: 'patentes', category: 'Nível 5', rarity: 'lendária', requirement: { type: 'level', min: 5 },
    description: 'Grande Mestre é o título mais alto do xadrez, concedido pela FIDE desde 1950. Aqui o rei do tabuleiro ganha o espectro prismático do Nível 5: não há patente acima.', icon: 'orbit', bg: 'linear-gradient(90deg,#4285F4,#34A853,#FBBC05,#EA4335)', fg: '#ffffff', border: 'rgba(255,255,255,0.45)', shimmer: true },
  { id: 'tag-nitro-founder', kind: 'tag', name: 'Fundador Nitro', label: 'Fundador Nitro', collection: 'cosmico', rarity: 'lendária',
    requirement: { type: 'event', label: 'Beta fechada' }, description: 'Medalha de quem testou o Nitro na beta fechada, antes do lançamento oficial, e ajudou a decidir o que ficava. Não volta à loja: só quem estava lá tem.',
    icon: 'zap', bg: 'linear-gradient(90deg,#6d28d9,#db2777,#f59e0b)', fg: '#ffffff', border: 'rgba(255,255,255,0.25)', shimmer: true },
  { id: 'tag-honorary-santa', kind: 'tag', name: 'Noel Honorário', label: 'Noel Honorário', collection: 'natal', rarity: 'rara', requirement: NITRO,
    description: 'O bom velhinho nasceu de São Nicolau de Mira, bispo do século IV famoso por dar presentes em segredo. O gorro vermelho de pompom branco foi popularizado pelas ilustrações de Thomas Nast a partir de 1863.', icon: 'gift', bg: '#991b1b', fg: '#fef2f2', border: '#16a34a' },
  { id: 'tag-frost-guardian', kind: 'tag', name: 'Guardião do Gelo', label: 'Guardião do Gelo', collection: 'natal', rarity: 'comum', requirement: NITRO,
    description: 'Todo floco de neve tem seis braços porque a água congela em rede hexagonal, e Wilson Bentley provou em 1885, fotografando mais de 5 mil, que não existem dois iguais. Escudo de gelo para quem guarda o inverno.', icon: 'snowflake', bg: 'rgba(125,211,252,0.15)', fg: '#7dd3fc', border: 'rgba(125,211,252,0.5)' },
  { id: 'tag-infernal-pact', kind: 'tag', name: 'Pacto Infernal', label: 'Pacto Infernal', collection: 'infernal', rarity: 'épica', requirement: NITRO,
    description: 'O contrato selado com o diabo atravessa a literatura do Fausto de Goethe (1808) à lenda do bluesman Robert Johnson, que teria trocado a alma por talento numa encruzilhada do Mississippi. Assine por sua conta e risco.', icon: 'flame', bg: '#1c1917', fg: '#fb923c', border: '#9a3412', shimmer: true },
  { id: 'tag-royal-blood', kind: 'tag', name: 'Sangue Real', label: 'Sangue Real', collection: 'imperial', rarity: 'rara', requirement: NITRO,
    description: '"Sangue azul" vem do espanhol sangre azul: os nobres de Castela, que não trabalhavam ao sol, tinham a pele tão clara que as veias apareciam azuladas. Uma gota azul com coroa, para quem nasceu para o trono.', icon: 'crown', bg: '#3b0764', fg: '#fde68a', border: '#d4a72c' },
  { id: 'tag-star-born', kind: 'tag', name: 'Filho das Estrelas', label: 'Filho das Estrelas', collection: 'celestial', rarity: 'rara', requirement: NITRO,
    description: '"Somos feitos de poeira de estrelas", disse Carl Sagan em Cosmos (1980): o carbono, o ferro e o oxigênio do nosso corpo foram forjados dentro de estrelas que explodiram. Literalmente filho delas.', icon: 'star', bg: '#0c1445', fg: '#fef9c3', border: 'rgba(254,249,195,0.4)', shimmer: true },
  { id: 'tag-senpai', kind: 'tag', name: 'Senpai', label: 'Senpai 先輩', collection: 'anime', rarity: 'comum', requirement: NITRO,
    description: 'Em japonês, senpai (先輩) é o veterano da escola ou do trabalho. O "notice me, senpai" virou meme no Tumblr por volta de 2012, com personagens de anime implorando para serem notados. Esta tag garante: você foi.', icon: 'sparkles', bg: '#ffffff', fg: '#111827', border: '#111827' },
  { id: 'tag-highness', kind: 'tag', name: 'Alteza', label: 'Alteza', collection: 'princess', rarity: 'rara', requirement: NITRO,
    description: '"Alteza" é o tratamento de príncipes e princesas desde a Idade Média, e a tiara entrou na moda das cortes europeias no começo do século XIX. Brilho de realeza, sem precisar de reino.', icon: 'gem', bg: 'linear-gradient(90deg,#fbcfe8,#e9d5ff)', fg: '#831843', border: '#f9a8d4' },
  { id: 'tag-netrunner', kind: 'tag', name: 'Netrunner', label: 'NETRUNNER', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    description: 'Netrunner é o hacker que pluga o cérebro na rede no RPG Cyberpunk, criado por Mike Pondsmith em 1988, herdeiro direto do Neuromancer de William Gibson (1984). Conectado, com o cabo e tudo.', icon: 'cpu', bg: '#020617', fg: '#22d3ee', border: '#22d3ee', mono: true },
  { id: 'tag-cosmic-voyager', kind: 'tag', name: 'Viajante Cósmico', label: 'Viajante Cósmico', collection: 'cosmico', rarity: 'rara', requirement: NITRO,
    description: 'A sonda Voyager 1, lançada em 1977, cruzou a heliopausa em agosto de 2012 e virou o primeiro objeto humano no espaço interestelar, levando um disco de ouro com sons da Terra. Viajante de verdade.', icon: 'orbit', bg: 'linear-gradient(90deg,#4c1d95,#be185d)', fg: '#fdf4ff', border: 'rgba(244,114,182,0.5)' },
  // ---- tags ilustradas (arte em components/nitro/tagArt.tsx)
  { id: 'tag-super-nitro', kind: 'tag', name: 'Super Nitro', label: 'Super Nitro', collection: 'pacote', category: 'Super Pacote', rarity: 'lendária', requirement: NITRO,
    description: 'Exclusiva do Super Pacote: quem liberou o Nitro.', icon: 'zap', bg: 'linear-gradient(110deg,#4338ca,#a21caf,#db2777,#f59e0b)', fg: '#ffffff', border: '#f0abfc' },
  { id: 'tag-tranquilao', kind: 'tag', name: 'Tô Tranquilão', label: 'Tô Tranquilão', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: '"Tá tranquilo, tá favorável", o funk do MC Bin Laden (2015), virou o lema de quem mantém a calma enquanto tudo pega fogo em volta. Ondas suaves, ombros soltos e nada de pânico.', icon: 'sparkles', bg: 'linear-gradient(110deg,#065f46,#0f766e,#b45309)', fg: '#ecfdf5', border: '#34d399' },
  { id: 'tag-nem-te-conto', kind: 'tag', name: 'Nem te Conto', label: 'Nem te Conto', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'A abertura oficial de toda fofoca boa: quem diz "nem te conto" vai contar tudo, com detalhes e trilha sonora. Herança das conversas de portão que hoje acontecem em áudio de 5 minutos.', icon: 'sparkles', bg: 'linear-gradient(110deg,#831843,#be185d,#7e22ce)', fg: '#fdf2f8', border: '#f472b6' },
  { id: 'tag-calabreso', kind: 'tag', name: 'Calma, Calabreso', label: 'Calma, Calabreso', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'Criado pelo humorista Toninho Tornado em vídeos de pegadinha, trocando o gênero das palavras ("calabresa" vira "calabreso"). Explodiu em fevereiro de 2024 quando Davi Brito soltou "calma, calabreso" no BBB 24.', icon: 'sparkles', bg: 'linear-gradient(110deg,#7f1d1d,#b91c1c,#0369a1)', fg: '#fff1f2', border: '#fca5a5' },
  { id: 'tag-sextou', kind: 'tag', name: 'Sextou de Verdade', label: 'Sextou de Verdade', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'A hashtag #sextou tomou as redes brasileiras nos anos 2010 e virou a saudação oficial do fim do expediente. A versão "de verdade" é para quando a sexta chega com o trabalho todo entregue.', icon: 'sparkles', bg: 'linear-gradient(110deg,#4c1d95,#be185d,#ea580c)', fg: '#fff7ed', border: '#f9a8d4' },
  { id: 'tag-bigode', kind: 'tag', name: 'Bigode Grosso', label: 'Bigode Grosso', collection: 'memes', category: 'Internet', rarity: 'épica', requirement: NITRO,
    description: 'O bigode grosso é patrimônio da resenha brasileira, do tio do churrasco aos craques de 82. Desde 2003, quando começou em Melbourne, o movimento Movember usa os bigodes de novembro para falar de saúde masculina.', icon: 'sparkles', bg: 'linear-gradient(110deg,#1c1917,#44403c,#a16207)', fg: '#fde68a', border: '#ca8a04' },
  { id: 'tag-ping', kind: 'tag', name: 'Ping 999ms', label: 'Ping 999ms', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    description: 'O ping mede quanto tempo um pacote leva para ir e voltar do servidor. Com 999 ms, você vê o tiro, o gol e a piada um segundo depois de todo mundo. Herança dos tempos de internet discada.', icon: 'sparkles', bg: 'linear-gradient(110deg,#0f172a,#1e293b,#7f1d1d)', fg: '#fecaca', border: '#f87171' },
  { id: 'tag-hp-baixo', kind: 'tag', name: 'HP Baixo', label: 'HP Baixo', collection: 'games', category: 'Games', rarity: 'comum', requirement: NITRO,
    description: 'Desde The Legend of Zelda (1986), o alarme de vida baixa apita sem parar quando sobra um coração. É o estado de quem está no último café da semana e ainda tem um prazo pela frente.', icon: 'sparkles', bg: 'linear-gradient(110deg,#1f2937,#450a0a,#1f2937)', fg: '#fecaca', border: '#ef4444' },
  { id: 'tag-critical', kind: 'tag', name: 'Critical Hit', label: 'Critical Hit', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    description: '"Foi um acerto crítico!": a mensagem dos RPGs que vem dos dados de 20 lados do Dungeons & Dragons, em que tirar 20 natural dobra o dano. Para o argumento que acertou em cheio.', icon: 'sparkles', bg: 'linear-gradient(110deg,#7c2d12,#c2410c,#a16207)', fg: '#fef9c3', border: '#facc15' },
  { id: 'tag-speedrunner', kind: 'tag', name: 'Speedrunner', label: 'Speedrunner', collection: 'games', category: 'Games', rarity: 'épica', requirement: NITRO,
    description: 'Speedrun é zerar um jogo no menor tempo possível. A cena nasceu com as gravações de Doom em 1993 e hoje lota maratonas beneficentes como a Games Done Quick, que já arrecadou dezenas de milhões de dólares.', icon: 'sparkles', bg: 'linear-gradient(110deg,#0c4a6e,#0369a1,#4338ca)', fg: '#e0f2fe', border: '#38bdf8' },
  { id: 'tag-boss-final', kind: 'tag', name: 'Boss Final', label: 'Boss Final', collection: 'games', category: 'Games', rarity: 'lendária', requirement: NITRO,
    description: 'A última luta do jogo, aquela com três barras de vida e trilha de coral. No dia a dia, é a pessoa que só aparece quando o assunto fica sério e resolve tudo em um turno.', icon: 'sparkles', bg: 'linear-gradient(110deg,#0a0a0a,#450a0a,#1c1917)', fg: '#fecaca', border: '#dc2626' },
  { id: 'tag-respawn', kind: 'tag', name: 'Respawnando', label: 'Respawnando', collection: 'games', category: 'Games', rarity: 'comum', requirement: NITRO,
    description: 'Em 1993, os mapas de deathmatch de Doom popularizaram o renascer no ponto de partida segundos depois de cair. Caiu, levantou: a tag de quem volta mais forte depois de cada tombo.', icon: 'sparkles', bg: 'linear-gradient(110deg,#052e16,#14532d,#065f46)', fg: '#dcfce7', border: '#4ade80' },
  { id: 'tag-main-vocal', kind: 'tag', name: 'Main Vocal', label: 'Main Vocal', collection: 'kpop', category: 'K-Pop', rarity: 'rara', requirement: NITRO,
    description: 'No K-Pop, cada idol tem uma posição oficial: main vocal, lead vocal, rapper, dancer, visual. O main vocal é quem segura as notas altas e o ad-lib do refrão final. Esta é a sua.', icon: 'sparkles', bg: 'linear-gradient(110deg,#3b0764,#6b21a8,#be185d)', fg: '#fae8ff', border: '#d8b4fe' },
  { id: 'tag-stan', kind: 'tag', name: 'Stan Account', label: 'Stan Account', collection: 'kpop', category: 'K-Pop', rarity: 'comum', requirement: NITRO,
    description: '"Stan", música do Eminem de 2000, conta a história de um fã obcecado. A palavra virou sinônimo de fã dedicado, ganhou força no fandom de K-Pop e entrou no dicionário Merriam-Webster em 2019.', icon: 'sparkles', bg: 'linear-gradient(110deg,#4c1d95,#7c3aed,#db2777)', fg: '#f5f3ff', border: '#c084fc' },
  { id: 'tag-pos-creditos', kind: 'tag', name: 'Cena Pós-Créditos', label: 'Cena Pós-Créditos', collection: 'telas', category: 'Cinema', rarity: 'rara', requirement: NITRO,
    description: 'A cena pós-créditos ficou famosa em "Curtindo a Vida Adoidado" (1986) e virou regra no cinema de super-herói a partir de 2008. Só quem fica até o fim vê o melhor.', icon: 'sparkles', bg: 'linear-gradient(110deg,#09090b,#27272a,#3f3f46)', fg: '#fafafa', border: '#facc15' },
  { id: 'tag-trilha', kind: 'tag', name: 'Trilha Sonora', label: 'Trilha Sonora', collection: 'musica', category: 'Música', rarity: 'comum', requirement: NITRO,
    description: 'Em 1927, "O Cantor de Jazz" sincronizou música e imagem e mudou o cinema para sempre. Desde então toda cena pede a música certa, inclusive a ida até a padaria.', icon: 'sparkles', bg: 'linear-gradient(110deg,#022c22,#065f46,#155e75)', fg: '#d1fae5', border: '#34d399' },
  { id: 'tag-encore', kind: 'tag', name: 'Encore', label: 'Encore', collection: 'musica', category: 'Música', rarity: 'épica', requirement: NITRO,
    description: '"Encore" é francês para "de novo". Em shows de língua inglesa é o grito para a banda voltar ao palco, e na França, curiosamente, a plateia grita "bis". Para quem nunca vai embora sem mais uma.', icon: 'sparkles', bg: 'linear-gradient(110deg,#1c1917,#78350f,#9a3412)', fg: '#fef3c7', border: '#fbbf24' },
  { id: 'tag-caneta-azul', kind: 'tag', name: 'Caneta Azul', label: 'Caneta Azul', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'Manoel Gomes, vigilante de Balsas (MA), cantou "Caneta Azul" em vídeo amador em 2019. O hit virou fenômeno nacional, ganhou versões de Wesley Safadão a orquestras e colocou a caneta mais comum do país no centro do Brasil.', icon: 'sparkles', bg: '#dbeafe', fg: '#1e3a8a', border: '#3b82f6' },
  { id: 'tag-bora-bill', kind: 'tag', name: 'Bora Bill', label: 'Bora Bill', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'Numa transmissão de futebol amador em Croatá (CE), o narrador não parava de gritar "Bora, Bill!" para o técnico José Welber, o Bill. O vídeo viralizou em setembro de 2022 e até Neymar entrou na brincadeira.', icon: 'sparkles', bg: '#450a0a', fg: '#fef3c7', border: '#facc15' },
  { id: 'tag-receba', kind: 'tag', name: 'Receba!', label: 'Receba!', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'O "RECEBA!" gritado por Iran Ferreira, o Luva de Pedreiro, depois de cada golaço em campinho de terra viralizou em 2022. Virou o jeito brasileiro de comemorar qualquer entrega, do gol ao capítulo novo.', icon: 'sparkles', bg: 'linear-gradient(90deg,#facc15,#f59e0b)', fg: '#422006', border: '#a16207' },
  { id: 'tag-ai-dentu', kind: 'tag', name: 'Tubarão Te Amo', label: 'Tubarão Te Amo', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: '"Tubarão Te Amo", funk do DJ LK da Escócia, embalou as batalhas de dança de crianças no TikTok em 2022 e rodou o mundo. A barbatana desliza na onda: aí vem dente.', icon: 'sparkles', bg: '#7dd3fc', fg: '#082f49', border: '#0369a1' },
  { id: 'tag-pave-pacume', kind: 'tag', name: 'É Pavê ou Pacumê?', label: 'É Pavê ou Pacumê?', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'O trocadilho mais antigo da ceia de Natal brasileira: o tio aponta a sobremesa e pergunta "é pavê ou pacomê?". Todo mundo revira os olhos, todo mundo ri e ele repete no ano seguinte.', icon: 'sparkles', bg: '#fef3c7', fg: '#78350f', border: '#d97706' },
  { id: 'tag-complicado', kind: 'tag', name: 'Luíza no Canadá', label: 'Menos a Luíza', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    description: 'Em janeiro de 2012, um comercial de imóveis em João Pessoa terminava com o colunista Gerardo Rabello reunindo a família "menos a Luíza, que está no Canadá". A frase dominou o Twitter brasileiro em dias.', icon: 'sparkles', bg: 'linear-gradient(90deg,#b91c1c,#ef4444,#b91c1c)', fg: '#ffffff', border: '#fecaca' },
  { id: 'tag-this-is-fine', kind: 'tag', name: 'This Is Fine', label: 'This Is Fine', collection: 'memes', category: 'Internet', rarity: 'épica', requirement: NITRO,
    description: 'O cachorro tomando café numa sala em chamas é da tirinha "On Fire", de KC Green, publicada no webcomic Gunshow em 2013. Virou o símbolo universal de fingir que está tudo bem.', icon: 'sparkles', bg: 'linear-gradient(90deg,#c2410c,#9a3412)', fg: '#fef3c7', border: '#fb923c' },
  { id: 'tag-404', kind: 'tag', name: '404 Noção Not Found', label: '404 Noção Not Found', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    description: 'O erro 404, "Not Found", foi definido no protocolo HTTP nos anos 1990 e aparece quando a página não existe. A lenda de que vem da sala 404 do CERN é só lenda, mas a noção sumida aqui é real.', icon: 'sparkles', bg: '#0f172a', fg: '#a5f3fc', border: '#22d3ee' },
  { id: 'tag-plot-twist', kind: 'tag', name: 'Plot Twist', label: 'Plot Twist', collection: 'memes', category: 'Internet', rarity: 'comum', requirement: NITRO,
    description: 'A reviravolta que ninguém viu chegar, consagrada por finais como o de "O Sexto Sentido" (1999). Na vida real, é a mensagem que muda o rumo do dia inteiro.', icon: 'sparkles', bg: 'linear-gradient(90deg,#6d28d9,#a21caf)', fg: '#fdf4ff', border: '#c084fc' },
  { id: 'tag-bias-wrecked', kind: 'tag', name: 'Bias Wrecked', label: 'Bias Wrecked', collection: 'kpop', category: 'K-Pop', rarity: 'rara', requirement: NITRO,
    description: 'No K-Pop, bias é o membro favorito e bias wrecker é aquele que ameaça roubar o posto. Bias wrecked é quando ele conseguiu: o coração mudou de lado no meio do MV.', icon: 'sparkles', bg: '#fce7f3', fg: '#9d174d', border: '#f472b6' },
  { id: 'tag-ending-fairy', kind: 'tag', name: 'Ending Fairy', label: 'Ending Fairy', collection: 'kpop', category: 'K-Pop', rarity: 'épica', requirement: NITRO,
    description: 'A "fada do encerramento" é o close de poucos segundos no idol ao fim de cada apresentação nos programas musicais coreanos. Olhar fixo na câmera, respiração ofegante e pose ensaiada.', icon: 'sparkles', bg: 'linear-gradient(90deg,#312e81,#6b21a8)', fg: '#fdf4ff', border: '#f0abfc' },
  { id: 'tag-lightstick', kind: 'tag', name: 'Lightstick Acesa', label: 'Lightstick Acesa', collection: 'kpop', category: 'K-Pop', rarity: 'comum', requirement: NITRO,
    description: 'Cada grupo de K-Pop tem seu lightstick oficial, e nos shows eles se sincronizam por Bluetooth para pintar o estádio inteiro de uma cor só. Acesa até a última música.', icon: 'sparkles', bg: '#2e1065', fg: '#f5d0fe', border: '#a855f7' },
  { id: 'tag-all-kill', kind: 'tag', name: 'All-Kill', label: 'All-Kill', collection: 'kpop', category: 'K-Pop', rarity: 'lendária', requirement: NITRO,
    description: 'O Perfect All-Kill (PAK) do iChart acontece quando uma música fica em 1º lugar em todas as paradas coreanas diárias e em tempo real ao mesmo tempo. Domínio total, de ponta a ponta.', icon: 'sparkles', bg: 'linear-gradient(90deg,#0a0a0a,#292524)', fg: '#fde68a', border: '#facc15' },
  { id: 'tag-full-combo', kind: 'tag', name: 'Full Combo', label: 'Full Combo', collection: 'kpop', category: 'Cultura Pop', rarity: 'épica', requirement: NITRO,
    description: 'Nos jogos de ritmo, de Guitar Hero a osu!, Full Combo é acertar todas as notas sem quebrar a sequência nenhuma vez. Perfeição do primeiro ao último compasso.', icon: 'sparkles', bg: '#0c4a6e', fg: '#e0f2fe', border: '#38bdf8' },
  { id: 'tag-inevitavel', kind: 'tag', name: 'Eu Sou Inevitável', label: 'Eu Sou Inevitável', collection: 'telas', category: 'Filmes', rarity: 'épica', requirement: NITRO,
    description: 'Uma das frases mais citadas do cinema de super-herói de 2019, a do vilão que acredita que o próprio destino está escrito. Para quem sabe que vai chegar lá, cedo ou tarde.', icon: 'sparkles', bg: 'linear-gradient(90deg,#3b0764,#581c87)', fg: '#fde68a', border: '#ca8a04' },
  { id: 'tag-multiverso', kind: 'tag', name: 'Multiverso da Loucura', label: 'Multiverso da Loucura', collection: 'telas', category: 'Filmes', rarity: 'rara', requirement: NITRO,
    description: 'A ideia de universos paralelos vem da física, com a interpretação de muitos mundos de Hugh Everett (1957), e tomou o cinema em 2022. Para quem tem uma aba aberta para cada realidade.', icon: 'sparkles', bg: '#1e1b4b', fg: '#fdba74', border: '#fb923c' },
  { id: 'tag-nao-olhe', kind: 'tag', name: 'Não Olhe Para Cima', label: 'Não Olhe Para Cima', collection: 'telas', category: 'Filmes', rarity: 'comum', requirement: NITRO,
    description: 'Na sátira "Não Olhe Para Cima" (2021), cientistas avisam sobre um cometa e ninguém quer ouvir. Para quem cansou de apontar o óbvio enquanto todo mundo olha para o celular.', icon: 'sparkles', bg: '#020617', fg: '#e2e8f0', border: '#475569' },
  { id: 'tag-hora-aventura', kind: 'tag', name: 'Hora da Aventura', label: 'Hora da Aventura', collection: 'telas', category: 'Animação', rarity: 'rara', requirement: NITRO,
    description: 'Para quem larga tudo ao ouvir "bora!" e sai explorando sem mapa. Inspirada nos desenhos de aventura dos anos 2010, de terras doces, espadas mágicas e amizades improváveis.', icon: 'sparkles', bg: '#7dd3fc', fg: '#052e16', border: '#16a34a' },
  { id: 'tag-modo-furtivo', kind: 'tag', name: 'Modo Furtivo', label: 'Modo Furtivo', collection: 'telas', category: 'Sci-Fi', rarity: 'comum', requirement: NITRO,
    description: 'O gênero stealth nasceu com Metal Gear (1987): passar pelos guardas sem ser visto vale mais do que lutar. Para quem entra no grupo, lê tudo e sai sem deixar rastro.', icon: 'sparkles', bg: '#18181b', fg: '#d4d4d8', border: '#52525b' },
  { id: 'tag-stairway', kind: 'tag', name: 'Stairway to Heaven', label: 'Stairway to Heaven', collection: 'musica', category: 'Música', rarity: 'lendária', requirement: NITRO,
    description: 'Lançada pelo Led Zeppelin em 1971, com 8 minutos e sem refrão. Foi tocada tanto por aprendizes que lojas de guitarra penduraram placas de "proibido Stairway", piada eternizada em Quanto Mais Idiota Melhor (1992).', icon: 'sparkles', bg: 'linear-gradient(90deg,#bae6fd,#fef3c7)', fg: '#1e3a8a', border: '#facc15' },
  { id: 'tag-bohemian', kind: 'tag', name: 'Bohemian Rhapsody', label: 'Bohemian Rhapsody', collection: 'musica', category: 'Música', rarity: 'épica', requirement: NITRO,
    description: 'Seis minutos, sem refrão, com balada, ópera e hard rock: o Queen lançou em 1975 contra todos os conselhos da gravadora. Voltou ao topo das paradas em 1992 com a cena do carro em Quanto Mais Idiota Melhor.', icon: 'sparkles', bg: '#111111', fg: '#ffffff', border: '#a855f7' },
  { id: 'tag-solo-guitarra', kind: 'tag', name: 'Solo de Guitarra', label: 'Solo de Guitarra', collection: 'musica', category: 'Música', rarity: 'rara', requirement: NITRO,
    description: 'De Jimi Hendrix tocando o hino americano em Woodstock (1969) aos solos de rock nacional dos anos 80: o momento em que a banda sai da frente e a guitarra fala sozinha.', icon: 'sparkles', bg: '#7c2d12', fg: '#fed7aa', border: '#ea580c' },
  { id: 'tag-replay', kind: 'tag', name: 'Replay Infinito', label: 'Replay Infinito', collection: 'musica', category: 'Música', rarity: 'comum', requirement: NITRO,
    description: 'A música que aparece em primeiro na sua retrospectiva de fim de ano com mil e tantas reproduções. Você não cansa, e quem divide o carro com você já decorou a letra.', icon: 'sparkles', bg: '#064e3b', fg: '#d1fae5', border: '#34d399' },
  { id: 'tag-backstage', kind: 'tag', name: 'Backstage Pass', label: 'Backstage Pass', collection: 'musica', category: 'Música', rarity: 'épica', requirement: NITRO,
    description: 'A credencial All Access abre a porta dos bastidores, onde a banda afina, o técnico grita e o show acontece de verdade. Aqui é o passe para quem vê o processo, não só o resultado.', icon: 'sparkles', bg: '#18181b', fg: '#fef08a', border: '#facc15' },
  // ---- Novas (dez/2026): memes BR, games, leitura & escrita e vibes ----
  { id: 'tag-aceita', kind: 'tag', name: 'Aceita que Dói Menos', label: 'Aceita que Dói Menos', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'Conselho de vó para dor de cotovelo que virou a resposta oficial do torcedor rival depois de toda final perdida. Vale para ex, para o VAR e para o boleto.', icon: 'sparkles', bg: 'linear-gradient(90deg,#fef3c7,#fde68a)', fg: '#78350f', border: '#f59e0b' },
  { id: 'tag-chama-pix', kind: 'tag', name: 'Chama no Pix', label: 'Chama no Pix', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'O Pix chegou em novembro de 2020 e em meses virou verbo: do vendedor de bala no ônibus ao amigo que racha a pizza, tudo termina em "chama no Pix".', icon: 'zap', bg: 'linear-gradient(90deg,#134e4a,#0f766e,#32bcad)', fg: '#f0fdfa', border: '#5eead4', shimmer: true },
  { id: 'tag-ranco', kind: 'tag', name: 'Ranço', label: 'Ranço', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: '"Peguei ranço" dominou o Twitter brasileiro por volta de 2017: aquela antipatia sem volta que bate do nada, às vezes por causa de um áudio de 4 minutos.', icon: 'flame', bg: 'linear-gradient(90deg,#365314,#4d7c0f)', fg: '#ecfccb', border: '#a3e635' },
  { id: 'tag-ta-pago', kind: 'tag', name: 'Tá Pago', label: 'Tá Pago', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'A legenda número um das selfies de academia, de #TáPago a "treino dado é treino pago". Aqui vale também para capítulo escrito e meta de leitura batida.', icon: 'zap', bg: 'linear-gradient(90deg,#052e16,#166534)', fg: '#dcfce7', border: '#4ade80' },
  { id: 'tag-sem-condicoes', kind: 'tag', name: 'Sem Condições', label: 'Sem Condições', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'O que se digita depois de chorar de rir com um vídeo às 2 da manhã, normalmente seguido de "KKKKKKKK" e de marcar três amigos.', icon: 'sparkles', bg: 'linear-gradient(90deg,#facc15,#fb923c)', fg: '#431407', border: '#c2410c' },
  { id: 'tag-faz-o-l', kind: 'tag', name: 'Faz o L… de Leitura', label: 'Faz o L… de Leitura', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'O bordão do gesto com a mão que tomou conta da internet em 2022 ganha aqui uma versão sem lado nenhum: o L é de Leitura, e o único voto é na próxima página.', icon: 'star', bg: 'linear-gradient(90deg,#881337,#e11d48)', fg: '#fff1f2', border: '#fb7185' },
  { id: 'tag-cringe', kind: 'tag', name: 'Cringe Assumido', label: 'Cringe Assumido', collection: 'memes', category: 'Memes BR', rarity: 'rara', requirement: NITRO,
    description: 'Em junho de 2021 a geração Z declarou cringe tudo que os millennials amavam: pagar boleto, emoji de risada, café e Harry Potter. Os millennials responderam vestindo a camisa.', icon: 'sparkles', bg: 'linear-gradient(90deg,#fbbf24,#f472b6)', fg: '#3b0764', border: '#a21caf' },
  { id: 'tag-benca-vo', kind: 'tag', name: 'Bença, Vó', label: 'Bença, Vó', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'Pedir a bênção ao chegar e ao sair é tradição que atravessa gerações no Brasil, e o "Deus te abençoe, meu filho" de volta é patrimônio afetivo. Meme e carinho ao mesmo tempo.', icon: 'gift', bg: 'linear-gradient(90deg,#f5d0fe,#e9d5ff)', fg: '#581c87', border: '#c084fc' },
  { id: 'tag-perdido', kind: 'tag', name: 'Mais Perdido que Cego em Tiroteio', label: 'Mais Perdido que Cego em Tiroteio', collection: 'memes', category: 'Memes BR', rarity: 'épica', requirement: NITRO,
    description: 'Ditado popular brasileiro que voltou com tudo nas reações de vídeo: para o primeiro dia no emprego novo, a aula depois do feriado e o capítulo 47 de quem pulou o 46.', icon: 'orbit', bg: 'linear-gradient(90deg,#1e293b,#334155)', fg: '#fde68a', border: '#f59e0b' },
  { id: 'tag-gg-ez', kind: 'tag', name: 'GG EZ', label: 'GG EZ', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    description: '"Good game, easy": a provocação mais clássica dos chats competitivos. Foi tão abusada que, em 2016, o Overwatch passou a trocar a frase por pedidos de desculpa automáticos no chat.', icon: 'cpu', bg: 'linear-gradient(90deg,#052e16,#14532d)', fg: '#bbf7d0', border: '#22c55e' },
  { id: 'tag-lag-mental', kind: 'tag', name: 'Lag Mental', label: 'Lag Mental', collection: 'games', category: 'Games', rarity: 'comum', requirement: NITRO,
    description: 'Quando o cérebro tem 999 ms de latência: a pergunta chegou, a resposta ainda está carregando. Herança dos tempos de internet discada e jogo online travando.', icon: 'cpu', bg: 'linear-gradient(90deg,#0c4a6e,#1e293b)', fg: '#e0f2fe', border: '#38bdf8' },
  { id: 'tag-side-quest', kind: 'tag', name: 'Side Quest', label: 'Side Quest', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    description: 'Nos RPGs são as missões secundárias, e em 2023 viraram trend: "fazer uma side quest" é largar o plano e seguir um rolê aleatório que rende a melhor história do mês.', icon: 'star', bg: 'linear-gradient(90deg,#78350f,#b45309)', fg: '#fef3c7', border: '#fbbf24' },
  { id: 'tag-save-point', kind: 'tag', name: 'Save Point', label: 'Save Point', collection: 'games', category: 'Games', rarity: 'rara', requirement: NITRO,
    description: 'O lugar seguro antes do chefão. Em Resident Evil (1996) era uma máquina de escrever que gastava fita de tinta, e cada save custava caro. Aqui, o lembrete de salvar o rascunho.', icon: 'gem', bg: 'linear-gradient(90deg,#1e3a8a,#2563eb)', fg: '#dbeafe', border: '#60a5fa' },
  { id: 'tag-npc-luxo', kind: 'tag', name: 'NPC de Luxo', label: 'NPC de Luxo', collection: 'games', category: 'Games', rarity: 'épica', requirement: NITRO,
    description: 'O meme do NPC (personagem não jogável que repete falas) explodiu em 2018 e voltou em 2023 com as lives em que gente real imita NPC. Esta é a versão premium: fala repetida, mas com coroa.', icon: 'crown', bg: 'linear-gradient(90deg,#334155,#64748b)', fg: '#f8fafc', border: '#facc15', shimmer: true },
  { id: 'tag-loot-lendario', kind: 'tag', name: 'Loot Lendário', label: 'Loot Lendário', collection: 'games', category: 'Games', rarity: 'lendária', requirement: NITRO,
    description: 'O laranja dos itens lendários virou convenção nos RPGs de saque desde Diablo e World of Warcraft: quando aquele brilho cai do baú, todo mundo sabe que valeu a noite.', icon: 'gem', bg: 'linear-gradient(90deg,#7c2d12,#ea580c,#fb923c)', fg: '#fff7ed', border: '#fdba74', shimmer: true },
  { id: 'tag-leitor-voraz', kind: 'tag', name: 'Leitor Voraz', label: 'Leitor Voraz', collection: 'letras', category: 'Leitura', rarity: 'rara', requirement: NITRO,
    description: '"Um país se faz com homens e livros", escreveu Monteiro Lobato. Para quem termina um livro e já abre o próximo na mesma noite, com a meta anual estourada em setembro.', icon: 'flame', bg: 'linear-gradient(90deg,#7c2d12,#c2410c)', fg: '#fff7ed', border: '#fb923c' },
  { id: 'tag-rato-biblioteca', kind: 'tag', name: 'Rato de Biblioteca', label: 'Rato de Biblioteca', collection: 'letras', category: 'Leitura', rarity: 'épica', requirement: NITRO,
    description: 'Na Biblioteca Joanina, em Coimbra, uma colônia de morceguinhos sai à noite e come as traças que ameaçam os livros há mais de 200 anos. Os ratos de biblioteca de verdade só leem.', icon: 'gem', bg: 'linear-gradient(90deg,#292524,#57534e)', fg: '#fef3c7', border: '#d6d3d1' },
  { id: 'tag-spoiler', kind: 'tag', name: 'Spoiler Alert', label: 'Spoiler Alert', collection: 'letras', category: 'Leitura', rarity: 'comum', requirement: NITRO,
    description: 'A palavra apareceu num texto de humor da revista National Lampoon em 1971, que "estragava" o final de filmes famosos de propósito. Use com responsabilidade.', icon: 'zap', bg: 'repeating-linear-gradient(135deg,#facc15 0 8px,#1c1917 8px 16px)', fg: '#1c1917', border: '#facc15' },
  { id: 'tag-fanfiqueiro', kind: 'tag', name: 'Fanfiqueiro', label: 'Fanfiqueiro', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    description: 'As fanfics nasceram nos fanzines datilografados dos anos 1960, quando fãs de séries de ficção científica escreviam e trocavam histórias pelo correio. Hoje são milhões de capítulos por dia.', icon: 'sparkles', bg: 'linear-gradient(90deg,#86198f,#c026d3)', fg: '#fdf4ff', border: '#f0abfc' },
  { id: 'tag-capitulo-novo', kind: 'tag', name: 'Capítulo Novo', label: 'Capítulo Novo', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    description: 'No século XIX os romances saíam aos pedaços nos jornais, os folhetins: "O Guarani", de José de Alencar, foi publicado assim em 1857. Capítulo novo no ar, e o leitor esperando o próximo.', icon: 'star', bg: 'linear-gradient(90deg,#14532d,#15803d)', fg: '#f0fdf4', border: '#4ade80' },
  { id: 'tag-bloqueio-criativo', kind: 'tag', name: 'Bloqueio Criativo', label: 'Bloqueio Criativo', collection: 'letras', category: 'Escrita', rarity: 'comum', requirement: NITRO,
    description: 'O psiquiatra Edmund Bergler batizou o "writer’s block" em 1947. Mais de 70 anos depois, o cursor continua piscando na página em branco do mesmo jeito.', icon: 'snowflake', bg: 'linear-gradient(90deg,#334155,#475569)', fg: '#f1f5f9', border: '#94a3b8' },
  { id: 'tag-insone', kind: 'tag', name: 'Insone Profissional', label: 'Insone Profissional', collection: 'memes', category: 'Vibes', rarity: 'rara', requirement: NITRO,
    description: 'Membro do clube das 3 da manhã: dorme quando o sol nasce, produz quando o mundo desliga e responde mensagem às 03:33 com a maior naturalidade.', icon: 'star', bg: 'linear-gradient(90deg,#1e1b4b,#312e81)', fg: '#e0e7ff', border: '#818cf8' },
  { id: 'tag-movido-cafe', kind: 'tag', name: 'Movido a Café', label: 'Movido a Café', collection: 'memes', category: 'Vibes', rarity: 'comum', requirement: NITRO,
    description: 'Diz a lenda que Balzac tomava dezenas de xícaras por dia para escrever a Comédia Humana. O Brasil, maior produtor de café do mundo, entende perfeitamente.', icon: 'flame', bg: 'linear-gradient(90deg,#3f2a1d,#78350f)', fg: '#fef3c7', border: '#d97706' },
  { id: 'tag-main-character', kind: 'tag', name: 'Main Character', label: 'Main Character', collection: 'memes', category: 'Vibes', rarity: 'épica', requirement: NITRO,
    description: 'A "energia de protagonista" virou trend em 2020: andar na rua como se tivesse trilha sonora tocando e a câmera te seguindo em câmera lenta.', icon: 'star', bg: 'linear-gradient(90deg,#fde047,#fef9c3)', fg: '#422006', border: '#eab308', shimmer: true },
  { id: 'tag-plot-armor', kind: 'tag', name: 'Plot Armor', label: 'Plot Armor', collection: 'memes', category: 'Vibes', rarity: 'épica', requirement: NITRO,
    description: 'Armadura de roteiro: a proteção invisível que impede o herói de morrer por mais absurdo que seja o perigo. Termo consagrado pelos fóruns de análise de ficção.', icon: 'gem', bg: 'linear-gradient(90deg,#475569,#94a3b8)', fg: '#0f172a', border: '#e2e8f0' },
  { id: 'tag-modo-aviao', kind: 'tag', name: 'Modo Avião', label: 'Modo Avião', collection: 'memes', category: 'Vibes', rarity: 'comum', requirement: NITRO,
    description: 'Desligado de tudo, offline por escolha. O botão que nasceu para o voo virou o jeito mais educado de dizer "hoje não, mundo".', icon: 'orbit', bg: 'linear-gradient(90deg,#0369a1,#38bdf8)', fg: '#f0f9ff', border: '#bae6fd' },
  // ---- pacote 3 (dez/2026): Escrita, Games, Séries e Memes BR — arte em tagArt3.tsx
  { id: 'tag-cliffhanger', kind: 'tag', name: 'Cliffhanger', label: 'Cliffhanger', collection: 'letras', category: 'Escrita', rarity: 'épica', requirement: NITRO,
    description: 'O termo vem de "A Pair of Blue Eyes", de Thomas Hardy (1873): o capítulo termina com o herói literalmente pendurado num penhasco. Desde então, todo final de capítulo que te obriga a ler o próximo tem nome.', icon: 'sparkles', bg: 'linear-gradient(90deg,#292524,#57534e)', fg: '#fafaf9', border: '#a8a29e' },
  { id: 'tag-deus-ex-machina', kind: 'tag', name: 'Deus Ex Machina', label: 'Deus Ex Machina', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    description: 'No teatro grego, um guindaste (a mechané) baixava um ator vestido de deus para resolver a trama no último minuto, recurso famoso nas peças de Eurípides. Aristóteles já reclamava dele na Poética.', icon: 'sparkles', bg: 'linear-gradient(90deg,#44403c,#a16207)', fg: '#fef9c3', border: '#fde047' },
  { id: 'tag-lorem-ipsum', kind: 'tag', name: 'Lorem Ipsum', label: 'Lorem Ipsum', collection: 'letras', category: 'Escrita', rarity: 'comum', requirement: NITRO,
    description: 'O texto falso mais usado do mundo é um trecho embaralhado de "De finibus bonorum et malorum", de Cícero (45 a.C.). Virou padrão de diagramação nos anos 1960 com as folhas de letras transferíveis Letraset.', icon: 'sparkles', bg: 'linear-gradient(90deg,#4c1d95,#6d28d9)', fg: '#f5f3ff', border: '#c4b5fd' },
  { id: 'tag-ctrl-z', kind: 'tag', name: 'Ctrl+Z', label: 'Ctrl+Z', collection: 'letras', category: 'Escrita', rarity: 'rara', requirement: NITRO,
    description: 'Larry Tesler, no Xerox PARC dos anos 1970, ajudou a criar o desfazer, o recortar e o colar. O atalho Ctrl+Z virou o botão de arrependimento mais usado da história da escrita.', icon: 'sparkles', bg: 'linear-gradient(90deg,#0c4a6e,#0284c7)', fg: '#f0f9ff', border: '#7dd3fc' },
  { id: 'tag-pomodoro', kind: 'tag', name: 'Pomodoro', label: 'Pomodoro', collection: 'memes', category: 'Vibes', rarity: 'comum', requirement: NITRO,
    description: 'No fim dos anos 1980, o estudante italiano Francesco Cirillo usou um timer de cozinha em forma de tomate para estudar em blocos de 25 minutos com pausas de 5. O método leva o nome do tomate.', icon: 'sparkles', bg: 'linear-gradient(90deg,#991b1b,#dc2626)', fg: '#fff1f2', border: '#fca5a5' },
  { id: 'tag-easter-egg', kind: 'tag', name: 'Easter Egg', label: 'Easter Egg', collection: 'games', category: 'Games', rarity: 'épica', requirement: NITRO,
    description: 'Em 1980, Warren Robinett escondeu o próprio nome numa sala secreta do jogo Adventure, do Atari 2600, porque a empresa não creditava os programadores. Os jogadores acharam, e todo segredo escondido ganhou o nome de ovo de Páscoa.', icon: 'sparkles', bg: 'linear-gradient(90deg,#312e81,#7c3aed,#db2777)', fg: '#ffffff', border: '#c4b5fd' },
  { id: 'tag-konami', kind: 'tag', name: '↑↑↓↓←→←→BA', label: '↑↑↓↓←→←→BA', collection: 'games', category: 'Games', rarity: 'lendária', requirement: NITRO,
    description: 'Kazuhisa Hashimoto criou a sequência em 1985, durante os testes de Gradius, porque o jogo era difícil demais para ele. Esqueceram de tirar, e o código de 30 vidas virou o atalho secreto mais famoso dos games.', icon: 'sparkles', bg: 'linear-gradient(90deg,#111827,#374151)', fg: '#fde047', border: '#fde047' },
  { id: 'tag-maratonando', kind: 'tag', name: 'Maratonando', label: 'Maratonando', collection: 'telas', category: 'Séries', rarity: 'comum', requirement: NITRO,
    description: '"Binge-watch" foi escolhida a palavra do ano pelo dicionário Collins em 2015, quando os serviços de streaming começaram a lançar temporadas inteiras de uma vez. "Só mais um episódio" às 3 da manhã.', icon: 'sparkles', bg: 'linear-gradient(90deg,#1e1b4b,#4338ca)', fg: '#eef2ff', border: '#a5b4fc' },
  { id: 'tag-nazare-confusa', kind: 'tag', name: 'Nazaré Confusa', label: 'Nazaré Confusa', collection: 'memes', category: 'Memes BR', rarity: 'épica', requirement: NITRO,
    description: 'Uma cena de "Senhora do Destino" (2004) ganhou fórmulas matemáticas flutuando ao redor e, em 2016, rodou o mundo como "Math Lady". O meme brasileiro mais exportado para quando nada faz sentido.', icon: 'sparkles', bg: 'linear-gradient(90deg,#78350f,#b45309)', fg: '#fffbeb', border: '#fcd34d' },
  { id: 'tag-bom-dia-grupo', kind: 'tag', name: 'Bom Dia, Grupo', label: 'Bom Dia, Grupo', collection: 'memes', category: 'Memes BR', rarity: 'comum', requirement: NITRO,
    description: 'Rosa com glitter, sol brilhando e "bom dia, abençoado dia!" às 6 da manhã: as imagens de bom dia do grupo da família viraram gênero próprio no WhatsApp brasileiro a partir de 2015. Com carinho e muito brilho.', icon: 'sparkles', bg: 'linear-gradient(90deg,#be185d,#f59e0b)', fg: '#fff7ed', border: '#fde047' },
  { id: 'tag-capivara', kind: 'tag', name: 'Modo Capivara', label: 'Modo Capivara', collection: 'memes', category: 'Vibes', rarity: 'rara', requirement: NITRO,
    description: 'A capivara, maior roedor do mundo e moradora ilustre dos lagos brasileiros, virou ícone da calma: deixa até macaco e passarinho subirem nas costas. A mexerica na cabeça veio das fotos em parques do Japão, onde elas tomam banho de ofurô.', icon: 'sparkles', bg: 'linear-gradient(90deg,#365314,#4d7c0f,#a16207)', fg: '#f7fee7', border: '#bef264' },
  { id: 'tag-orkut', kind: 'tag', name: 'Saudade do Orkut', label: 'Saudade do Orkut', collection: 'memes', category: 'Internet', rarity: 'rara', requirement: NITRO,
    description: 'Lançado em 2004 e encerrado em 2014, teve no Brasil seu maior público: scraps, depoimentos, comunidades como "Eu odeio acordar cedo" e as notas de confiável, legal e sexy. Para quem ainda sabe o que é "add".', icon: 'sparkles', bg: 'linear-gradient(90deg,#9d174d,#db2777,#f9a8d4)', fg: '#fff1f2', border: '#fbcfe8' },
];

// ============================================================================
// MOLDURAS (10 Nitro + 6 de patente)
// ============================================================================

const FRAMES: FrameItem[] = [
  { id: 'frame-xmas-wreath', kind: 'frame', name: 'Guirlanda Natalina', collection: 'natal', rarity: 'épica', requirement: NITRO,
    description: 'Azevinho fresco, frutinhas vermelhas e neve fininha caindo como em véspera de Natal.',
    ring: { colors: ['#166534', '#15803d', '#dc2626', '#166534', '#22c55e', '#166534'], anim: 'none', width: 0.11 },
    ornament: 'wreath', particles: { glyph: '❄', mode: 'fall', count: 7, color: '#e0f2fe' } },
  { id: 'frame-royal-snowflake', kind: 'frame', name: 'Floco de Neve Real', collection: 'natal', rarity: 'rara', requirement: NITRO, fx: 'frost',
    description: 'Cristais de gelo lapidados girando devagar, frios e brilhantes como joia de inverno.',
    ring: { colors: ['#e0f2fe', '#7dd3fc', '#bae6fd', '#e0f2fe'], anim: 'spin', width: 0.06 }, glow: 'rgba(125,211,252,0.55)' },
  { id: 'frame-flame-crown', kind: 'frame', name: 'Coroa de Chamas', collection: 'infernal', rarity: 'lendária', requirement: NITRO, fx: 'fire',
    description: 'Línguas de fogo vivas coroando a foto, com brasas que sobem e se apagam no ar.',
    ring: { colors: ['#fde047', '#f97316', '#dc2626', '#7f1d1d', '#f97316', '#fde047'], anim: 'flicker', width: 0.09 },
    glow: 'rgba(249,115,22,0.7)' },
  { id: 'frame-abyss-horns', kind: 'frame', name: 'Chifres do Abismo', collection: 'infernal', rarity: 'épica', requirement: NITRO, fx: 'magma',
    description: 'Chifres de obsidiana e magma que respira em brasa. Um pacto selado no abismo.',
    ring: { colors: ['#450a0a', '#991b1b', '#dc2626', '#450a0a'], anim: 'pulse', width: 0.07 }, glow: 'rgba(220,38,38,0.65)',
    ornament: 'horns' },
  { id: 'frame-imperial-laurel', kind: 'frame', name: 'Laurel Imperial', collection: 'imperial', rarity: 'lendária', requirement: NITRO, fx: 'gold',
    description: 'Louros de ouro polido que só os imperadores usam, com reflexo que corre pelas folhas.',
    ring: { colors: ['#a16207', '#facc15', '#fef08a', '#ca8a04', '#a16207'], anim: 'shimmer', width: 0.06 },
    glow: 'rgba(250,204,21,0.45)' },
  { id: 'frame-aurora-halo', kind: 'frame', name: 'Halo Aurora', collection: 'celestial', rarity: 'épica', requirement: NITRO, fx: 'aurora',
    description: 'Um véu de aurora boreal dançando em volta de você, verde, rosa e violeta.',
    ring: { colors: ['#5eead4', '#38bdf8', '#a78bfa', '#f0abfc', '#5eead4'], anim: 'spin', width: 0.09 },
    glow: 'rgba(94,234,212,0.55)', ornament: 'halo' },
  { id: 'frame-sakura-petals', kind: 'frame', name: 'Pétalas de Sakura', collection: 'anime', rarity: 'rara', requirement: NITRO, fx: 'sakura',
    description: 'Pétalas de cerejeira girando ao vento, como numa tarde de primavera em Kyoto.',
    ring: { colors: ['#fbcfe8', '#f9a8d4', '#fdf2f8', '#f472b6', '#fbcfe8'], anim: 'none', width: 0.07 },
  },
  { id: 'frame-crystal-tiara', kind: 'frame', name: 'Tiara de Cristal', collection: 'princess', rarity: 'épica', requirement: NITRO,
    description: 'Tiara de cristal facetado que cintila a cada movimento. Coroação garantida.',
    ring: { colors: ['#fbcfe8', '#e9d5ff', '#fdf2f8', '#c4b5fd', '#fbcfe8'], anim: 'shimmer', width: 0.06 },
    glow: 'rgba(244,114,182,0.45)', ornament: 'tiara', particles: { glyph: '✧', mode: 'twinkle', count: 6, color: '#fdf2f8' } },
  { id: 'frame-neon-circuit', kind: 'frame', name: 'Circuito Néon', collection: 'cyber', rarity: 'épica', requirement: NITRO, fx: 'neon',
    description: 'Trilhas de circuito em néon com pulsos de dados correndo pela placa.',
    ring: { colors: ['#22d3ee', '#0e7490', '#e11d48', '#22d3ee'], anim: 'spin', width: 0.05 }, glow: 'rgba(34,211,238,0.6)' },
  { id: 'frame-saturn-ring', kind: 'frame', name: 'Anel de Saturno', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, fx: 'nebula',
    description: 'Anéis de poeira cósmica e uma pequena lua em órbita. Você é o planeta.',
    ring: { colors: ['#6d28d9', '#db2777', '#f59e0b', '#6d28d9'], anim: 'spin', width: 0.05 }, glow: 'rgba(219,39,119,0.5)',
    ornament: 'saturn' },

  // ---- Novas: chapéu, natureza, animais, monstros, oceano ----
  { id: 'frame-santa-hat', kind: 'frame', name: 'Gorro do Noel', collection: 'natal', rarity: 'épica', requirement: NITRO, fx: 'frost',
    description: 'Gorro de veludo com pompom balançando e pisca-pisca piscando em festa.',
    ring: { colors: ['#dc2626', '#facc15', '#16a34a', '#38bdf8', '#dc2626', '#facc15', '#16a34a', '#38bdf8', '#dc2626'], anim: 'pulse', width: 0.06 },
    glow: 'rgba(250,204,21,0.35)', ornament: 'santa-hat' },
  { id: 'frame-living-forest', kind: 'frame', name: 'Floresta Viva', collection: 'selva', rarity: 'lendária', requirement: NITRO, fx: 'forest',
    description: 'Cipós que crescem pelo anel, folhas ao vento e vaga-lumes acendendo a mata.',
    ring: { colors: ['#14532d', '#15803d', '#65a30d', '#14532d'], anim: 'none', width: 0.06 },
    glow: 'rgba(132,204,22,0.35)' },
  { id: 'frame-jaguar', kind: 'frame', name: 'Onça-Pintada', collection: 'selva', rarity: 'lendária', requirement: NITRO,
    description: 'Orelhas atentas, cauda inquieta e rosetas de onça. A rainha da mata vigia.',
    ring: { colors: ['#b45309', '#1c1917', '#f59e0b', '#1c1917', '#d97706', '#1c1917', '#fbbf24', '#1c1917', '#b45309'], anim: 'none', width: 0.08 },
    glow: 'rgba(245,158,11,0.45)', ornament: 'jaguar' },
  { id: 'frame-lurking-eyes', kind: 'frame', name: 'Olhos na Escuridão', collection: 'sombras', rarity: 'lendária', requirement: NITRO, fx: 'shadow',
    description: 'Névoa escura onde olhos piscam e um tentáculo espia. Não olhe por muito tempo.',
    ring: { colors: ['#020617', '#1e293b', '#3f6212', '#020617'], anim: 'spin', width: 0.08 },
    glow: 'rgba(163,230,53,0.35)' },
  { id: 'frame-great-wave', kind: 'frame', name: 'Onda de Kanagawa', collection: 'oceano', rarity: 'lendária', requirement: NITRO, fx: 'ocean',
    description: 'A grande onda em xilogravura, com garras de espuma quebrando sobre a foto.',
    ring: { colors: ['#1e3a5f', '#3b6e8f', '#9ec5d6', '#f7f3e8', '#1e3a5f'], anim: 'none', width: 0.07 },
    ornament: 'wave' },
  { id: 'frame-storm-cloud', kind: 'frame', name: 'Nuvem de Tempestade', collection: 'selva', rarity: 'épica', requirement: NITRO, fx: 'thunder', critter: 'storm-cloud',
    description: 'Nuvens fofinhas carregadas, um raio que estala e gotinhas de chuva caindo.',
    ring: { colors: ['#334155', '#64748b', '#93c5fd', '#334155'], anim: 'none', width: 0.06 } },

  // ---- Bichinhos ilustrados ----
  // ---- pacote 2: animes clássicos, datas comemorativas e bichos queridos
  { id: 'frame-aura-lendaria', kind: 'frame', name: 'Aura Lendária', collection: 'animes', rarity: 'lendária', requirement: NITRO, fx: 'aura',
    description: 'Energia dourada em espigões, faíscas e raios: o poder sobe a cada episódio.', ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-pergaminho-ninja', kind: 'frame', name: 'Pergaminho Ninja', collection: 'animes', rarity: 'épica', requirement: NITRO, critter: 'ninja',
    description: 'Bandana com placa, kunais cruzadas, shuriken girando e fumaça de fuga.', ring: { colors: ['#334155'], anim: 'none' } },
  { id: 'frame-garota-magica', kind: 'frame', name: 'Garota Mágica', collection: 'animes', rarity: 'épica', requirement: NITRO, fx: 'stardust', critter: 'magical-girl',
    description: 'Broche de coração alado, fitas e a varinha de estrela da transformação.', ring: { colors: ['#f472b6'], anim: 'none' } },
  { id: 'frame-reveillon', kind: 'frame', name: 'Fogos de Réveillon', collection: 'datas', rarity: 'lendária', requirement: NITRO, fx: 'fireworks',
    description: 'Rojões riscando o céu e estourando em cores à meia-noite. Feliz ano novo!', ring: { colors: ['#fde68a'], anim: 'none' } },
  { id: 'frame-carnaval', kind: 'frame', name: 'Carnaval', collection: 'datas', rarity: 'épica', requirement: NITRO, critter: 'carnaval',
    description: 'Máscara de plumas, serpentinas voando e chuva de confete. O bloco é seu.', ring: { colors: ['#7c3aed'], anim: 'none' } },
  { id: 'frame-arraia', kind: 'frame', name: 'Arraiá', collection: 'datas', rarity: 'rara', requirement: NITRO, fx: 'fire', critter: 'junina',
    description: 'Bandeirinhas, chapéu de palha, fogueira estalando e milho na brasa. Anarriê!', ring: { colors: ['#ca8a04'], anim: 'none' } },
  { id: 'frame-halloween', kind: 'frame', name: 'Noite das Bruxas', collection: 'datas', rarity: 'épica', requirement: NITRO, fx: 'witchfire', critter: 'halloween',
    description: 'Abóbora acesa, morcegos em revoada, teia e uma aranha curiosa descendo.', ring: { colors: ['#f97316'], anim: 'none' } },
  { id: 'frame-cupido', kind: 'frame', name: 'Cupido', collection: 'datas', rarity: 'rara', requirement: NITRO, fx: 'lovemist', critter: 'cupido',
    description: 'Asas de anjo, coração flechado batendo e corações subindo de mansinho.', ring: { colors: ['#fb7185'], anim: 'none' } },
  { id: 'frame-capivara', kind: 'frame', name: 'Capivara Zen', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'capivara',
    description: 'Boiando no onsen com toalhinha, laranja na cabeça e um passarinho amigo. Zen.', ring: { colors: ['#a16207'], anim: 'none' } },
  { id: 'frame-panda', kind: 'frame', name: 'Panda do Bambu', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'panda',
    description: 'Espiando entre bambus, mastigando um broto enquanto a borboleta pousa. Nham.', ring: { colors: ['#4d7c0f'], anim: 'none' } },
  { id: 'frame-lirio', kind: 'frame', name: 'Lírio-do-vale', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'lily',
    description: 'Folhas em crescente, sininhos brancos e faixa perolada com brilho delicado.', ring: { colors: ['#7dd3fc'], anim: 'none' } },
  { id: 'frame-mana-preta', kind: 'frame', name: 'Mana Preta', collection: 'atelie', rarity: 'lendária', requirement: NITRO, critter: 'mana-preta',
    description: 'Aro de metal gótico, garras de osso na borda e brasão de crânio. Respeita.', ring: { colors: ['#6d28d9'], anim: 'none' } },
  { id: 'frame-ametista', kind: 'frame', name: 'Gargantilha de Ametista', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'amethyst-choker',
    description: 'Choker de malha com renda, pingentes e uma ametista facetada que cintila.', ring: { colors: ['#a855f7'], anim: 'none' } },
  { id: 'frame-morceguinha', kind: 'frame', name: 'Morceguinha', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'batgirl',
    description: 'Cabelo índigo em camadas, orelhinhas de morcego e coleira com lua.', ring: { colors: ['#4c3b9e'], anim: 'none' } },
  { id: 'frame-depresso', kind: 'frame', name: 'Depresso', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'depresso',
    description: 'Um bichinho exausto de moicano e picareta, respirando devagar no canto.', ring: { colors: ['#64748b'], anim: 'none' } },
  { id: 'frame-patinha-chapeu', kind: 'frame', name: 'Patinha de Chapéu', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'duckling-hat',
    description: 'Arco lilás e uma patinha de boina e laço rosa balançando no topo.', ring: { colors: ['#8b5cf6'], anim: 'none' } },
  { id: 'frame-querendo-briga', kind: 'frame', name: 'Querendo Briga', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'angry-fists',
    description: 'Punhos cerrados tremendo, traços de impacto e a veia saltando. Vem!', ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-lutador-arcade', kind: 'frame', name: 'Lutador de Arcade', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'arcade-fighter',
    description: 'Topete loiro espetado e luvas de couro em guarda. Round 1: fight!', ring: { colors: ['#f6c443'], anim: 'none' } },
  { id: 'frame-harmonia-floral', kind: 'frame', name: 'Harmonia Floral', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'floral-harmony',
    description: 'Guirlanda de folhas finas com flores amarelas e roxas dançando ao vento.', ring: { colors: ['#65a30d'], anim: 'none' } },
  { id: 'frame-cartao-amarelo', kind: 'frame', name: 'Cartão Amarelo', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'yellow-card',
    description: 'A mão do juiz erguendo o cartão. Penalidade aplicada, sem VAR.', ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-coracao-coreano', kind: 'frame', name: 'Coração Coreano', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'finger-heart',
    description: 'Coraçãozinho com os dedos e corações subindo. Saranghae!', ring: { colors: ['#f43f5e'], anim: 'none' } },
  { id: 'frame-abelhinha', kind: 'frame', name: 'Abelhinha Dorminhoca', collection: 'atelie', rarity: 'lendária', requirement: NITRO, critter: 'sleepy-bee',
    description: 'Pixel art: trepadeira florida e uma abelha cochilando com Zzz flutuando.', ring: { colors: ['#facc15'], anim: 'none' } },
  { id: 'frame-cat-ribbon', kind: 'frame', name: 'Gatinho de Fita', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'cat-ribbon',
    description: 'Gatinho tricolor de laço com sininho, novelo fugindo e coraçõezinhos de ronron.',
    ring: { colors: ['#f9b8c6'], anim: 'none' } },
  { id: 'frame-bunny-daisy', kind: 'frame', name: 'Coelhinho Algodão', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'bunny-daisy',
    description: 'Orelhas de algodão, coroa de margaridas com joaninha e cenoura mordiscada.',
    ring: { colors: ['#ffd7e1'], anim: 'none' } },
  { id: 'frame-fox-shrine', kind: 'frame', name: 'Raposa do Santuário', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'fox-shrine',
    description: 'Raposa guardiã do santuário: corda sagrada, kitsunebi azul e folhas de bordo.',
    ring: { colors: ['#f7a15a'], anim: 'none' } },
  { id: 'frame-shiba-nap', kind: 'frame', name: 'Soneca do Shiba', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'shiba-nap',
    description: 'Shiba de bandana roncando em cima da foto, com bolha de soneca no focinho.',
    ring: { colors: ['#f3a352'], anim: 'none' } },
  { id: 'frame-ghost-hug', kind: 'frame', name: 'Abraço Fantasma', collection: 'bichos', rarity: 'épica', requirement: NITRO, fx: 'spirit', critter: 'ghost-hug',
    description: 'Fantasminha de lacinho abraçando sua foto, soltando coração e luzinhas. Buu!',
    ring: { colors: ['#d9cbf5'], anim: 'none' } },
  { id: 'frame-bear-honey', kind: 'frame', name: 'Ursinho do Mel', collection: 'bichos', rarity: 'rara', requirement: NITRO, critter: 'bear-honey',
    description: 'Ursinho com colher de mel pingando, favo no pote e duas abelhas de olho.',
    ring: { colors: ['#b07a4c'], anim: 'none' } },
  { id: 'frame-frog-king', kind: 'frame', name: 'Sapo Rei', collection: 'bichos', rarity: 'rara', requirement: NITRO, critter: 'frog-king',
    description: 'Sapo de capa e coroa na vitória-régia, com flor de lótus e mosquinha rondando.',
    ring: { colors: ['#9be15d'], anim: 'none' } },
  // ---- Novas (dez/2026) ----
  { id: 'frame-plasma-ring', kind: 'frame', name: 'Anel de Plasma', collection: 'cyber', rarity: 'lendária', requirement: NITRO, fx: 'plasma',
    description: 'Dentro de um tokamak, o plasma passa de 100 milhões de graus e só não derrete tudo porque campos magnéticos o seguram no ar, girando em anel. Aqui ele foi domado em volta da sua foto: filamentos magenta e ciano que se torcem sem nunca encostar.',
    ring: { colors: ['#c026d3'], anim: 'none' } },
  { id: 'frame-jellyfish-halo', kind: 'frame', name: 'Halo de Água-viva', collection: 'oceano', rarity: 'lendária', requirement: NITRO, fx: 'jellyfish',
    description: 'Águas-vivas existem há mais de 500 milhões de anos, antes dos dinossauros e das árvores, e muitas brilham sozinhas no escuro do mar. O sino pulsa devagar no alto e os tentáculos translúcidos descem flutuando, em rosa e azul bioluminescente.',
    ring: { colors: ['#f0abfc'], anim: 'none' } },
  { id: 'frame-sand-vortex', kind: 'frame', name: 'Vórtice de Areia', collection: 'selva', rarity: 'épica', requirement: NITRO, fx: 'sandstorm',
    description: 'Os redemoinhos de poeira do deserto nascem quando o chão quente demais empurra o ar para cima e ele começa a girar. Grãos dourados presos na espiral, do ocre ao areia clara, que nunca assentam.',
    ring: { colors: ['#d4a35a'], anim: 'none' } },
  { id: 'frame-ice-crown', kind: 'frame', name: 'Coroa de Gelo Quebrando', collection: 'natal', rarity: 'lendária', requirement: NITRO, fx: 'icecrown',
    description: 'Na primavera os lagos congelados rangem e estalam antes de partir: o gelo racha em placas que se empurram e sobem em lascas. Uma coroa de cristais azuis que se forma e se quebra sem parar, mais alta no topo.',
    ring: { colors: ['#7dd3fc'], anim: 'none' } },
  { id: 'frame-pocket-nebula', kind: 'frame', name: 'Nebulosa de Bolso', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, fx: 'pocketnebula',
    description: 'Uma galáxia espiral de dois braços tem cem mil anos-luz de ponta a ponta. Esta cabe na sua moldura: gás turquesa e dourado girando em volta de um núcleo de luz, com estrelas acendendo nas bordas.',
    ring: { colors: ['#2dd4bf'], anim: 'none' } },
  { id: 'frame-cooling-lava', kind: 'frame', name: 'Anel de Lava Resfriando', collection: 'infernal', rarity: 'épica', requirement: NITRO, fx: 'lavacool',
    description: 'No Havaí a lava pahoehoe esfria por fora em minutos, formando uma casca negra, enquanto por baixo ainda corre a mais de mil graus. As rachaduras da crosta deixam ver o laranja vivo, e brasas escapam pelo alto.',
    ring: { colors: ['#ea580c'], anim: 'none' } },
  { id: 'frame-stained-glass', kind: 'frame', name: 'Vitral Gótico', collection: 'atelie', rarity: 'lendária', requirement: NITRO, critter: 'stained-glass',
    description: 'Nas catedrais góticas do século XII, a luz colorida dos vitrais era chamada de "luz divina", e a rosácea de Notre-Dame tem quase 10 metros de diâmetro. Vidros de rubi, safira e esmeralda unidos por chumbo, com uma rosácea no topo e um brilho que atravessa a moldura.',
    ring: { colors: ['#7e22ce'], anim: 'none' } },
  { id: 'frame-polaroid', kind: 'frame', name: 'Polaroid Rabiscada', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'polaroid',
    description: 'A câmera instantânea nasceu em 1947 porque a filha do inventor Edwin Land perguntou por que não podia ver a foto na hora. Aqui é a foto pendurada no mural: fita adesiva rosa, legenda à caneta e rabiscos que se desenham sozinhos.',
    ring: { colors: ['#f9a8d4'], anim: 'none' } },
  { id: 'frame-origami', kind: 'frame', name: 'Origami', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'origami',
    description: 'Diz a tradição japonesa que quem dobra mil tsurus de papel ganha um desejo, e a história de Sadako Sasaki fez do tsuru um símbolo mundial da paz. Três garças de papel voando em volta e um leque sanfonado em tons pastel.',
    ring: { colors: ['#ef4444'], anim: 'none' } },
  { id: 'frame-treasure-map', kind: 'frame', name: 'Mapa do Tesouro', collection: 'atelie', rarity: 'épica', requirement: NITRO, critter: 'treasure-map',
    description: 'Os mapas de piratas com X marcando o tesouro são quase todos ficção, popularizados por "A Ilha do Tesouro" (1883), de Stevenson. Pergaminho de bordas queimadas, trilha pontilhada, rosa dos ventos girando, barquinho balançando e o X na ilhota do coqueiro.',
    ring: { colors: ['#a16207'], anim: 'none' } },
  { id: 'frame-cassette', kind: 'frame', name: 'Fita Cassete', collection: 'atelie', rarity: 'rara', requirement: NITRO, critter: 'cassette',
    description: 'Nos anos 80 e 90, gravar uma mixtape para alguém era a declaração de amor mais trabalhosa que existia, e todo mundo sabia rebobinar com uma caneta Bic ou um lápis. A fita marrom dá a volta na foto e os carretéis giram.',
    ring: { colors: ['#78350f'], anim: 'none' } },
  { id: 'frame-owl-reader', kind: 'frame', name: 'Corujinha Leitora', collection: 'bichos', rarity: 'épica', requirement: NITRO, critter: 'owl-reader',
    description: 'A coruja é símbolo de sabedoria desde a Grécia antiga, onde acompanhava Atena e estampava as moedas de Atenas. Esta aqui é uma leitora noturna de óculos redondos, com livro aberto nas asas, pilha de livros e lua minguante. Ela pisca quando vira a página.',
    ring: { colors: ['#8b5e3c'], anim: 'none' } },
  { id: 'frame-octopus-hug', kind: 'frame', name: 'Polvo Abraço', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'octopus-hug',
    description: 'O polvo tem três corações, sangue azul e cerca de dois terços dos neurônios espalhados pelos braços, que "pensam" sozinhos. Estes oito braços decidiram que sua foto merece um abraço apertado, com direito a bolhinhas.',
    ring: { colors: ['#fb7185'], anim: 'none' } },
  { id: 'frame-penguin-scarf', kind: 'frame', name: 'Pinguim de Cachecol', collection: 'bichos', rarity: 'rara', requirement: NITRO, critter: 'penguin-scarf',
    description: 'Todo inverno, pinguins-de-magalhães sobem a corrente fria e alguns chegam perdidos às praias do Sul e do Sudeste do Brasil. Este veio preparado: gorro de pompom, cachecol listrado ao vento e neve acumulada no topo da moldura.',
    ring: { colors: ['#dc2626'], anim: 'none' } },
  { id: 'frame-axolotl', kind: 'frame', name: 'Axolote', collection: 'bichos', rarity: 'lendária', requirement: NITRO, critter: 'axolotl',
    description: 'O axolote vive só nos canais de Xochimilco, no México, regenera patas, coração e até partes do cérebro, e passa a vida inteira com cara de filhote. Deitado no alto da moldura, sorrindo, com as guelras de pena balançando na água.',
    ring: { colors: ['#f9a8d4'], anim: 'none' } },
  { id: 'frame-chita', kind: 'frame', name: 'Chita', collection: 'brasil', rarity: 'épica', requirement: NITRO, critter: 'chita',
    description: 'O tecido de algodão barato, estampado com flores enormes, chegou da Índia pelos portugueses e virou a cara do Brasil: vestido de quadrilha, toalha de mesa, cortina de vó e bandeira de Carnaval. Flores amarelas, brancas e azuis sobre vermelho, com ponto de costura.',
    ring: { colors: ['#c81d25'], anim: 'none' } },
  { id: 'frame-azulejo', kind: 'frame', name: 'Azulejo Português', collection: 'brasil', rarity: 'lendária', requirement: NITRO, critter: 'azulejo',
    description: 'Os azulejos azuis e brancos atravessaram o Atlântico e cobriram fachadas inteiras: São Luís do Maranhão tem o maior conjunto de azulejaria portuguesa das Américas e é chamada de Cidade dos Azulejos. Flor central em cobalto, cantos em arco e um brilho de esmalte.',
    ring: { colors: ['#1e40af'], anim: 'none' } },
  { id: 'frame-arara-azul', kind: 'frame', name: 'Arara-Azul', collection: 'brasil', rarity: 'lendária', requirement: NITRO, critter: 'arara',
    description: 'A arara-azul-grande é o maior papagaio do mundo e chegou a ter só cerca de 1.500 indivíduos no Pantanal nos anos 90; graças a projetos de conservação com ninhos artificiais, a população mais que triplicou. Cauda longa, anel amarelo nos olhos e folhas do Pantanal.',
    ring: { colors: ['#1d4ed8'], anim: 'none' } },
  { id: 'frame-ipe', kind: 'frame', name: 'Ipê Amarelo', collection: 'brasil', rarity: 'épica', requirement: NITRO, critter: 'ipe',
    description: 'No auge da seca o ipê perde todas as folhas e floresce de uma vez: por poucos dias a árvore fica só flor e a calçada vira um tapete amarelo. Galhos floridos por cima da foto e pétalas caindo devagar.',
    ring: { colors: ['#eab308'], anim: 'none' } },
  { id: 'frame-bonfim', kind: 'frame', name: 'Fita do Bonfim', collection: 'brasil', rarity: 'rara', requirement: NITRO, critter: 'bonfim',
    description: 'A "medida do Bonfim" nasceu em Salvador no início do século XIX: a fita tinha o comprimento do braço da imagem do Senhor do Bonfim. Hoje se amarra no pulso com três nós, um pedido em cada, e só vale se arrebentar sozinha. Fitinhas coloridas enroladas e as pontas soltas ao vento.',
    ring: { colors: ['#16a34a'], anim: 'none' } },
  { id: 'frame-volpi', kind: 'frame', name: 'Bandeirinhas', collection: 'brasil', rarity: 'lendária', requirement: NITRO, critter: 'volpi',
    description: 'Homenagem a Alfredo Volpi (1896–1988), o pintor de casas que virou mestre da arte moderna brasileira pintando bandeirinhas de festa junina em têmpera, com pigmento misturado à gema de ovo. Duas fileiras encaixadas em cores de terra, com a textura do pincel.',
    ring: { colors: ['#d97a6c'], anim: 'none' } },

  // ---- Patentes (todos os níveis; animadas só 4 e 5) ----
  { id: 'frame-tier-0', kind: 'frame', name: 'Observador', collection: 'patentes', rarity: 'comum', requirement: { type: 'level', min: 0 },
    description: 'Anel de ardósia de quem acaba de chegar. Todo grande nome começa aqui.', ring: { colors: ['#64748b', '#475569', '#64748b'], anim: 'none', width: 0.05 }, alwaysStatic: true },
  { id: 'frame-tier-1', kind: 'frame', name: 'Recruta', collection: 'patentes', rarity: 'comum', requirement: { type: 'level', min: 1 }, fx: 'copper',
    description: 'Cobre recém-forjado com faíscas. O primeiro degrau da jornada.', ring: { colors: ['#b86b35', '#dc8b52', '#b86b35'], anim: 'none', width: 0.06 },
    glow: 'rgba(217,119,6,0.3)' },
  { id: 'frame-tier-2', kind: 'frame', name: 'Escudeiro', collection: 'patentes', rarity: 'rara', requirement: { type: 'level', min: 2 }, fx: 'steel',
    description: 'Aço com reflexo prismático, polido por quem já provou seu valor.', ring: { colors: ['#475569', '#cbd5e1', '#0284c7', '#e2e8f0', '#475569'], anim: 'none', width: 0.06 },
    glow: 'rgba(125,211,252,0.3)' },
  { id: 'frame-tier-3', kind: 'frame', name: 'Cavaleiro', collection: 'patentes', rarity: 'rara', requirement: { type: 'level', min: 3 }, fx: 'goldflare',
    description: 'Ouro escovado com rebites, armadura de quem lidera a linha de frente.', ring: { colors: ['#b48219', '#eab308', '#fef08a', '#b48219'], anim: 'none', width: 0.07 },
    glow: 'rgba(234,179,8,0.35)', ornament: 'laurel' },
  { id: 'frame-tier-4', kind: 'frame', name: 'Imperador', collection: 'patentes', rarity: 'épica', requirement: { type: 'level', min: 4 },
    description: 'Safira lapidada com facetas que giram o brilho e um pulso de luz real.', ring: { colors: ['#0c4a6e', '#0284c7', '#38bdf8', '#0284c7', '#0c4a6e'], anim: 'pulse', width: 0.07 },
    glow: 'rgba(56,189,248,0.55)', fx: 'sapphire' },
  { id: 'frame-tier-5', kind: 'frame', name: 'Grão-Mestre', collection: 'patentes', rarity: 'lendária', requirement: { type: 'level', min: 5 },
    description: 'Disco de acreção, lente gravitacional e estrelas puxadas. O ápice.', ring: { colors: ['#4285F4', '#34A853', '#FBBC05', '#EA4335', '#4285F4'], anim: 'spin', width: 0.08 },
    glow: 'rgba(66,133,244,0.55)', fx: 'singularity' },
];

// ============================================================================
// ANIMAÇÕES DE ABERTURA (10 Nitro + 2 de patente)
// ============================================================================

const INTROS: IntroItem[] = [
  { id: 'intro-blizzard', kind: 'intro', video: 'blizzard', name: 'Nevasca', collection: 'natal', rarity: 'rara', requirement: NITRO,
    description: 'Rajadas de neve em três planos e um cristal de gelo que cresce e se estilhaça.', durationMs: 2200, scene: 'blizzard',
    reveal: { kind: 'curtain', colors: ['rgba(224,242,254,0.95)', 'rgba(125,211,252,0.85)'] },
    particles: { glyph: '❄', mode: 'fall', count: 28, colors: ['#ffffff', '#e0f2fe', '#bae6fd'] } },
  { id: 'intro-gift-unwrap', kind: 'intro', video: 'gift', name: 'Presente Aberto', collection: 'natal', rarity: 'épica', requirement: NITRO,
    description: 'O presente cai, treme, a tampa voa e explode em confete.', durationMs: 2100, scene: 'gift',
    reveal: { kind: 'split', colors: ['#b91c1c', '#15803d'] }, particles: { glyph: '✦', mode: 'burst', count: 18, colors: ['#facc15', '#ffffff'] } },
  { id: 'intro-hell-portal', kind: 'intro', name: 'Portal Infernal', collection: 'infernal', rarity: 'lendária', requirement: NITRO,
    description: 'Brasas em espiral, núcleo incandescente e um anel de fogo que se abre.', durationMs: 2000, scene: 'portal', video: 'portal',
    reveal: { kind: 'iris', colors: ['#1c0a00', '#7f1d1d', '#f97316'] }, particles: { glyph: '✦', mode: 'burst', count: 14 } },
  { id: 'intro-imperial-decree', kind: 'intro', video: 'decree', name: 'Decreto Imperial', collection: 'imperial', rarity: 'épica', requirement: NITRO,
    description: 'A coroa desce, o pergaminho se desenrola e o selo real bate.', durationMs: 2300, scene: 'decree',
    reveal: { kind: 'curtain', colors: ['#3b0764', '#581c87'] }, particles: { glyph: '✦', mode: 'fall', count: 22, colors: ['#facc15', '#fde68a'] } },
  { id: 'intro-star-shower', kind: 'intro', video: 'starshower', name: 'Chuva de Estrelas', collection: 'celestial', rarity: 'rara', requirement: NITRO,
    description: 'Cometas riscam o céu e uma estrela cadente floresce em luz.', durationMs: 2100, scene: 'star-shower',
    particles: { glyph: '★', mode: 'cross', count: 12, colors: ['#fef9c3', '#ffffff', '#a5f3fc'] } },
  { id: 'intro-eclipse', kind: 'intro', video: 'eclipse', name: 'Eclipse', collection: 'celestial', rarity: 'épica', requirement: NITRO,
    description: 'A lua cobre o sol, a coroa acende e o anel de diamante revela o perfil.', durationMs: 2300, scene: 'eclipse',
    reveal: { kind: 'circle', colors: ['#020617', '#0f172a'] }, fx: 'flash' },
  { id: 'intro-speedlines', kind: 'intro', video: 'animecut', name: 'Corte de Anime', collection: 'anime', rarity: 'épica', requirement: NITRO,
    description: 'Painéis diagonais, estouro com retícula e carimbo 見参.', durationMs: 1700, scene: 'anime-cut', fx: 'speedlines' },
  { id: 'intro-fairy-tale', kind: 'intro', video: 'fairy', name: 'Conto de Fadas', collection: 'princess', rarity: 'épica', requirement: NITRO,
    description: 'Uma fada traça uma espiral de brilho, o castelo surge e tudo floresce.', durationMs: 2300, scene: 'fairy',
    reveal: { kind: 'iris', colors: ['#fdf2f8', '#fbcfe8', '#e9d5ff'] }, particles: { glyph: '✧', mode: 'burst', count: 22, colors: ['#f472b6', '#c084fc', '#fde68a'] } },
  { id: 'intro-glitch-boot', kind: 'intro', video: 'glitchboot', name: 'Boot Glitch', collection: 'cyber', rarity: 'épica', requirement: NITRO,
    description: 'O CRT liga, o boot roda e o sinal estabiliza com aberração RGB.', durationMs: 1900, scene: 'glitch-boot',
    reveal: { kind: 'curtain', colors: ['#020617', '#0e7490'] }, fx: 'glitch' },
  { id: 'intro-hyperspace', kind: 'intro', name: 'Vórtice Cósmico', collection: 'cosmico', rarity: 'lendária', requirement: NITRO,
    description: 'Uma nebulosa gira em espiral até explodir em luz.', durationMs: 1900, scene: 'hyperspace', video: 'hyperspace',
    reveal: { kind: 'iris', colors: ['#000000', '#1e1b4b'] }, particles: { glyph: '', mode: 'streak', count: 40, colors: ['#ffffff', '#c4b5fd', '#93c5fd'] } },

  // ---- Novas cenas ----
  { id: 'intro-lurking-monster', kind: 'intro', video: 'monster', name: 'Monstro à Espreita', collection: 'sombras', rarity: 'lendária', requirement: NITRO,
    description: 'Fumaça viva, olhos no escuro e o bote que dispersa as sombras.', durationMs: 2300, scene: 'monster' },
  { id: 'intro-jaguar-claw', kind: 'intro', video: 'jaguar', name: 'Garra de Onça', collection: 'selva', rarity: 'lendária', requirement: NITRO,
    description: 'Olhos na mata, três garras e uma explosão de folhas.', durationMs: 1900, scene: 'jaguar' },
  { id: 'intro-storm', kind: 'intro', name: 'Tempestade', collection: 'selva', rarity: 'épica', requirement: NITRO,
    description: 'Nuvens que rolam, relâmpagos que acendem o céu e a luz voltando.', durationMs: 2200, scene: 'storm', video: 'storm' },
  { id: 'intro-ukiyo-tsunami', kind: 'intro', name: 'Tsunami Ukiyo-e', collection: 'oceano', rarity: 'lendária', requirement: NITRO,
    description: 'Onda gigante em xilogravura japonesa varre a tela.', durationMs: 2400, scene: 'tsunami', video: 'tsunami' },

  { id: 'intro-comeback', kind: 'intro', name: 'Comeback', collection: 'kpop', rarity: 'lendária', requirement: NITRO,
    description: 'Arena no escuro, um holofote acha a silhueta no palco; o mar de lightsticks faz a onda, os lasers cortam a fumaça e o palco explode em contraluz e papel metálico.', durationMs: 2400, video: 'comeback',
    reveal: { kind: 'circle', colors: ['#0f0520', '#581c87'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 24, colors: ['#c084fc', '#f472b6', '#e9d5ff'] } },
  { id: 'intro-aurora-borealis', kind: 'intro', name: 'Aurora Boreal', collection: 'celestial', rarity: 'lendária', requirement: NITRO,
    description: 'Num fiorde gelado, cortinas de aurora ondulam sobre as montanhas espelhadas; uma estrela cadente passa e o céu se dobra numa coroa verde-violeta.', durationMs: 2400, video: 'aurora',
    reveal: { kind: 'circle', colors: ['#020617', '#064e3b'] },
    particles: { glyph: '✦', mode: 'burst', count: 20, colors: ['#5eead4', '#a78bfa', '#ecfeff'] } },
  { id: 'intro-arraia', kind: 'intro', name: 'Arraiá', collection: 'datas', rarity: 'lendária', requirement: NITRO,
    description: 'Noite de São João: bandeirinhas ao vento, a fogueira pega, a quadrilha roda em volta e os rojões estouram em fogos sobre a vila.', durationMs: 2400, video: 'arraia',
    reveal: { kind: 'circle', colors: ['#1e0a24', '#9a3412'] },
    particles: { glyph: '▼', mode: 'burst', count: 24, colors: ['#ef4444', '#facc15', '#3b82f6', '#22c55e'] } },
  { id: 'intro-abyss-dive', kind: 'intro', name: 'Mergulho Abissal', collection: 'oceano', rarity: 'lendária', requirement: NITRO,
    description: 'A câmera afunda dos raios de sol ao breu; um cardume passa, águas-vivas piscam e o abismo acende numa cascata de bioluminescência.', durationMs: 2400, video: 'abyss',
    reveal: { kind: 'circle', colors: ['#000814', '#0e7490'] },
    particles: { glyph: '●', mode: 'burst', count: 22, colors: ['#22d3ee', '#a78bfa', '#5eead4'] } },
  { id: 'intro-level-up', kind: 'intro', name: 'Level Up', collection: 'games', rarity: 'lendária', requirement: NITRO,
    description: 'Orbes de XP enchem a barra até estourar: pilar de luz, pixels voando, "LEVEL UP!" em fonte de fliperama e os atributos subindo.', durationMs: 2400, video: 'levelup',
    reveal: { kind: 'circle', colors: ['#0c0520', '#6d28d9'] }, fx: 'flash',
    particles: { glyph: '■', mode: 'burst', count: 24, colors: ['#facc15', '#4ade80', '#38bdf8'] } },

  // ---- Patentes 4 e 5 ----
  { id: 'intro-transformacao', kind: 'intro', video: 'powerup', name: 'Transformação', collection: 'animes', rarity: 'lendária', requirement: NITRO,
    description: 'A aura dourada sobe, raios estalam, pedras flutuam e a tela treme até explodir em luz.', durationMs: 2300, scene: 'power-up' },
  { id: 'intro-reveillon', kind: 'intro', video: 'reveillon', name: 'Virada de Ano', collection: 'datas', rarity: 'lendária', requirement: NITRO,
    description: 'Contagem 3·2·1 sobre a cidade e o céu explode em fogos.', durationMs: 2700, scene: 'reveillon' },
  { id: 'intro-halloween', kind: 'intro', video: 'halloween', name: 'Noite das Bruxas', collection: 'datas', rarity: 'épica', requirement: NITRO,
    description: 'Lua cheia, névoa, revoada de morcegos e uma abóbora que acende os olhos.', durationMs: 2400, scene: 'halloween' },

  // ---- Novas (Blender) ----
  { id: 'intro-ancient-dragon', kind: 'intro', name: 'Dragão Ancestral', collection: 'games', rarity: 'lendária', requirement: NITRO,
    description: 'Um olho reptiliano se abre no escuro; no pico em chamas o dragão abre as asas e cospe fogo na tela.', durationMs: 2600, video: 'dragon',
    reveal: { kind: 'circle', colors: ['#1c0503', '#7f1d1d'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 22, colors: ['#f97316', '#fbbf24', '#ef4444'] } },
  { id: 'intro-carnaval', kind: 'intro', name: 'Carnaval', collection: 'datas', rarity: 'lendária', requirement: NITRO,
    description: 'Três batidas de surdo abrem o resplendor de plumas atrás da máscara — confete, serpentina e explosão de cor.', durationMs: 2400, video: 'carnaval',
    reveal: { kind: 'circle', colors: ['#3b0764', '#86198f'] },
    particles: { glyph: '●', mode: 'burst', count: 26, colors: ['#ec4899', '#facc15', '#2dd4bf', '#a855f7', '#22c55e'] } },
  { id: 'intro-golaco', kind: 'intro', name: 'Golaço', collection: 'memes', rarity: 'lendária', requirement: NITRO,
    description: 'Falta no ângulo em câmera lenta: a rede estufa, a torcida explode em flashes e o papel picado verde-amarelo cai.', durationMs: 2400, video: 'golaco',
    reveal: { kind: 'circle', colors: ['#052e16', '#15803d'] }, fx: 'flash',
    particles: { glyph: '■', mode: 'burst', count: 24, colors: ['#facc15', '#16a34a', '#2563eb', '#ffffff'] } },
  { id: 'intro-sakura-wind', kind: 'intro', name: 'Cerejeira ao Vento', collection: 'anime', rarity: 'lendária', requirement: NITRO,
    description: 'Uma rajada arranca as pétalas da cerejeira, que giram num redemoinho e explodem em chuva rosa ao pôr do sol.', durationMs: 2400, video: 'sakura',
    reveal: { kind: 'circle', colors: ['#831843', '#f9a8d4'] },
    particles: { glyph: '❀', mode: 'burst', count: 22, colors: ['#f9a8d4', '#fbcfe8', '#ffffff'] } },
  { id: 'intro-tier-4', kind: 'intro', name: 'Ascensão Safira', collection: 'patentes', rarity: 'épica', requirement: { type: 'level', min: 4 },
    description: 'Estilhaços em espiral lapidam uma safira viva; raios estalam nas facetas e tudo estoura em onda de choque.', durationMs: 2300, scene: 'sapphire', video: 'sapphire',
    reveal: { kind: 'iris', colors: ['#020617', '#0c4a6e', '#0284c7'] }, fx: 'glitch',
    particles: { glyph: '◆', mode: 'burst', count: 16, colors: ['#38bdf8', '#e0f2fe'] } },
  { id: 'intro-tier-5', kind: 'intro', name: 'Singularidade Prismática', collection: 'patentes', rarity: 'lendária', requirement: { type: 'level', min: 5 },
    description: 'Um buraco negro devora as estrelas, o disco prismático se curva em lente e tudo colapsa num estouro de espectro.', durationMs: 2600, scene: 'singularity', video: 'singularity',
    reveal: { kind: 'circle', colors: ['#000000', '#111827'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 26, colors: ['#4285F4', '#34A853', '#FBBC05', '#EA4335'] } },
  // pacote "alta fantasia" (120 quadros, 4 s)
  { id: 'intro-selo-arcano', kind: 'intro', video: 'arcano', name: 'Selo Arcano', collection: 'celestial', rarity: 'lendária', requirement: NITRO,
    description: 'Três anéis rúnicos se desenham atrás da foto e giram em sentidos opostos; a estrela de oito pontas acende num clarão dourado e solta sessenta faíscas arcanas.',
    durationMs: 4000, reveal: { kind: 'circle', colors: ['#020617', '#1e3a8a', '#3b82f6'] }, fx: 'flash',
    particles: { glyph: '✦', mode: 'burst', count: 20, colors: ['#7dd3fc', '#fbbf24', '#3b82f6'] } },
  { id: 'intro-chama-espectral', kind: 'intro', video: 'espectral', name: 'Chama Espectral', collection: 'sombras', rarity: 'épica', requirement: NITRO,
    description: 'Uma chama fantasma de miolo negro e bordas violeta e verde-água sobe em volta da foto, gira com a fumaça num redemoinho e se apaga em fiapos.',
    durationMs: 4000, reveal: { kind: 'iris', colors: ['#09090b', '#2e1065', '#8b5cf6'] },
    particles: { glyph: '✧', mode: 'fall', count: 18, colors: ['#2dd4bf', '#8b5cf6'] } },
  { id: 'intro-grimorio-vivo', kind: 'intro', video: 'grimorio', name: 'Grimório Vivo', collection: 'letras', rarity: 'épica', requirement: NITRO,
    description: 'Oito páginas de pergaminho com runas douradas sobem em hélice ao redor da foto, passam na frente e atrás dela e se desfazem em poeira de ouro.',
    durationMs: 4000, reveal: { kind: 'curtain', colors: ['#1c1006', '#78350f', '#f59e0b'] },
    particles: { glyph: '✦', mode: 'fall', count: 20, colors: ['#f59e0b', '#fde68a'] } },
  { id: 'intro-cristais-eter', kind: 'intro', video: 'cristais', name: 'Cristais de Éter', collection: 'celestial', rarity: 'épica', requirement: NITRO,
    description: 'Dez cristais de vidro nascem em arco, flutuam enquanto luzes ciano e magenta orbitam e refratam neles; sete se desfazem e três pequenos ficam pairando.',
    durationMs: 4000, reveal: { kind: 'iris', colors: ['#0b1024', '#0369a1', '#e879f9'] },
    particles: { glyph: '◆', mode: 'burst', count: 16, colors: ['#38bdf8', '#e879f9', '#ffffff'] } },
  { id: 'intro-eclipse-carmesim', kind: 'intro', video: 'carmesim', name: 'Eclipse Carmesim', collection: 'infernal', rarity: 'lendária', requirement: NITRO,
    description: 'Uma fenda de luz rasga o vazio e revela um eclipse vermelho e violeta; a coroa ferve, brasas sobem e a fenda se fecha num único ponto de luz.',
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
    description: 'Pixels quadrados com sombra dura, no clima dos jogos de blocos.', font: 'blocos', effect: 'block' },
  { id: 'font-arcade', kind: 'font', name: 'Arcade 8-bit', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Letreiro de fliperama dos anos 80.', font: 'arcade', effect: 'block' },
  { id: 'font-orbital', kind: 'font', name: 'Orbital', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Painel de nave com brilho neon.', font: 'orbit', effect: 'glow' },
  { id: 'font-cursiva', kind: 'font', name: 'Cursiva', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    description: 'Assinatura caprichada.', font: 'cursiva' },
  { id: 'font-imperial', kind: 'font', name: 'Imperial', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    description: 'Letras romanas em ouro escovado.', font: 'imperial', effect: 'chrome' },
  { id: 'font-terror', kind: 'font', name: 'Terror', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Escorrendo como pôster de filme B.', font: 'terror', effect: 'drip' },
  { id: 'font-rua', kind: 'font', name: 'Rua', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Grafite em bloco com sombra 3D.', font: 'rua', effect: 'street' },
  { id: 'font-neon', kind: 'font', name: 'Neon Retrô', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Tubos de neon de letreiro antigo.', font: 'neon', effect: 'neon' },
  { id: 'font-gibi', kind: 'font', name: 'Gibi', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    description: 'Balão de história em quadrinhos.', font: 'gibi', effect: 'outline' },
  { id: 'font-glitch', kind: 'font', name: 'Glitch', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Sinal corrompido com aberração RGB.', font: 'glitch' },
  { id: 'font-gotica', kind: 'font', name: 'Gótica', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Fraktur medieval de manuscrito.', font: 'gotica' },
  { id: 'font-manuscrito', kind: 'font', name: 'Manuscrito', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    description: 'Escrito à mão no caderno.', font: 'manuscrito' },
  // ---- Novos (dez/2026) ----
  { id: 'font-holografico', kind: 'font', name: 'Holográfico', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    description: 'Como o selo holográfico das figurinhas brilhantes e dos cartões de crédito: o arco-íris escorre pelas letras conforme a luz "vira". Letra larga e grossa para o brilho aparecer.',
    font: 'holo', effect: 'holo' },
  { id: 'font-glitch-rgb', kind: 'font', name: 'Glitch RGB', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Fita VHS gasta e cabo mal encaixado: os canais vermelho e ciano se separam por um instante e voltam. Fonte de terminal antigo, de quando o monitor ainda tinha fósforo.',
    font: 'crt', effect: 'rgbsplit' },
  { id: 'font-neon-piscando', kind: 'font', name: 'Néon Piscando', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Aquele letreiro de bar de esquina com um tubo mal soldado: acende, treme, apaga meio segundo e volta. Gás néon de verdade fica laranja; este aqui pega a cor do seu tema.',
    font: 'tubo', effect: 'flicker' },
  { id: 'font-caligrafia-dourada', kind: 'font', name: 'Caligrafia Dourada', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    description: 'Pena de bico flexível e folha de ouro, como nos convites de casamento e nas capitulares dos manuscritos iluminados. Um fio de brilho atravessa a assinatura de tempos em tempos.',
    font: 'caligrafia', effect: 'gilded' },
  { id: 'font-pixel-crt', kind: 'font', name: 'Pixel CRT', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Pixel 8-bit numa TV de tubo: linhas de varredura atravessando as letras e um leve brilho de fósforo. O console ligado na TV da sala, sábado de manhã.',
    font: 'pixcrt', effect: 'crt' },
  { id: 'font-fogo-vivo', kind: 'font', name: 'Fogo Vivo', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    description: 'Letras chamuscadas com as bordas queimadas e um fogo que sobe por dentro, do vermelho-brasa ao amarelo. Cuidado ao passar o mouse.',
    font: 'brasa', effect: 'fire' },
  { id: 'font-gelo', kind: 'font', name: 'Gelo', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Fonte chamada Iceland, de fato. Letras de cristal azul com um reflexo frio deslizando, como placa de gelo no sol da manhã.',
    font: 'gelo', effect: 'ice' },
  { id: 'font-maquina-escrever', kind: 'font', name: 'Máquina de Escrever', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Tipo gasto da fita de tinta, letras que batem um pouco tortas e o cursor piscando no fim, esperando a próxima frase. Para quem ainda sente falta do "plim" no fim da linha.',
    font: 'datilo', effect: 'caret' },
  { id: 'font-aquarela', kind: 'font', name: 'Aquarela', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Pincel molhado no papel de algodão: o pigmento escorre de rosa a azul e a borda se espalha num halo d\'água. Letra de mão de caderno de artista.',
    font: 'aquarela', effect: 'watercolor' },
  { id: 'font-graffiti', kind: 'font', name: 'Graffiti', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Lata de spray no muro: contorno grosso, a névoa da tinta em volta (o overspray) e aquele preenchimento falhado. Homenagem ao grafite paulistano, um dos mais respeitados do mundo.',
    font: 'spray', effect: 'spray' },
  // ---- Novos (dez/2026, 2ª leva) ----
  { id: 'font-editorial', kind: 'font', name: 'Editorial', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Serifa fina em itálico, de capa de revista. Discreta, elegante e sem efeito nenhum: só a letra bem desenhada.',
    font: 'editorial' },
  { id: 'font-geometrica', kind: 'font', name: 'Geométrica', collection: 'tipografia', rarity: 'comum', requirement: NITRO,
    description: 'Sem serifa larga e redonda, de marca de tecnologia. Limpa, pesada e moderna.',
    font: 'geo' },
  { id: 'font-art-deco', kind: 'font', name: 'Art Déco', collection: 'tipografia', rarity: 'lendária', requirement: NITRO,
    description: 'Letras finas dos anos 20 em latão polido, com o fio duplo dos letreiros de cinema antigo e dos elevadores de prédio do centro.',
    font: 'deco', effect: 'deco' },
  { id: 'font-giz', kind: 'font', name: 'Giz de Lousa', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Escrito com giz no quadro-negro: traço falhado, pó em volta das letras e aquela vontade de apagar com a mão.',
    font: 'giz', effect: 'chalk' },
  { id: 'font-chiclete', kind: 'font', name: 'Chiclete', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Letras infladas como bolha de chiclete, com volume, brilho em cima e sombra gordinha embaixo.',
    font: 'bolha', effect: 'bubble' },
  { id: 'font-estencil', kind: 'font', name: 'Estêncil', collection: 'tipografia', rarity: 'rara', requirement: NITRO,
    description: 'Molde vazado de caixote militar e de pichação com régua: letras cortadas e tinta borrifada por cima.',
    font: 'estencil', effect: 'stencil' },
  { id: 'font-vaporwave', kind: 'font', name: 'Vaporwave', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Rosa e ciano de pôr do sol em VHS, com a sombra deslocada de quem gravou por cima da fita. A estética dos anos 90 que a internet não deixa morrer.',
    font: 'vapor', effect: 'vapor' },
  { id: 'font-letreiro', kind: 'font', name: 'Letreiro de Cinema', collection: 'tipografia', rarity: 'épica', requirement: NITRO,
    description: 'Fachada de cinema de rua com lâmpadas acesas em volta do nome do filme. Estreia hoje: você.',
    font: 'letreiro', effect: 'marquee' },
];

// ============================================================================
// TEMAS DE APP (16) — cores em components/nitro/themes.css
// ============================================================================

const THEMES: ThemeItem[] = [
  { id: 'theme-kwai', kind: 'theme', name: 'Laranja Elétrico', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'Laranja e rosa vibrantes, na vibe dos apps de vídeo curto.', mode: 'dark', swatch: ['#ff7a1a', '#ee0979', '#1a0b07'] },
  { id: 'theme-infernal', kind: 'theme', name: 'Infernal', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    description: 'Brasas sobre preto vulcânico.', mode: 'dark', swatch: ['#ef4444', '#7f1d1d', '#140303'] },
  { id: 'theme-blocos', kind: 'theme', name: 'Mundo de Blocos', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'Grama, terra e pixels — clima de sandbox.', mode: 'dark', swatch: ['#5fbf3a', '#6b4423', '#2a1c0f'] },
  { id: 'theme-cafe', kind: 'theme', name: 'Café Expresso', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Marrom torrado com creme.', mode: 'dark', swatch: ['#c8915b', '#4a2f1f', '#1c120c'] },
  { id: 'theme-latte', kind: 'theme', name: 'Café com Leite', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Bege suave e aconchegante.', mode: 'light', swatch: ['#a0673d', '#e9d5c1', '#fbf6f0'] },
  { id: 'theme-espacial', kind: 'theme', name: 'Espacial', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    description: 'Nebulosa roxa e campo de estrelas.', mode: 'dark', swatch: ['#8b5cf6', '#1e1b4b', '#050816'] },
  { id: 'theme-soft-blue', kind: 'theme', name: 'Soft Blue Clean', collection: 'temas', rarity: 'comum', requirement: NITRO,
    description: 'Branco limpo com azul suave.', mode: 'light', swatch: ['#3b82f6', '#dbeafe', '#f8fbff'] },
  { id: 'theme-algodao', kind: 'theme', name: 'Algodão Doce', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Rosa e pêssego, doce e claro.', mode: 'light', swatch: ['#ec4899', '#fde2e4', '#fff1e6'] },
  { id: 'theme-menta', kind: 'theme', name: 'Menta Gelada', collection: 'temas', rarity: 'comum', requirement: NITRO,
    description: 'Verde-água e azul gelo.', mode: 'light', swatch: ['#14b8a6', '#ccfbf1', '#eef6ff'] },
  { id: 'theme-lavanda', kind: 'theme', name: 'Lavanda', collection: 'temas', rarity: 'comum', requirement: NITRO,
    description: 'Lilás claro e sereno.', mode: 'light', swatch: ['#8b5cf6', '#ede9fe', '#f8f7ff'] },
  { id: 'theme-aurora', kind: 'theme', name: 'Aurora Boreal', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'Faixas verdes e violetas no céu polar.', mode: 'dark', swatch: ['#2dd4bf', '#7c3aed', '#04111f'] },
  { id: 'theme-synthwave', kind: 'theme', name: 'Synthwave', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'Magenta, ciano e horizonte retrô.', mode: 'dark', swatch: ['#f472b6', '#22d3ee', '#12001f'] },
  { id: 'theme-crepusculo', kind: 'theme', name: 'Crepúsculo', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Pôr do sol roxo e laranja.', mode: 'dark', swatch: ['#fb923c', '#9333ea', '#1a0b24'] },
  { id: 'theme-floresta', kind: 'theme', name: 'Floresta Noturna', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Verde musgo sob a lua.', mode: 'dark', swatch: ['#4ade80', '#14532d', '#06140d'] },
  { id: 'theme-oceano', kind: 'theme', name: 'Mar Profundo', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Azul abissal com brilho ciano.', mode: 'dark', swatch: ['#38bdf8', '#03346e', '#021526'] },
  { id: 'theme-terminal', kind: 'theme', name: 'Terminal', collection: 'temas', rarity: 'comum', requirement: NITRO,
    description: 'Preto e verde fósforo.', mode: 'dark', swatch: ['#22c55e', '#052e16', '#000000'] },
  // ---- Novos (dez/2026) ----
  { id: 'theme-sepia', kind: 'theme', name: 'Sépia Analógico', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'O sépia nasceu da tinta da siba e virou o tom das fotos de álbum de família: viragem química que fazia a prata durar mais. Papel amarelado, grão de filme e vinheta nas bordas — o feed com cheiro de gaveta da avó.',
    mode: 'light', swatch: ['#8b5a2b', '#e6d2ac', '#f3e6cc'] },
  { id: 'theme-matcha', kind: 'theme', name: 'Matcha', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Inspirado no chadō, a cerimônia do chá japonesa: folhas sombreadas, moídas na pedra e batidas com o chasen até espumar. Verde vivo sobre creme, com ripas de bambu ao fundo. Leia devagar.',
    mode: 'light', swatch: ['#5b8a2e', '#e7ecd2', '#f6f5e8'] },
  { id: 'theme-vaporwave', kind: 'theme', name: 'Vaporwave', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'A estética que saiu de "Floral Shoppe" (Macintosh Plus, 2011): elevador de shopping dos anos 90 tocando em câmera lenta. Céu pastel, sol listrado e grade verde-água até o horizonte. Ａｅｓｔｈｅｔｉｃ.',
    mode: 'light', swatch: ['#d946ef', '#c4f1f9', '#fbe7ff'] },
  { id: 'theme-noir', kind: 'theme', name: 'Noir', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'Cinema policial dos anos 40: chiaroscuro herdado do expressionismo alemão, fumaça de cigarro e a luz da rua entrando em listras pela persiana. Tudo em preto e branco — menos o batom vermelho.',
    mode: 'dark', swatch: ['#e11d48', '#1c1c1c', '#050505'] },
  { id: 'theme-rio', kind: 'theme', name: 'Pôr do Sol no Rio', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    description: 'No Arpoador o povo aplaude quando o sol some atrás do Dois Irmãos — tradição carioca desde os anos 70. Céu de laranja a magenta, morros recortados e aquele dourado de fim de tarde que ninguém consegue fotografar direito.',
    mode: 'dark', swatch: ['#fb923c', '#9d2b6a', '#1f0b1c'] },
  { id: 'theme-kraft', kind: 'theme', name: 'Papel Kraft', collection: 'temas', rarity: 'comum', requirement: NITRO,
    description: 'Kraft é "força" em alemão e sueco: o processo de Carl Dahl (1879) deixou a fibra longa e o papel marrom quase indestrutível. Fibras à mostra, tinta preta e o vermelho de carimbo — caderno de rascunho de quem escreve à mão.',
    mode: 'light', swatch: ['#b91c1c', '#bf9a68', '#cfae7f'] },
  { id: 'theme-neon-tokyo', kind: 'theme', name: 'Neon Tokyo', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    description: 'Uma viela de Shinjuku depois da meia-noite: letreiros verticais em magenta, ciano e amarelo, chuva fina riscando a tela e o reflexo deles no asfalto molhado. O cyberpunk que já existe de verdade.',
    mode: 'dark', swatch: ['#ff2e88', '#22d3ee', '#0b0820'] },
  { id: 'theme-vidro', kind: 'theme', name: 'Vidro', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    description: 'Glassmorphism no espírito dos iPhones: o papel de parede em malha de azul, rosa e âmbar aparece através de painéis de vidro fosco, com desfoque, cor saturada e um fio de luz na borda de cima. Tudo flutua, nada pesa.',
    mode: 'light', swatch: ['#007aff', '#ff9ec7', '#eaf2ff'] },
  { id: 'theme-vidro-noite', kind: 'theme', name: 'Vidro Noturno', collection: 'temas', rarity: 'lendária', requirement: NITRO,
    description: 'O Vidro com a tela no modo escuro: azul, violeta e rosa brilhando por trás de painéis esfumados, como um iPhone à meia-noite. Contraste alto, reflexo sutil e aquela profundidade de camadas empilhadas.',
    mode: 'dark', swatch: ['#0a84ff', '#bf5af2', '#0b1030'] },
  { id: 'theme-alto-contraste', kind: 'theme', name: 'Alto Contraste', collection: 'temas', rarity: 'comum', requirement: NITRO,
    description: 'Feito para ler sem esforço: preto absoluto, texto branco e destaque amarelo, acima da razão 7:1 do nível AAA das diretrizes de acessibilidade (WCAG). Foco grosso e links sublinhados. Bonito é quem enxerga.',
    mode: 'dark', swatch: ['#ffd60a', '#ffffff', '#000000'] },
  { id: 'theme-cerrado', kind: 'theme', name: 'Cerrado', collection: 'temas', rarity: 'épica', requirement: NITRO,
    description: 'A savana mais rica do mundo, berço das águas de oito das doze bacias do Brasil. Terra vermelha, galhos tortos de casca grossa contra o céu da seca e o sol baixo de agosto no Planalto Central.',
    mode: 'dark', swatch: ['#e8892f', '#a3432a', '#3a160a'] },
  { id: 'theme-dracula-soft', kind: 'theme', name: 'Dracula Soft', collection: 'temas', rarity: 'rara', requirement: NITRO,
    description: 'Homenagem ao Dracula, o tema de código aberto criado pelo brasileiro Zeno Rocha em 2013 e usado em centenas de editores. Mesma paleta roxo, rosa e verde, com o fundo um tom mais macio para longas madrugadas.',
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
    description: 'Cem posts publicados. Na Roma antiga, o centurião comandava cem homens; aqui você comandou cem ideias até o botão de publicar. A tag não se compra, nem com Nitro: só escrevendo.',
    icon: 'star', bg: 'linear-gradient(90deg,#1e3a8a,#2563eb)', fg: '#dbeafe', border: '#93c5fd' },
  { id: 'tag-coracao-cheio', kind: 'tag', name: 'Coração Cheio', label: 'Coração Cheio', collection: 'conquistas', category: 'Conquista', rarity: 'épica',
    requirement: { type: 'achievement', key: 'likes-500' },
    description: 'Quinhentas curtidas recebidas, uma por uma, de gente que parou o dedo no seu post. O coraçãozinho foi desenhado em 2015 quando a estrela virou coração no Twitter; o seu já transbordou.',
    icon: 'sparkles', bg: 'linear-gradient(90deg,#9f1239,#f43f5e)', fg: '#ffe4e6', border: '#fda4af' },
  { id: 'tag-voz-da-galera', kind: 'tag', name: 'Voz da Galera', label: 'Voz da Galera', collection: 'conquistas', category: 'Conquista', rarity: 'épica',
    requirement: { type: 'achievement', key: 'followers-100' },
    description: 'Cem pessoas escolheram ouvir você. É uma sala de aula cheia, um ônibus lotado, um auditório pequeno, todos esperando o próximo post. Não tem atalho: só aparece para quem chega lá.',
    icon: 'zap', bg: 'linear-gradient(90deg,#4c1d95,#7c3aed)', fg: '#ede9fe', border: '#c4b5fd' },
  { id: 'tag-veterano', kind: 'tag', name: 'Veterano', label: 'Veterano', collection: 'conquistas', category: 'Conquista', rarity: 'lendária',
    requirement: { type: 'achievement', key: 'veteran-1y' },
    description: 'Um ano inteiro de Insight: viu tema novo nascer, bug virar piada interna e a timeline mudar de cara mais de uma vez. A patente de quem estava lá antes de virar moda.',
    icon: 'crown', bg: 'linear-gradient(90deg,#713f12,#a16207,#713f12)', fg: '#fef3c7', border: '#fbbf24', shimmer: true },
];

const ACHIEVEMENT_FRAMES: FrameItem[] = [
  { id: 'frame-louros-veterano', kind: 'frame', name: 'Louros do Veterano', collection: 'conquistas', rarity: 'lendária',
    requirement: { type: 'achievement', key: 'veteran-1y' }, fx: 'goldflare',
    description: 'Nos jogos de Delfos, o vencedor não levava ouro: levava uma coroa de louro, a planta de Apolo. Bronze envelhecido e folhas que brilham uma vez por volta, para quem completou um ano por aqui.',
    ring: { colors: ['#78350f', '#b45309', '#fcd34d', '#b45309', '#78350f'], anim: 'shimmer', width: 0.06 },
    glow: 'rgba(245,158,11,0.35)', ornament: 'laurel' },
];

// ============================================================================
// BANNERS — luz do Blender (banner.py) e cenas desenhadas (banner_scenes.py)
// ============================================================================

const BANNERS: BannerItem[] = [
  { id: 'banner-aurora', kind: 'banner', name: 'Aurora Boreal', collection: 'celestial', rarity: 'lendária', requirement: NITRO, video: 'aurora',
    colors: ['#022c22', '#0f766e', '#4c1d95'],
    description: 'Vento solar batendo no campo magnético da Terra a 100 km de altura: oxigênio acende verde, nitrogênio acende roxo. Os sámi diziam para não assobiar debaixo dela. As cortinas aqui ondulam num loop sem emenda.' },
  { id: 'banner-nebula', kind: 'banner', name: 'Berçário de Estrelas', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, video: 'nebula',
    colors: ['#0b0820', '#4c1d95', '#be185d'],
    description: 'Nuvens de gás e poeira como os Pilares da Criação, que o Hubble fotografou em 1995 e o James Webb refotografou em 2022. Dentro delas, estrelas estão nascendo agora — devagar, como tudo no espaço.' },
  { id: 'banner-brasas', kind: 'banner', name: 'Mar de Brasas', collection: 'infernal', rarity: 'épica', requirement: NITRO, video: 'embers',
    colors: ['#1c0a05', '#7c2d12', '#f97316'],
    description: 'A fogueira já baixou e virou um tapete de brasa que respira: o carvão brilha quando o ar passa e apaga quando ele vai embora. Fagulhas sobem o tempo todo. Quente demais para pisar.' },
  { id: 'banner-abismo', kind: 'banner', name: 'Luz no Abismo', collection: 'oceano', rarity: 'épica', requirement: NITRO, video: 'abyss',
    colors: ['#020617', '#0c4a6e', '#22d3ee'],
    description: 'Abaixo de 200 metros começa a zona do crepúsculo, onde a luz do sol chega em feixes finos e quase tudo que brilha é bioluminescência. Raios atravessando a água e plâncton aceso, para quem gosta do fundo.' },
  { id: 'banner-plasma', kind: 'banner', name: 'Tempestade de Plasma', collection: 'cyber', rarity: 'épica', requirement: NITRO, video: 'plasma',
    colors: ['#0b0820', '#6d28d9', '#22d3ee'],
    description: 'O quarto estado da matéria, o mesmo dos relâmpagos e da globo de plasma que Nikola Tesla inventou nos anos 1890. Filamentos de magenta e ciano atravessando a tela, como uma tempestade elétrica presa num vidro.' },
  // ---- cenas (scripts/nitro-blender/banner_scenes.py) ----
  { id: 'banner-ipe', kind: 'banner', name: 'Ipê em Flor', collection: 'brasil', rarity: 'lendária', requirement: NITRO, video: 'ipe',
    colors: ['#1b1f4a', '#d66e6e', '#f5be1e'],
    description: 'O ipê-amarelo floresce no auge da seca, entre agosto e setembro, quando a árvore já perdeu todas as folhas: fica só flor. Dura uns dez dias e vira tapete no chão. É a árvore símbolo do Brasil desde 1961 e o lembrete de que o melhor às vezes chega no pior momento.' },
  { id: 'banner-cerrado', kind: 'banner', name: 'Cerrado Dourado', collection: 'brasil', rarity: 'épica', requirement: NITRO, video: 'cerrado',
    colors: ['#22184a', '#e26e46', '#ffd27a'],
    description: 'Árvores de tronco torto e casca grossa, desenhadas pelo fogo e pela seca, e uma chapada de topo reto no horizonte — como as da Chapada dos Veadeiros. O cerrado é a savana mais rica do mundo e o berço das águas do Brasil. O sol treme no calor e a poeira dourada fica no ar.' },
  { id: 'banner-encontro', kind: 'banner', name: 'Encontro das Águas', collection: 'brasil', rarity: 'épica', requirement: NITRO, video: 'encontro',
    colors: ['#0e0906', '#3c2414', '#b48050'],
    description: 'Perto de Manaus, o Rio Negro (escuro como chá) encontra o Solimões (cor de barro) e os dois correm lado a lado por uns 6 km sem se misturar: mudam a temperatura, a velocidade e a densidade. Visto de cima, com a floresta nas margens e os fiapos de barro tentando entrar no escuro.' },
  { id: 'banner-lencois', kind: 'banner', name: 'Lençóis ao Luar', collection: 'brasil', rarity: 'épica', requirement: NITRO, video: 'lencois',
    colors: ['#060a1e', '#28385f', '#c8d2ec'],
    description: 'Nos Lençóis Maranhenses, a chuva do começo do ano enche as lagoas entre as dunas de areia branca — que parecem um deserto, mas recebem mais chuva que muito lugar verde. De noite a lua faz tudo virar prata, e o vento leva a areia das cristas devagarinho.' },
  { id: 'banner-vagalumes', kind: 'banner', name: 'Floresta de Vaga-lumes', collection: 'selva', rarity: 'épica', requirement: NITRO, video: 'vagalumes',
    colors: ['#040c12', '#0c1e1e', '#c8ff5a'],
    description: 'Em algumas florestas do mundo, como nas Smoky Mountains (EUA) e em mangues da Tailândia, milhares de vaga-lumes piscam em sincronia, numa onda que atravessa as árvores. É um código de namoro: cada espécie tem o seu ritmo. Aqui a onda corre da esquerda para a direita, sem parar.' },
  { id: 'banner-biolum', kind: 'banner', name: 'Mar Bioluminescente', collection: 'oceano', rarity: 'lendária', requirement: NITRO, video: 'biolum',
    colors: ['#02080e', '#0a3c5a', '#5af0ff'],
    description: 'Quando a onda quebra, microalgas chamadas dinoflagelados levam um susto e acendem em azul. Acontece de verdade nas Maldivas, em Porto Rico e, às vezes, até no litoral brasileiro. A praia de noite vira céu, e cada onda que chega acende de novo.' },
  { id: 'banner-biblioteca', kind: 'banner', name: 'Biblioteca Flutuante', collection: 'letras', rarity: 'épica', requirement: NITRO, video: 'biblioteca',
    colors: ['#100906', '#3c2414', '#f0dcb4'],
    description: 'Estantes até o teto, uma vela acesa e as páginas que resolveram sair dos livros para ler você. A biblioteca de Alexandria tinha centenas de milhares de rolos; a sua começa com o próximo capítulo. Poeira dourada na luz e o cheiro de papel velho incluído.' },
  { id: 'banner-cristal', kind: 'banner', name: 'Jardim de Cristal', collection: 'princess', rarity: 'épica', requirement: NITRO, video: 'cristal',
    colors: ['#06041a', '#3c2878', '#8cdcff'],
    description: 'Inspirado na Caverna dos Cristais de Naica, no México, onde cristais de gipsita passam de 10 metros e cresceram por meio milhão de anos. Aqui eles são menores, coloridos, e uma faixa de luz atravessa as faces enquanto o arco-íris escapa pelas pontas.' },
  { id: 'banner-galaxia', kind: 'banner', name: 'Galáxia Espiral', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, video: 'galaxia',
    colors: ['#020310', '#1e2a6e', '#ffe6c8'],
    description: 'Braços azuis de estrelas jovens, faixas de poeira escura e um núcleo dourado de estrelas velhas. A Via Láctea tem uns 100 mil anos-luz e leva 230 milhões de anos para dar uma volta; aqui ela gira um pouquinho a cada loop, com berçários cor-de-rosa ao longo dos braços.' },
  { id: 'banner-horizonte', kind: 'banner', name: 'Horizonte de Eventos', collection: 'cosmico', rarity: 'lendária', requirement: NITRO, video: 'horizonte',
    colors: ['#020206', '#78200a', '#ffd296'],
    description: 'Um buraco negro com disco de acreção: o gás gira tão rápido que esquenta a milhões de graus, e o lado que vem na nossa direção brilha mais (efeito Doppler). A gravidade entorta a luz da parte de trás do disco num arco por cima da sombra — o mesmo anel que o Event Horizon Telescope fotografou em 2019.' },
  { id: 'banner-neon', kind: 'banner', name: 'Chuva de Neon', collection: 'cyber', rarity: 'épica', requirement: NITRO, video: 'neon',
    colors: ['#0a0614', '#c81e8c', '#28dcff'],
    description: 'Uma janela de apartamento numa cidade que nunca dorme: letreiros desfocados, gotas paradas no vidro mostrando a rua de cabeça para baixo e outras que escorrem deixando rastro. Lá fora a chuva cai em diagonal. Trilha sonora de lo-fi opcional.' },
  { id: 'banner-synthwave', kind: 'banner', name: 'Grade Synthwave', collection: 'cyber', rarity: 'épica', requirement: NITRO, video: 'synthwave',
    colors: ['#0a041e', '#ff46a0', '#ffe46e'],
    description: 'O sol listrado se pondo atrás de montanhas, uma grade infinita que corre na sua direção e linhas de varredura de monitor de tubo. É o futuro como a gente imaginava em 1985, de capa de fita VHS e trilha de sintetizador — o estilo que voltou com o synthwave nos anos 2010.' },
  { id: 'banner-reveillon', kind: 'banner', name: 'Céu de Réveillon', collection: 'datas', rarity: 'lendária', requirement: NITRO, video: 'reveillon',
    colors: ['#04040e', '#1a1c46', '#ffdc78'],
    description: 'Meia-noite na praia: fogos estourando sobre o mar, a orla toda acesa e o reflexo tremendo na água. A tradição de pular sete ondas vem das oferendas a Iemanjá, e a roupa branca, dos terreiros de umbanda dos anos 1970. Só aparece na loja entre 26 de dezembro e 10 de janeiro.' },
  { id: 'banner-saojoao', kind: 'banner', name: 'Noite de São João', collection: 'datas', rarity: 'épica', requirement: NITRO, video: 'saojoao',
    colors: ['#08081e', '#3c1c3c', '#ff8c28'],
    description: 'Bandeirinhas de papel balançando, céu estrelado de junho e a fogueira de São João soltando fagulhas — que, conta a tradição, Isabel acendeu para avisar Maria que o filho tinha nascido. Caruaru e Campina Grande disputam o maior São João do mundo. Balão fica de fora: soltar é crime ambiental desde a Lei 9.605, de 1998. Disponível em junho e julho.' },
  { id: 'banner-halloween', kind: 'banner', name: 'Névoa de Halloween', collection: 'datas', rarity: 'épica', requirement: NITRO, video: 'halloween',
    colors: ['#0a0416', '#3c1446', '#ffbe78'],
    description: 'Lua cheia cor de abóbora, árvores secas, lápides e uma névoa roxa rastejando pelo chão. Os morcegos cruzam o céu e, se você olhar com atenção, olhos se abrem no escuro e piscam de volta. Vem do Samhain celta, quando o véu entre os mundos ficava fino. De 15 de outubro a 5 de novembro.' },
  { id: 'banner-neve', kind: 'banner', name: 'Neve de Dezembro', collection: 'natal', rarity: 'épica', requirement: NITRO, video: 'neve',
    colors: ['#080e24', '#283c70', '#dce6fa'],
    description: 'Montanhas nevadas, pinheiros com pisca-pisca e uma cabana com a janela acesa no meio da floresta. A neve cai em três camadas, a de perto mais rápida. Natal de cartão-postal — no Brasil é 35 °C, mas a gente finge. Disponível de 1º de dezembro a 6 de janeiro.' },
  // ---- conquistas ----
  { id: 'banner-constelacao', kind: 'banner', name: 'Constelação Pessoal', collection: 'conquistas', rarity: 'épica',
    requirement: { type: 'achievement', key: 'followers-100' }, video: 'constelacao',
    colors: ['#03061a', '#3a3c82', '#dce6ff'],
    description: 'Cada povo ligou as estrelas do seu jeito: os tupi-guarani viam uma ema onde os gregos viam o Escorpião. Esta é "A Pena", traçada linha por linha sobre a Via Láctea, para quem juntou cem pessoas olhando para o mesmo céu. Só com 100 seguidores; não se compra.' },
  { id: 'banner-arquivo', kind: 'banner', name: 'Arquivo Infinito', collection: 'conquistas', rarity: 'rara',
    requirement: { type: 'achievement', key: 'posts-100' }, video: 'arquivo',
    colors: ['#120c0a', '#46281a', '#ffc878'],
    description: 'Em "A Biblioteca de Babel" (1941), Jorge Luis Borges imaginou uma biblioteca com todos os livros possíveis, em corredores que nunca acabam. Este corredor anda devagar entre estantes e luminárias, para quem já escreveu cem posts. Só com 100 posts publicados; não se compra.' },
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
