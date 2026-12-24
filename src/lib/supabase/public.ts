import { createClient } from '@supabase/supabase-js';

/**
 * Cliente anônimo sem cookies, para páginas públicas cacheáveis (ISR): lê só o
 * que a RLS libera para qualquer visitante. Ler cookies tornaria a página dinâmica.
 */
export function createPublicSupabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
