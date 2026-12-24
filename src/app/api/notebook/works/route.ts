/**
 * Obras publicadas (lado do autor). Tudo pela sessão do autor (RLS); o
 * texto de cada parte é montado aqui no servidor, sem os segredos.
 *
 *   POST { action: 'save', sourceId, meta }            → { work }
 *   POST { action: 'parts', workId, ops: [{ itemId, position, mode, at? }] }
 *        mode: 'now' | 'schedule' | 'refresh' | 'unpublish'  → { parts, errors }
 *   POST { action: 'delete', workId }                   → { ok }
 */
import { NextRequest, NextResponse, after } from 'next/server';
import { sendWorkPartPushes } from '@/lib/push/workParts';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildPart } from '@/lib/notebook/workBuild';
import { PublicationError, type PublicationInput } from '@/lib/notebook/publication';
import { PART_META_COLUMNS, PART_TEMPLATES, WORK_COLUMNS, WORK_KINDS, WORK_STATUS } from '@/lib/notebook/works';
import { publicSiteUrl } from '@/lib/publicSiteUrl';

export const runtime = 'nodejs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

type Op = { itemId: string; position: number; mode: 'now' | 'schedule' | 'refresh' | 'unpublish'; at?: string };

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return err('Entre na sua conta.', 401);
  const { data: allowed } = await supabase.rpc('notebook_has_access');
  if (!allowed) return err('O Sonnet não está liberado para esta conta.', 403);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.action === 'save') {
    const sourceId = String(body.sourceId || '');
    if (!UUID.test(sourceId)) return err('Obra inválida.');
    const { data: src } = await supabase.from('notebook_items').select('id, profile_id, kind, template').eq('id', sourceId).maybeSingle();
    if (!src) return err('Livro ou projeto não encontrado.', 404);
    if (src.template !== 'book' && src.kind !== 'folder') return err('Só livros e projetos viram obra.');
    const m = (body.meta || {}) as Record<string, unknown>;
    const title = String(m.title || '').trim().slice(0, 200);
    if (!title) return err('Dê um título à obra.');
    const cover = typeof m.cover_url === 'string' && /^https:\/\//.test(m.cover_url) ? m.cover_url.slice(0, 1000) : null;
    const row = {
      profile_id: src.profile_id,
      item_id: src.id,
      title,
      kind: WORK_KINDS.some((k) => k.id === m.kind) ? m.kind : 'outro',
      synopsis: String(m.synopsis || '').slice(0, 4000),
      cover_url: cover,
      cover_color: typeof m.cover_color === 'string' && /^#[0-9a-f]{6}$/i.test(m.cover_color) ? m.cover_color : null,
      genre: String(m.genre || '').slice(0, 60),
      status: WORK_STATUS.some((s) => s.id === m.status) ? m.status : 'andamento',
      visibility: m.visibility === 'followers' || m.visibility === 'link' ? m.visibility : 'public',
      // capa é opcional: sem ela o cartão do feed usa a cor da obra
      to_feed: m.to_feed !== false && (m.visibility == null || m.visibility === 'public'),
      is_public: m.is_public !== false,
      site_origin: publicSiteUrl(),
    };
    const { data: existing } = await supabase.from('notebook_works').select('id').eq('item_id', src.id).maybeSingle();
    const res = existing
      ? await supabase.from('notebook_works').update(row).eq('id', existing.id).select(WORK_COLUMNS).single()
      : await supabase.from('notebook_works').insert(row).select(WORK_COLUMNS).single();
    if (res.error || !res.data) return err('Não foi possível salvar a obra.', 422);
    if (row.is_public) {
      await createAdminClient().rpc('notebook_release_parts', { p_work: res.data.id });
      after(() => sendWorkPartPushes().catch(() => null));
    }
    return NextResponse.json({ work: res.data });
  }

  if (body.action === 'delete') {
    const workId = String(body.workId || '');
    if (!UUID.test(workId)) return err('Obra inválida.');
    const { error } = await supabase.from('notebook_works').delete().eq('id', workId);
    if (error) return err('Não foi possível apagar.', 422);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'parts') {
    const workId = String(body.workId || '');
    if (!UUID.test(workId)) return err('Obra inválida.');
    const { data: work } = await supabase.from('notebook_works').select('id, profile_id').eq('id', workId).maybeSingle();
    if (!work) return err('Obra não encontrada.', 404);
    const ops = (Array.isArray(body.ops) ? body.ops : []).slice(0, 200) as Op[];
    if (!ops.length) return err('Nada para publicar.');
    if (ops.some((o) => !UUID.test(String(o.itemId)))) return err('Parte inválida.');

    const { data: current } = await supabase.from('notebook_work_parts').select('id, item_id, published_at').eq('work_id', workId);
    const byItem = new Map((current || []).map((p) => [p.item_id as string, p]));

    // só o que vai ser (re)copiado precisa do texto
    const needText = ops.filter((o) => o.mode !== 'unpublish').map((o) => o.itemId);
    const items = new Map<string, { id: string; title: string; template: string; content: string | null; data: Record<string, unknown> | null; source_refs: string[] | null; updated_at: string }>();
    if (needText.length) {
      const { data: rows } = await supabase
        .from('notebook_items')
        .select('id, title, template, content, data, source_refs, updated_at, archived_at')
        .in('id', needText)
        .eq('profile_id', work.profile_id);
      for (const r of rows || []) if (!r.archived_at && PART_TEMPLATES.includes(r.template)) items.set(r.id, r as never);
    }
    let entries: PublicationInput['entries'] = {};
    if (items.size) {
      const { data: ents } = await supabase
        .from('notebook_entries')
        .select('id, title, summary, kind, category, image_url, aliases, is_secret, is_public, codex_category_id')
        .eq('profile_id', work.profile_id)
        .is('deleted_at', null)
        .limit(5000);
      entries = Object.fromEntries(((ents || []) as PublicationInput['entries'][string][]).map((e) => [e.id, e]));
    }

    const errors: { itemId: string; error: string }[] = [];
    const now = Date.now();
    for (const op of ops) {
      const cur = byItem.get(op.itemId);
      if (op.mode === 'unpublish') {
        if (cur) await supabase.from('notebook_work_parts').update({ published_at: null }).eq('id', cur.id);
        continue;
      }
      const it = items.get(op.itemId);
      if (!it) {
        errors.push({ itemId: op.itemId, error: 'Texto não encontrado ou de um tipo que não vira parte.' });
        continue;
      }
      let built;
      try {
        built = buildPart({ ...it, content: it.content || '', data: it.data || {}, source_refs: it.source_refs || [] }, entries);
      } catch (e) {
        errors.push({ itemId: op.itemId, error: e instanceof PublicationError ? e.message : 'Não foi possível montar o texto.' });
        continue;
      }
      let publishedAt: string | null | undefined;
      if (op.mode === 'now') publishedAt = cur?.published_at && new Date(cur.published_at).getTime() <= now ? cur.published_at : new Date().toISOString();
      else if (op.mode === 'schedule') {
        const t = op.at ? new Date(op.at).getTime() : NaN;
        if (!Number.isFinite(t) || t < now - 60_000 || t > now + 366 * 864e5) {
          errors.push({ itemId: op.itemId, error: 'Escolha uma data de agendamento válida.' });
          continue;
        }
        publishedAt = new Date(t).toISOString();
      } else publishedAt = cur ? undefined : null; // refresh: mantém a data
      const row = {
        work_id: workId,
        item_id: it.id,
        position: Math.max(0, Math.min(100000, Math.round(Number(op.position) || 0))),
        title: (it.title || 'Sem título').slice(0, 300),
        html: built.html,
        entries: built.entries,
        words: built.words,
        source_updated_at: it.updated_at,
        ...(publishedAt !== undefined ? { published_at: publishedAt } : {}),
      };
      const res = cur
        ? await supabase.from('notebook_work_parts').update(row).eq('id', cur.id)
        : await supabase.from('notebook_work_parts').insert(row);
      if (res.error) errors.push({ itemId: op.itemId, error: res.error.message.includes('secret') ? 'A checagem final achou um segredo do autor. Nada foi publicado.' : 'Não foi possível salvar.' });
    }

    await createAdminClient().rpc('notebook_release_parts', { p_work: workId });
    // avisa quem segue a obra depois da resposta (não atrasa o autor)
    after(() => sendWorkPartPushes().catch(() => null));
    const { data: parts } = await supabase.from('notebook_work_parts').select(PART_META_COLUMNS).eq('work_id', workId).order('position');
    return NextResponse.json({ parts: parts || [], errors });
  }

  return err('Ação desconhecida.');
}
