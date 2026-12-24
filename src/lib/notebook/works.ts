/**
 * Obras publicadas no Insight: livros, poesia, contos e o resto no MESMO
 * formato (capa, sinopse, índice e partes). Tipos e rótulos usados pelo
 * Notebook, pelas páginas públicas e pelo perfil.
 */
import type { NotebookItem, NotebookTemplate } from './types';

export type WorkKind = 'livro' | 'poesia' | 'contos' | 'cronicas' | 'artigos' | 'roteiro' | 'outro';
export type WorkStatus = 'andamento' | 'completo' | 'pausa';

export const WORK_KINDS: { id: WorkKind; label: string; part: string; parts: string }[] = [
  { id: 'livro', label: 'Livro', part: 'capítulo', parts: 'capítulos' },
  { id: 'poesia', label: 'Poesia', part: 'poema', parts: 'poemas' },
  { id: 'contos', label: 'Contos', part: 'conto', parts: 'contos' },
  { id: 'cronicas', label: 'Crônicas', part: 'crônica', parts: 'crônicas' },
  { id: 'artigos', label: 'Artigos', part: 'artigo', parts: 'artigos' },
  { id: 'roteiro', label: 'Roteiro', part: 'cena', parts: 'cenas' },
  { id: 'outro', label: 'Outro', part: 'parte', parts: 'partes' },
];
export const WORK_STATUS: { id: WorkStatus; label: string }[] = [
  { id: 'andamento', label: 'Em andamento' },
  { id: 'completo', label: 'Completo' },
  { id: 'pausa', label: 'Em pausa' },
];

export const kindDef = (k: string | null | undefined) => WORK_KINDS.find((x) => x.id === k) || WORK_KINDS[WORK_KINDS.length - 1];
export const statusLabel = (s: string | null | undefined) => WORK_STATUS.find((x) => x.id === s)?.label || 'Em andamento';

/** modelos de texto que viram parte de uma obra */
export const PART_TEMPLATES: NotebookTemplate[] = ['chapter', 'poem', 'markdown', 'screenplay', 'article', 'journal'];

export interface Work {
  id: string;
  profile_id: string;
  item_id: string | null;
  title: string;
  kind: WorkKind;
  synopsis: string;
  cover_url: string | null;
  cover_color: string | null;
  genre: string;
  status: WorkStatus;
  to_feed: boolean;
  is_public: boolean;
  /** public: todos os logados (Leituras e feed) · followers: só quem segue o autor · link: só com o link */
  visibility: WorkVisibility;
  followers_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkPart {
  id: string;
  work_id: string;
  item_id: string | null;
  position: number;
  title: string;
  words: number;
  published_at: string | null;
  released_at: string | null;
  post_id: string | null;
  source_updated_at: string | null;
  updated_at: string;
}

export type WorkVisibility = 'public' | 'followers' | 'link';
export const WORK_VISIBILITY: { id: WorkVisibility; label: string; hint: string }[] = [
  { id: 'public', label: 'Pública', hint: 'Qualquer pessoa logada lê; aparece em Leituras, na sua vitrine e pode ir ao feed.' },
  { id: 'followers', label: 'Só seguidores', hint: 'Só quem segue você lê. Fica fora de Leituras e do feed.' },
  { id: 'link', label: 'Por link', hint: 'Só quem tem o link lê. Fica fora de Leituras, da vitrine e do feed.' },
];
export const WORK_COLUMNS = 'id, profile_id, item_id, title, kind, synopsis, cover_url, cover_color, genre, status, to_feed, is_public, visibility, followers_count, published_at, created_at, updated_at';
export const PART_META_COLUMNS = 'id, work_id, item_id, position, title, words, published_at, released_at, post_id, source_updated_at, updated_at';

/** tipo de obra sugerido pelo projeto ou pelos textos de dentro */
/**
 * Texto com cara de poema: várias linhas curtas, em estrofes. Heurística barata
 * (sem IA) usada para sugerir o tipo; o autor sempre pode trocar.
 */
export function looksLikePoem(text: string): boolean {
  const lines = (text || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^(#|>|[-*] |\d+\. |```)/.test(l));
  if (lines.length < 4) return false;
  const short = lines.filter((l) => l.length <= 60).length / lines.length;
  const avg = lines.reduce((n, l) => n + l.length, 0) / lines.length;
  const endsWithStop = lines.filter((l) => /[.!?…]$/.test(l)).length / lines.length;
  return short >= 0.8 && avg <= 48 && endsWithStop < 0.6;
}

export function guessKind(source: NotebookItem, projectType: string | null, parts: NotebookItem[]): WorkKind {
  const poemLike = (p: NotebookItem) => p.template === 'poem' || (p.template === 'markdown' && typeof p.content === 'string' && looksLikePoem(p.content));
  if (projectType === 'poesia' || (parts.length && parts.every(poemLike))) return 'poesia';
  if (projectType === 'artigos' || (parts.length && parts.every((p) => p.template === 'article'))) return 'artigos';
  if (parts.length && parts.every((p) => p.template === 'screenplay')) return 'roteiro';
  if (source.template === 'book' || projectType === 'livro') return 'livro';
  return 'outro';
}

/** estado de uma parte para o autor */
export function partState(part: WorkPart | undefined, item: Pick<NotebookItem, 'updated_at'> | undefined, now = Date.now()) {
  if (!part || !part.published_at) return 'draft' as const;
  if (new Date(part.published_at).getTime() > now) return 'scheduled' as const;
  if (item && part.source_updated_at && new Date(item.updated_at).getTime() > new Date(part.source_updated_at).getTime() + 1500) return 'changed' as const;
  return 'live' as const;
}

export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

/** links */
export const workHref = (id: string) => `/obra/${id}`;
export const partHref = (workId: string, partId: string) => `/obra/${workId}/${partId}`;
