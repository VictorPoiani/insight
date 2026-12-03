/**
 * Leitura beta: link privado que o autor manda para quem vai ler antes de
 * publicar. Só funciona enquanto o link estiver ativo; nunca é indexado.
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadSharedText } from '@/lib/notebook/shareRead';
import { PublicationView } from '@/components/notebook/publication/PublicationView';
import { ReaderComments } from '@/components/notebook/publication/ReaderComments';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const t = await loadSharedText((await params).token);
  return { title: t ? `${t.title} · leitura` : 'Leitura · Insight', robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

export default async function SharedReadingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await loadSharedText(token);
  if (!t) notFound();
  return (
    <main className="min-h-screen bg-[#0e0e10]">
      <ReaderComments token={token} parts={t.parts} allowComments={t.share.allow_comments}>
        <PublicationView
          title={t.title}
          html={t.html}
          entries={t.entries}
          byline={
            <>
              {t.author ? `${t.author} · ` : ''}versão para leitura antes da publicação
              {t.share.allow_comments ? ' · selecione um trecho para comentar' : ''}
            </>
          }
        />
      </ReaderComments>
    </main>
  );
}
