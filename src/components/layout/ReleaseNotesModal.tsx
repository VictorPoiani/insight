'use client';

/**
 * Anúncio do Insight 2.0 ao abrir o site: os principais destaques desde a 1.5,
 * um por vez, com ilustração animada e texto que entra palavra por palavra.
 * Avança sozinho (pausa com o mouse em cima), aceita setas do teclado e
 * deslizar no celular. Aparece uma vez por aparelho.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import './release.css';

const SEEN_KEY = 'insight-release-2.0-seen';
const SLIDE_MS = 7000;

type Scene = 'intro' | 'nitro' | 'social' | 'media' | 'news' | 'push' | 'profile' | 'write' | 'safe';
interface Slide {
  scene: Scene;
  kicker: string;
  title: string;
  text: string;
  tags: string[];
  tint: string;
}

const SLIDES: Slide[] = [
  {
    scene: 'intro',
    kicker: 'Nova versão',
    title: 'Insight 2.0 chegou',
    text: 'Desde a 1.5, o Insight ganhou motor novo e cara de rede social. Aqui vai o que mudou, em um minuto.',
    tags: ['1.5 → 2.0', 'mais rápido', 'mais social'],
    tint: '#2563eb',
  },
  {
    scene: 'nitro',
    kicker: 'Insight Nitro',
    title: 'Seu perfil, do seu jeito',
    text: 'Molduras animadas, estilos de nome, títulos, tags e temas. O Nitro deixa o perfil com a sua cara e ajuda a manter o Insight vivo.',
    tags: ['molduras', 'estilos de nome', 'temas'],
    tint: '#d946ef',
  },
  {
    scene: 'social',
    kicker: 'Feed',
    title: 'Conversa de verdade',
    text: 'Reaja com qualquer emoji, reposte com comentário e veja a prévia dos links. As respostas aceitam GIF e vídeo, e as notificações chegam agrupadas.',
    tags: ['reações', 'repost com comentário', 'prévia de links'],
    tint: '#f59e0b',
  },
  {
    scene: 'media',
    kicker: 'Mídia',
    title: 'Vídeo, foto e música no ritmo do feed',
    text: 'Vídeos tocam sozinhos e sem som ao aparecer, na proporção real. Fotos ganham carrossel e a música toca enquanto você rola. Tudo servido pela CDN da Cloudflare.',
    tags: ['autoplay', 'carrossel', 'música'],
    tint: '#ec4899',
  },
  {
    scene: 'news',
    kicker: 'Notícias',
    title: 'O mundo dentro do Insight',
    text: 'Notícias dos temas que você gosta direto no feed, 16 vezes mais rápidas no Para você. Comente uma notícia como um repost e encontre notícias na busca.',
    tags: ['Para você', 'comentar notícia', 'busca'],
    tint: '#0ea5e9',
  },
  {
    scene: 'push',
    kicker: 'Notificações',
    title: 'Avisos no celular, como um app',
    text: 'Instale o Insight na tela inicial e receba push com a foto de quem postou, imagem ao expandir e ações rápidas. Funciona até no iPhone.',
    tags: ['push', 'app instalável', 'iPhone'],
    tint: '#22c55e',
  },
  {
    scene: 'profile',
    kicker: 'Perfil',
    title: 'Quem está por aqui',
    text: 'Card de perfil com banner e “Seguido por”, bolinha verde de online (ou modo invisível), aba Mídia, posts fixados e controles para silenciar e bloquear.',
    tags: ['online', 'aba Mídia', 'fixar'],
    tint: '#10b981',
  },
  {
    scene: 'write',
    kicker: 'Escrita',
    title: 'Escrever ficou mais leve',
    text: 'Modo foco automático, spoiler por bloco, correção enquanto digita, rascunho que não se perde e contador no compositor. No feed, J, K e L navegam e curtem.',
    tags: ['modo foco', 'spoiler', 'atalhos J K L'],
    tint: '#8b5cf6',
  },
  {
    scene: 'safe',
    kicker: 'Base',
    title: 'Mais leve, mais seguro',
    text: 'Feed em páginas e telas mais leves no celular. Cadastro aberto com CAPTCHA, senhas vazadas bloqueadas e backup criptografado toda semana.',
    tags: ['desempenho', 'CAPTCHA', 'backup'],
    tint: '#64748b',
  },
];

export function ReleaseNotesModal() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const touch = useRef<number | null>(null);
  const last = i === SLIDES.length - 1;

  useEffect(() => {
    const path = window.location.pathname;
    // leitura pública (beta-readers e obras): quem abre pode nem ter conta
    if (path.startsWith('/notebook/ler/') || path.startsWith('/obra/')) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      /* sem armazenamento: mostra */
    }
    // só para quem já tinha conta: visitante e conta nova (menos de 2 dias) não têm "novidades" a ver
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        const created = data.session?.user?.created_at ? Date.parse(data.session.user.created_at) : NaN;
        if (!alive || !data.session || !(Date.now() - created > 2 * 86400000)) return;
        t = setTimeout(() => setOpen(true), 450);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (t) clearTimeout(t);
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignora */
    }
  }, []);
  const go = useCallback((n: number) => {
    setDir(n > 0 ? 1 : -1);
    setI((x) => Math.max(0, Math.min(SLIDES.length - 1, x + n)));
  }, []);

  // avança sozinho
  useEffect(() => {
    if (!open || paused || last) return;
    const t = setTimeout(() => go(1), SLIDE_MS);
    return () => clearTimeout(t);
  }, [open, paused, last, i, go]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = prev;
    };
  }, [open, close, go]);

  if (!open) return null;
  const s = SLIDES[i];

  return (
    <div className="rn-scrim" role="dialog" aria-modal="true" aria-labelledby="rn-title" onClick={close}>
      <div
        className="rn"
        style={{ ['--rn-tint' as string]: s.tint }}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        {/* progresso em segmentos, estilo stories */}
        <div className="rn-steps" aria-hidden="true">
          {SLIDES.map((x, k) => (
            <button key={x.scene} type="button" tabIndex={-1} onClick={() => (setDir(k > i ? 1 : -1), setI(k))} className={k < i ? 'is-done' : k === i ? 'is-now' : ''}>
              <i style={k === i ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused || last ? 'paused' : 'running' } : undefined} />
            </button>
          ))}
        </div>
        <button type="button" className="rn-x" onClick={close} aria-label="Fechar">
          <X className="w-4 h-4" />
        </button>

        <div className="rn-body" key={i} data-dir={dir}>
          <div className="rn-art">
            <Art scene={s.scene} />
          </div>
          <div className="rn-copy">
            <p className="rn-kicker">
              <span>{s.kicker}</span>
              <em>
                {i + 1}/{SLIDES.length}
              </em>
            </p>
            <h2 id="rn-title" className="rn-title">
              <Words text={s.title} base={80} step={55} />
            </h2>
            <p className="rn-text">
              <Words text={s.text} base={340} step={22} />
            </p>
            <ul className="rn-tags">
              {s.tags.map((t, k) => (
                <li key={t} style={{ animationDelay: `${700 + k * 90}ms` }}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <footer className="rn-foot">
          <Link href="/atualizacoes" onClick={close} className="rn-link">
            Notas completas
          </Link>
          <div className="rn-nav">
            <button type="button" onClick={() => go(-1)} disabled={i === 0} aria-label="Anterior">
              <ArrowLeft className="w-4 h-4" />
            </button>
            {last ? (
              <button type="button" className="rn-main" onClick={close}>
                Explorar o 2.0
              </button>
            ) : (
              <button type="button" className="rn-main" onClick={() => go(1)}>
                Próximo <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

/** texto que entra palavra por palavra */
function Words({ text, base, step }: { text: string; base: number; step: number }) {
  return (
    <>
      {text.split(' ').map((w, k) => (
        <span key={k} className="rn-w" style={{ animationDelay: `${base + k * step}ms` }}>
          {w}{' '}
        </span>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ ilustrações
   Cenas vetoriais animadas, desenhadas em código para seguir o tema do site. */

function Asterisk({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <path d="M24 6v36" />
        <path d="M8.4 15l31.2 18" />
        <path d="M8.4 33l31.2-18" />
      </g>
    </svg>
  );
}

function Av({ c, children }: { c: string; children?: React.ReactNode }) {
  return (
    <span className="rn-av" style={{ background: c }}>
      {children}
    </span>
  );
}

function Art({ scene }: { scene: Scene }) {
  switch (scene) {
    case 'intro':
      return (
        <div className="sc sc-intro">
          <div className="sc-ring" />
          <div className="sc-ring is-2" />
          <Asterisk className="sc-star" />
          <span className="sc-ver">
            <s>1.5</s> 2.0
          </span>
          {['💬', '🔥', '🎵', '📰', '🔔', '✨'].map((e, k) => (
            <span key={e} className="sc-orb" style={{ ['--k' as string]: k }}>
              {e}
            </span>
          ))}
        </div>
      );
    case 'nitro':
      return (
        <div className="sc sc-nitro">
          <div className="sc-card">
            <div className="sc-frame">
              <Av c="linear-gradient(135deg,#fde68a,#f472b6)" />
            </div>
            <p className="sc-name">Ana Lua</p>
            <p className="sc-handle">@analua · Pétala</p>
            <div className="sc-chips">
              <span>✦ Fundadora</span>
              <span>Poeta</span>
            </div>
          </div>
          <span className="sc-spark" style={{ ['--k' as string]: 0 }} />
          <span className="sc-spark" style={{ ['--k' as string]: 1 }} />
          <span className="sc-spark" style={{ ['--k' as string]: 2 }} />
        </div>
      );
    case 'social':
      return (
        <div className="sc sc-social">
          <div className="sc-post">
            <div className="sc-post-h">
              <Av c="#f59e0b" />
              <span className="sc-line w-50" />
            </div>
            <span className="sc-line" />
            <span className="sc-line w-70" />
            <div className="sc-quote">
              <span className="sc-line w-40" />
              <span className="sc-line w-80" />
            </div>
            <div className="sc-react">
              {['💡', '🔥', '😂', '🤔'].map((e, k) => (
                <span key={e} style={{ ['--k' as string]: k }}>
                  {e}
                </span>
              ))}
            </div>
          </div>
          {['🔥', '💡', '❤️', '😮', '🔥'].map((e, k) => (
            <span key={k} className="sc-float" style={{ ['--k' as string]: k }}>
              {e}
            </span>
          ))}
        </div>
      );
    case 'media':
      return (
        <div className="sc sc-media">
          <div className="sc-strip">
            {['#f472b6', '#a78bfa', '#38bdf8', '#fbbf24', '#f472b6', '#a78bfa'].map((c, k) => (
              <span key={k} style={{ background: `linear-gradient(150deg, ${c}, color-mix(in srgb, ${c} 40%, #000))` }} />
            ))}
          </div>
          <div className="sc-player">
            <span className="sc-play" />
            <div className="sc-eq">
              {Array.from({ length: 7 }, (_, k) => (
                <i key={k} style={{ ['--k' as string]: k }} />
              ))}
            </div>
            <span className="sc-line w-40" />
          </div>
        </div>
      );
    case 'news':
      return (
        <div className="sc sc-news">
          {[0, 1, 2].map((k) => (
            <div key={k} className="sc-paper" style={{ ['--k' as string]: k }}>
              <span className="sc-thumb" />
              <div>
                <span className="sc-line w-80" />
                <span className="sc-line w-50" />
              </div>
            </div>
          ))}
          <span className="sc-speed">16×</span>
        </div>
      );
    case 'push':
      return (
        <div className="sc sc-push">
          <div className="sc-phone">
            <span className="sc-notch" />
            <span className="sc-clock">9:41</span>
            <div className="sc-toast">
              <Av c="#22c55e" />
              <div>
                <b>Insight*</b>
                <span className="sc-line w-80" />
              </div>
            </div>
            <div className="sc-toast is-2">
              <Av c="#0ea5e9" />
              <div>
                <b>Insight*</b>
                <span className="sc-line w-60" />
              </div>
            </div>
          </div>
        </div>
      );
    case 'profile':
      return (
        <div className="sc sc-profile">
          <div className="sc-pcard">
            <span className="sc-banner" />
            <span className="sc-pav">
              <Av c="linear-gradient(135deg,#34d399,#0ea5e9)" />
              <i className="sc-online" />
            </span>
            <span className="sc-line w-50" />
            <div className="sc-followed">
              <Av c="#f59e0b" />
              <Av c="#ec4899" />
              <Av c="#8b5cf6" />
              <span className="sc-line w-40" />
            </div>
            <div className="sc-grid">
              {Array.from({ length: 6 }, (_, k) => (
                <span key={k} style={{ ['--k' as string]: k }} />
              ))}
            </div>
          </div>
        </div>
      );
    case 'write':
      return (
        <div className="sc sc-write">
          <div className="sc-editor">
            <p className="sc-type">
              <span>Hoje eu aprendi que</span>
              <i className="sc-caret" />
            </p>
            <div className="sc-spoiler">
              <span className="sc-line" />
              <span className="sc-line w-70" />
              <em>spoiler</em>
            </div>
            <div className="sc-count">
              <span>148/500</span>
            </div>
          </div>
          <div className="sc-keys">
            {['J', 'K', 'L'].map((k, n) => (
              <kbd key={k} style={{ ['--k' as string]: n }}>
                {k}
              </kbd>
            ))}
          </div>
        </div>
      );
    case 'safe':
      return (
        <div className="sc sc-safe">
          <svg viewBox="0 0 80 90" className="sc-shield" aria-hidden="true">
            <path d="M40 4 74 16v26c0 22-15 37-34 44C21 79 6 64 6 42V16z" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
            <path className="sc-check" d="M25 46l10 10 20-22" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
          </svg>
          <div className="sc-gauge">
            <i />
          </div>
        </div>
      );
  }
}
