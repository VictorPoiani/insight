'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Newspaper, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { decodeEntities } from '@/lib/news/rss';
import { moderateNow, moderationErrorMessage } from '@/components/moderation/ModerationHost';
import { PostTime } from '@/components/feed/PostTime';
import type { Post, Profile, QuotedNews } from '@/types/database';
import { trackNews } from './useNews';

/** Cartão compacto da notícia comentada (dentro do post). */
export function QuotedNewsCard({ news }: { news: QuotedNews }) {
  const [imgOk, setImgOk] = useState(true);
  return (
    <a
      href={news.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      onClick={(e) => {
        e.stopPropagation();
        void trackNews(news.id, 'open');
      }}
      className="mt-3 flex gap-3 p-3 rounded-xl border border-border bg-surface/40 hover:bg-surface transition-colors"
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] text-muted min-w-0">
          <Newspaper className="w-3.5 h-3.5 shrink-0" />
          <span className="font-semibold text-secondary truncate">{news.source_name}</span>
          <span>·</span>
          <PostTime iso={news.published_at} className="shrink-0" />
        </div>
        <p className="mt-1 text-[14px] font-bold text-primary leading-snug line-clamp-3 break-words">{decodeEntities(news.title)}</p>
        {news.summary && <p className="mt-1 text-xs text-secondary leading-relaxed line-clamp-2">{decodeEntities(news.summary)}</p>}
      </div>
      {news.image_url && imgOk && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={news.image_url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="w-20 h-20 rounded-lg object-cover border border-border shrink-0"
        />
      )}
    </a>
  );
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MAX = 1000;

/** Janela "Comentar notícia": publica um Insight com a notícia citada embaixo. */
export function NewsQuoteModal({ news, me, onClose }: { news: QuotedNews; me: Profile; onClose: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  async function publish() {
    const clean = text.trim();
    if (!clean || clean.length > MAX || sending) return;
    setSending(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('posts')
      .insert({
        author_id: me.id,
        profile_id: me.id,
        content: clean,
        blocks: [{ id: `newsq-${Date.now().toString(36)}`, type: 'paragraph', html: escapeHtml(clean).replace(/\n/g, '<br>') }],
        tags: [],
        is_pinned: false,
        visibility: 'public',
        quoted_news_id: news.id,
      })
      .select('*')
      .single();
    if (err || !data) {
      setSending(false);
      setError(
        moderationErrorMessage(err) ||
          (/invalid_quoted_news/.test(err?.message || '') ? 'Esta notícia não está mais disponível.' : 'Não foi possível publicar agora. Tente de novo.')
      );
      return;
    }
    const outcome = await moderateNow('post', (data as Post).id);
    setSending(false);
    if (outcome && outcome.status !== 'approved') {
      onClose();
      return;
    }
    const body = JSON.stringify({ action: 'new_post', postId: (data as Post).id });
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
    window.dispatchEvent(new CustomEvent('insight:post-created', { detail: data }));
    onClose();
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Comentar notícia"
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-background border border-border shadow-2xl"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <span className="flex items-center gap-2 text-sm font-bold text-primary">
            <Newspaper className="w-4 h-4 text-accent" /> Comentar notícia
          </span>
          <button type="button" onClick={onClose} aria-label="Fechar" className="p-1 rounded-lg text-muted hover:text-primary">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4">
          <div className="flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={me.avatar_url || '/assets/net/default-perfil'} alt="" className="w-9 h-9 rounded-full object-cover border border-border shrink-0" />
            <textarea
              autoFocus
              data-mentions="true"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void publish();
                }
              }}
              rows={4}
              placeholder="O que você acha dessa notícia?"
              className="flex-1 min-w-0 bg-transparent text-[15px] text-primary placeholder:text-muted resize-none focus:outline-none leading-relaxed"
            />
          </div>
          <QuotedNewsCard news={news} />
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
        </div>
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-border">
          <span className={`text-[11px] font-mono ${text.length > MAX ? 'text-danger' : 'text-muted'}`}>
            {text.length}/{MAX}
          </span>
          <button
            type="button"
            onClick={publish}
            disabled={!text.trim() || text.length > MAX || sending}
            className="px-4 py-2 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-bold disabled:opacity-50 transition-colors"
          >
            {sending ? 'Publicando…' : 'Publicar Insight'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
