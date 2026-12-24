/** Tira do ar a nota pública (/n/[id]) e esconde o post ligado a ela (sem apagar). */
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Entre na sua conta.' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { publicationId?: string; itemId?: string; postId?: string };
  let publicationId = body.publicationId && UUID.test(body.publicationId) ? body.publicationId : null;
  if (!publicationId && body.itemId && UUID.test(body.itemId)) {
    const { data } = await supabase.from('notebook_publications').select('id').eq('item_id', body.itemId).maybeSingle();
    publicationId = data?.id ?? null;
  }
  if (!publicationId) {
    // página em blocos: não há cópia em /n, só o post a esconder
    if (body.postId && UUID.test(body.postId)) {
      const { error } = await supabase.rpc('notebook_hide_post_owned', { p_post: body.postId });
      if (error) return NextResponse.json({ error: 'Não foi possível despublicar.' }, { status: 422 });
      return NextResponse.json({ ok: true, publicationId: null });
    }
    return NextResponse.json({ error: 'Publicação não encontrada.' }, { status: 404 });
  }
  const { error } = await supabase.rpc('notebook_unpublish_publication', { p_publication: publicationId });
  if (error) return NextResponse.json({ error: 'Não foi possível despublicar.' }, { status: 422 });
  revalidatePath(`/n/${publicationId}`, 'layout');
  return NextResponse.json({ ok: true, publicationId });
}
