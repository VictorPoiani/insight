import { htmlToText } from '@/lib/moderation/normalize';

/** Conteúdo de uma notificação push no estilo rede social. */
export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  icon?: string;
  image?: string;
  timestamp?: number;
  actions?: { action: string; title: string }[];
}

const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//.test(u);

/** Resumo curto: o balão mostra só o essencial (o resto fica ao expandir). */
export function shortText(text: string, max = 110): string {
  const t = htmlToText(text).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd() + '…';
}

/** Primeira imagem do post (capa ou primeiro bloco de imagem/galeria). */
export function firstPostImage(post: { image_url?: string | null; blocks?: unknown }): string | undefined {
  if (isHttps(post.image_url)) return post.image_url;
  const blocks = Array.isArray(post.blocks) ? (post.blocks as Record<string, unknown>[]) : [];
  for (const b of blocks) {
    if (!b || typeof b !== 'object') continue;
    if (isHttps(b.imageUrl)) return b.imageUrl;
    const imgs = Array.isArray(b.carouselImages) ? (b.carouselImages as Record<string, unknown>[]) : [];
    const hit = imgs.find((i) => isHttps(i?.imageUrl));
    if (hit) return hit.imageUrl as string;
    // vídeo: usa um quadro como prévia
    const frames = Array.isArray(b.videoFrames) ? (b.videoFrames as unknown[]) : [];
    const frame = frames.find(isHttps);
    if (frame) return frame;
  }
  return undefined;
}

/** Texto do post (conteúdo ou blocos de texto). */
export function postText(post: { content?: string | null; blocks?: unknown }): string {
  if (post.content && htmlToText(post.content)) return post.content;
  const blocks = Array.isArray(post.blocks) ? (post.blocks as Record<string, unknown>[]) : [];
  return blocks
    .map((b) => (typeof b?.html === 'string' ? b.html : typeof b?.text === 'string' ? b.text : ''))
    .filter(Boolean)
    .join(' ');
}

export function newPostPayload(
  post: { id: string; content?: string | null; blocks?: unknown; image_url?: string | null; is_nsfw?: boolean | null; created_at?: string | null },
  author: { display_name?: string | null; full_name?: string | null; username?: string | null; avatar_url?: string | null }
): PushPayload {
  const name = author.display_name || author.full_name || author.username || 'Alguém';
  const nsfw = Boolean(post.is_nsfw);
  const text = nsfw ? '' : shortText(postText(post));
  const image = nsfw ? undefined : firstPostImage(post);
  return {
    title: name,
    body: nsfw ? 'Publicou um conteúdo +18' : text || (image ? 'Publicou uma foto' : 'Publicou um novo insight'),
    url: `/post/${post.id}`,
    tag: `insight-post-${post.id}`,
    icon: isHttps(author.avatar_url) ? author.avatar_url : undefined,
    image,
    timestamp: post.created_at ? Date.parse(post.created_at) : Date.now(),
    actions: [
      { action: 'open', title: 'Ver post' },
      { action: 'reply', title: 'Responder' },
    ],
  };
}

const PART_LABEL: Record<string, string> = { livro: 'capítulo', poesia: 'poema', contos: 'conto', cronicas: 'crônica', artigos: 'artigo', roteiro: 'cena' };

/** Parte nova de uma obra que a pessoa segue. */
export function workPartPayload(p: { part_id: string; work_id: string; part_title: string; work_title: string; kind: string; cover_url: string | null }, authorName: string): PushPayload {
  const label = PART_LABEL[p.kind] || 'parte';
  return {
    title: `Novo ${label} de ${shortText(p.work_title, 60)}`,
    body: `${shortText(p.part_title, 80)}${authorName ? ` · ${authorName}` : ''}`,
    url: `/obra/${p.work_id}/${p.part_id}`,
    tag: `insight-part-${p.part_id}`,
    image: isHttps(p.cover_url) ? p.cover_url : undefined,
    timestamp: Date.now(),
    actions: [{ action: 'open', title: 'Ler agora' }],
  };
}
