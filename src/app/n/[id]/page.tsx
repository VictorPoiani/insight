/**
 * Versão pública de um texto publicado a partir do Notebook, com os balões do
 * Sumário. Lê só a cópia publicada (notebook_publications), nunca o Notebook.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createPublicSupabase } from '@/lib/supabase/public';
import { PublicationView } from '@/components/notebook/publication/PublicationView';
import type { PublicEntry } from '@/lib/notebook/publication';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// cópia pública e igual para todos: cacheada (ISR). Publicar e despublicar
// revalidam na hora (/api/notebook/publish/confirm e /unpublish); o que muda
// direto no banco (nota apagada) sai em até 5 minutos.
export const revalidate = 300;
// nenhuma página pronta no build: cada uma é gerada na primeira visita e cacheada
export async function generateStaticParams() {
  return [];
}

const load = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const supabase = createPublicSupabase();
  const { data } = await supabase.from('notebook_publications').select('id, title, html, entries, post_id, profile_id, published_at').eq('id', id).eq('is_public', true).maybeSingle();
  if (!data) return null;
  const { data: author } = await supabase.from('profiles').select('display_name, username').eq('id', data.profile_id).maybeSingle();
  return { ...data, author: author as { display_name: string | null; username: string | null } | null };
});

/** primeiras palavras do texto, para a descrição e a prévia do link */
function summary(html: string) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  return text.length > 180 ? `${text.slice(0, 180).replace(/\s+\S*$/, '')}…` : text;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const pub = await load((await params).id);
  if (!pub) return { title: 'Insight', robots: { index: false } };
  const description = summary(pub.html || '');
  const author = pub.author?.display_name || pub.author?.username || undefined;
  return {
    title: `${pub.title} · Insight`,
    description,
    alternates: { canonical: `/n/${pub.id}` },
    authors: author ? [{ name: author }] : undefined,
    openGraph: { type: 'article', title: pub.title, description, url: `/n/${pub.id}`, publishedTime: pub.published_at || undefined },
    twitter: { card: 'summary', title: pub.title, description },
  };
}

export default async function PublicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pub = await load(id);
  if (!pub) notFound();
  const date = pub.published_at ? new Date(pub.published_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }) : '';
  return (
    <main className="min-h-screen bg-[#0e0e10]">
      <PublicationView
        title={pub.title}
        html={pub.html}
        entries={(pub.entries || {}) as Record<string, PublicEntry>}
        readMoreBase={`/n/${pub.id}/v/`}
        byline={
          <>
            {pub.author?.username ? <Link href={`/u/${pub.author.username}`}>{pub.author.display_name || pub.author.username}</Link> : pub.author?.display_name}
            {date ? ` · ${date}` : ''}
            {pub.post_id ? (
              <>
                {' · '}
                <Link href={`/post/${pub.post_id}`}>ver o post e os comentários</Link>
              </>
            ) : null}
          </>
        }
      />
    </main>
  );
}
