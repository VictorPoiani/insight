/**
 * Página da obra no formato padrão do Insight: capa, sinopse, autor,
 * situação e índice. Vale para livro, poesia, contos e o resto.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { hasReader, loadWork, loginFor } from '@/lib/notebook/workRead';
import { kindDef, partHref, readingMinutes, statusLabel } from '@/lib/notebook/works';
import { WorkCover } from '@/components/works/WorkCover';
import { FollowButton } from '@/components/works/FollowButton';
import { ReadingStart } from '@/components/works/ReadingStart';
import '@/components/works/works.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  if (!(await hasReader())) return { title: 'Entre para ler · Insight', robots: { index: false } };
  const d = await loadWork((await params).id);
  // obra que não existe: 404 já nos metadados (antes do streaming, que fixava o 200)
  if (!d) notFound();
  const by = d.author?.display_name || d.author?.username || '';
  const description = (d.work.synopsis || `${kindDef(d.work.kind).label}${by ? ` de ${by}` : ''} no Insight.`).slice(0, 300);
  return {
    title: `${d.work.title}${by ? ` · ${by}` : ''} · Insight`,
    description,
    openGraph: { title: d.work.title, description, type: 'book', images: d.work.cover_url ? [d.work.cover_url] : undefined },
  };
}

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await hasReader())) redirect(loginFor(`/obra/${id}`));
  const d = await loadWork(id);
  if (!d) notFound();
  const { work, parts, author } = d;
  const k = kindDef(work.kind);
  const words = parts.reduce((n, p) => n + p.words, 0);
  const by = author?.display_name || author?.username || 'Autor';
  const last = parts.reduce((m, p) => (p.published_at > m ? p.published_at : m), '');
  const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <article className="wk">
      <header className="wk-hero">
        <WorkCover title={work.title} kind={work.kind} cover={work.cover_url} color={work.cover_color} size="lg" />
        <div className="wk-hero-text">
          <p className="wk-kicker">
            {k.label}
            {work.genre ? ` · ${work.genre}` : ''}
            <span className={`wk-status is-${work.status}`}>{statusLabel(work.status)}</span>
          </p>
          <h1>{work.title}</h1>
          <p className="wk-author">
            por{' '}
            {author?.username ? (
              <Link href={`/u/${author.username}`}>{by}</Link>
            ) : (
              by
            )}
          </p>
          <p className="wk-stats">
            {parts.length} {parts.length === 1 ? k.part : k.parts} · {words.toLocaleString('pt-BR')} palavras · {readingMinutes(words)} min de leitura
            {last ? ` · atualizado em ${fmt(last)}` : ''}
          </p>
          <div className="wk-actions">
            <ReadingStart workId={work.id} parts={parts} partWord={k.part} />
            <FollowButton workId={work.id} ownerId={work.profile_id} initialCount={work.followers_count} />
          </div>
        </div>
      </header>

      {work.synopsis && (
        <section className="wk-synopsis">
          <h2>Sinopse</h2>
          {work.synopsis.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      )}

      <section className="wk-toc" aria-label="Índice">
        <h2>
          {k.parts[0].toUpperCase() + k.parts.slice(1)} <span>{parts.length}</span>
        </h2>
        {parts.length ? (
          <ol>
            {parts.map((p, i) => (
              <li key={p.id}>
                <Link href={partHref(work.id, p.id)}>
                  <span className="wk-toc-n">{i + 1}</span>
                  <span className="wk-toc-t">{p.title}</span>
                  <span className="wk-toc-m">
                    {readingMinutes(p.words)} min · {fmt(p.published_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="wk-empty">O primeiro {k.part} ainda não saiu. Siga a obra para ser avisado.</p>
        )}
        {work.status === 'andamento' && parts.length > 0 && <p className="wk-more">Obra em andamento: novos {k.parts} chegam aos poucos.</p>}
      </section>
    </article>
  );
}
