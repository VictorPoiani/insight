/**
 * Leitura pública de obras (servidor). Usa a sessão de quem visita: o RLS
 * só deixa passar obra pública e parte cuja data já chegou.
 */
import { createServerSupabase } from '@/lib/supabase/server';
import type { PublicEntry } from './publication';
import { WORK_COLUMNS, type Work } from './works';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WorkAuthor {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}
export interface PublicPartMeta {
  id: string;
  position: number;
  title: string;
  words: number;
  published_at: string;
}
export interface PublicPart extends PublicPartMeta {
  html: string;
  entries: Record<string, PublicEntry>;
  updated_at: string;
}

/** Só quem está logado lê as obras: sem sessão, vai para o login e volta para cá. */
export async function hasReader(): Promise<boolean> {
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    return !!data.user;
  } catch {
    return false;
  }
}
export function loginFor(path: string) {
  return `/login?next=${encodeURIComponent(path)}`;
}

export async function loadWork(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createServerSupabase();
  // o RLS decide quem lê (obra pública, só seguidores ou por link; o dono vê sempre)
  const { data: w } = await supabase.from('notebook_works').select(WORK_COLUMNS).eq('id', id).maybeSingle();
  if (!w) return null;
  const [{ data: parts }, { data: author }] = await Promise.all([
    supabase
      .from('notebook_work_parts')
      .select('id, position, title, words, published_at')
      .eq('work_id', id)
      .not('published_at', 'is', null)
      .lte('published_at', new Date().toISOString())
      .order('position')
      .limit(1000),
    supabase.from('profiles').select('id, username, display_name, avatar_url').eq('id', (w as Work).profile_id).maybeSingle(),
  ]);
  return { work: w as Work, parts: (parts || []) as PublicPartMeta[], author: (author as WorkAuthor) || null };
}

export async function loadPart(workId: string, partId: string) {
  if (!UUID.test(partId)) return null;
  const base = await loadWork(workId);
  if (!base) return null;
  const supabase = await createServerSupabase();
  const { data: p } = await supabase
    .from('notebook_work_parts')
    .select('id, position, title, words, published_at, html, entries, updated_at')
    .eq('id', partId)
    .eq('work_id', workId)
    .maybeSingle();
  if (!p) return null;
  return { ...base, part: p as PublicPart };
}
