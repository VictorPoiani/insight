'use client';

/**
 * Leitura beta, lado de quem lê: selecione um trecho, toque em "Comentar" e
 * escreva. Sem conta: o nome fica guardado neste navegador e uma chave
 * aleatória mostra a cada leitor só os próprios comentários.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, MessageSquare, X, Send, Loader2 } from 'lucide-react';

interface Part {
  id: string;
  title: string;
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

const NAME = 'insight-reader-name';
const KEY = 'insight-reader-key';

function readerKey() {
  try {
    let k = localStorage.getItem(KEY);
    if (!k || !/^[A-Za-z0-9_-]{8,64}$/.test(k)) {
      const b = new Uint8Array(18);
      crypto.getRandomValues(b);
      k = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(KEY, k);
    }
    return k;
  } catch {
    return '';
  }
}

export function ReaderComments({ token, parts, allowComments, children }: { token: string; parts: Part[]; allowComments: boolean; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [mine, setMine] = useState<Comment[]>([]);
  const [pick, setPick] = useState<{ x: number; y: number; quote: string; part: string } | null>(null);
  const [draft, setDraft] = useState<{ quote: string; part: string } | null>(null);
  const [listOpen, setListOpen] = useState(false);

  useEffect(() => {
    const k = readerKey();
    setKey(k);
    try {
      setName(localStorage.getItem(NAME) || '');
    } catch {
      /* ignora */
    }
    if (!k) return;
    fetch(`/api/notebook/ler/${token}?key=${encodeURIComponent(k)}`)
      .then((r) => (r.ok ? r.json() : { comments: [] }))
      .then((j) => setMine(j.comments || []))
      .catch(() => {});
  }, [token]);

  // seleção dentro do texto → botão "Comentar" perto dela
  useEffect(() => {
    if (!allowComments) return;
    const check = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return setPick(null);
      const range = sel.getRangeAt(0);
      const host = root.current;
      if (!host || !host.contains(range.commonAncestorContainer)) return setPick(null);
      const node = range.startContainer.nodeType === 1 ? (range.startContainer as HTMLElement) : range.startContainer.parentElement;
      const part = node?.closest<HTMLElement>('section[data-part]')?.dataset.part || parts[0]?.id;
      const quote = sel.toString().replace(/\s+/g, ' ').trim();
      if (!part || quote.length < 2) return setPick(null);
      const r = range.getBoundingClientRect();
      setPick({ x: Math.min(window.innerWidth - 130, Math.max(12, r.left + r.width / 2 - 56)), y: r.bottom + 56 > window.innerHeight ? Math.max(8, r.top - 46) : r.bottom + 10, quote: quote.slice(0, 600), part });
    };
    const late = () => window.setTimeout(check, 10);
    document.addEventListener('mouseup', late);
    document.addEventListener('touchend', late);
    document.addEventListener('keyup', late);
    const hide = () => setPick(null);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      document.removeEventListener('mouseup', late);
      document.removeEventListener('touchend', late);
      document.removeEventListener('keyup', late);
      window.removeEventListener('scroll', hide);
    };
  }, [allowComments, parts]);

  const partInView = useCallback(() => {
    const secs = Array.from(root.current?.querySelectorAll<HTMLElement>('section[data-part]') || []);
    const mid = window.innerHeight / 3;
    let id = parts[0]?.id || '';
    for (const s of secs) if (s.getBoundingClientRect().top < mid) id = s.dataset.part || id;
    return id;
  }, [parts]);

  const titleOf = (id: string) => (parts.length > 1 ? parts.find((p) => p.id === id)?.title || '' : '');

  return (
    <div ref={root} className="rd">
      {children}

      {pick && !draft && (
        <button
          type="button"
          className="rd-pick"
          style={{ left: pick.x, top: pick.y }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setDraft({ quote: pick.quote, part: pick.part });
            setPick(null);
          }}
        >
          <MessageSquarePlus className="w-4 h-4" /> Comentar
        </button>
      )}

      <div className="rd-dock">
        {allowComments && (
          <button type="button" className="rd-dock-btn" onClick={() => setDraft({ quote: '', part: partInView() })}>
            <MessageSquarePlus className="w-4 h-4" /> <span>Comentar</span>
          </button>
        )}
        {mine.length > 0 && (
          <button type="button" className="rd-dock-btn" onClick={() => setListOpen(true)} aria-label={`Seus comentários: ${mine.length}`}>
            <MessageSquare className="w-4 h-4" /> <span>{mine.length}</span>
          </button>
        )}
      </div>

      {draft && (
        <Composer
          token={token}
          rk={key}
          name={name}
          draft={draft}
          where={titleOf(draft.part)}
          onName={(n) => {
            setName(n);
            try {
              localStorage.setItem(NAME, n);
            } catch {
              /* ignora */
            }
          }}
          onClose={() => setDraft(null)}
          onSent={(c) => {
            setMine((m) => [...m, c]);
            setDraft(null);
            window.getSelection()?.removeAllRanges();
          }}
        />
      )}

      {listOpen && (
        <div className="rd-sheet" role="dialog" aria-label="Seus comentários">
          <header className="rd-sheet-head">
            <strong>Seus comentários</strong>
            <button type="button" onClick={() => setListOpen(false)} aria-label="Fechar" className="rd-x">
              <X className="w-4 h-4" />
            </button>
          </header>
          <ol className="rd-list">
            {mine
              .slice()
              .reverse()
              .map((c) => (
                <li key={c.id}>
                  {titleOf(c.item_id) && <span className="rd-where">{titleOf(c.item_id)}</span>}
                  {c.quote && <blockquote>{c.quote}</blockquote>}
                  <p>{c.body}</p>
                  <span className="rd-meta">
                    {new Date(c.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    {c.resolved_at ? ' · o autor marcou como resolvido' : ''}
                  </span>
                </li>
              ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function Composer({
  token,
  rk,
  name,
  draft,
  where,
  onName,
  onClose,
  onSent,
}: {
  token: string;
  rk: string;
  name: string;
  draft: { quote: string; part: string };
  where: string;
  onName: (n: string) => void;
  onClose: () => void;
  onSent: (c: Comment) => void;
}) {
  const [who, setWho] = useState(name);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const text = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (name) text.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = async () => {
    if (!who.trim()) return setErr('Diga seu nome para o autor saber quem comentou.');
    if (!body.trim()) return setErr('Escreva o comentário.');
    setBusy(true);
    setErr('');
    try {
      const res = await fetch(`/api/notebook/ler/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: draft.part, name: who.trim(), key: rk, quote: draft.quote, body: body.trim() }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return setErr(j.error || 'Não foi possível enviar.');
      onName(who.trim());
      onSent(j.comment);
    } catch {
      setErr('Sem conexão. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rd-sheet rd-compose" role="dialog" aria-label="Novo comentário">
      <header className="rd-sheet-head">
        <strong>Comentário para o autor</strong>
        <button type="button" onClick={onClose} aria-label="Fechar" className="rd-x">
          <X className="w-4 h-4" />
        </button>
      </header>
      {where && <span className="rd-where">{where}</span>}
      {draft.quote ? <blockquote>{draft.quote.length > 240 ? `${draft.quote.slice(0, 240)}…` : draft.quote}</blockquote> : <p className="rd-hint">Comentário geral. Para falar de um trecho, selecione-o no texto.</p>}
      {!name && (
        <input value={who} onChange={(e) => setWho(e.target.value.slice(0, 60))} placeholder="Seu nome" aria-label="Seu nome" className="rd-input" autoFocus />
      )}
      <textarea
        ref={text}
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, 2000))}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === 'Enter' && void send()}
        placeholder="O que você sentiu aqui? Algo confuso, lento, ótimo?"
        aria-label="Comentário"
        rows={4}
        className="rd-input"
      />
      {err && <p className="rd-err">{err}</p>}
      <footer className="rd-foot">
        {name ? (
          <button type="button" className="rd-as" onClick={() => onName('')}>
            como {name} · trocar
          </button>
        ) : (
          <span className="rd-hint">Só o autor vê.</span>
        )}
        <button type="button" className="rd-send" disabled={busy} onClick={() => void send()}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar
        </button>
      </footer>
    </div>
  );
}
