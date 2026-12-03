import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const norm = (s: string) => s.trim().toLowerCase().replace(/^@+/, '');

/**
 * Login por apelido (ex.: nome de usuário da equipe). Os apelidos e o e-mail
 * real ficam só em variáveis de ambiente do servidor e nunca voltam ao navegador:
 * o servidor faz o login e devolve apenas a sessão.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const identifier = typeof body?.identifier === 'string' ? norm(body.identifier) : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const captchaToken = typeof body?.captchaToken === 'string' ? body.captchaToken : undefined;

  const target = process.env.FOUNDER_LOGIN_EMAIL?.trim().toLowerCase();
  const aliases = new Set(
    (process.env.FOUNDER_LOGIN_ALIASES || '').split(',').map(norm).filter(Boolean)
  );
  if (!target || !identifier || !aliases.has(identifier)) {
    return NextResponse.json({ alias: false });
  }
  if (!password || password.length > 200) {
    return NextResponse.json({ alias: true, error: 'E-mail ou senha incorretos.' }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data, error } = await supabase.auth.signInWithPassword({
    email: target,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error || !data.session) {
    const msg = error?.message?.toLowerCase().includes('captcha')
      ? 'Confirme a verificação anti-robô para entrar.'
      : 'E-mail ou senha incorretos.';
    return NextResponse.json({ alias: true, error: msg }, { status: 401 });
  }
  return NextResponse.json({
    alias: true,
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
}
