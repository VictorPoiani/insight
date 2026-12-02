'use client';

import { openActivityPanel } from '@/components/activity/ActivityPanel';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Github,
  ArrowUpRight,
  Check,
  Headset,
  Mail,
  MessageCircle,
  Copy,
  BarChart3,
  GraduationCap,
  Sparkles,
  Info,
  ShieldCheck,
  FileText,
} from 'lucide-react';

const SUPPORT_EMAIL = 'contato.insightproject@gmail.com';
const SUPPORT_WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '5517996131181';

const ICON_BTN = 'p-2 rounded-lg text-secondary hover:text-accent hover:bg-surface transition-colors';

/** Barra direita fixa (só ícones). Busca e suporte abrem em balões ao lado. */
export function RightSidebar() {
  const router = useRouter();
  const [open, setOpen] = useState<'search' | 'support' | null>(null);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  // fecha o balão ao clicar fora ou com Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : '/');
    setOpen(null);
  }

  function copyEmail() {
    navigator.clipboard.writeText(SUPPORT_EMAIL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const whatsappUrl = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Olá! Vim pelo Insight* e gostaria de falar com o suporte/DEV.'
  )}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${SUPPORT_EMAIL}&su=${encodeURIComponent(
    'Suporte Oficial — Plataforma Insight*'
  )}`;

  const toggle = (k: 'search' | 'support') => setOpen((v) => (v === k ? null : k));

  return (
    <aside
      ref={rootRef}
      style={{ width: 52 }}
      className="shrink-0 hidden lg:flex flex-col items-center h-screen sticky top-0 bg-background py-5 px-2 select-none"
    >
      <div className="flex flex-col items-center gap-3 w-full">
        <div className="relative">
          <button
            type="button"
            onClick={() => toggle('search')}
            title="Buscar no Insight"
            aria-label="Buscar no Insight"
            aria-expanded={open === 'search'}
            className={`${ICON_BTN} ${open === 'search' ? 'text-accent bg-surface' : ''}`}
          >
            <Search className="w-4 h-4" />
          </button>
          {open === 'search' && (
            <form
              onSubmit={search}
              className="absolute right-full top-0 mr-2 w-64 z-50 p-1.5 rounded-xl bg-elevated border border-border shadow-2xl insight-pop-in"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar no Insight…"
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-background border border-border text-sm text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                />
              </div>
            </form>
          )}
        </div>

        <button type="button" onClick={() => openActivityPanel()} title="Sua atividade" aria-label="Sua atividade" className={ICON_BTN}>
          <BarChart3 className="w-4 h-4" />
        </button>

        <Link href="/tutorial" title="Tutorial" aria-label="Tutorial" className={ICON_BTN}>
          <GraduationCap className="w-4 h-4" />
        </Link>

        <Link href="/atualizacoes" title="Atualizações" aria-label="Atualizações" className={ICON_BTN}>
          <Sparkles className="w-4 h-4" />
        </Link>

        <Link href="/about" title="Sobre o Insight" aria-label="Sobre o Insight" className={ICON_BTN}>
          <Info className="w-4 h-4" />
        </Link>

        <a
          href="https://github.com/VictorPoiani"
          target="_blank"
          rel="noopener noreferrer"
          title="GitHub @VictorPoiani"
          aria-label="GitHub @VictorPoiani"
          className={ICON_BTN}
        >
          <Github className="w-4 h-4" />
        </a>

        <div className="relative">
          <button
            type="button"
            onClick={() => toggle('support')}
            title="Suporte oficial"
            aria-label="Suporte oficial"
            aria-expanded={open === 'support'}
            className={`${ICON_BTN} ${open === 'support' ? 'text-accent bg-surface' : ''}`}
          >
            <Headset className="w-4 h-4" />
          </button>
          {open === 'support' && (
            <div className="absolute right-full top-0 mr-2 w-64 z-50 p-2 rounded-xl bg-elevated border border-border shadow-2xl space-y-1.5 insight-pop-in">
              <p className="px-1 pb-0.5 text-[11px] font-bold text-primary">Suporte oficial</p>
              <div className="flex items-center gap-1">
                <a
                  href={gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Enviar e-mail para ${SUPPORT_EMAIL}`}
                  className="flex-1 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-surface border border-border hover:border-accent transition-colors min-w-0 group"
                >
                  <Mail className="w-3.5 h-3.5 text-[#EA4335] shrink-0" />
                  <span className="truncate">
                    <span className="block text-[11px] font-bold text-primary group-hover:text-accent truncate">E-mail</span>
                    <span className="block text-[10px] text-muted truncate">{SUPPORT_EMAIL}</span>
                  </span>
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  title="Copiar endereço de e-mail"
                  aria-label="Copiar endereço de e-mail"
                  className="p-2 rounded-lg bg-surface border border-border text-muted hover:text-accent hover:border-accent transition-colors shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#1DB954]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-surface border border-border hover:border-[#25D366] transition-colors group"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
                  <span className="truncate">
                    <span className="block text-[11px] font-bold text-primary group-hover:text-[#25D366] truncate">
                      Falar com um desenvolvedor
                    </span>
                    <span className="block text-[10px] text-muted truncate">Atendimento via WhatsApp</span>
                  </span>
                </span>
                <ArrowUpRight className="w-3 h-3 text-muted group-hover:text-[#25D366] shrink-0" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* links legais no pé da barra */}
      <div className="mt-auto flex flex-col items-center gap-3 w-full">
        <Link href="/privacidade" title="Privacidade (LGPD)" aria-label="Privacidade (LGPD)" className={`${ICON_BTN} text-muted`}>
          <ShieldCheck className="w-4 h-4" />
        </Link>
        <Link href="/termos" title="Termos de Uso" aria-label="Termos de Uso" className={`${ICON_BTN} text-muted`}>
          <FileText className="w-4 h-4" />
        </Link>
      </div>
    </aside>
  );
}
