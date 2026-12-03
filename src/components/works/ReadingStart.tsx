'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { partHref } from '@/lib/notebook/works';
import { useMe } from './useMe';

export const localProgressKey = (workId: string) => `insight-reading:${workId}`;

/** "Começar a ler" ou "Continuar: capítulo 4" para quem já leu um pouco. */
export function ReadingStart({ workId, parts, partWord }: { workId: string; parts: { id: string; title: string; position: number }[]; partWord: string }) {
  const me = useMe();
  const [at, setAt] = useState<{ part: string; ratio: number } | null>(null);
  useEffect(() => {
    if (!me.ready) return;
    if (me.id) {
      void createClient()
        .from('notebook_reading_progress')
        .select('part_id, ratio')
        .eq('profile_id', me.id)
        .eq('work_id', workId)
        .maybeSingle()
        .then(({ data }) => data && setAt({ part: data.part_id, ratio: data.ratio }));
    } else {
      try {
        const v = JSON.parse(localStorage.getItem(localProgressKey(workId)) || 'null');
        if (v?.part) setAt(v);
      } catch {
        /* ignora */
      }
    }
  }, [me, workId]);

  if (!parts.length) return null;
  const idx = at ? parts.findIndex((p) => p.id === at.part) : -1;
  if (idx < 0)
    return (
      <Link href={partHref(workId, parts[0].id)} className="wk-btn is-main">
        <BookOpen className="w-4 h-4" /> Começar a ler
      </Link>
    );
  // terminou a parte: segue para a próxima
  const next = at!.ratio > 0.97 && parts[idx + 1] ? idx + 1 : idx;
  const pct = Math.round(((idx + Math.min(1, at!.ratio)) / parts.length) * 100);
  return (
    <div className="wk-continue">
      <Link href={partHref(workId, parts[next].id)} className="wk-btn is-main">
        <BookOpen className="w-4 h-4" /> Continuar: {partWord} {next + 1}
      </Link>
      <span className="wk-continue-bar" aria-label={`${pct}% lido`}>
        <i style={{ width: `${pct}%` }} />
      </span>
      <span className="wk-continue-pct">{pct}% lido</span>
    </div>
  );
}
