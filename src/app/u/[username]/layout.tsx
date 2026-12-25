import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import { siteUrl } from '@/lib/account/mailer';
import { notFound } from 'next/navigation';
import { cache } from 'react';

// mesma busca da página (sem diferenciar maiúsculas); uma consulta só por requisição
const loadProfile = cache(async (username: string) => {
  const handle = decodeURIComponent(username).slice(0, 60);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  return supabase
    .from('profiles')
    .select('display_name, full_name, username, bio')
    .ilike('username', handle.replace(/[\\%_]/g, (c) => `\\${c}`))
    .maybeSingle();
});

/** Prévia do link do perfil (WhatsApp, Instagram, X...). */
export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const base = siteUrl();
  try {
    const { data: p } = await loadProfile(username);
    if (!p) return { title: 'Perfil · Insight*', robots: { index: false } };
    const name = p.display_name || p.full_name || p.username;
    const title = `${name} (@${p.username}) · Insight*`;
    const description = String(p.bio || `Siga ${name} no Insight*`).replace(/\s+/g, ' ').slice(0, 180);
    const image = `${base}/api/share/profile/${encodeURIComponent(p.username)}?format=og`;
    const url = `${base}/u/${encodeURIComponent(p.username)}`;
    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, siteName: 'Insight*', type: 'profile', images: [{ url: image, width: 1200, height: 630 }] },
      twitter: { card: 'summary_large_image', title, description, images: [image] },
    };
  } catch {
    return { title: 'Perfil · Insight*' };
  }
}

/**
 * Perfil que não existe responde 404 de verdade. A checagem fica no layout (e não
 * no generateMetadata, que o Next 15 transmite depois que a página já começou
 * a sair com status 200).
 */
export default async function ProfileLayout({ children, params }: { children: React.ReactNode; params: Promise<{ username: string }> }) {
  const { username } = await params;
  let missing = false;
  try {
    const { data, error } = await loadProfile(username);
    // erro de rede/banco não vira 404: a página do perfil decide no navegador
    missing = !data && !error;
  } catch {
    missing = false;
  }
  if (missing) notFound();
  return children;
}
