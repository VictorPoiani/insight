'use client';

/**
 * Leitor de uma parte da obra (capítulo, poema, conto). O mesmo para todo tipo
 * de obra: barra com índice e marcadores, texto, anterior/próximo e conversa.
 * Guarda onde a pessoa parou (na conta ou, sem conta, no aparelho).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bookmark, BookmarkPlus, ChevronLeft, ChevronRight, List, Trash2, Type, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { notify } from '@/lib/ui/feedback';
import { PublicationView } from '@/components/notebook/publication/PublicationView';
import type { PublicEntry } from '@/lib/notebook/publication';
import { kindDef, partHref, readingMinutes, workHref } from '@/lib/notebook/works';
import { useMe } from './useMe';
import { localProgressKey } from './ReadingStart';
import { FollowButton } from './FollowButton';
import { PartComments } from './PartComments';

interface PartMeta {
  id: string;
  title: string;
  words: number;
}
interface Mark {
  id: string;
  part_id: string;
  quote: string;
  note: string;
  ratio: number;
  created_at: string;
}

const SIZES = [1, 1.12, 1.25, 0.92];
const SIZE_KEY = 'insight-reader-size';

/** acha um trecho no texto e devolve o elemento de bloco que o contém */
function findQuote(root: HTMLElement, quote: string): HTMLElement | null {
  const want = quote.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
  if (want.length < 3) return null;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('p, li, blockquote, h2, h3, h4, div.pub-poem p'))) {
    if ((el.textContent || '').replace(/\s+/g, ' ').toLowerCase().includes(want)) return el;
  }
  return null;
}

export function WorkReader({
  work,
  parts,
  index,
  part,
}: {
  work: { id: string; title: string; kind: string; profile_id: string; followers_count: number };
  parts: PartMeta[];
  index: number;
  part: { id: string; title: string; html: string; entries: Record<string, PublicEntry>; words: number; published_at: string };
}) {
  const me = useMe();
  const k = kindDef(work.kind);
  const body = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(0);
  const ratioRef = useRef(0);
  const [panel, setPanel] = useState<'toc' | 'marks' | null>(null);
  const [marks, setMarks] = useState<Mark[] | null>(null);
  const [pick, setPick] = useState<{ x: number; y: number; quote: string } | null>(null);
  const [noteFor, setNoteFor] = useState<{ quote: string; ratio: number } | null>(null);
  const [resume, setResume] = useState<number | null>(null);
  const [size, setSize] = useState(1);
  const recheckPick = useRef<() => void>(() => undefined);
  const prev = parts[index - 1];
  const next = parts[index + 1];

  useEffect(() => {
    try {
      const s = Number(localStorage.getItem(SIZE_KEY));
      if (SIZES.includes(s)) setSize(s);
    } catch {
      /* ignora */
    }
  }, []);

  // ---------------------------------------------------------- progresso
  const measure = useCallback(() => {
    const el = body.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const total = r.height - window.innerHeight * 0.6;
    return Math.max(0, Math.min(1, total > 0 ? -r.top / total : 1));
  }, []);

  const saveProgress = useCallback(
    (r: number) => {
      const row = { part: part.id, ratio: Math.round(r * 1000) / 1000 };
      if (me.id) {
        void createClient()
          .from('notebook_reading_progress')
          .upsert({ profile_id: me.id, work_id: work.id, part_id: part.id, ratio: row.ratio, updated_at: new Date().toISOString() }, { onConflict: 'profile_id,work_id' })
          // o builder só dispara a requisição quando alguém chama then()
          .then(() => undefined);
      } else {
        try {
          localStorage.setItem(localProgressKey(work.id), JSON.stringify(row));
        } catch {
          /* ignora */
        }
      }
    },
    [me.id, part.id, work.id]
  );

  useEffect(() => {
    if (!me.ready) return;
    let last = -1;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const on = () => {
      const r = measure();
      ratioRef.current = r;
      setRatio(r);
      // o balão "Marcar" acompanha o trecho selecionado
      recheckPick.current();
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        // só grava quando anda de verdade (e nunca volta para trás de um capítulo já lido)
        if (Math.abs(ratioRef.current - last) > 0.02) {
          last = ratioRef.current;
          saveProgress(ratioRef.current);
        }
      }, 2500);
    };
    window.addEventListener('scroll', on, { passive: true });
    const bye = () => saveProgress(ratioRef.current);
    window.addEventListener('pagehide', bye);
    // abriu a parte: conta como começada
    saveProgress(Math.max(0.001, measure()));
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('pagehide', bye);
      if (timer) clearTimeout(timer);
    };
  }, [me.ready, measure, saveProgress]);

  // onde parou nesta parte (ou um marcador pedido pelo endereço)
  useEffect(() => {
    if (!me.ready) return;
    const url = new URL(window.location.href);
    const at = Number(url.searchParams.get('at'));
    const q = url.searchParams.get('q');
    const go = (r: number) => {
      const el = body.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + r * (el.offsetHeight - window.innerHeight * 0.6), behavior: 'smooth' });
    };
    if (q && body.current) {
      const hit = findQuote(body.current, q);
      if (hit) {
        hit.classList.add('wk-flash');
        setTimeout(() => hit.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
        return;
      }
    }
    if (at > 0) return void setTimeout(() => go(at), 120);
    if (window.location.hash) return;
    const apply = (saved: { part: string; ratio: number } | null) => {
      if (saved && saved.part === part.id && saved.ratio > 0.06 && saved.ratio < 0.97) setResume(saved.ratio);
    };
    if (me.id) {
      void createClient()
        .from('notebook_reading_progress')
        .select('part_id, ratio')
        .eq('profile_id', me.id)
        .eq('work_id', work.id)
        .maybeSingle()
        .then(({ data }) => apply(data ? { part: data.part_id, ratio: data.ratio } : null));
    } else {
      try {
        apply(JSON.parse(localStorage.getItem(localProgressKey(work.id)) || 'null'));
      } catch {
        /* ignora */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.ready]);

  const scrollToRatio = (r: number) => {
    const el = body.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + r * (el.offsetHeight - window.innerHeight * 0.6), behavior: 'smooth' });
  };

  // ---------------------------------------------------------- marcadores
  const loadMarks = useCallback(async () => {
    if (!me.id) return setMarks([]);
    const { data } = await createClient().from('notebook_bookmarks').select('id, part_id, quote, note, ratio, created_at').eq('profile_id', me.id).eq('work_id', work.id).order('created_at', { ascending: false }).limit(200);
    setMarks((data || []) as Mark[]);
  }, [me.id, work.id]);
  useEffect(() => {
    if (me.ready) void loadMarks();
  }, [me.ready, loadMarks]);

  const addMark = async (quote: string, r: number, note = '') => {
    if (!me.id) return notify('Entre na sua conta para guardar marcadores.');
    const { data, error } = await createClient()
      .from('notebook_bookmarks')
      .insert({ profile_id: me.id, work_id: work.id, part_id: part.id, quote: quote.slice(0, 600), note: note.slice(0, 1000), ratio: Math.round(r * 1000) / 1000 })
      .select('id, part_id, quote, note, ratio, created_at')
      .single();
    if (error || !data) return notify('Não foi possível marcar.');
    setMarks((m) => [data as Mark, ...(m || [])]);
    notify('Marcador guardado.');
  };
  const delMark = async (id: string) => {
    setMarks((m) => (m || []).filter((x) => x.id !== id));
    await createClient().from('notebook_bookmarks').delete().eq('id', id);
  };
  const markHref = (m: Mark) => `${partHref(work.id, m.part_id)}?${m.quote ? `q=${encodeURIComponent(m.quote.slice(0, 80))}` : `at=${m.ratio}`}`;

  // seleção de texto → "Marcar trecho"
  useEffect(() => {
    const check = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount || !body.current?.contains(sel.getRangeAt(0).commonAncestorContainer)) return setPick(null);
      const quote = sel.toString().replace(/\s+/g, ' ').trim();
      if (quote.length < 3) return setPick(null);
      const r = sel.getRangeAt(0).getBoundingClientRect();
      const below = r.bottom + 10;
      const y = below + 46 <= window.innerHeight ? below : r.top - 46 >= 60 ? r.top - 46 : window.innerHeight - 64;
      setPick({ x: Math.min(window.innerWidth - 150, Math.max(10, r.left + r.width / 2 - 70)), y: Math.max(60, y), quote });
    };
    recheckPick.current = check;
    const late = () => window.setTimeout(check, 10);
    document.addEventListener('mouseup', late);
    document.addEventListener('touchend', late);
    document.addEventListener('keyup', late);
    return () => {
      document.removeEventListener('mouseup', late);
      document.removeEventListener('touchend', late);
      document.removeEventListener('keyup', late);
    };
  }, []);

  const partMarks = useMemo(() => (marks || []).filter((m) => m.part_id === part.id), [marks, part.id]);
  const titleOf = (id: string) => {
    const i = parts.findIndex((p) => p.id === id);
    return i >= 0 ? `${i + 1}. ${parts[i].title}` : '';
  };

  return (
    <div className="wk-read" style={{ ['--wk-size' as string]: size }}>
      <header className="wk-bar">
        <Link href={workHref(work.id)} className="wk-bar-back" title={work.title}>
          <ArrowLeft className="w-4 h-4" />
          <span>{work.title}</span>
        </Link>
        <span className="wk-bar-pos">
          {k.part} {index + 1} de {parts.length}
        </span>
        <div className="wk-bar-acts">
          <button
            type="button"
            aria-label="Tamanho do texto"
            title="Tamanho do texto"
            onClick={() => {
              const n = SIZES[(SIZES.indexOf(size) + 1) % SIZES.length];
              setSize(n);
              try {
                localStorage.setItem(SIZE_KEY, String(n));
              } catch {
                /* ignora */
              }
            }}
          >
            <Type className="w-4 h-4" />
          </button>
          <button type="button" aria-label="Marcar esta página" title="Marcar esta página" onClick={() => void addMark('', ratioRef.current)}>
            <BookmarkPlus className="w-4 h-4" />
          </button>
          <button type="button" aria-label="Marcadores" title="Marcadores" aria-pressed={panel === 'marks'} onClick={() => setPanel(panel === 'marks' ? null : 'marks')}>
            <Bookmark className="w-4 h-4" />
            {partMarks.length > 0 && <i className="wk-dot" />}
          </button>
          <button type="button" aria-label="Índice" title="Índice" aria-pressed={panel === 'toc'} onClick={() => setPanel(panel === 'toc' ? null : 'toc')}>
            <List className="w-4 h-4" />
          </button>
        </div>
        <span className="wk-bar-progress" style={{ transform: `scaleX(${ratio})` }} aria-hidden />
      </header>

      {resume !== null && (
        <button
          type="button"
          className="wk-resume"
          onClick={() => {
            scrollToRatio(resume);
            setResume(null);
          }}
        >
          Continuar de onde parou ({Math.round(resume * 100)}%)
          <X
            className="w-3.5 h-3.5"
            onClick={(e) => {
              e.stopPropagation();
              setResume(null);
            }}
          />
        </button>
      )}

      <div ref={body} className="wk-text">
        <PublicationView
          title={part.title}
          html={part.html}
          entries={part.entries}
          byline={
            <>
              {k.part[0].toUpperCase() + k.part.slice(1)} {index + 1} de <Link href={workHref(work.id)}>{work.title}</Link> · {readingMinutes(part.words)} min ·{' '}
              {new Date(part.published_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </>
          }
        />
      </div>

      <nav className="wk-end" aria-label={`Outros ${k.parts}`}>
        <p className="wk-end-mark">Fim {k.part === 'parte' || k.part === 'cena' || k.part === 'crônica' ? 'da' : 'do'} {k.part} {index + 1}</p>
        <div className="wk-end-nav">
          {prev ? (
            <Link href={partHref(work.id, prev.id)} className="wk-nav is-prev">
              <ChevronLeft className="w-4 h-4" />
              <span>
                <small>Anterior</small>
                {prev.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={partHref(work.id, next.id)} className="wk-nav is-next">
              <span>
                <small>Próximo</small>
                {next.title}
              </span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          ) : (
            <div className="wk-nav is-last">
              <span>
                <small>Você está em dia</small>
                Siga a obra para saber quando sair o próximo.
              </span>
              <FollowButton workId={work.id} ownerId={work.profile_id} initialCount={work.followers_count} />
            </div>
          )}
        </div>
      </nav>

      <PartComments workId={work.id} partId={part.id} ownerId={work.profile_id} />

      {pick && (
        <div className="wk-pick" style={{ left: pick.x, top: pick.y }}>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => {
              const q = pick.quote;
              window.getSelection()?.removeAllRanges();
              setPick(null);
              void addMark(q, ratioRef.current);
            }}>
            <BookmarkPlus className="w-4 h-4" /> Marcar
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (!me.id) return notify('Entre na sua conta para guardar marcadores.');
              setNoteFor({ quote: pick.quote, ratio: ratioRef.current });
              setPick(null);
            }}
          >
            + nota
          </button>
        </div>
      )}

      {noteFor && (
        <NoteDialog
          quote={noteFor.quote}
          onClose={() => setNoteFor(null)}
          onSave={(note) => {
            void addMark(noteFor.quote, noteFor.ratio, note);
            setNoteFor(null);
            window.getSelection()?.removeAllRanges();
          }}
        />
      )}

      {panel && (
        <>
          <div className="wk-scrim" onClick={() => setPanel(null)} />
          <aside className="wk-drawer" aria-label={panel === 'toc' ? 'Índice' : 'Marcadores'}>
            <header>
              <strong>{panel === 'toc' ? 'Índice' : 'Seus marcadores'}</strong>
              <button type="button" onClick={() => setPanel(null)} aria-label="Fechar">
                <X className="w-4 h-4" />
              </button>
            </header>
            {panel === 'toc' ? (
              <ol className="wk-drawer-toc">
                {parts.map((p, i) => (
                  <li key={p.id} className={p.id === part.id ? 'is-now' : ''}>
                    <Link href={partHref(work.id, p.id)} onClick={() => setPanel(null)}>
                      <span>{i + 1}</span>
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ol>
            ) : !me.id ? (
              <p className="wk-drawer-empty">
                <Link href={`/login?next=${encodeURIComponent(partHref(work.id, part.id))}`}>Entre na sua conta</Link> para marcar trechos e páginas e achar tudo depois.
              </p>
            ) : !marks?.length ? (
              <p className="wk-drawer-empty">Selecione um trecho e toque em “Marcar”, ou use o botão de marcar página na barra. Tudo fica também em “Minhas leituras”.</p>
            ) : (
              <ul className="wk-drawer-marks">
                {marks.map((m) => (
                  <li key={m.id}>
                    <Link href={markHref(m)} onClick={() => setPanel(null)}>
                      <small>
                        {titleOf(m.part_id)}
                        {!m.quote ? ` · ${Math.round(m.ratio * 100)}%` : ''}
                      </small>
                      {m.quote ? <q>{m.quote.length > 160 ? `${m.quote.slice(0, 160)}…` : m.quote}</q> : <em>Página marcada</em>}
                      {m.note && <span className="wk-mark-note">{m.note}</span>}
                    </Link>
                    <button type="button" aria-label="Apagar marcador" onClick={() => void delMark(m.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/leituras" className="wk-drawer-all">
              Minhas leituras →
            </Link>
          </aside>
        </>
      )}
    </div>
  );
}

function NoteDialog({ quote, onSave, onClose }: { quote: string; onSave: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState('');
  return (
    <>
      <div className="wk-scrim" onClick={onClose} />
      <div className="wk-note" role="dialog" aria-label="Marcador com nota">
        <q>{quote.length > 200 ? `${quote.slice(0, 200)}…` : quote}</q>
        <textarea autoFocus value={note} onChange={(e) => setNote(e.target.value.slice(0, 1000))} rows={3} placeholder="Por que este trecho? (só você vê)" />
        <footer>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="is-main" onClick={() => onSave(note.trim())}>
            Guardar
          </button>
        </footer>
      </div>
    </>
  );
}
