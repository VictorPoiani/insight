/**
 * Rede de segurança do push de partes novas (Cron diário da Vercel — plano Hobby —, Bearer CRON_SECRET):
 * avisa o que saiu por agendamento (pg_cron) e ainda não avisou. As publicações
 * imediatas já avisam na hora, pela própria rota de obras.
 */
import { NextResponse } from 'next/server';
import { sendWorkPartPushes } from '@/lib/push/workParts';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });
  const out = await sendWorkPartPushes(200);
  return NextResponse.json(out);
}
