'use client';

/**
 * Onde o leitor parou em cada obra, para o "Continuar" dos cartões do feed.
 * Os cartões de uma mesma tela pedem juntos: uma consulta só (my_reading_progress)
 * por lote, nunca uma por cartão. Visitante sem conta não consulta nada.
 */
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface ReadingSpot {
  partId: string;
  ratio: number;
}

const cache = new Map<string, ReadingSpot | null>();
const waiting = new Map<string, Set<(v: ReadingSpot | null) => void>>();
let queued = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  timer = null;
  const ids = Array.from(queued).slice(0, 100);
  queued = new Set(Array.from(queued).slice(100));
  if (queued.size) timer = setTimeout(flush, 0);
  if (!ids.length) return;
  const found = new Map<string, ReadingSpot>();
  try {
    const supabase = createClient();
    const { data: session } = await supabase.auth.getSession();
    if (session.session) {
      const { data } = await supabase.rpc('my_reading_progress', { p_works: ids });
      for (const row of (data || []) as { work_id: string; part_id: string; ratio: number }[]) {
        found.set(row.work_id, { partId: row.part_id, ratio: Number(row.ratio) || 0 });
      }
    }
  } catch {
    // sem rede ou sem conta: o cartão fica sem "Continuar"
  }
  for (const id of ids) {
    const v = found.get(id) ?? null;
    cache.set(id, v);
    waiting.get(id)?.forEach((cb) => cb(v));
    waiting.delete(id);
  }
}

export function useReadingProgress(workId: string | undefined): ReadingSpot | null {
  const [spot, setSpot] = useState<ReadingSpot | null>(() => (workId ? cache.get(workId) ?? null : null));
  useEffect(() => {
    if (!workId) return;
    if (cache.has(workId)) {
      setSpot(cache.get(workId) ?? null);
      return;
    }
    const cb = (v: ReadingSpot | null) => setSpot(v);
    if (!waiting.has(workId)) waiting.set(workId, new Set());
    waiting.get(workId)!.add(cb);
    queued.add(workId);
    if (!timer) timer = setTimeout(flush, 30);
    return () => {
      waiting.get(workId)?.delete(cb);
    };
  }, [workId]);
  return spot;
}
