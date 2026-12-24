'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Lock } from 'lucide-react';
import { SonnetMark } from './SonnetMark';
import { SonnetShuffle } from './SonnetShuffle';
import { useNitro } from '@/components/nitro/NitroProvider';
import { NOTEBOOK_NAME } from '@/lib/notebook/copy';

/**
 * Botão do Sonnet (barra lateral e menu do celular).
 * Sempre leva ao Notebook; quem ainda não tem acesso vê o cadeado e, lá,
 * o campo para digitar o código de acesso antecipado.
 */
export function NotebookNavItem({
  variant,
  collapsed = false,
  isAdmin,
  active = false,
  onNavigate,
}: {
  variant: 'sidebar' | 'menu';
  collapsed?: boolean;
  isAdmin?: boolean;
  active?: boolean;
  onNavigate?: () => void;
}) {
  const { viewer } = useNitro();
  const [granted, setGranted] = useState(false);
  useEffect(() => {
    let alive = true;
    // sem conta: sem cadeado quando o Sonnet já está aberto para todos (a tela convida a entrar)
    void createClient()
      .rpc(viewer ? 'notebook_has_access' : 'notebook_is_open')
      .then(({ data }) => alive && setGranted(data === true));
    return () => {
      alive = false;
    };
  }, [viewer]);
  const allowed = Boolean(isAdmin ?? viewer?.role === 'admin') || granted;
  // hover/foco: o ícone vira um S que troca de estilo sem parar
  const [hot, setHot] = useState(false);
  const hover = {
    onMouseEnter: () => setHot(true),
    onMouseLeave: () => setHot(false),
    onFocus: () => setHot(true),
    onBlur: () => setHot(false),
  };

  if (variant === 'menu') {
    const cls = 'flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold transition-colors';
    const inner = (
      <>
        <span className="relative shrink-0 w-4 h-4 grid place-items-center" data-shuffling={hot || undefined}>
          <SonnetMark className="w-5 h-5 -m-0.5" />
          <SonnetShuffle active={hot} />
        </span>
        <span className="sn-word flex-1 text-primary">{NOTEBOOK_NAME}</span>
        {!allowed && (
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-elevated text-muted border border-border">
            <Lock className="w-2.5 h-2.5" /> Em breve
          </span>
        )}
      </>
    );
    return (
      <Link href="/notebook" onClick={onNavigate} {...hover} className={`sn-host ${cls} hover:bg-elevated ${allowed ? '' : 'opacity-80'}`}>
        {inner}
      </Link>
    );
  }

  const base = `flex items-center rounded-lg text-sm font-semibold transition-colors ${collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'}`;
  const inner = (
    <>
      <span className="relative shrink-0" data-shuffling={hot || undefined}>
        <SonnetMark className="w-6 h-6 -m-0.5" />
        <SonnetShuffle active={hot} />
        {!allowed && collapsed && <Lock className="w-2.5 h-2.5 absolute -bottom-0.5 -right-1 text-muted" />}
      </span>
      {!collapsed && (
        <>
          <span className="sn-word truncate flex-1 text-[15px]">{NOTEBOOK_NAME}</span>
          {!allowed && (
            <Lock className="w-3.5 h-3.5 shrink-0 text-muted" aria-label="Em breve" />
          )}
        </>
      )}
    </>
  );

  return (
    <Link
      href="/notebook"
      {...hover}
      data-active={active || undefined}
      title={allowed ? (collapsed ? NOTEBOOK_NAME : undefined) : `${NOTEBOOK_NAME} — testes fechados (tem um código? entre aqui)`}
      className={`sn-host ${base} ${active ? 'bg-surface text-accent border border-border' : 'text-secondary hover:bg-surface hover:text-primary'}`}
    >
      {inner}
    </Link>
  );
}
