'use client';

import { useEffect, useRef } from 'react';

// pilha dos painéis abertos: o Esc fecha só o de cima
const stack: symbol[] = [];

/** Fecha com Esc (modais e painéis). `enabled: false` desliga, ex.: durante um envio. */
export function useEscape(onEscape: () => void, enabled = true) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    if (!enabled) return;
    const me = Symbol('esc');
    stack.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (stack[stack.length - 1] !== me) return;
      // um confirmar/aviso aberto por cima responde primeiro
      if (document.querySelector('[data-feedback-dialog]')) return;
      // captura: roda antes dos atalhos globais (ex.: sair do modo foco)
      e.preventDefault();
      e.stopImmediatePropagation();
      cb.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      const i = stack.indexOf(me);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [enabled]);
}
