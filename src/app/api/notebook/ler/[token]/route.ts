/**
 * Comentários de leitura beta (leitor sem conta).
 *   GET  ?key=<id do navegador>                 → { comments } só os dessa pessoa
 *   POST { itemId, name, key, quote, body }     → { comment }
 * Tudo depende do link estar ativo; o servidor grava com a chave de serviço.
 */
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { findShare, sharedItems } from '@/lib/notebook/shareRead';

export const runtime = 'nodejs';
const KEY = /^[A-Za-z0-9_-]{8,64}$/;
const COLS = 'id, item_id, reader_name, quote, body, created_at, resolved_at';

const clean = (s: unknown, max: number) =>
  String(s ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);

async function hit(bucket: string, limit: number, seconds: number) {
  const { data } = await createAdminClient().rpc('api_rate_hit', { p_bucket: bucket, p_limit: limit, p_window_seconds: seconds });
  return data !== false;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const share = await findShare((await params).token);
  if (!share) return NextResponse.json({ error: 'Este link de leitura não existe mais.' }, { status: 404 });
  const key = req.nextUrl.searchParams.get('key') || '';
  if (!KEY.test(key)) return NextResponse.json({ comments: [] });
  const { data } = await createAdminClient().from('notebook_share_comments').select(COLS).eq('share_id', share.id).eq('reader_key', key).order('created_at').limit(300);
  return NextResponse.json({ comments: data || [], allowComments: share.allow_comments });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const share = await findShare((await params).token);
  if (!share) return NextResponse.json({ error: 'Este link de leitura não existe mais.' }, { status: 404 });
  if (!share.allow_comments) return NextResponse.json({ error: 'O autor fechou os comentários deste link.' }, { status: 403 });

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = clean(b.name, 60);
  const key = String(b.key || '');
  const body = clean(b.body, 2000);
  const quote = clean(b.quote, 600);
  const itemId = String(b.itemId || '');
  if (!name) return NextResponse.json({ error: 'Diga seu nome para o autor saber quem comentou.' }, { status: 400 });
  if (!KEY.test(key)) return NextResponse.json({ error: 'Recarregue a página e tente de novo.' }, { status: 400 });
  if (!body) return NextResponse.json({ error: 'Escreva o comentário.' }, { status: 400 });

  // o comentário precisa cair numa parte do texto compartilhado
  const found = await sharedItems(share);
  if (!found || !found.parts.some((p) => p.id === itemId)) return NextResponse.json({ error: 'Esse trecho não faz parte deste link.' }, { status: 400 });

  const ip = (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0] || '').trim();
  const ipHash = crypto.createHash('sha256').update(`nbread:${ip || 'none'}`).digest('hex').slice(0, 32);
  if (!(await hit(`nbread:ip:${ipHash}`, 60, 3600)) || !(await hit(`nbread:share:${share.id}`, 400, 86400))) {
    return NextResponse.json({ error: 'Muitos comentários em pouco tempo. Tente daqui a pouco.' }, { status: 429 });
  }

  const { data, error } = await createAdminClient()
    .from('notebook_share_comments')
    .insert({ share_id: share.id, profile_id: share.profile_id, item_id: itemId, reader_name: name, reader_key: key, quote, body })
    .select(COLS)
    .single();
  if (error || !data) return NextResponse.json({ error: 'Não foi possível guardar o comentário.' }, { status: 500 });
  return NextResponse.json({ comment: data });
}
