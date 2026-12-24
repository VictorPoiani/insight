'use client';

/**
 * "Publicar obra": um livro ou um projeto inteiro (poesia, contos…) vira uma
 * obra no Insight, sempre no mesmo formato — capa, sinopse, índice e partes.
 * Cada parte sai agora, fica agendada ou continua rascunho; mudanças no texto
 * só chegam aos leitores com "Atualizar".
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CalendarClock, Check, ImagePlus, Loader2, RefreshCw, Send, Trash2, Undo2, X } from 'lucide-react';
import { uploadMediaToInsight } from '@/lib/mediaCompressor';
import { createClient } from '@/lib/supabase/client';
import { fetchPostQuota, type PostQuota } from '@/lib/postQuota';
import { ask, notify } from '@/lib/ui/feedback';
import type { BookData, NotebookItem } from '@/lib/notebook/types';
import type { NotebookApi } from '@/lib/notebook/useNotebook';
import { projectData } from '@/lib/notebook/projects';
import {
  PART_META_COLUMNS,
  PART_TEMPLATES,
  WORK_COLUMNS,
  WORK_KINDS,
  WORK_STATUS,
  WORK_VISIBILITY,
  guessKind,
  kindDef,
  partState,
  workHref,
  type Work,
  type WorkKind,
  type WorkPart,
  type WorkStatus,
  type WorkVisibility,
} from '@/lib/notebook/works';
import { NbPortal } from '../history/VersionHistory';
import { itemIcon } from '../FileExplorer';

export const PUBLISH_WORK_EVENT = 'insight-notebook-publish-work';
/** abre o "Publicar obra" de um livro/projeto (opcionalmente com uma parte em destaque) */
export const openWorkPublisher = (sourceId: string, focus?: string) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    notify('Sem conexão: publicar a obra precisa de internet. Seus capítulos estão salvos neste aparelho.');
    return;
  }
  window.dispatchEvent(new CustomEvent(PUBLISH_WORK_EVENT, { detail: { sourceId, focus } }));
};

type Meta = { title: string; kind: WorkKind; synopsis: string; genre: string; status: WorkStatus; cover_url: string | null; cover_color: string | null; to_feed: boolean; is_public: boolean; visibility: WorkVisibility };

/** textos que podem virar parte, na ordem em que estão no Notebook */
export function workCandidates(api: NotebookApi, source: NotebookItem): NotebookItem[] {
  const all = Object.values(api.items).filter((i) => !i.archived_at);
  const kids = (pid: string) => all.filter((i) => i.parent_id === pid).sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, 'pt-BR', { numeric: true }));
  const out: NotebookItem[] = [];
  const walk = (pid: string, depth: number) => {
    for (const k of kids(pid)) {
      if (k.kind === 'note' && PART_TEMPLATES.includes(k.template)) out.push(k);
      // num projeto, livros e seções entram na ordem; num livro, só o primeiro nível
      else if (depth < 3 && source.kind === 'folder' && (k.kind === 'folder' || k.template === 'book')) walk(k.id, depth + 1);
    }
  };
  walk(source.id, 0);
  return out;
}

const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function WorkPublisherHost({ api }: { api: NotebookApi }) {
  const [req, setReq] = useState<{ sourceId: string; focus?: string } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setReq((e as CustomEvent<{ sourceId: string; focus?: string }>).detail);
    window.addEventListener(PUBLISH_WORK_EVENT, on);
    return () => window.removeEventListener(PUBLISH_WORK_EVENT, on);
  }, []);
  const source = req ? api.items[req.sourceId] : null;
  if (!req || !source) return null;
  return <WorkPublisher key={source.id} api={api} source={source} focus={req.focus} onClose={() => setReq(null)} />;
}

function WorkPublisher({ api, source, focus, onClose }: { api: NotebookApi; source: NotebookItem; focus?: string; onClose: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const candidates = useMemo(() => workCandidates(api, source), [api, source]);
  const [work, setWork] = useState<Work | null | undefined>(undefined);
  const [parts, setParts] = useState<WorkPart[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<Set<string>>(() => new Set(focus ? [focus] : []));
  const [busy, setBusy] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState<string[] | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);

  // obra já publicada (se houver) + dados iniciais vindos do livro/projeto
  useEffect(() => {
    let live = true;
    (async () => {
      const full = (await api.loadFull(source.id)) || source;
      const { data: w } = await supabase.from('notebook_works').select(WORK_COLUMNS).eq('item_id', source.id).maybeSingle();
      let ps: WorkPart[] = [];
      if (w) {
        const { data } = await supabase.from('notebook_work_parts').select(PART_META_COLUMNS).eq('work_id', w.id).order('position');
        ps = (data || []) as WorkPart[];
      }
      if (!live) return;
      const book = full.template === 'book' ? (full.data as BookData) : null;
      const proj = full.kind === 'folder' ? projectData(full) : null;
      setWork((w as Work) || null);
      setParts(ps);
      setMeta(
        w
          ? { title: w.title, kind: w.kind, synopsis: w.synopsis, genre: w.genre, status: w.status, cover_url: w.cover_url, cover_color: w.cover_color, to_feed: w.to_feed, is_public: w.is_public, visibility: w.visibility || 'public' }
          : {
              title: full.title || 'Sem título',
              kind: guessKind(full, proj?.type || null, candidates),
              synopsis: book?.synopsis || proj?.description || '',
              genre: book?.genre || '',
              status: book?.bookStatus === 'concluido' ? 'completo' : 'andamento',
              cover_url: book?.coverUrl && /^https:\/\//.test(book.coverUrl) ? book.coverUrl : null,
              cover_color: /^#[0-9a-f]{6}$/i.test(full.color || '') ? full.color : null,
              // capa não é obrigatória: sem ela o cartão usa a cor da obra
              to_feed: true,
              is_public: true,
              visibility: 'public',
            }
      );
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.id, supabase]);

  // fechar com mudanças não salvas (título, sinopse, capa…) pede confirmação
  const requestClose = useCallback(async () => {
    if (dirty) {
      const ok = await ask({ title: 'Sair sem salvar?', message: 'As mudanças na obra (título, sinopse, gênero, capa) ainda não foram salvas.', confirmLabel: 'Sair sem salvar', danger: true });
      if (!ok) return;
    }
    onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !scheduling && void requestClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [requestClose, scheduling]);

  // limite de posts do feed (3/h e 10/dia): só o cartão conta, a leitura não
  const [quota, setQuota] = useState<PostQuota | null>(null);
  useEffect(() => {
    void fetchPostQuota().then(setQuota);
  }, [parts]);

  const byItem = useMemo(() => new Map(parts.map((p) => [p.item_id || '', p])), [parts]);
  // capa enviada aqui (o feed só mostra obras com capa)
  const uploadCover = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return notify('Escolha uma imagem para a capa.');
    setCoverBusy(true);
    try {
      const res = await uploadMediaToInsight(file, { budgetBytes: 8 * 1024 * 1024, asImage: file.type !== 'image/gif' });
      set({ cover_url: res.publicUrl });
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Não foi possível enviar a capa.');
    } finally {
      setCoverBusy(false);
    }
  };
  const set = (patch: Partial<Meta>) => {
    setMeta((m) => (m ? { ...m, ...patch } : m));
    setDirty(true);
  };

  const call = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/notebook/works', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'Não foi possível concluir.');
    return j;
  };

  /** salva a obra (cria na primeira vez) e devolve o id */
  const save = useCallback(
    async (force = false): Promise<string | null> => {
      if (!meta) return null;
      if (work && !dirty && !force) return work.id;
      const j = await call({ action: 'save', sourceId: source.id, meta });
      setWork(j.work);
      setDirty(false);
      return j.work.id as string;
    },
    [meta, work, dirty, source.id]
  );

  const run = async (label: string, ops: { itemId: string; mode: string; at?: string }[]) => {
    setBusy(label);
    try {
      // salva o que estiver pendente no editor antes de copiar o texto
      await api.flushAll?.();
      const id = await save();
      if (!id) return;
      const pos = new Map(candidates.map((c, i) => [c.id, i]));
      const j = await call({ action: 'parts', workId: id, ops: ops.map((o) => ({ ...o, position: pos.get(o.itemId) ?? 9999 })) });
      setParts(j.parts || []);
      // o capítulo que saiu (ou foi agendado) fica como "Publicado" no Sonnet
      const failed = new Set(((j.errors || []) as { itemId: string }[]).map((e) => e.itemId));
      for (const o of ops) {
        const it = api.items[o.itemId];
        if (!it || failed.has(o.itemId) || (o.mode !== 'now' && o.mode !== 'schedule')) continue;
        if (it.template === 'chapter' && (it.data as { status?: string })?.status !== 'publicado') api.update(it.id, { data: { ...(it.data || {}), status: 'publicado' } });
      }
      if (j.errors?.length) {
        const first = j.errors[0];
        notify(`${api.items[first.itemId]?.title || 'Uma parte'}: ${first.error}`);
      } else notify(label);
      setSel(new Set());
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const del = async () => {
    if (!work) return;
    const ok = await ask({ title: 'Apagar a obra publicada?', message: 'A página da obra, as partes publicadas, os comentários e os seguidores somem. Seus textos no Sonnet continuam.', confirmLabel: 'Apagar', danger: true });
    if (!ok) return;
    try {
      await call({ action: 'delete', workId: work.id });
      setWork(null);
      setParts([]);
      notify('Obra apagada do Insight.');
    } catch (e) {
      notify((e as Error).message);
    }
  };

  if (!meta || work === undefined)
    return (
      <NbPortal>
        <div className="nb-modal-back">
          <div className="nb-modal nb-wp grid place-items-center p-10">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--nb-ink-3)]" />
          </div>
        </div>
      </NbPortal>
    );

  const k = kindDef(meta.kind);
  const feedOk = meta.visibility === 'public';
  const ready = candidates.filter((c) => c.template === 'chapter' && (c.data as { status?: string })?.status === 'pronto' && partState(byItem.get(c.id), c) === 'draft');
  const selected = candidates.filter((c) => sel.has(c.id));
  const counts = { live: 0, scheduled: 0, changed: 0 };
  for (const c of candidates) {
    const s = partState(byItem.get(c.id), c);
    if (s === 'live' || s === 'changed') counts.live++;
    if (s === 'scheduled') counts.scheduled++;
    if (s === 'changed') counts.changed++;
  }
  const changedIds = candidates.filter((c) => partState(byItem.get(c.id), c) === 'changed').map((c) => c.id);

  return (
    <NbPortal>
      <div className="nb-modal-back !pt-[4vh]" onClick={() => void requestClose()}>
        <div className="nb-modal nb-wp" role="dialog" aria-label="Publicar obra" onClick={(e) => e.stopPropagation()}>
          <header className="nb-wp-head">
            <div className="min-w-0">
              <p className="nb-wp-kicker">Publicar no Insight</p>
              <h2>{meta.title || 'Sem título'}</h2>
            </div>
            {work?.is_public && (
              <a href={workHref(work.id)} target="_blank" rel="noreferrer" className="nb-wp-link">
                Ver página <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
            <button type="button" onClick={() => void requestClose()} aria-label="Fechar" className="nb-wp-x">
              <X className="w-4 h-4" />
            </button>
          </header>

          <div className="nb-wp-body nb-scroll">
            {/* a obra */}
            <section className="nb-wp-meta">
              <div className="nb-wp-cover" style={meta.cover_url ? { backgroundImage: `url("${encodeURI(meta.cover_url)}")` } : { background: `linear-gradient(150deg, ${meta.cover_color || '#b45309'}, #1c1917)` }}>
                {!meta.cover_url && (
                  <>
                    <span className="nb-wp-cover-kind">{k.label}</span>
                    <span className="nb-wp-cover-title">{meta.title}</span>
                  </>
                )}
                <label className="nb-wp-cover-up">
                  {coverBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                  {meta.cover_url ? 'Trocar capa' : 'Enviar capa'}
                  <input type="file" accept="image/*" className="sr-only" disabled={coverBusy} onChange={(e) => void uploadCover(e.target.files?.[0] || null)} />
                </label>
              </div>
              <div className="nb-wp-fields">
                <label className="nb-wp-field">
                  <span>Título</span>
                  <input value={meta.title} onChange={(e) => set({ title: e.target.value.slice(0, 200) })} data-big-text />
                </label>
                <div className="nb-wp-row">
                  <label className="nb-wp-field">
                    <span>Tipo</span>
                    <select value={meta.kind} onChange={(e) => set({ kind: e.target.value as WorkKind })}>
                      {WORK_KINDS.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="nb-wp-field">
                    <span>Situação</span>
                    <select value={meta.status} onChange={(e) => set({ status: e.target.value as WorkStatus })}>
                      {WORK_STATUS.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="nb-wp-field">
                    <span>Gênero</span>
                    <input value={meta.genre} onChange={(e) => set({ genre: e.target.value.slice(0, 60) })} placeholder="Fantasia, lírica…" />
                  </label>
                </div>
                <label className="nb-wp-field">
                  <span>Sinopse</span>
                  <textarea value={meta.synopsis} onChange={(e) => set({ synopsis: e.target.value.slice(0, 4000) })} rows={3} placeholder="O que o leitor encontra aqui, em poucas linhas." />
                </label>
                <div className="nb-wp-field">
                  <span>Quem pode ler</span>
                  <div className="nb-wp-seg" role="radiogroup" aria-label="Quem pode ler">
                    {WORK_VISIBILITY.map((v) => (
                      <button key={v.id} type="button" role="radio" aria-checked={meta.visibility === v.id} data-on={meta.visibility === v.id} onClick={() => set({ visibility: v.id, ...(v.id !== 'public' ? { to_feed: false } : {}) })}>
                        {v.label}
                      </button>
                    ))}
                  </div>
                  <small className="nb-wp-vhint">{WORK_VISIBILITY.find((v) => v.id === meta.visibility)?.hint} Só quem está logado no Insight lê.</small>
                </div>
                <label className="nb-wp-check" data-disabled={!feedOk || undefined}>
                  <input type="checkbox" checked={meta.to_feed && feedOk} disabled={!feedOk} onChange={(e) => set({ to_feed: e.target.checked })} />
                  <span>
                    Mostrar cada {k.part} novo no feed
                    <small>
                      {meta.visibility !== 'public'
                        ? 'Só obras públicas vão para o feed.'
                        : meta.cover_url
                          ? 'Um cartão com a capa e uma prévia; quem clicar em Ler vai para a leitura.'
                          : 'Um cartão com a cor da obra e uma prévia (com capa fica mais bonito); quem clicar em Ler vai para a leitura.'}
                      {meta.to_feed && feedOk && quota && !quota.exempt && (
                        <span className="block mt-1">
                          Cada {k.part} vira um post: {quota.hourCount}/{quota.hourLimit} nesta hora · {quota.dayCount}/{quota.dayLimit} hoje. Passou do limite, o cartão sai assim que liberar.
                        </span>
                      )}
                    </small>
                  </span>
                </label>
                {work && (
                  <label className="nb-wp-check">
                    <input type="checkbox" checked={meta.is_public} onChange={(e) => set({ is_public: e.target.checked })} />
                    <span>
                      Obra visível no Insight
                      <small>Desligue para esconder a obra inteira sem apagar nada.</small>
                    </span>
                  </label>
                )}
                {(dirty || !work) && (
                  <div className="flex items-center gap-2">
                    <button type="button" className="nb-wp-btn is-main" disabled={!!busy} onClick={() => void run(work ? 'Obra atualizada.' : 'Obra criada. Agora publique as partes.', [])}>
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} {work ? 'Salvar dados da obra' : 'Criar a página da obra'}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* as partes */}
            <section className="nb-wp-parts">
              <div className="nb-wp-parts-head">
                <h3>
                  {k.parts[0].toUpperCase() + k.parts.slice(1)} <span>{candidates.length}</span>
                </h3>
                <p>
                  {counts.live} no ar{counts.scheduled ? ` · ${counts.scheduled} agendado${counts.scheduled > 1 ? 's' : ''}` : ''}
                  {counts.changed ? ` · ${counts.changed} com mudanças` : ''}
                </p>
                {changedIds.length > 0 && (
                  <button type="button" className="nb-wp-btn" disabled={!!busy} onClick={() => void run('Publicação atualizada.', changedIds.map((itemId) => ({ itemId, mode: 'refresh' })))}>
                    <RefreshCw className="w-3.5 h-3.5" /> Atualizar {changedIds.length}
                  </button>
                )}
              </div>
              {!candidates.length ? (
                <p className="nb-wp-empty">Nenhum texto aqui ainda. Capítulos, poemas, contos e notas de texto viram partes da obra.</p>
              ) : (
                <ol className="nb-wp-list">
                  {candidates.map((c, i) => {
                    const p = byItem.get(c.id);
                    const st = partState(p, c);
                    return (
                      <li key={c.id} className={focus === c.id ? 'is-focus' : ''}>
                        <input
                          type="checkbox"
                          checked={sel.has(c.id)}
                          aria-label={`Selecionar ${c.title}`}
                          onChange={(e) =>
                            setSel((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(c.id);
                              else n.delete(c.id);
                              return n;
                            })
                          }
                        />
                        <span className="nb-wp-num">{i + 1}</span>
                        <span className="nb-wp-ico">{itemIcon(c)}</span>
                        <span className="nb-wp-title">
                          <strong>{c.title || 'Sem título'}</strong>
                          <small>{(c.word_count || 0).toLocaleString('pt-BR')} palavras</small>
                        </span>
                        <span className={`nb-wp-state is-${st}`}>
                          {st === 'live' ? 'No ar' : st === 'changed' ? 'Mudanças não publicadas' : st === 'scheduled' ? `Agendado · ${when(p!.published_at!)}` : 'Rascunho'}
                        </span>
                        <span className="nb-wp-acts">
                          {st === 'draft' && (
                            <>
                              <button type="button" title="Publicar agora" disabled={!!busy} onClick={() => void run(`“${c.title}” publicado.`, [{ itemId: c.id, mode: 'now' }])}>
                                <Send className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" title="Agendar" disabled={!!busy} onClick={() => setScheduling([c.id])}>
                                <CalendarClock className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {st === 'scheduled' && (
                            <>
                              <button type="button" title="Publicar agora" disabled={!!busy} onClick={() => void run(`“${c.title}” publicado.`, [{ itemId: c.id, mode: 'now' }])}>
                                <Send className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" title="Mudar data" disabled={!!busy} onClick={() => setScheduling([c.id])}>
                                <CalendarClock className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {st === 'changed' && (
                            <button type="button" title="Atualizar publicação" disabled={!!busy} onClick={() => void run('Publicação atualizada.', [{ itemId: c.id, mode: 'refresh' }])}>
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {st !== 'draft' && (
                            <button type="button" title="Tirar do ar" disabled={!!busy} onClick={() => void run(`“${c.title}” saiu do ar.`, [{ itemId: c.id, mode: 'unpublish' }])}>
                              <Undo2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>

          <footer className="nb-wp-foot">
            {work ? (
              <button type="button" className="nb-wp-del" onClick={() => void del()}>
                <Trash2 className="w-3.5 h-3.5" /> Apagar obra
              </button>
            ) : (
              <span />
            )}
            <span className="flex-1" />
            {selected.length > 0 ? (
              <>
                <span className="nb-wp-selcount">{selected.length} selecionado{selected.length > 1 ? 's' : ''}</span>
                <button type="button" className="nb-wp-btn" disabled={!!busy} onClick={() => setScheduling(selected.map((c) => c.id))}>
                  <CalendarClock className="w-3.5 h-3.5" /> Agendar
                </button>
                <button type="button" className="nb-wp-btn is-main" disabled={!!busy} onClick={() => void run(`${selected.length} publicado${selected.length > 1 ? 's' : ''}.`, selected.map((c) => ({ itemId: c.id, mode: 'now' })))}>
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Publicar agora
                </button>
              </>
            ) : ready.length > 0 ? (
              <button type="button" className="nb-wp-btn" onClick={() => setSel(new Set(ready.map((c) => c.id)))}>
                <Check className="w-3.5 h-3.5" /> Selecionar prontos ({ready.length})
              </button>
            ) : (
              <span className="nb-wp-hint">Selecione {k.parts} para publicar ou agendar.</span>
            )}
          </footer>
        </div>
      </div>

      {scheduling && (
        <ScheduleDialog
          count={scheduling.length}
          part={k.part}
          onClose={() => setScheduling(null)}
          onConfirm={(first, everyDays) => {
            const ids = candidates.filter((c) => scheduling.includes(c.id)).map((c) => c.id);
            setScheduling(null);
            void run(
              ids.length > 1 ? `${ids.length} ${k.parts} agendados.` : `Agendado para ${when(first.toISOString())}.`,
              ids.map((itemId, i) => ({ itemId, mode: 'schedule', at: new Date(first.getTime() + i * everyDays * 864e5).toISOString() }))
            );
          }}
        />
      )}
    </NbPortal>
  );
}

function ScheduleDialog({ count, part, onClose, onConfirm }: { count: number; part: string; onClose: () => void; onConfirm: (first: Date, everyDays: number) => void }) {
  const tomorrow = new Date(Date.now() + 864e5);
  tomorrow.setHours(18, 0, 0, 0);
  const [at, setAt] = useState(localInput(tomorrow));
  const [every, setEvery] = useState(7);
  const d = new Date(at);
  const valid = !Number.isNaN(d.getTime()) && d.getTime() > Date.now() - 60_000;
  return (
    <div className="nb-modal-back !pt-[18vh] !z-[90]" onClick={onClose}>
      <div className="nb-modal nb-wp-sched" role="dialog" aria-label="Agendar" onClick={(e) => e.stopPropagation()}>
        <h3>
          <CalendarClock className="w-4 h-4" /> Agendar {count > 1 ? `${count} ${part}s` : part}
        </h3>
        <label className="nb-wp-field">
          <span>{count > 1 ? `Primeiro ${part} sai em` : 'Sai em'}</span>
          <input type="datetime-local" value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} />
        </label>
        {count > 1 && (
          <label className="nb-wp-field">
            <span>Os seguintes, um a cada</span>
            <select value={every} onChange={(e) => setEvery(Number(e.target.value))}>
              {[1, 2, 3, 7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'dia' : n === 7 ? 'semana' : n === 14 ? '2 semanas' : n === 30 ? '30 dias' : `${n} dias`}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="nb-wp-hint">Na hora marcada, sai sozinho: aparece na obra, avisa quem segue e, se você escolheu, vai para o feed.</p>
        <footer className="flex justify-end gap-2">
          <button type="button" className="nb-wp-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="nb-wp-btn is-main" disabled={!valid} onClick={() => onConfirm(d, every)}>
            <Check className="w-3.5 h-3.5" /> Agendar
          </button>
        </footer>
      </div>
    </div>
  );
}
