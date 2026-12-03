'use client';

/**
 * Conversa no fim de cada parte. Uma camada de respostas; quem escreveu, o
 * autor da obra e a equipe podem apagar.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, Reply, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ask, notify } from '@/lib/ui/feedback';
import { partHref } from '@/lib/notebook/works';
import { useMe } from './useMe';

interface Row {
  id: string;
  profile_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
}
interface Who {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
};

export function PartComments({ workId, partId, ownerId }: { workId: string; partId: string; ownerId: string }) {
  const me = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [people, setPeople] = useState<Record<string, Who>>({});
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Row | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.from('notebook_work_comments').select('id, profile_id, parent_id, body, created_at').eq('part_id', partId).order('created_at').limit(500);
    const list = (data || []) as Row[];
    setRows(list);
    const ids = [...new Set(list.map((r) => r.profile_id))];
    if (ids.length) {
      const { data: ps } = await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', ids);
      setPeople(Object.fromEntries(((ps || []) as Who[]).map((p) => [p.id, p])));
    }
  }, [partId]);
  useEffect(() => {
    void load();
  }, [load]);

  const send = async (body: string, parent: string | null) => {
    if (!me.id || !body.trim() || busy) return false;
    setBusy(true);
    const { error } = await createClient().from('notebook_work_comments').insert({ work_id: workId, part_id: partId, profile_id: me.id, parent_id: parent, body: body.trim().slice(0, 2000) });
    setBusy(false);
    if (error) {
      notify(/limite|rate/i.test(error.message) ? 'Muitos comentários seguidos. Espere alguns minutos.' : 'Não foi possível comentar.', 'error');
      return false;
    }
    await load();
    return true;
  };

  const remove = async (r: Row) => {
    if (!(await ask({ message: 'Apagar este comentário?', confirmLabel: 'Apagar', danger: true }))) return;
    const { error } = await createClient().from('notebook_work_comments').delete().eq('id', r.id);
    if (error) return notify('Não foi possível apagar.', 'error');
    setRows((x) => (x || []).filter((c) => c.id !== r.id && c.parent_id !== r.id));
  };

  const tops = useMemo(() => (rows || []).filter((r) => !r.parent_id), [rows]);
  const replies = useMemo(() => {
    const m: Record<string, Row[]> = {};
    for (const r of rows || []) if (r.parent_id) (m[r.parent_id] ||= []).push(r);
    return m;
  }, [rows]);

  const one = (r: Row, isReply = false) => {
    const p = people[r.profile_id];
    const name = p?.display_name || p?.username || 'Leitor';
    const canDel = me.id && (me.id === r.profile_id || me.id === ownerId);
    return (
      <div className={`wk-c${isReply ? ' is-reply' : ''}`} key={r.id}>
        <span className="wk-c-av" aria-hidden>
          {p?.avatar_url ? <img src={p.avatar_url} alt="" /> : name[0]?.toUpperCase()}
        </span>
        <div className="wk-c-main">
          <p className="wk-c-head">
            {p?.username ? <Link href={`/u/${p.username}`}>{name}</Link> : <strong>{name}</strong>}
            {r.profile_id === ownerId && <span className="wk-c-tag">autor</span>}
            <time dateTime={r.created_at}>{ago(r.created_at)}</time>
          </p>
          <p className="wk-c-body">{r.body}</p>
          <div className="wk-c-acts">
            {me.id && !isReply && (
              <button type="button" onClick={() => (setReplyTo(replyTo?.id === r.id ? null : r), setReplyText(''))}>
                <Reply className="w-3.5 h-3.5" /> Responder
              </button>
            )}
            {canDel && (
              <button type="button" onClick={() => void remove(r)}>
                <Trash2 className="w-3.5 h-3.5" /> Apagar
              </button>
            )}
          </div>
          {replyTo?.id === r.id && (
            <form
              className="wk-c-form is-reply"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await send(replyText, r.id)) {
                  setReplyTo(null);
                  setReplyText('');
                }
              }}
            >
              <textarea autoFocus rows={2} value={replyText} maxLength={2000} onChange={(e) => setReplyText(e.target.value)} placeholder={`Responder a ${name}`} />
              <button type="submit" className="wk-btn is-main" disabled={busy || !replyText.trim()}>
                Responder
              </button>
            </form>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="wk-comments" id="comentarios" aria-label="Comentários">
      <h2>
        <MessageCircle className="w-4 h-4" /> Comentários {rows && rows.length > 0 && <span>{rows.length}</span>}
      </h2>
      {me.ready &&
        (me.id ? (
          <form
            className="wk-c-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await send(text, null)) setText('');
            }}
          >
            <textarea rows={3} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="O que você achou desta parte?" />
            <button type="submit" className="wk-btn is-main" disabled={busy || !text.trim()}>
              Comentar
            </button>
          </form>
        ) : (
          <p className="wk-c-login">
            <Link href={`/login?next=${encodeURIComponent(`${partHref(workId, partId)}#comentarios`)}`}>Entre na sua conta</Link> para comentar.
          </p>
        ))}
      {rows === null ? (
        <p className="wk-c-empty">Carregando…</p>
      ) : !tops.length ? (
        <p className="wk-c-empty">Ninguém comentou ainda. Seja a primeira pessoa.</p>
      ) : (
        <div className="wk-c-list">
          {tops.map((r) => (
            <div key={r.id} className="wk-c-thread">
              {one(r)}
              {(replies[r.id] || []).map((x) => one(x, true))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
