/**
 * Uma parte da obra (capítulo, poema, conto...). Servidor busca, o leitor
 * cuida de progresso, marcadores e comentários.
 */
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { hasReader, loadPart, loginFor } from '@/lib/notebook/workRead';
import { htmlToText } from '@/lib/notebook/markdown';
import { kindDef } from '@/lib/notebook/works';
import { WorkReader } from '@/components/works/WorkReader';
import '@/components/works/works.css';

export const dynamic = 'force-dynamic';

type P = { params: Promise<{ id: string; partId: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id, partId } = await params;
  if (!(await hasReader())) return { title: 'Entre para ler · Insight', robots: { index: false } };
  const d = await loadPart(id, partId);
  if (!d) return { title: 'Obra · Insight' };
  const by = d.author?.display_name || d.author?.username || '';
  const description = htmlToText(d.part.html).replace(/\s+/g, ' ').trim().slice(0, 220);
  return {
    title: `${d.part.title} · ${d.work.title} · Insight`,
    description,
    alternates: { canonical: `/obra/${d.work.id}/${d.part.id}` },
    openGraph: {
      title: `${d.part.title} · ${d.work.title}`,
      description: description || `${kindDef(d.work.kind).label}${by ? ` de ${by}` : ''} no Insight.`,
      type: 'article',
      images: d.work.cover_url ? [d.work.cover_url] : undefined,
    },
  };
}

export default async function PartPage({ params }: P) {
  const { id, partId } = await params;
  if (!(await hasReader())) redirect(loginFor(`/obra/${id}/${partId}`));
  const d = await loadPart(id, partId);
  if (!d) notFound();
  const index = d.parts.findIndex((p) => p.id === d.part.id);
  if (index < 0) notFound();
  return (
    <WorkReader
      work={{ id: d.work.id, title: d.work.title, kind: d.work.kind, profile_id: d.work.profile_id, followers_count: d.work.followers_count }}
      parts={d.parts.map((p) => ({ id: p.id, title: p.title, words: p.words }))}
      index={index}
      part={d.part}
    />
  );
}
