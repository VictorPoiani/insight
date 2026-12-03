/**
 * Leitura beta (servidor): confere o link secreto e monta o texto para quem lê.
 * Usa a chave de serviço, então só roda em rotas e páginas do servidor e sempre
 * a partir de um token válido. Os segredos do autor saem pelo buildPublication.
 */
import { createAdminClient } from '@/lib/supabase/admin';
import { buildPublication, type PublicEntry, type PublicationInput } from './publication';

export const SHARE_TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

export interface ShareRow {
  id: string;
  profile_id: string;
  item_id: string;
  allow_comments: boolean;
}

export interface SharedPart {
  id: string;
  title: string;
}

export interface SharedText {
  share: ShareRow;
  title: string;
  /** livro: o título de cada capítulo vira um h2 dentro de <section data-part> */
  html: string;
  parts: SharedPart[];
  entries: Record<string, PublicEntry>;
  author: string | null;
}

type ItemRow = { id: string; profile_id: string; parent_id: string | null; title: string; template: string; content: string | null; data: Record<string, unknown> | null; source_refs: string[] | null; position: number; archived_at: string | null };

export async function findShare(token: string): Promise<ShareRow | null> {
  if (!SHARE_TOKEN.test(token)) return null;
  const { data } = await createAdminClient().from('notebook_shares').select('id, profile_id, item_id, allow_comments').eq('token', token).is('revoked_at', null).maybeSingle();
  return (data as ShareRow) || null;
}

/** Itens que um link alcança: a nota/capítulo, ou o livro e seus capítulos. */
export async function sharedItems(share: ShareRow): Promise<{ root: ItemRow; parts: ItemRow[] } | null> {
  const db = createAdminClient();
  const cols = 'id, profile_id, parent_id, title, template, content, data, source_refs, position, archived_at';
  const { data: root } = await db.from('notebook_items').select(cols).eq('id', share.item_id).eq('profile_id', share.profile_id).maybeSingle();
  if (!root || (root as ItemRow).archived_at) return null;
  const r = root as ItemRow;
  if (r.template !== 'book') return { root: r, parts: [r] };
  const { data: kids } = await db.from('notebook_items').select(cols).eq('parent_id', r.id).eq('profile_id', share.profile_id).eq('template', 'chapter').is('archived_at', null).limit(500);
  const parts = ((kids || []) as ItemRow[]).sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, 'pt-BR', { numeric: true }));
  return { root: r, parts };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function loadSharedText(token: string): Promise<SharedText | null> {
  const share = await findShare(token);
  if (!share) return null;
  const found = await sharedItems(share);
  if (!found) return null;
  const db = createAdminClient();

  const { data: ents } = await db
    .from('notebook_entries')
    .select('id, title, summary, kind, category, image_url, aliases, is_secret, is_public, codex_category_id')
    .eq('profile_id', share.profile_id)
    .is('deleted_at', null)
    .limit(5000);
  const all: PublicationInput['entries'] = {};
  for (const e of (ents || []) as PublicationInput['entries'][string][]) all[e.id] = e;

  const entries: Record<string, PublicEntry> = {};
  const chunks: string[] = [];
  for (const it of found.parts) {
    let out;
    try {
      out = buildPublication({ item: { ...it, content: it.content || '', data: it.data || {}, source_refs: it.source_refs || [] }, entries: all });
    } catch {
      // uma parte com segredo não entra; o resto continua legível
      continue;
    }
    Object.assign(entries, out.entries);
    const head = found.parts.length > 1 || found.root.template === 'book' ? `<h2 class="pub-part-title">${esc(it.title || 'Sem título')}</h2>` : '';
    chunks.push(`<section data-part="${it.id}">${head}${out.html}</section>`);
  }

  const { data: author } = await db.from('profiles').select('display_name, username').eq('id', share.profile_id).maybeSingle();
  const a = author as { display_name: string | null; username: string | null } | null;
  return {
    share,
    title: found.root.title || 'Sem título',
    html: chunks.join('') || '<p><em>Ainda não há texto aqui.</em></p>',
    parts: found.parts.map((p) => ({ id: p.id, title: p.title })),
    entries,
    author: a?.display_name || a?.username || null,
  };
}
