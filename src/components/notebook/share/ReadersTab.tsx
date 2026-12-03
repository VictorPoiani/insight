'use client';

/**
 * Leitura beta, lado do autor: cria o link privado de leitura da nota, do
 * capítulo ou do livro inteiro, e reúne os comentários de quem leu.
 * Tudo pela sessão do autor (RLS); o leitor nunca toca nestas tabelas.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Link2, Loader2, MessageSquare, RotateCcw, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ask, notify, showCopyLink } from '@/lib/ui/feedback';
import type { NotebookItem } from '@/lib/notebook/types';
import type { NotebookApi } from '@/lib/notebook/useNotebook';
import { findInNote } from '../ai/WritingAi';

interface Share {
  id: string;
  token: string;
  allow_comments: boolean;
  created_at: string;
}
interface Comment {
  id: string;
  item_id: string;
  reader_name: string;
  quote: string;
  body: string;
  created_at: string;
  resolved_at: string | null;
}

const newToken = () => {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** Comentários em aberto de uma nota (e, num livro, dos capítulos). */
export function useOpenReaderComments(ids: string[]) {
  const [n, setN] = useState(0);
  const key = ids.join(',');
  useEffect(() => {
    if (!key) return setN(0);
    let live = true;
    createClient()
      .from('notebook_share_comments')
      .select('id', { count: 'exact', head: true })
      .in('item_id', key.split(','))
      .is('resolved_at', null)
      .then(({ count }) => live && setN(count || 0), () => live && setN(0));
    return () => {
      live = false;
    };
  }, [key]);
  return n;
}

export function readerScope(item: NotebookItem, api: NotebookApi) {
  if (item.template !== 'book') return [item.id];
  return [item.id, ...Object.values(api.items).filter((i) => i.parent_id === item.id && i.template === 'chapter' && !i.archived_at).map((i) => i.id)];
}

export function ReadersTab({ item, api, onOpen, onCount }: { item: NotebookItem; api: NotebookApi; onOpen: (id: string) => void; onCount?: (n: number) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [share, setShare] = useState<Share | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const scope = useMemo(() => readerScope(item, api), [item, api]);
  const scopeKey = scope.join(',');
  const book = item.parent_id ? api.items[item.parent_id] : null;
  const inBook = item.template === 'chapter' && book?.template === 'book' ? book : null;

  const load = useCallback(async () => {
    const [s, c] = await Promise.all([
      supabase.from('notebook_shares').select('id, token, allow_comments, created_at').eq('item_id', item.id).is('revoked_at', null).order('created_at', { ascending: false }).limit(1),
      supabase.from('notebook_share_comments').select('id, item_id, reader_name, quote, body, created_at, resolved_at').in('item_id', scopeKey.split(',')).order('created_at', { ascending: false }).limit(500),
    ]);
    if (s.error || c.error) {
      setShare(null);
      setComments([]);
      return;
    }
    setShare(((s.data || [])[0] as Share) || null);
    setComments((c.data || []) as Comment[]);
  }, [supabase, item.id, scopeKey]);

  useEffect(() => {
    setShare(undefined);
    setComments(null);
    void load();
  }, [load]);

  const open = (comments || []).filter((c) => !c.resolved_at);
  const done = (comments || []).filter((c) => c.resolved_at);
  useEffect(() => {
    if (comments) onCount?.(open.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments]);

  const url = share ? `${window.location.origin}/notebook/ler/${share.token}` : '';
  const copy = async (u = url) => {
    try {
      await navigator.clipboard.writeText(u);
      notify('Link copiado. Quem tiver o link consegue ler.');
    } catch {
      void showCopyLink(u, 'Link de leitura');
    }
  };

  const create = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('notebook_shares')
        .insert({ profile_id: item.profile_id, item_id: item.id, token: newToken() })
        .select('id, token, allow_comments, created_at')
        .single();
      if (error || !data) return notify('Não foi possível criar o link agora.');
      setShare(data as Share);
      void copy(`${window.location.origin}/notebook/ler/${(data as Share).token}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleComments = async () => {
    if (!share) return;
    const v = !share.allow_comments;
    setShare({ ...share, allow_comments: v });
    const { error } = await supabase.from('notebook_shares').update({ allow_comments: v }).eq('id', share.id);
    if (error) {
      setShare(share);
      notify('Não foi possível mudar agora.');
    }
  };

  const revoke = async () => {
    if (!share) return;
    const ok = await ask({ title: 'Desligar o link?', message: 'Quem tem o link deixa de conseguir ler. Os comentários recebidos continuam aqui.', confirmLabel: 'Desligar', danger: true });
    if (!ok) return;
    const { error } = await supabase.from('notebook_shares').update({ revoked_at: new Date().toISOString() }).eq('id', share.id);
    if (error) return notify('Não foi possível desligar agora.');
    setShare(null);
    notify('Link desligado.');
  };

  const resolve = async (c: Comment, v: boolean) => {
    const at = v ? new Date().toISOString() : null;
    setComments((l) => (l || []).map((x) => (x.id === c.id ? { ...x, resolved_at: at } : x)));
    const { error } = await supabase.from('notebook_share_comments').update({ resolved_at: at }).eq('id', c.id);
    if (error) {
      setComments((l) => (l || []).map((x) => (x.id === c.id ? c : x)));
      notify('Não foi possível salvar.');
    }
  };

  const remove = async (c: Comment) => {
    if (!(await ask({ message: `Apagar o comentário de ${c.reader_name}?`, confirmLabel: 'Apagar', danger: true }))) return;
    const { error } = await supabase.from('notebook_share_comments').delete().eq('id', c.id);
    if (error) return notify('Não foi possível apagar.');
    setComments((l) => (l || []).filter((x) => x.id !== c.id));
  };

  const goTo = (c: Comment) => {
    if (!c.quote) return c.item_id !== item.id && onOpen(c.item_id);
    if (c.item_id !== item.id) {
      onOpen(c.item_id);
      window.setTimeout(() => findInNote(c.item_id, c.quote), 500);
      window.setTimeout(() => findInNote(c.item_id, c.quote), 1200);
    } else findInNote(c.item_id, c.quote);
  };

  const what = item.template === 'book' ? 'o livro inteiro' : item.template === 'chapter' ? 'este capítulo' : 'esta nota';
  const chapterTitle = (id: string) => (id !== item.id ? api.items[id]?.title || '' : '');

  const card = (c: Comment) => (
    <li key={c.id} className={c.resolved_at ? 'is-done' : ''}>
      <div className="nb-rd-who">
        <strong>{c.reader_name}</strong>
        <span>{new Date(c.created_at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      {chapterTitle(c.item_id) && <span className="nb-rd-where">{chapterTitle(c.item_id)}</span>}
      {c.quote && (
        <button type="button" className="nb-cont-quote" title="Ir até o trecho" onClick={() => goTo(c)}>
          “{c.quote.length > 160 ? `${c.quote.slice(0, 160)}…` : c.quote}”
        </button>
      )}
      <p className="nb-rd-body">{c.body}</p>
      <div className="nb-rd-acts">
        {c.resolved_at ? (
          <button type="button" onClick={() => void resolve(c, false)}>
            <RotateCcw className="w-3.5 h-3.5" /> Reabrir
          </button>
        ) : (
          <button type="button" onClick={() => void resolve(c, true)}>
            <Check className="w-3.5 h-3.5" /> Resolvido
          </button>
        )}
        <button type="button" onClick={() => void remove(c)} aria-label="Apagar comentário">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </li>
  );

  return (
    <div className="px-2 py-1 grid grid-cols-[minmax(0,1fr)] gap-4">
      <section className="nb-rd-share">
        {share === undefined ? (
          <Loader2 className="w-4 h-4 animate-spin text-[var(--nb-ink-3)]" />
        ) : share ? (
          <>
            <p className="nb-rd-lede">
              <Link2 className="w-3.5 h-3.5" /> Link de leitura ligado para {what}.
            </p>
            <div className="nb-rd-url">
              <code title={url}>{url.replace(/^https?:\/\//, '')}</code>
              <button type="button" onClick={() => void copy()} aria-label="Copiar link">
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <label className="nb-rd-toggle">
              <input type="checkbox" checked={share.allow_comments} onChange={() => void toggleComments()} />
              Leitores podem comentar trechos
            </label>
            <button type="button" className="nb-rd-off" onClick={() => void revoke()}>
              Desligar link
            </button>
          </>
        ) : (
          <>
            <p className="nb-rd-lede">Mande {what} para alguém ler antes de publicar. Quem recebe não precisa de conta, só lê e comenta trechos. Segredos do autor ficam de fora.</p>
            {inBook && <p className="nb-rd-tip">Para mandar o livro todo, abra “{inBook.title}” e crie o link por lá.</p>}
            <button type="button" className="nb-rd-create" disabled={busy} onClick={() => void create()}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />} Criar link de leitura
            </button>
          </>
        )}
      </section>

      <section className="grid grid-cols-[minmax(0,1fr)] gap-2">
        <p className="nb-rd-head">
          <MessageSquare className="w-3.5 h-3.5" /> Comentários{open.length ? ` · ${open.length} em aberto` : ''}
        </p>
        {comments === null ? null : comments.length === 0 ? (
          <p className="nb-rd-empty">Nenhum comentário ainda. Eles aparecem aqui assim que alguém comentar pelo link.</p>
        ) : (
          <>
            {open.length > 0 ? <ol className="nb-rd-list">{open.map(card)}</ol> : <p className="nb-rd-empty">Tudo resolvido.</p>}
            {done.length > 0 && (
              <button type="button" className="nb-rd-more" onClick={() => setShowDone(!showDone)}>
                {showDone ? 'Esconder' : 'Ver'} {done.length} resolvido{done.length > 1 ? 's' : ''}
              </button>
            )}
            {showDone && <ol className="nb-rd-list">{done.map(card)}</ol>}
          </>
        )}
      </section>
    </div>
  );
}
