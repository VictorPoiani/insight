'use client';

/**
 * Cartão de uma parte nova de obra no feed. O feed não guarda o texto: o cartão
 * aponta para a leitura (/obra/[id]/[parte]) e mostra só uma prévia montada no
 * banco (notebook_work_card), sempre em dia com a obra.
 *
 *  - poema: estrofes inteiras com a quebra de cada verso, sem cortar verso;
 *  - capítulo: "Capítulo 3 de 12 · Em andamento";
 *  - conto, crônica, artigo: parágrafos inteiros;
 *  - quem já começou a ler vê "Continuar" e quanto já leu.
 */
import Link from 'next/link';
import { BookOpen, Play } from 'lucide-react';
import type { PostBlock } from '@/types/database';
import { useReadingProgress } from './useReadingProgress';

const SAFE_URL = /^\/obra\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i;
const UUID = /^[0-9a-f-]{36}$/i;

const STATUS: Record<string, string> = { andamento: 'Em andamento', completo: 'Completo', pausa: 'Em pausa' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function WorkPartCard({ block }: { block: PostBlock }) {
  const url = block.url && SAFE_URL.test(block.url) ? block.url : block.workId && block.partId ? `/obra/${block.workId}/${block.partId}` : null;
  const spot = useReadingProgress(block.workId && UUID.test(block.workId) ? block.workId : undefined);
  if (!url) return null;

  const cover = block.cover && /^https:\/\//.test(block.cover) ? block.cover : null;
  const color = block.coverColor && /^#[0-9a-f]{6}$/i.test(block.coverColor) ? block.coverColor : '#b45309';
  const minutes = Math.max(1, Math.round((block.words || 0) / 220));
  const label = block.label || 'parte';
  const poem = Boolean(block.excerptPoem);
  const more = Math.max(0, block.excerptMore || 0);
  const index = block.partIndex && block.partIndex > 0 ? block.partIndex : null;
  const total = block.partTotal && block.partTotal > 0 ? block.partTotal : null;
  const status = block.workStatus ? STATUS[block.workStatus] : null;
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  // "Continuar": a leitura começou nesta obra (em qualquer parte)
  const started = spot && spot.ratio > 0.02 && UUID.test(spot.partId);
  const resumeHere = started && spot!.partId === block.partId;
  const resumeUrl = started && block.workId ? `/obra/${block.workId}/${spot!.partId}` : null;

  return (
    <article className="relative my-2 overflow-hidden rounded-2xl border border-border bg-surface" onClick={stop}>
      {/* fundo: a própria capa (ou a cor da obra), bem desfocada */}
      <div
        aria-hidden
        className="absolute inset-0 scale-110 opacity-25 blur-2xl"
        style={cover ? { backgroundImage: `url("${encodeURI(cover)}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: `linear-gradient(135deg, ${color}, transparent)` }}
      />
      {/* o cartão inteiro leva à leitura; os botões ficam por cima */}
      <Link href={url} className="absolute inset-0 z-0" aria-label={`Ler ${block.partTitle || block.workTitle || ''}`} />

      <div className="relative z-[1] pointer-events-none flex gap-4 p-4">
        <div
          aria-hidden
          className="shrink-0 self-start w-[78px] sm:w-[104px] aspect-[2/3] rounded-[3px_8px_8px_3px] bg-cover bg-center shadow-[inset_3px_0_0_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.35)] flex items-end p-2"
          style={cover ? { backgroundImage: `url("${encodeURI(cover)}")` } : { background: `linear-gradient(155deg, ${color}, #1c1917)` }}
        >
          {!cover && <span className="font-serif text-[11px] leading-tight font-bold text-white/90 line-clamp-4">{block.workTitle}</span>}
        </div>

        <div className="min-w-0 flex-1 flex flex-col">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-amber-500/90">
            {index ? `${cap(label)} ${index}${total ? ` de ${total}` : ''}` : `Novo ${label}`}
            {status ? <span className="text-muted font-semibold normal-case tracking-normal"> · {status}</span> : null}
            {block.genre ? <span className="text-muted font-semibold normal-case tracking-normal"> · {block.genre}</span> : null}
          </p>
          <h3 className="mt-1 font-serif text-[17px] sm:text-[19px] font-bold leading-snug text-primary line-clamp-2">{block.workTitle}</h3>
          {block.partTitle && <p className="mt-0.5 text-[13.5px] italic text-muted line-clamp-1">{block.partTitle}</p>}

          {block.excerpt &&
            (poem ? (
              // verso a verso: a quebra e o recuo (espaço não separável) ficam como o autor escreveu
              <div className="mt-2.5 font-serif text-[14.5px] leading-[1.6] text-primary opacity-90 [hyphens:none] break-words">
                {block.excerpt.split(/\n{2,}/).map((stanza, si) => (
                  <div key={si} className={si ? 'mt-3' : undefined}>
                    {stanza.split('\n').map((verse, vi) => (
                      // recuo pendente: a continuação de um verso longo não parece um verso novo
                      <p key={vi} className="pl-[1.25em] -indent-[1.25em] whitespace-pre-wrap">
                        {verse || '\u00a0'}
                      </p>
                    ))}
                  </div>
                ))}
                {more > 0 && <p className="mt-2 font-sans text-[11.5px] not-italic text-muted">continua · mais {more} {more === 1 ? 'estrofe' : 'estrofes'}</p>}
              </div>
            ) : (
              <div className="mt-2 font-serif text-[14px] leading-relaxed text-primary opacity-90 whitespace-pre-line break-words line-clamp-[8] sm:line-clamp-[10]">{block.excerpt}</div>
            ))}

          <div className="mt-auto pt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            {resumeUrl && !resumeHere ? (
              <Link
                href={resumeUrl}
                className="pointer-events-auto relative z-[2] inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-primary text-background text-[13px] font-bold hover:opacity-90 transition-opacity"
              >
                <Play className="w-3.5 h-3.5" /> Continuar de onde parou
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-primary text-background text-[13px] font-bold">
                <BookOpen className="w-4 h-4" /> {resumeHere ? `Continuar · ${Math.round(spot!.ratio * 100)}%` : 'Ler'}
              </span>
            )}
            <span className="text-[11.5px] text-muted">{minutes} min de leitura</span>
          </div>
          {resumeHere && (
            <div className="mt-2 h-[3px] rounded-full bg-border overflow-hidden" aria-label={`${Math.round(spot!.ratio * 100)}% lido`}>
              <div className="h-full bg-amber-500" style={{ width: `${Math.min(100, Math.round(spot!.ratio * 100))}%` }} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
