'use client';

import { useEffect } from 'react';

// Overlays de modal: camada fixa de tela cheia com fundo escurecido, ou diálogos marcados.
const MODAL_SELECTOR = [
  '.fixed.inset-0[class*="bg-black/"]',
  '.fixed.inset-0[class*="backdrop-blur"]',
  '[aria-modal="true"]',
  '[data-scroll-lock]',
].join(',');

function modalOpen(): boolean {
  const nodes = document.querySelectorAll<HTMLElement>(MODAL_SELECTOR);
  for (const el of nodes) {
    if (el.closest('[data-no-scroll-lock]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue;
    return true;
  }
  return false;
}

/**
 * Trava a rolagem da página enquanto qualquer modal estiver aberto, para que
 * só o conteúdo do próprio modal role. Montado uma vez no layout raiz.
 */
export function ModalScrollLock() {
  useEffect(() => {
    const root = document.documentElement;
    let locked = false;
    let frame = 0;

    const apply = () => {
      frame = 0;
      const want = modalOpen();
      if (want === locked) return;
      locked = want;
      if (want) {
        const gap = window.innerWidth - root.clientWidth;
        root.style.overflow = 'hidden';
        root.style.overscrollBehavior = 'none';
        if (gap > 0) root.style.paddingRight = `${gap}px`;
      } else {
        root.style.overflow = '';
        root.style.overscrollBehavior = '';
        root.style.paddingRight = '';
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(apply);
    };

    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-modal', 'hidden'] });
    schedule();
    return () => {
      mo.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      root.style.overflow = '';
      root.style.overscrollBehavior = '';
      root.style.paddingRight = '';
    };
  }, []);
  return null;
}
