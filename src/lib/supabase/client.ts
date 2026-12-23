import { createBrowserClient } from '@supabase/ssr';

let checkedCookies = false;

/**
 * Cookie de sessão corrompido (base64/JSON inválido) derrubava o cliente do
 * Supabase e a página ficava sem conteúdo. Ele é apagado: a pessoa segue como
 * visitante e pode entrar de novo.
 */
function dropBrokenSessionCookies() {
  if (checkedCookies || typeof document === 'undefined') return;
  checkedCookies = true;
  try {
    const groups = new Map<string, { i: number; v: string; name: string }[]>();
    for (const part of document.cookie.split(';')) {
      const eq = part.indexOf('=');
      if (eq < 0) continue;
      const name = part.slice(0, eq).trim();
      if (!/^sb-.*-auth-token(\.\d+)?$/.test(name)) continue;
      const m = name.match(/^(.*?)(?:\.(\d+))?$/)!;
      const list = groups.get(m[1]) || [];
      list.push({ i: m[2] ? Number(m[2]) : 0, v: part.slice(eq + 1).trim(), name });
      groups.set(m[1], list);
    }
    for (const list of groups.values()) {
      let ok = true;
      try {
        const raw = decodeURIComponent(list.sort((a, b) => a.i - b.i).map((c) => c.v).join(''));
        if (raw.startsWith('base64-')) {
          const b64 = raw.slice(7).replace(/-/g, '+').replace(/_/g, '/');
          if (!/^[A-Za-z0-9+/=]*$/.test(b64)) throw new Error('base64');
          JSON.parse(decodeURIComponent(escape(atob(b64))));
        } else {
          JSON.parse(raw);
        }
      } catch {
        ok = false;
      }
      if (!ok) for (const c of list) document.cookie = `${c.name}=; Path=/; Max-Age=0; SameSite=Lax`;
    }
  } catch {
    /* sem acesso aos cookies: segue */
  }
}

export function createClient() {
  dropBrokenSessionCookies();
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
