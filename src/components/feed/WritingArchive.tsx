'use client';

/**
 * Tópico legado "Poemas & Livros" em modo somente leitura.
 *
 * A escrita longa agora vive no Sonnet (os escritos deste tópico foram copiados
 * para lá como notas privadas: supabase/migrations/20261224170000_phase3_writing_backfill.sql).
 * Aqui ninguém edita mais. Quem visita continua lendo o que já era público, e o
 * dono vê onde cada texto está no Sonnet, para continuar e publicar por lá.
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Feather, NotebookPen } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { TopicWorkspaceData, WritingPiece } from '@/types/database';
import { NOTEBOOK_NAME } from '@/lib/notebook/copy';

const KIND_LABEL: Record<WritingPiece['kind'], string> = { poem: 'Poema', chapter: 'Capítulo', text: 'Texto' };

export function WritingArchive({ topicId, data, isOwner }: { topicId: string; data: TopicWorkspaceData; isOwner: boolean }) {
  const pieces = useMemo(() => (Array.isArray(data.writings) ? data.writings : []).filter((p) => p && p.id), [data.writings]);
  const [where, setWhere] = useState<Record<string, string>>({});

  // de-para escrito -> nota do Sonnet (a política só deixa o dono ler)
  useEffect(() => {
    if (!isOwner || !pieces.length) return;
    let live = true;
    void createClient()
      .from('topic_writing_map')
      .select('writing_id, item_id')
      .eq('topic_id', topicId)
      .then(({ data: rows }) => {
        if (!live || !rows) return;
        setWhere(Object.fromEntries(rows.filter((r) => r.item_id).map((r) => [r.writing_id as string, r.item_id as string])));
      });
    return () => {
      live = false;
    };
  }, [isOwner, pieces.length, topicId]);

  return (
    <div className="flex-1 flex flex-col gap-4">
      {isOwner && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 flex gap-3">
          <Feather className="w-5 h-5 shrink-0 text-amber-500 mt-0.5" />
          <div className="min-w-0 text-[13px] leading-relaxed text-secondary">
            <p className="font-bold text-primary">Seus textos agora vivem no {NOTEBOOK_NAME}.</p>
            <p className="mt-1">
              Copiamos cada escrito deste tópico para uma nota privada na pasta <em>Poemas &amp; Livros (dos Tópicos)</em>. Continue escrevendo por lá e use
              <strong> Publicar no Insight</strong> para virar poema, capítulo ou nota pública, com página de leitura e cartão no feed. Este tópico fica como está, só para leitura.
            </p>
          </div>
        </div>
      )}

      {pieces.length === 0 ? (
        <p className="text-sm text-muted py-6 text-center">Nenhum texto neste tópico.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {pieces.map((p) => (
            <article key={p.id} className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
              <header className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-amber-500/90">{KIND_LABEL[p.kind] || 'Texto'}</p>
                  <h3 className="mt-0.5 font-serif text-lg font-bold text-primary">{p.title || 'Sem título'}</h3>
                </div>
                {isOwner && where[p.id] && (
                  <Link href={`/notebook?n=${encodeURIComponent(where[p.id])}`} className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border border-border text-[12px] font-bold text-primary hover:bg-elevated">
                    <NotebookPen className="w-3.5 h-3.5" /> Abrir no {NOTEBOOK_NAME}
                  </Link>
                )}
              </header>
              {/* verso a verso, com o espaçamento que o autor deixou */}
              <div className="mt-3 max-w-[68ch] font-serif text-[15px] leading-[1.75] text-primary whitespace-pre-wrap break-words [hyphens:none]">{p.body}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
