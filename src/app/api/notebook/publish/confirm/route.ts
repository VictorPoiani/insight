/** Depois que o post sai: promove o rascunho preparado, liga ao post e torna pública. */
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
  const body = (await req.json().catch(() => ({}))) as { publicationId?: string; postId?: string };
  if (!body.publicationId || !UUID.test(body.publicationId) || !body.postId || !UUID.test(body.postId)) return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
  // numa transação só, com a RLS do autor (supabase/migrations/20261224140000_phase1_security_integrity.sql)
  const { error } = await supabase.rpc('notebook_confirm_publication', { p_publication: body.publicationId, p_post: body.postId });
  if (error) return NextResponse.json({ error: 'Não foi possível concluir a publicação.' }, { status: 422 });
  revalidatePath(`/n/${body.publicationId}`, 'layout');
  return NextResponse.json({ ok: true });
}
