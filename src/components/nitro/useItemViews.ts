'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const cache = new Map<string, number>();

/**
 * Vitrine: quantas pessoas viram o perfil com cada item equipado (abertura, banner).
 * Uma visita por pessoa por dia, sem contar o dono — quem conta é o banco
 * (nitro_record_profile_view). Devolve { [itemId]: views }.
 */
export function useItemViews(profileId: string | null | undefined, itemIds: (string | null | undefined)[]) {
  const ids = itemIds.filter((i): i is string => !!i);
  const key = ids.join('|');
  const [views, setViews] = useState<Record<string, number>>(() => {
    const out: Record<string, number> = {};
    for (const id of ids) {
      const n = cache.get(`${profileId}:${id}`);
      if (n != null) out[id] = n;
    }
    return out;
  });

  useEffect(() => {
    if (!profileId || ids.length === 0) return;
    const missing = ids.filter((id) => !cache.has(`${profileId}:${id}`));
    if (missing.length === 0) {
      setViews(Object.fromEntries(ids.map((id) => [id, cache.get(`${profileId}:${id}`) ?? 0])));
      return;
    }
    let active = true;
    createClient()
      .from('nitro_item_views')
      .select('item_id, views')
      .eq('profile_id', profileId)
      .in('item_id', missing)
      .then(({ data }) => {
        const rows = (data as { item_id: string; views: number }[] | null) ?? [];
        for (const id of missing) cache.set(`${profileId}:${id}`, 0);
        for (const r of rows) cache.set(`${profileId}:${r.item_id}`, Number(r.views) || 0);
        if (active) setViews(Object.fromEntries(ids.map((id) => [id, cache.get(`${profileId}:${id}`) ?? 0])));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, key]);

  return views;
}

export function formatViews(n: number) {
  return n.toLocaleString('pt-BR');
}
