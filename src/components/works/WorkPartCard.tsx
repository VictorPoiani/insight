'use client';

/**
 * Cartão de uma parte nova de obra no feed: capa, obra, título da parte e uma
 * prévia do texto. "Ler" leva à leitura (o feed não mostra o texto inteiro).
 */
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import type { PostBlock } from '@/types/database';

const SAFE_URL = /^\/obra\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i;

export function WorkPartCard({ block }: { block: PostBlock }) {
  const url = block.url && SAFE_URL.test(block.url) ? block.url : block.workId && block.partId ? `/obra/${block.workId}/${block.partId}` : null;
  if (!url) return null;
  const cover = block.cover && /^https:\/\//.test(block.cover) ? block.cover : null;
  const color = block.coverColor && /^#[0-9a-f]{6}$/i.test(block.coverColor) ? block.coverColor : '#b45309';
  const minutes = Math.max(1, Math.round((block.words || 0) / 220));
  const label = block.label || 'parte';
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div className="relative my-2 overflow-hidden rounded-2xl border border-border bg-surface" onClick={stop}>
      {/* fundo: a própria capa, bem desfocada */}
      <div
        aria-hidden
        className="absolute inset-0 scale-110 opacity-25 blur-2xl"
        style={cover ? { backgroundImage: `url("${encodeURI(cover)}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: `linear-gradient(135deg, ${color}, transparent)` }}
      />
      <div className="relative flex gap-4 p-4">
        <Link href={url} className="shrink-0" aria-label={`Ler ${block.partTitle || ''}`}>
          <div
            className="w-[86px] sm:w-[104px] aspect-[2/3] rounded-[3px_8px_8px_3px] bg-cover bg-center shadow-[inset_3px_0_0_rgba(0,0,0,0.25),0_10px_24px_rgba(0,0,0,0.35)]"
            style={cover ? { backgroundImage: `url("${encodeURI(cover)}")` } : { background: `linear-gradient(155deg, ${color}, #1c1917)` }}
          />
        </Link>
        <div className="min-w-0 flex-1 flex flex-col">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-amber-500/90">
            Novo {label}
            {block.genre ? <span className="text-muted font-semibold normal-case tracking-normal"> · {block.genre}</span> : null}
          </p>
          <Link href={url} className="mt-1 block hover:underline decoration-1 underline-offset-2">
            <span className="block font-serif text-[17px] sm:text-[19px] font-bold leading-snug text-primary line-clamp-2">{block.workTitle}</span>
          </Link>
          {block.partTitle && <p className="mt-0.5 text-[13.5px] italic text-muted line-clamp-1">{block.partTitle}</p>}
          {block.excerpt && <p className="mt-2 font-serif text-[14px] leading-relaxed text-primary opacity-90 line-clamp-4">{block.excerpt}</p>}
          <div className="mt-auto pt-3 flex items-center gap-3">
            <Link
              href={url}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-primary text-background text-[13px] font-bold hover:opacity-90 transition-opacity"
            >
              <BookOpen className="w-4 h-4" /> Ler
            </Link>
            <span className="text-[11.5px] text-muted">{minutes} min de leitura</span>
          </div>
        </div>
      </div>
    </div>
  );
}
