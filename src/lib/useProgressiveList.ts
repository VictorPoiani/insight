'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Renderiza listas longas aos poucos: começa com `initial` itens e adiciona
 * `step` quando o sentinela chega perto da tela. Reduz muito o trabalho do
 * celular ao abrir feeds e perfis com dezenas de Insights.
 *
 * O sentinela é guardado por ref de callback: se ele some e volta (troca de
 * aba, carregando), o observador é ligado de novo — antes a lista travava.
 */
export function useProgressiveList<T>(items: T[], initial = 8, step = 8, resetKey?: unknown) {
  const [count, setCount] = useState(initial);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const sentinelRef = useCallback((node: HTMLDivElement | null) => setEl(node), []);

  useEffect(() => setCount(initial), [resetKey, initial]);

  useEffect(() => {
    if (!el || count >= items.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setCount((c) => Math.min(items.length, c + step));
      },
      { rootMargin: '1200px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [el, count, items.length, step]);

  const showAll = useCallback(() => setCount(items.length), [items.length]);
  return { visible: items.slice(0, count), hasMore: count < items.length, sentinelRef, showAll };
}
