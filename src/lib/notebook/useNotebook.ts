'use client';

import { extractEntryRefs } from './entries';
import { extractSourceRefs } from './sources';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { notifyAction, notifySoft } from '@/lib/ui/feedback';
import { clearItem, drainQueue, dropQueued, idbAll, idbGet, idbPut, isNetworkError, onPendingChange, patchDoc, pendingCount, persistItem, queuedWrites, walReady } from './localStore';
import type { PostBlock } from '@/types/database';
import { countWords, extractLinks, extractTags, htmlToText } from './markdown';
import { getTemplate } from './templates';
import {
  NOTEBOOK_FULL_COLUMNS,
  NOTEBOOK_META_COLUMNS,
  type NotebookItem,
  type NotebookItemData,
  type NotebookTemplate,
} from './types';

type Patch = Partial<Pick<NotebookItem, 'title' | 'icon' | 'color' | 'content' | 'blocks' | 'data' | 'parent_id' | 'position' | 'pinned' | 'is_template' | 'archived_at' | 'published_post_id' | 'template'>>;

export interface NotebookRevision {
  id: string;
  title: string;
  content: string;
  blocks: PostBlock[] | null;
  data: NotebookItemData | null;
  word_count: number;
  created_at: string;
  /** nome do instantâneo (null = versão automática) */
  label: string | null;
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'offline';

/** o que fica no outbox por nota */
interface OutboxValue {
  patch: Patch;
  base: number | null;
  ts: number;
  insert?: boolean;
  /** nota inteira (só das criadas sem rede): abre e sobe mesmo sem a cópia em docs */
  doc?: NotebookItem;
  /** ts do registro sobre o qual este foi feito (várias abas: quem veio depois de quem) */
  prev?: number | null;
  /** versões de outra aba editadas ao mesmo tempo: viram revisão ao subir (nada se perde) */
  conflicts?: Snapshot[];
  /** assinaturas do que este aparelho já mandou (um envio que chegou não vira "conflito") */
  sent?: Sig[];
}
type Snapshot = Partial<Pick<NotebookItem, 'title' | 'content' | 'blocks' | 'data'>>;
type Sig = Partial<Record<'title' | 'content' | 'blocks' | 'data', string>>;
const SNAP_FIELDS = ['title', 'content', 'blocks', 'data'] as const;

/** JSON com chaves em ordem (o banco devolve jsonb com outra ordem) */
function stable(v: unknown): string {
  if (v === undefined || v === null) return 'null';
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (typeof v === 'object') {
    return `{${Object.keys(v as object)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}
function hash(v: unknown): string {
  const s = typeof v === 'string' ? v : stable(v);
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = ((a << 5) + a + c) | 0;
    b = ((b << 5) + b) ^ c;
  }
  return `${s.length}:${(a >>> 0).toString(36)}:${(b >>> 0).toString(36)}`;
}
function sigOf(o: Record<string, unknown>): Sig {
  const sig: Sig = {};
  for (const f of SNAP_FIELDS) if (f in o) sig[f] = hash(f === 'content' || f === 'title' ? (o[f] ?? '') : o[f]);
  return sig;
}
function sigMatches(server: Record<string, unknown>, sig: Sig): boolean {
  const keys = Object.keys(sig) as (keyof Sig)[];
  return keys.length > 0 && keys.every((f) => hash(f === 'content' || f === 'title' ? (server[f] ?? '') : server[f]) === sig[f]);
}
function snapOf(o: Record<string, unknown>): Snapshot | null {
  const s: Record<string, unknown> = {};
  for (const f of SNAP_FIELDS) if (f in o) s[f] = o[f];
  return Object.keys(s).length ? (s as Snapshot) : null;
}
/** id fixo de uma revisão de conflito: duas abas que sobem a mesma versão gravam uma só */
function conflictId(itemId: string, c: Snapshot): string {
  const str = itemId + '|' + stable(c);
  const h = (seed: number) => {
    let a = seed >>> 0;
    for (let i = 0; i < str.length; i++) a = (Math.imul(a ^ str.charCodeAt(i), 2654435761) + i) >>> 0;
    return (a >>> 0).toString(16).padStart(8, '0');
  };
  const x = h(0x811c9dc5) + h(0x12345678) + h(0x9e3779b9) + h(0x7f4a7c15);
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-a${x.slice(17, 20)}-${x.slice(20, 32)}`;
}
const sameSnap = (a: Snapshot, b: Snapshot) => stable(a) === stable(b);
/** só os campos de `a` que também estão em `like` */
const pickSnap = (a: Snapshot, like: Snapshot): Snapshot => Object.fromEntries(Object.keys(like).filter((k) => k in a).map((k) => [k, a[k as keyof Snapshot]])) as Snapshot;

const LOCAL_KEY = (profileId: string) => `insight-notebook-pending:${profileId}`;
const OUT_KEY = (profileId: string, id: string) => `${profileId}:item:${id}`;
const DOC_KEY = (profileId: string, id: string) => `${profileId}:doc:${id}`;
const META_KEY = (profileId: string) => `${profileId}:meta`;
/** campos que mudam o conteúdo (conferem a versão antes de gravar) */
const CONTENT_FIELDS = ['content', 'blocks', 'data', 'title'] as const;
const META_SYNC = ['title', 'icon', 'color', 'parent_id', 'position', 'pinned', 'archived_at', 'template', 'published_post_id', 'is_template'] as const;
const REVISION_EVERY_MS = 10 * 60 * 1000;

function blocksText(blocks: PostBlock[] | null | undefined): string {
  if (!blocks) return '';
  return blocks
    .map((b) =>
      [b.html, b.imageCaption, b.videoCaption, b.chartTitle, b.pollQuestion, ...(b.tableData || []).flat()]
        .filter(Boolean)
        .join(' ')
    )
    .join('\n');
}

/** Campos derivados (links, tags, contagem de palavras) a partir do conteúdo. */
export function deriveFields(item: Pick<NotebookItem, 'template' | 'content' | 'blocks' | 'data'>) {
  const base = deriveBase(item);
  const data = item.data ? JSON.stringify(item.data) : '';
  const html = item.template === 'chapter' ? String(item.data?.html || '') : '';
  return { ...base, entry_refs: extractEntryRefs(item.content, data), source_refs: extractSourceRefs(item.content, html), media_refs: extractMediaRefs(`${item.content || ''}\n${data}`), todos: extractTodos(item.content, html) };
}

export interface TodoRef {
  /** tipo: revisar, checar, lore, geral */
  k: string;
  /** o trecho marcado */
  t: string;
  /** posição (n-ésima pendência da nota), para levar até ela */
  i: number;
}
/** Pendências marcadas no texto: [trecho](todo:tipo) ou <span data-todo>. */
export function extractTodos(md: string, html = ''): TodoRef[] {
  const out: TodoRef[] = [];
  for (const m of (md || '').matchAll(/\[([^\]\n]+)\]\(todo:(revisar|checar|lore|geral)\)/gi)) out.push({ k: m[2].toLowerCase(), t: m[1].slice(0, 200), i: out.length });
  for (const m of (html || '').matchAll(/<span[^>]*data-todo="(revisar|checar|lore|geral)"[^>]*>([\s\S]*?)<\/span>/gi)) out.push({ k: m[1].toLowerCase(), t: m[2].replace(/<[^>]+>/g, '').slice(0, 200), i: out.length });
  return out.slice(0, 300);
}

const MEDIA_BASE = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '').trim().replace(/\/$/, '');
/** Endereços de mídia do R2 citados no conteúdo (para a Biblioteca saber onde cada uma é usada). */
export function extractMediaRefs(text: string): string[] {
  if (!MEDIA_BASE || !text) return [];
  const esc = MEDIA_BASE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const out = new Set<string>();
  for (const m of text.matchAll(new RegExp(`${esc}/[^\\s"'<>)\\]]+`, 'g'))) out.add(m[0].replace(/[\\.,;]+$/, ''));
  return Array.from(out).slice(0, 500);
}

function deriveBase(item: Pick<NotebookItem, 'template' | 'content' | 'blocks' | 'data'>) {
  if (item.template === 'blocks') {
    const text = htmlToText(blocksText(item.blocks));
    return { links: extractLinks(text), tags: extractTags(text), word_count: countWords(text) };
  }
  if (item.template === 'chapter') {
    const text = htmlToText(String(item.data?.html || ''));
    return { links: extractLinks(text), tags: [] as string[], word_count: countWords(text) };
  }
  if (item.template === 'book') {
    const syn = String(item.data?.synopsis || '');
    return { links: extractLinks(syn), tags: extractTags(syn), word_count: 0 };
  }
  return { links: extractLinks(item.content), tags: extractTags(item.content), word_count: countWords(item.content) };
}

/** Só os campos leves de uma edição pendente (o texto fica para quando a nota abrir). */
function metaOf(p: Patch | undefined): Partial<NotebookItem> {
  if (!p) return {};
  const { content: _c, blocks: _b, data: _d, ...meta } = p;
  void _c; void _b; void _d;
  return meta as Partial<NotebookItem>;
}

/** Limite de espera de um envio: uma resposta que nunca chega não pode segurar os próximos. */
function sendTimeout(ms = 20000): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal) return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

/** id local para notas criadas sem rede (o banco aceita o uuid do cliente). */
function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function useNotebook(profileId: string | null) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Record<string, NotebookItem>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  /** alterações guardadas no aparelho esperando a rede */
  const [pendingSync, setPendingSync] = useState(0);
  /** sem rede e nada guardado neste aparelho ainda (não é "notebook vazio") */
  const [offlineEmpty, setOfflineEmpty] = useState(false);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const pending = useRef<Map<string, Patch>>(new Map());
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const lastRevision = useRef<Map<string, number>>(new Map());
  /** notas criadas sem rede: o primeiro envio é um insert (upsert), não update */
  const inserts = useRef<Set<string>>(new Set());
  /** nota inteira das criadas sem rede (base do insert; não depende do estado da tela) */
  const localDocs = useRef<Map<string, NotebookItem>>(new Map());
  /** envio em andamento por nota: nunca dois ao mesmo tempo (o mais antigo não pode vencer) */
  const inflight = useRef<Map<string, Patch>>(new Map());
  const rerun = useRef<Set<string>>(new Set());
  /** apagadas de vez nesta sessão: um envio que falhar depois não as traz de volta */
  const destroyed = useRef<Set<string>>(new Set());
  const flushAllRef = useRef<() => Promise<void>>(async () => undefined);
  /** ts do registro do outbox que esta aba gravou ou adotou por último (várias abas) */
  const outTs = useRef<Map<string, number>>(new Map());
  /** versões concorrentes de outra aba, guardadas até virarem revisão */
  const conflicts = useRef<Map<string, Snapshot[]>>(new Map());
  /** assinaturas do que já foi mandado (envio que chegou mas a resposta não) */
  const sentSigs = useRef<Map<string, Sig[]>>(new Map());
  const outCh = useRef<BroadcastChannel | null>(null);
  /** nota cujo texto acabou de ser trocado pelo de outra aba: o que o editor
   *  antigo ainda entregar foi digitado sobre o texto velho (vira revisão) */
  const adoptGuard = useRef<Map<string, number>>(new Map());
  /** o erro na tela veio de um envio (some quando o envio der certo) */
  const saveErr = useRef(false);
  /** última versão do servidor que esta aba viu gravar (vai junto no aviso às outras abas) */
  const knownVersion = useRef<Map<string, number>>(new Map());

  // ------------------------------------------------------------ carga inicial
  const reload = useCallback(async () => {
    if (!profileId) return;
    setLoading(true);
    // o que ficou do fechar da última aba entra antes de qualquer leitura
    await walReady();
    // aparelho sem rede: vai direto à lista guardada (o cliente do Supabase
    // tentaria de novo por vários segundos antes de desistir)
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const { data, error: err } = offline
      ? { data: null, error: { message: 'Failed to fetch (offline)' } }
      : await supabase.from('notebook_items').select(NOTEBOOK_META_COLUMNS).eq('profile_id', profileId).order('position', { ascending: true }).limit(5000);
    let rows = (data || []) as unknown as NotebookItem[];
    let noCache = false;
    if (err) {
      // sem rede: abre com a última lista guardada no aparelho
      const cached = isNetworkError(err) ? await idbGet<NotebookItem[]>('docs', META_KEY(profileId)) : undefined;
      if (!cached && !isNetworkError(err)) {
        setError(err.message);
        setLoading(false);
        return;
      }
      // sem lista guardada: abre só com o que foi criado neste aparelho (e avisa)
      noCache = !cached;
      rows = cached || [];
      setSaveState('offline');
    } else void idbPut('docs', META_KEY(profileId), rows);
    const next: Record<string, NotebookItem> = {};
    for (const row of rows) {
      next[row.id] = { ...row, content: '', blocks: null, data: {} as NotebookItemData, _full: false };
    }
    // o que ainda está só no aparelho vence a lista (renomear, mover, fixar,
    // lixeira e notas criadas sem rede não "desfazem" ao recarregar)
    const prefix = `${profileId}:item:`;
    const outbox = await idbAll<OutboxValue>('outbox', prefix);
    for (const [key, v] of outbox) {
      const id = key.slice(prefix.length);
      if (destroyed.current.has(id)) continue;
      if (v.insert) {
        // criada sem rede: a nota inteira está aqui (mesmo que a lista guardada já a tenha só com o título)
        const doc = localDocs.current.get(id) || v.doc || (await idbGet<NotebookItem>('docs', DOC_KEY(profileId, id)));
        if (doc) {
          localDocs.current.set(id, { ...doc, _full: true });
          next[id] = { ...(next[id] || {}), ...doc, ...(v.patch || {}), id, _full: true } as NotebookItem;
        }
        inserts.current.add(id);
      }
      if (next[id]) next[id] = { ...next[id], ...metaOf(v.patch) };
    }
    let converted = false;
    // criações na fila (ex.: captura rápida sem rede) viram notas locais comuns:
    // abrem, editam, renomeiam e apagam como qualquer nota criada sem rede
    for (const q of await queuedWrites(profileId).catch(() => [])) {
      if (q.table !== 'notebook_items' || q.op !== 'insert' || !q.row) continue;
      if (next[q.id] || destroyed.current.has(q.id)) {
        // já está na lista (veio do servidor ou já foi convertida): a fila sobra
        if (inserts.current.has(q.id) || destroyed.current.has(q.id)) void dropQueued(profileId, q);
        continue;
      }
      const r = q.row as Partial<NotebookItem>;
      const at = new Date(Math.floor(q.ts) || Date.now()).toISOString();
      const doc = {
        parent_id: null, icon: null, color: null, pinned: false, is_template: false, archived_at: null, published_post_id: null,
        position: 1, content: '', blocks: null, links: [], tags: [], word_count: 0, created_at: at, updated_at: at,
        ...r, data: (r.data || {}) as NotebookItemData, id: q.id, profile_id: profileId, _full: true,
      } as NotebookItem;
      next[q.id] = doc;
      localDocs.current.set(q.id, doc);
      cacheDoc(doc);
      inserts.current.add(q.id);
      if (!pending.current.has(q.id)) pending.current.set(q.id, {});
      void persistLocal(q.id).then(() => dropQueued(profileId, q));
      converted = true;
    }
    if (converted && !offline) setTimeout(() => void flushAllRef.current(), 300);
    for (const [id, p] of pending.current) if (next[id]) next[id] = { ...next[id], ...metaOf(p) };
    // mantém o que já estava aberto/carregado
    for (const [id, cur] of Object.entries(itemsRef.current)) {
      if (cur._full && next[id]) next[id] = { ...next[id], content: cur.content, blocks: cur.blocks, data: cur.data, _full: true };
    }
    setItems(next);
    setError(null);
    setOfflineEmpty(noCache);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, supabase]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // retrato leve da lista no aparelho, sempre atualizado: abrir sem rede mostra
  // o estado mais recente, não o da última vez que a lista veio do servidor
  useEffect(() => {
    // sem a lista do servidor, um retrato parcial esconderia as outras notas na próxima abertura
    if (!profileId || loading || offlineEmpty) return;
    const t = setTimeout(() => {
      const rows = Object.values(itemsRef.current).map((it) => {
        const { content: _c, blocks: _b, data: _d, _full: _f, ...meta } = it;
        void _c; void _b; void _d; void _f;
        return meta;
      });
      if (rows.length) void idbPut('docs', META_KEY(profileId), rows);
    }, 1500);
    return () => clearTimeout(t);
  }, [items, loading, profileId, offlineEmpty]);

  // reenvia alterações que ficaram só no aparelho (aba fechada / sem rede)
  useEffect(() => {
    if (!profileId) return;
    void (async () => {
      await walReady();
      // formato antigo (localStorage) passa para o IndexedDB
      try {
        const raw = localStorage.getItem(LOCAL_KEY(profileId));
        if (raw) {
          for (const [id, patch] of Object.entries(JSON.parse(raw) as Record<string, Patch>)) await idbPut('outbox', OUT_KEY(profileId, id), { patch, base: null, ts: Date.now() });
          localStorage.removeItem(LOCAL_KEY(profileId));
        }
      } catch {
        /* ignora */
      }
      const saved = await idbAll<OutboxValue>('outbox', `${profileId}:item:`);
      for (const [key, v] of saved) {
        const id = key.slice(`${profileId}:item:`.length);
        if (destroyed.current.has(id)) continue;
        if (v.insert) {
          inserts.current.add(id);
          if (v.doc && !localDocs.current.has(id)) localDocs.current.set(id, { ...v.doc, _full: true });
        }
        pending.current.set(id, { ...v.patch, ...(pending.current.get(id) || {}) });
        if (v.base != null && !baseVersion.current.has(id)) baseVersion.current.set(id, v.base);
        if (!outTs.current.has(id)) outTs.current.set(id, v.ts);
        if (v.conflicts?.length && !conflicts.current.has(id)) conflicts.current.set(id, v.conflicts);
        if (v.sent?.length && !sentSigs.current.has(id)) sentSigs.current.set(id, v.sent);
      }
      if (saved.length) setTimeout(() => void flushAllRef.current(), 300);
      void refreshPending();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  /** versão do servidor sobre a qual a edição pendente foi feita */
  const baseVersion = useRef<Map<string, number>>(new Map());

  /** aviso (no máximo 1 a cada 30 s por nota) de que o texto daqui foi para o histórico */
  const conflictWarned = useRef<Map<string, number>>(new Map());
  const warnConflict = (id: string) => {
    const last = conflictWarned.current.get(id) || 0;
    if (Date.now() - last < 30000) return;
    conflictWarned.current.set(id, Date.now());
    notifySoft('Outra aba editou esta nota ao mesmo tempo. O texto que não ficou foi guardado no Histórico de versões.', 'info');
  };
  /** texto que esta aba acabou de gravar (vai no aviso às outras abas) */
  const lastSent = useRef<Map<string, Snapshot>>(new Map());
  const refreshPending = useCallback(async () => {
    if (!profileId) return;
    setPendingSync(await pendingCount(profileId));
  }, [profileId]);
  useEffect(() => onPendingChange(() => void refreshPending()), [refreshPending]);

  /** Guarda a edição pendente no aparelho (IndexedDB) antes de tentar a rede. */
  // Grava de forma síncrona num diário (localStorage) e depois no IndexedDB:
  // fechar ou recarregar a aba no meio não perde a edição.
  const persistLocal = useCallback(
    (id?: string): Promise<void> => {
      if (!profileId) return Promise.resolve();
      const ids = id ? [id] : Array.from(new Set([...pending.current.keys(), ...inflight.current.keys()]));
      const jobs: Promise<void>[] = [];
      for (const k of ids) {
        if (destroyed.current.has(k)) continue;
        const p = pending.current.get(k);
        const f = inflight.current.get(k);
        // o que está a caminho do servidor também fica guardado até a resposta
        const patch = p || f ? { ...(f || {}), ...(p || {}) } : null;
        const isInsert = inserts.current.has(k);
        const conf = conflicts.current.get(k);
        if (patch || isInsert || conf?.length) {
          const value: OutboxValue = { patch: patch || {}, base: baseVersion.current.get(k) ?? null, ts: Date.now() + Math.random(), prev: outTs.current.get(k) ?? null };
          if (conf?.length) value.conflicts = conf;
          const sent = sentSigs.current.get(k);
          if (sent?.length) value.sent = sent;
          if (isInsert) {
            value.insert = true;
            const base = localDocs.current.get(k) || itemsRef.current[k];
            if (base) {
              const { _full: _f, ...doc } = { ...base, ...(patch || {}) } as NotebookItem;
              void _f;
              value.doc = doc as NotebookItem;
            }
          }
          outTs.current.set(k, value.ts);
          jobs.push(persistItem(profileId, k, value));
          outCh.current?.postMessage({ t: 'put', id: k, v: value });
        } else {
          const expect = outTs.current.get(k) ?? null;
          outTs.current.delete(k);
          jobs.push(clearItem(profileId, k, expect));
          outCh.current?.postMessage({ t: 'clear', id: k, ts: expect, version: knownVersion.current.get(k) ?? itemsRef.current[k]?.version ?? null, sent: sentSigs.current.get(k) || [], snap: lastSent.current.get(k) || null });
          lastSent.current.delete(k);
          sentSigs.current.delete(k);
        }
      }
      return Promise.all(jobs).then(() => undefined);
    },
    [profileId]
  );

  // cópia local da nota aberta (para abrir sem conexão)
  const cacheDoc = useCallback(
    (it: NotebookItem | undefined) => {
      if (!profileId || !it?._full) return;
      void idbPut('docs', DOC_KEY(profileId, it.id), it);
    },
    [profileId]
  );

  // várias abas: avisa as outras dos metadados (título, pasta, ordem); o conteúdo não, a versão cuida disso
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (!profileId || typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`insight-notebook:${profileId}`);
    channel.current = ch;
    ch.onmessage = (ev: MessageEvent<{ id: string; meta: Partial<NotebookItem> }>) => {
      const { id, meta } = ev.data || ({} as { id: string; meta: Partial<NotebookItem> });
      if (!id || pending.current.has(id)) return;
      setItems((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...meta } } : prev));
    };
    return () => {
      ch.close();
      channel.current = null;
    };
  }, [profileId]);

  // várias abas: o outbox é um só, então cada aba avisa as outras do que gravou.
  // Quem gravou depois de ver a última gravação desta aba vence; edições feitas
  // ao mesmo tempo nas duas abas ficam as duas (a outra vira revisão ao subir).
  useEffect(() => {
    if (!profileId || typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`insight-notebook-out:${profileId}`);
    outCh.current = ch;
    type Msg =
      | { t: 'put'; id: string; v: OutboxValue }
      | { t: 'clear'; id: string; ts: number | null; version: number | null; sent: Sig[]; snap?: Snapshot | null }
      | { t: 'del'; id: string };
    const addSigs = (id: string, sigs: Sig[] | undefined) => {
      if (!sigs?.length) return;
      const cur = sentSigs.current.get(id) || [];
      const all = [...cur];
      for (const g of sigs) if (!all.some((x) => stable(x) === stable(g))) all.push(g);
      sentSigs.current.set(id, all.slice(-6));
    };
    ch.onmessage = (ev: MessageEvent<Msg>) => {
      const m = ev.data;
      if (!m || !m.id || destroyed.current.has(m.id)) return;
      const id = m.id;
      const mine = pending.current.has(id) || inflight.current.has(id);
      if (m.t === 'del') {
        destroyed.current.add(id);
        pending.current.delete(id);
        inserts.current.delete(id);
        localDocs.current.delete(id);
        outTs.current.delete(id);
        conflicts.current.delete(id);
        setItems((prev) => {
          if (!prev[id]) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        return;
      }
      if (m.t === 'clear') {
        addSigs(id, m.sent);
        // a outra aba mandou exatamente o que esta tinha: não há mais nada pendente aqui
        if (!mine || (m.ts != null && outTs.current.get(id) === m.ts && !inflight.current.has(id))) {
          pending.current.delete(id);
          outTs.current.delete(id);
          baseVersion.current.delete(id);
          inserts.current.delete(id);
          localDocs.current.delete(id);
          const t = timers.current.get(id);
          if (t) clearTimeout(t);
          timers.current.delete(id);
          if (m.version != null) setItems((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], version: m.version! } } : prev));
          // a outra aba gravou por último: esta passa a mostrar o mesmo texto
          const was = itemsRef.current[id];
          const snap = m.snap;
          if (!mine && snap && was?._full && (m.version == null || was.version == null || m.version >= was.version)) {
            const diff = SNAP_FIELDS.some((f) => f in snap && stable(was[f]) !== stable(snap[f as keyof Snapshot]));
            if (diff) {
              const next = { ...was, ...snap, ...(m.version != null ? { version: m.version } : {}) } as NotebookItem;
              Object.assign(next, deriveFields(next));
              setItems((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...snap, ...deriveFields(next), ...(m.version != null ? { version: m.version } : {}) } } : prev));
              cacheDoc(next);
              adoptGuard.current.set(id, Date.now());
              setTimeout(() => {
                window.dispatchEvent(new CustomEvent('insight-notebook-reload', { detail: id }));
                setTimeout(() => adoptGuard.current.delete(id), 400);
              }, 30);
            }
          }
          if (!pending.current.size && !inflight.current.size) setSaveState((st) => (st === 'saving' || st === 'offline' ? 'saved' : st));
          // a outra aba apaga do aparelho logo depois de avisar: conta de novo em seguida
          void refreshPending();
          setTimeout(() => void refreshPending(), 400);
        } else if (m.version != null && pending.current.has(id)) {
          // a versão em que a outra aba gravou é a base da edição daqui (não é conflito)
          baseVersion.current.set(id, m.version);
        }
        return;
      }
      const v = m.v;
      addSigs(id, v.sent);
      const follows = !mine || (v.prev != null && outTs.current.get(id) === v.prev);
      // editadas ao mesmo tempo: as duas abas escolhem a mesma versão (a mais recente)
      // para mostrar; a outra vira revisão ao subir (nada se perde)
      const mineSnap = snapOf({ ...(inflight.current.get(id) || {}), ...(pending.current.get(id) || {}) });
      const theirs = snapOf(v.patch || {});
      const theirsWins = !follows && v.ts > (outTs.current.get(id) ?? 0);
      if (!follows && !theirsWins) {
        const list = [...(conflicts.current.get(id) || [])];
        let changed = false;
        for (const c of [...(v.conflicts || []), theirs]) {
          if (!c) continue;
          if (mineSnap && sameSnap(c, { ...pickSnap(mineSnap, c) })) continue;
          if (list.some((x) => sameSnap(x, c))) continue;
          list.push(c);
          changed = true;
        }
        if (changed) {
          conflicts.current.set(id, list.slice(-10));
          if (!pending.current.has(id)) pending.current.set(id, {});
          void persistLocal(id);
        }
        return;
      }
      // adota o que a outra aba gravou
      let nextConflicts = v.conflicts || [];
      if (theirsWins) {
        const list: Snapshot[] = [];
        for (const c of [...(conflicts.current.get(id) || []), ...(v.conflicts || []), mineSnap]) {
          if (!c) continue;
          if (theirs && sameSnap(c, pickSnap(theirs, c))) continue;
          if (list.some((x) => sameSnap(x, c))) continue;
          list.push(c);
        }
        nextConflicts = list.slice(-10);
        if (mineSnap && list.some((x) => sameSnap(x, mineSnap))) warnConflict(id);
      }
      outTs.current.set(id, v.ts);
      pending.current.set(id, theirsWins ? { ...(pending.current.get(id) || {}), ...v.patch } : { ...v.patch });
      if (v.base != null) baseVersion.current.set(id, v.base);
      if (nextConflicts.length) conflicts.current.set(id, nextConflicts);
      else conflicts.current.delete(id);
      if (v.insert) {
        inserts.current.add(id);
        if (v.doc) localDocs.current.set(id, { ...v.doc, _full: true });
      }
      if (inflight.current.has(id)) rerun.current.add(id);
      const p = v.patch || {};
      const touches = SNAP_FIELDS.some((f) => f in p);
      const was = itemsRef.current[id];
      const reloadEditor = !!was?._full && SNAP_FIELDS.some((f) => f in p && stable(was[f]) !== stable(p[f]));
      setItems((prev) => {
        const cur = prev[id] || (v.insert && v.doc ? ({ ...v.doc, _full: true } as NotebookItem) : undefined);
        if (!cur) return prev;
        const next = { ...cur, ...(cur._full ? p : metaOf(p)) } as NotebookItem;
        if (cur._full && touches) Object.assign(next, deriveFields(next));
        return { ...prev, [id]: next };
      });
      if (was?._full && touches) cacheDoc({ ...was, ...p } as NotebookItem);
      // o editor aberto mostra o texto novo (sem isto, a próxima tecla gravaria o texto velho)
      if (reloadEditor) {
        adoptGuard.current.set(id, Date.now());
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('insight-notebook-reload', { detail: id }));
          // o editor novo já mostra o texto adotado; o que vier depois é edição sobre ele
          setTimeout(() => adoptGuard.current.delete(id), 400);
        }, 30);
      }
      // a outra aba segue desta (mesmo texto + a versão daqui como revisão)
      if (theirsWins) void persistLocal(id);
      void refreshPending();
    };
    return () => {
      ch.close();
      channel.current = null;
    };
  }, [profileId]);

  // várias abas: o outbox é um só, então cada aba avisa as outras do que gravou.
  // Quem gravou depois de ver a última gravação desta aba vence; edições feitas
  // ao mesmo tempo nas duas abas ficam as duas (a outra vira revisão ao subir).
  useEffect(() => {
    if (!profileId || typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`insight-notebook-out:${profileId}`);
    outCh.current = ch;
    type Msg =
      | { t: 'put'; id: string; v: OutboxValue }
      | { t: 'clear'; id: string; ts: number | null; version: number | null; sent: Sig[]; snap?: Snapshot | null }
      | { t: 'del'; id: string };
    const addSigs = (id: string, sigs: Sig[] | undefined) => {
      if (!sigs?.length) return;
      const cur = sentSigs.current.get(id) || [];
      const all = [...cur];
      for (const g of sigs) if (!all.some((x) => stable(x) === stable(g))) all.push(g);
      sentSigs.current.set(id, all.slice(-6));
    };
    ch.onmessage = (ev: MessageEvent<Msg>) => {
      const m = ev.data;
      if (!m || !m.id || destroyed.current.has(m.id)) return;
      const id = m.id;
      const mine = pending.current.has(id) || inflight.current.has(id);
      if (m.t === 'del') {
        destroyed.current.add(id);
        pending.current.delete(id);
        inserts.current.delete(id);
        localDocs.current.delete(id);
        outTs.current.delete(id);
        conflicts.current.delete(id);
        setItems((prev) => {
          if (!prev[id]) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        return;
      }
      if (m.t === 'clear') {
        addSigs(id, m.sent);
        // a outra aba mandou exatamente o que esta tinha: não há mais nada pendente aqui
        if (!mine || (m.ts != null && outTs.current.get(id) === m.ts && !inflight.current.has(id))) {
          pending.current.delete(id);
          outTs.current.delete(id);
          baseVersion.current.delete(id);
          inserts.current.delete(id);
          localDocs.current.delete(id);
          const t = timers.current.get(id);
          if (t) clearTimeout(t);
          timers.current.delete(id);
          if (m.version != null) setItems((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], version: m.version! } } : prev));
          // a outra aba gravou por último: esta passa a mostrar o mesmo texto
          const was = itemsRef.current[id];
          const snap = m.snap;
          if (!mine && snap && was?._full && (m.version == null || was.version == null || m.version >= was.version)) {
            const diff = SNAP_FIELDS.some((f) => f in snap && stable(was[f]) !== stable(snap[f as keyof Snapshot]));
            if (diff) {
              const next = { ...was, ...snap, ...(m.version != null ? { version: m.version } : {}) } as NotebookItem;
              Object.assign(next, deriveFields(next));
              setItems((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...snap, ...deriveFields(next), ...(m.version != null ? { version: m.version } : {}) } } : prev));
              cacheDoc(next);
              adoptGuard.current.set(id, Date.now());
              setTimeout(() => {
                window.dispatchEvent(new CustomEvent('insight-notebook-reload', { detail: id }));
                setTimeout(() => adoptGuard.current.delete(id), 400);
              }, 30);
            }
          }
          if (!pending.current.size && !inflight.current.size) setSaveState((st) => (st === 'saving' || st === 'offline' ? 'saved' : st));
          // a outra aba apaga do aparelho logo depois de avisar: conta de novo em seguida
          void refreshPending();
          setTimeout(() => void refreshPending(), 400);
        } else if (m.version != null && pending.current.has(id)) {
          // a versão em que a outra aba gravou é a base da edição daqui (não é conflito)
          baseVersion.current.set(id, m.version);
        }
        return;
      }
      const v = m.v;
      addSigs(id, v.sent);
      const follows = !mine || (v.prev != null && outTs.current.get(id) === v.prev);
      if (follows) {
        // a outra aba continuou de onde esta parou: adota o que ela gravou
        outTs.current.set(id, v.ts);
        pending.current.set(id, { ...v.patch });
        if (v.base != null) baseVersion.current.set(id, v.base);
        if (v.conflicts?.length) conflicts.current.set(id, v.conflicts);
        else conflicts.current.delete(id);
        if (v.insert) {
          inserts.current.add(id);
          if (v.doc) localDocs.current.set(id, { ...v.doc, _full: true });
        }
        if (inflight.current.has(id)) rerun.current.add(id);
        const p = v.patch || {};
        const touches = SNAP_FIELDS.some((f) => f in p);
        const was = itemsRef.current[id];
        const reloadEditor = !!was?._full && SNAP_FIELDS.some((f) => f in p && stable(was[f]) !== stable(p[f]));
        setItems((prev) => {
          const cur = prev[id] || (v.insert && v.doc ? ({ ...v.doc, _full: true } as NotebookItem) : undefined);
          if (!cur) return prev;
          const next = { ...cur, ...(cur._full ? p : metaOf(p)) } as NotebookItem;
          if (cur._full && touches) Object.assign(next, deriveFields(next));
          return { ...prev, [id]: next };
        });
        if (was?._full && touches) cacheDoc({ ...was, ...p } as NotebookItem);
        // o editor aberto mostra o texto novo (sem isto, a próxima tecla gravaria o texto velho)
        if (reloadEditor) {
          adoptGuard.current.set(id, Date.now());
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('insight-notebook-reload', { detail: id }));
            // o editor novo já mostra o texto adotado; o que vier depois é edição sobre ele
            setTimeout(() => adoptGuard.current.delete(id), 400);
          }, 30);
        }
        void refreshPending();
        return;
      }
      // editadas ao mesmo tempo: o texto daqui continua, o da outra aba vira revisão
      const mineSnap = snapOf({ ...(inflight.current.get(id) || {}), ...(pending.current.get(id) || {}) });
      const list = [...(conflicts.current.get(id) || [])];
      let changed = false;
      for (const c of [...(v.conflicts || []), snapOf(v.patch || {})]) {
        if (!c) continue;
        if (mineSnap && sameSnap(c, { ...pickSnap(mineSnap, c) })) continue;
        if (list.some((x) => sameSnap(x, c))) continue;
        list.push(c);
        changed = true;
      }
      if (changed) {
        conflicts.current.set(id, list.slice(-10));
        if (!pending.current.has(id)) pending.current.set(id, {});
        void persistLocal(id);
      }
    };
    return () => {
      ch.close();
      outCh.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  // ------------------------------------------------------------ salvamento
  const flush = useCallback(
    async (id: string) => {
      // um envio por vez por nota: o próximo sai quando este responder
      if (inflight.current.has(id)) {
        rerun.current.add(id);
        return;
      }
      const patch = pending.current.get(id);
      if (!patch) return;
      if (destroyed.current.has(id)) {
        pending.current.delete(id);
        return;
      }
      const t0 = timers.current.get(id);
      if (t0) clearTimeout(t0);
      timers.current.delete(id);
      // sem rede: já está guardado no aparelho; sobe quando a conexão voltar
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSaveState('offline');
        void refreshPending();
        return;
      }
      pending.current.delete(id);
      inflight.current.set(id, patch);
      const cur = itemsRef.current[id] || localDocs.current.get(id);
      const row: Record<string, unknown> = { ...patch };
      if (cur && ('content' in patch || 'blocks' in patch || 'data' in patch || 'template' in patch)) {
        Object.assign(row, deriveFields({ ...cur, ...patch } as NotebookItem));
      }
      setSaveState('saving');
      if (inserts.current.has(id)) {
        // criada sem rede: sobe a nota inteira de uma vez
        const full = { ...(localDocs.current.get(id) || {}), ...(cur || {}), ...patch } as NotebookItem;
        const ins = {
          id,
          profile_id: profileId,
          parent_id: full.parent_id ?? null,
          kind: full.kind,
          template: full.template,
          title: full.title,
          icon: full.icon ?? null,
          color: full.color ?? null,
          content: full.content ?? '',
          blocks: full.blocks ?? null,
          data: full.data ?? {},
          position: full.position ?? 1,
          pinned: !!full.pinned,
          is_template: !!full.is_template,
          archived_at: full.archived_at ?? null,
          ...deriveFields(full),
        };
        let insRes: { data: { updated_at: string; version: number } | null; error: { message: string } | null };
        try {
          insRes = await supabase.from('notebook_items').upsert(ins).select('updated_at, version').abortSignal(sendTimeout()).maybeSingle();
        } catch (e) {
          insRes = { data: null, error: { message: String((e as Error)?.message || e) } };
        }
        const { data: got, error: insErr } = insRes;
        inflight.current.delete(id);
        if (destroyed.current.has(id)) {
          // apagada de vez enquanto subia: se chegou ao servidor, apaga lá também
          if (!insErr) void supabase.from('notebook_items').delete().eq('id', id).then(() => {});
          return;
        }
        if (insErr) {
          failed(id, patch, insErr);
          return;
        }
        inserts.current.delete(id);
        localDocs.current.delete(id);
        retries.current.delete(id);
        if (got?.version != null) knownVersion.current.set(id, got.version);
        // a cópia no aparelho fica igual ao que subiu (abre certo sem rede depois)
        if (profileId) void idbPut('docs', DOC_KEY(profileId, id), { ...full, ...deriveFields(full), ...(got || {}), _full: true });
        if (await pushConflicts(id, full)) {
          void persistLocal(id);
          failed(id, {}, { message: 'Failed to fetch (revisão)' });
          return;
        }
        clearSaveErr();
        void persistLocal(id);
        // o que esperava esta pasta subir pode ir agora
        if (pending.current.size) setTimeout(() => void flushAllRef.current(), 50);
        if (got) setItems((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], updated_at: got.updated_at, version: got.version } } : prev));
        setSaveState(pending.current.size ? 'saving' : 'saved');
        void refreshPending();
        again(id);
        return;
      }
      // versões de outra aba editadas ao mesmo tempo viram revisão antes (nada se perde)
      if (cur && (await pushConflicts(id, cur))) {
        inflight.current.delete(id);
        failed(id, patch, { message: 'Failed to fetch (revisão)' });
        return;
      }
      if (!Object.keys(patch).length) {
        // só havia revisões a subir
        inflight.current.delete(id);
        void persistLocal(id);
        setSaveState(pending.current.size ? 'saving' : 'saved');
        void refreshPending();
        again(id);
        return;
      }
      const touchesContent = CONTENT_FIELDS.some((f) => f in patch);
      const base = baseVersion.current.get(id) ?? cur?.version;
      if (touchesContent) {
        // guarda o que vai ser mandado: se a página morrer antes da resposta, o
        // próximo envio reconhece que a versão do servidor é deste aparelho
        const sig = sigOf(row);
        const list = (sentSigs.current.get(id) || []).filter((x) => stable(x) !== stable(sig));
        sentSigs.current.set(id, [...list, sig].slice(-6));
        void persistLocal(id);
      }
      let q = supabase.from('notebook_items').update(row).eq('id', id);
      if (touchesContent && base != null) q = q.eq('version', base);
      let data: { updated_at: string; version: number } | null = null;
      let err: { message: string } | null = null;
      try {
        ({ data, error: err } = await q.select('updated_at, version').abortSignal(sendTimeout()).maybeSingle());
      } catch (e) {
        err = { message: String((e as Error)?.message || e) };
      }
      if (!err && !data && touchesContent && base != null) {
        // outro aparelho ou aba gravou antes: a versão de lá vira um instantâneo
        // no histórico (nada se perde) e a edição daqui segue como atual
        const { data: other } = await supabase.from('notebook_items').select('title, content, blocks, data, word_count, version').eq('id', id).maybeSingle();
        const same =
          other &&
          (((!('content' in row) || other.content === row.content) && (!('data' in row) || stable(other.data) === stable(row.data)) && (!('title' in row) || other.title === row.title)) ||
            // o que está lá foi este aparelho que mandou (a resposta é que não chegou)
            (sentSigs.current.get(id) || []).some((g) => sigMatches(other as Record<string, unknown>, g)));
        if (other && profileId && !same) {
          await supabase.from('notebook_revisions').insert({
            item_id: id,
            profile_id: profileId,
            title: other.title,
            content: other.content || '',
            blocks: other.blocks ?? null,
            data: other.data ?? null,
            word_count: other.word_count || 0,
            label: 'Conflito — versão de outro aparelho',
          });
        }
        ({ data, error: err } = await supabase.from('notebook_items').update(row).eq('id', id).select('updated_at, version').maybeSingle());
      }
      inflight.current.delete(id);
      if (destroyed.current.has(id)) return;
      if (err) {
        failed(id, patch, err);
        return;
      }
      retries.current.delete(id);
      if (!pending.current.has(id)) baseVersion.current.delete(id);
      else if (data?.version != null) baseVersion.current.set(id, data.version);
      if (data?.version != null) knownVersion.current.set(id, data.version);
      if (touchesContent) {
        const sn = snapOf(row as Record<string, unknown>);
        if (sn) lastSent.current.set(id, { ...(lastSent.current.get(id) || {}), ...sn });
      }
      clearSaveErr();
      // nota fechada: a cópia guardada no aparelho também recebe o que subiu
      if (profileId && !itemsRef.current[id]?._full) void patchDoc(profileId, id, { ...row, ...(data || {}) });
      void persistLocal(id);
      again(id);
      if (data) {
        setItems((prev) => {
          if (!prev[id]) return prev;
          const next = { ...prev[id], updated_at: data!.updated_at, version: data!.version };
          cacheDoc(next);
          return { ...prev, [id]: next };
        });
      }
      const meta = Object.fromEntries(META_SYNC.filter((f) => f in patch).map((f) => [f, patch[f as keyof Patch]]));
      if (Object.keys(meta).length) channel.current?.postMessage({ id, meta });
      setSaveState(pending.current.size ? 'saving' : 'saved');
      void refreshPending();

      // revisão automática a cada 10 min de edição
      if (cur && profileId && ('content' in patch || 'blocks' in patch || 'data' in patch)) {
        const last = lastRevision.current.get(id) || 0;
        if (Date.now() - last > REVISION_EVERY_MS) {
          lastRevision.current.set(id, Date.now());
          const full = { ...cur, ...patch };
          void supabase.from('notebook_revisions').insert({
            item_id: id,
            profile_id: profileId,
            title: full.title,
            content: full.content || '',
            blocks: full.blocks ?? null,
            data: full.data ?? null,
            word_count: deriveFields(full as NotebookItem).word_count,
          }).then(() => {}); // .then() dispara a requisição
        }
      }
    },
    [persistLocal, profileId, supabase, cacheDoc, refreshPending]
  );
  const retries = useRef<Map<string, number>>(new Map());

  /** Sobe como revisão as versões concorrentes de outra aba. Devolve true se falhou. */
  async function pushConflicts(id: string, cur: NotebookItem): Promise<boolean> {
    const list = conflicts.current.get(id);
    if (!list?.length || !profileId) return false;
    for (const c of [...list]) {
      const full = { ...cur, ...c } as NotebookItem;
      let r: { error: { message: string } | null };
      try {
        r = await supabase.from('notebook_revisions').insert({
          id: conflictId(id, c),
          item_id: id,
          profile_id: profileId,
          title: full.title,
          content: full.content || '',
          blocks: full.blocks ?? null,
          data: full.data ?? null,
          word_count: deriveFields(full).word_count,
          label: 'Conflito — versão de outra aba',
        });
      } catch (e) {
        r = { error: { message: String((e as Error)?.message || e) } };
      }
      // já gravada (pela outra aba): conta como enviada
      if (r?.error && !/23505|duplicate key/i.test(`${(r.error as { code?: string }).code || ''} ${r.error.message}`)) return true;
      const rest = (conflicts.current.get(id) || []).filter((x) => !sameSnap(x, c));
      if (rest.length) conflicts.current.set(id, rest);
      else conflicts.current.delete(id);
    }
    return false;
  }
  /** o envio deu certo: some o aviso de erro que veio de um envio anterior */
  function clearSaveErr() {
    if (!saveErr.current) return;
    saveErr.current = false;
    setError(null);
  }

  /** Envio falhou: devolve à fila (o que foi editado depois vence) e tenta de novo. */
  function failed(id: string, patch: Patch, err: { message: string }) {
    rerun.current.delete(id);
    pending.current.set(id, { ...patch, ...(pending.current.get(id) || {}) });
    void persistLocal(id);
    const offline = isNetworkError(err);
    // a pasta-mãe ainda não subiu: não é erro de verdade, sobe na próxima tentativa
    const waitParent = /foreign key|23503/i.test(err.message);
    setSaveState(offline ? 'offline' : waitParent ? 'saving' : 'error');
    if (!offline && !waitParent) {
      saveErr.current = true;
      setError(err.message);
    }
    // sem rede de verdade: o evento "online" manda tudo; com rede, tenta com espera crescente
    if (!(typeof navigator !== 'undefined' && navigator.onLine === false)) {
      const tries = (retries.current.get(id) || 0) + 1;
      retries.current.set(id, tries);
      scheduleFlush(id, Math.min(60000, 4000 * 2 ** Math.min(tries, 4)));
    }
    void refreshPending();
  }
  /** Editou enquanto subia: manda o resto agora. */
  function again(id: string) {
    if (rerun.current.delete(id) && pending.current.has(id)) scheduleFlush(id, 0);
  }

  function scheduleFlush(id: string, delay: number) {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.set(id, setTimeout(() => void flush(id), delay));
  }

  /** Atualiza na tela na hora e salva com debounce (texto) ou logo (metadados). */
  const update = useCallback(
    (id: string, patch: Patch, opts: { debounce?: number } = {}) => {
      const before = itemsRef.current[id];
      if (adoptGuard.current.has(id) && SNAP_FIELDS.some((f) => f in patch)) {
        // digitado no editor antigo, sobre o texto de antes da outra aba: não
        // sobrescreve o texto atual, fica guardado como revisão
        const snap = snapOf(patch as Record<string, unknown>);
        const cur = before ? pickSnap(before as Snapshot, snap || {}) : null;
        if (snap && (!cur || !sameSnap(snap, cur))) {
          const list = conflicts.current.get(id) || [];
          if (!list.some((x) => sameSnap(x, snap))) conflicts.current.set(id, [...list, snap].slice(-10));
          if (!pending.current.has(id)) pending.current.set(id, {});
          warnConflict(id);
          persistLocal(id);
          scheduleFlush(id, opts.debounce ?? 0);
        }
        const rest = Object.fromEntries(Object.entries(patch).filter(([k]) => !(SNAP_FIELDS as readonly string[]).includes(k))) as Patch;
        if (!Object.keys(rest).length) return;
        patch = rest;
      }
      // nada mudou de verdade (ex.: editor normalizando ao abrir): não marca alteração
      if (before && !pending.current.has(id)) {
        const same = (Object.keys(patch) as (keyof Patch)[]).every((k) => {
          if ((k === 'content' || k === 'blocks' || k === 'data') && !before._full) return false;
          return JSON.stringify(before[k as keyof NotebookItem] ?? null) === JSON.stringify(patch[k] ?? null);
        });
        if (same) return;
      }
      if (!pending.current.has(id) && before?.version != null) baseVersion.current.set(id, before.version);
      setItems((prev) => {
        const cur = prev[id];
        if (!cur) return prev;
        const next = { ...cur, ...patch } as NotebookItem;
        if ('content' in patch || 'blocks' in patch || 'data' in patch) Object.assign(next, deriveFields(next));
        cacheDoc(next);
        return { ...prev, [id]: next };
      });
      pending.current.set(id, { ...(pending.current.get(id) || {}), ...patch });
      persistLocal(id);
      setSaveState('saving');
      scheduleFlush(id, opts.debounce ?? 0);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [persistLocal, cacheDoc]
  );

  const flushAllRunning = useRef<Promise<void> | null>(null);
  const flushAllAgain = useRef(false);
  const flushAll = useCallback(async (): Promise<void> => {
    // um por vez: dois ao mesmo tempo mandariam o que está dentro antes da pasta responder
    if (flushAllRunning.current) {
      flushAllAgain.current = true;
      return flushAllRunning.current;
    }
    const run = async () => {
      const ids = Array.from(pending.current.keys());
      const parentOf = (id: string) => (pending.current.get(id)?.parent_id !== undefined ? pending.current.get(id)!.parent_id : (itemsRef.current[id] || localDocs.current.get(id))?.parent_id) ?? null;
      // criadas sem rede primeiro, uma a uma e a pasta antes do que está dentro
      // (o banco exige que a pasta-mãe exista)
      const depth = (id: string) => {
        let d = 0;
        let p = parentOf(id);
        while (p && inserts.current.has(p) && d < 50) {
          d++;
          p = parentOf(p);
        }
        return d;
      };
      /** pasta criada sem rede que ainda não subiu (dentro dela, nada sobe antes) */
      const blocked = (id: string) => {
        let p = parentOf(id);
        for (let d = 0; p && d < 50; d++) {
          if (inserts.current.has(p)) return true;
          p = parentOf(p);
        }
        return false;
      };
      const created = ids.filter((id) => inserts.current.has(id)).sort((a, b) => depth(a) - depth(b));
      for (const id of created) {
        if (blocked(id)) continue; // a pasta falhou: tenta tudo de novo na próxima
        await flush(id);
      }
      await Promise.all(ids.filter((id) => !created.includes(id) && !blocked(id)).map((id) => flush(id)));
      // fila de fora das notas (Quick Capture, verbetes, fontes): se algo subiu, recarrega a lista
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (profileId && (await drainQueue(profileId, supabase)) > 0) void reload();
      // nada mais a mandar: o indicador não fica em "salvando"
      if (!pending.current.size && !inflight.current.size) setSaveState((st) => (st === 'saving' ? 'saved' : st));
    };
    const pr = (async () => {
      try {
        do {
          flushAllAgain.current = false;
          await run();
        } while (flushAllAgain.current);
      } finally {
        flushAllRunning.current = null;
      }
    })();
    flushAllRunning.current = pr;
    return pr;
  }, [flush, profileId, supabase, reload]);
  flushAllRef.current = flushAll;

  // a conexão voltou: manda tudo o que ficou guardado
  useEffect(() => {
    const on = () => {
      const busy = pending.current.size || inflight.current.size;
      setSaveState((st) => (st === 'offline' ? (busy ? 'saving' : 'saved') : st));
      void flushAll();
    };
    const off = () => setSaveState('offline');
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const t = setInterval(() => {
      if (navigator.onLine && (pending.current.size || pendingSync)) void flushAll();
    }, 30000);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      clearInterval(t);
    };
  }, [flushAll, pendingSync]);

  // salva antes de sair
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return;
      // cada edição já foi gravada no aparelho na hora (diário síncrono); regravar
      // tudo aqui apagaria o que outra aba escreveu depois
      if (navigator.onLine) void flushAll();
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (pending.current.size || inflight.current.size) {
        // cada edição já está no diário síncrono (gravada na hora em update)
        if (navigator.onLine) void flushAll();
        // sem rede tudo já está guardado no aparelho: não pergunta "Sair do site?"
        if (navigator.onLine && pending.current.size) e.preventDefault();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onUnload);
      void flushAll();
    };
  }, [flushAll]);

  // ------------------------------------------------------------ leitura completa
  const loadFull = useCallback(
    async (id: string) => {
      const cur = itemsRef.current[id];
      if (cur?._full) return cur;
      const { data, error: err } =
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? { data: null, error: { message: 'Failed to fetch (offline)' } }
          : await supabase.from('notebook_items').select(NOTEBOOK_FULL_COLUMNS).eq('id', id).maybeSingle();
      let fromServer = data as unknown as NotebookItem | null;
      if (err || !data) {
        // sem rede: abre a cópia guardada no aparelho
        const cached =
          (profileId && err && isNetworkError(err) ? await idbGet<NotebookItem>('docs', DOC_KEY(profileId, id)) : undefined) || localDocs.current.get(id);
        if (!cached) return null;
        fromServer = cached;
      }
      const full = { ...(fromServer as NotebookItem), data: ((fromServer as any).data || {}) as NotebookItemData, _full: true };
      cacheDoc(full);
      // se há edição pendente local, ela vence (na memória ou ainda só no outbox)
      let p: Patch | undefined = pending.current.get(id) || inflight.current.get(id);
      if (!p && profileId) p = (await idbGet<OutboxValue>('outbox', OUT_KEY(profileId, id)))?.patch;
      const merged = p ? ({ ...full, ...p } as NotebookItem) : full;
      setItems((prev) => ({ ...prev, [id]: merged }));
      return merged;
    },
    [supabase, profileId, cacheDoc]
  );

  // ------------------------------------------------------------ criar
  const create = useCallback(
    async (opts: {
      template: NotebookTemplate;
      parentId?: string | null;
      title?: string;
      from?: NotebookItem | null; // modelo do próprio usuário
      content?: string;
    }) => {
      if (!profileId) return null;
      const def = getTemplate(opts.template);
      const now = new Date();
      const siblings = Object.values(itemsRef.current).filter(
        (i) => i.parent_id === (opts.parentId ?? null) && !i.archived_at
      );
      const position = siblings.length ? Math.max(...siblings.map((s) => s.position)) + 1 : 1;

      let src: NotebookItem | null = null;
      if (opts.from) src = (await loadFull(opts.from.id)) || opts.from;

      // título único entre irmãos
      let title = (opts.title || (src ? src.title.replace(/^modelo[:\s-]*/i, '') : def.title(now))).slice(0, 200) || 'Sem título';
      if (!opts.title && !src && def.id === 'chapter') {
        title = `Capítulo ${siblings.filter((x) => x.template === 'chapter').length + 1}`;
      }
      const taken = new Set(siblings.map((s) => s.title.toLowerCase()));
      if (taken.has(title.toLowerCase())) {
        let n = 2;
        while (taken.has(`${title} ${n}`.toLowerCase())) n++;
        title = `${title} ${n}`;
      }

      const row = {
        profile_id: profileId,
        parent_id: opts.parentId ?? null,
        kind: src?.kind || def.kind,
        template: src?.template || def.id,
        title,
        icon: src?.icon ?? def.icon,
        color: src?.color ?? null,
        content: opts.content ?? src?.content ?? def.content?.(now) ?? '',
        blocks: src?.blocks ?? null,
        data: (src?.data ?? def.data?.() ?? {}) as NotebookItemData,
        position,
      };
      const derived = deriveFields(row as unknown as NotebookItem);
      const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      const { data, error: err } = offlineNow
        ? { data: null, error: { message: 'Failed to fetch (offline)' } }
        : await supabase
            .from('notebook_items')
            .insert({ ...row, ...derived })
            .select(NOTEBOOK_FULL_COLUMNS)
            .single();
      if ((err && isNetworkError(err)) || (offlineNow && !data)) {
        // sem rede: cria no aparelho e sobe quando a conexão voltar
        const at = now.toISOString();
        const local = {
          ...row,
          ...derived,
          id: newId(),
          pinned: false,
          is_template: false,
          published_post_id: null,
          archived_at: null,
          created_at: at,
          updated_at: at,
          _full: true,
        } as unknown as NotebookItem;
        inserts.current.add(local.id);
        localDocs.current.set(local.id, local);
        setItems((prev) => ({ ...prev, [local.id]: local }));
        cacheDoc(local);
        pending.current.set(local.id, {});
        void persistLocal(local.id);
        setSaveState('offline');
        void refreshPending();
        return local;
      }
      if (err || !data) {
        setError(err?.message || 'Não foi possível criar.');
        return null;
      }
      const item = { ...(data as unknown as NotebookItem), _full: true };
      setItems((prev) => ({ ...prev, [item.id]: item }));
      return item;
    },
    [loadFull, profileId, supabase, cacheDoc, persistLocal, refreshPending]
  );

  const duplicate = useCallback(
    async (id: string) => {
      const src = await loadFull(id);
      if (!src) return null;
      return create({ template: src.template, parentId: src.parent_id, title: `${src.title} (cópia)`, from: src });
    },
    [create, loadFull]
  );

  // ------------------------------------------------------------ lixeira
  const descendants = useCallback((id: string) => {
    const all = Object.values(itemsRef.current);
    const out: string[] = [];
    const walk = (pid: string) => {
      for (const c of all) if (c.parent_id === pid) {
        out.push(c.id);
        walk(c.id);
      }
    };
    walk(id);
    return out;
  }, []);

  const trash = useCallback(
    (id: string) => {
      const at = new Date().toISOString();
      const ks = [id, ...descendants(id).filter((k) => !itemsRef.current[k]?.archived_at)];
      for (const k of ks) update(k, { archived_at: at });
      const name = itemsRef.current[id]?.title || 'Nota';
      notifyAction(`“${name.length > 40 ? name.slice(0, 40) + '…' : name}” foi para a lixeira`, {
        label: 'Desfazer',
        // só desfaz o que esta ação moveu (o que já estava na lixeira continua lá)
        run: () => {
          for (const k of ks) if (itemsRef.current[k]?.archived_at === at) update(k, { archived_at: null });
        },
      });
    },
    [descendants, update]
  );

  const restore = useCallback(
    (id: string) => {
      const cur = itemsRef.current[id];
      // se a pasta-mãe está na lixeira, restaura na raiz
      const parent = cur?.parent_id ? itemsRef.current[cur.parent_id] : null;
      const patch: Patch = { archived_at: null };
      if (parent?.archived_at) patch.parent_id = null;
      update(id, patch);
      for (const k of descendants(id)) update(k, { archived_at: null });
    },
    [descendants, update]
  );

  const destroy = useCallback(
    async (id: string) => {
      const ids = [id, ...descendants(id)];
      // criada sem rede e nunca enviada (ela e o que está dentro): some só daqui
      const localOnly = ids.every((k) => inserts.current.has(k));
      if (!localOnly) {
        // primeiro o servidor; só depois apaga a cópia local (sem rede, nada é tocado)
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setError('Sem conexão: apagar de vez precisa de internet. A nota continua na lixeira.');
          return false;
        }
        const { error: err } = await supabase.from('notebook_items').delete().eq('id', id);
        if (err) {
          setError(isNetworkError(err) ? 'Sem conexão: apagar de vez precisa de internet. A nota continua na lixeira.' : err.message);
          return false;
        }
      }
      ids.forEach((k) => {
        destroyed.current.add(k);
        pending.current.delete(k);
        rerun.current.delete(k);
        const t = timers.current.get(k);
        if (t) clearTimeout(t);
        timers.current.delete(k);
        inserts.current.delete(k);
        localDocs.current.delete(k);
        // diário síncrono + IndexedDB: recarregar logo depois não traz a nota de volta
        outTs.current.delete(k);
        conflicts.current.delete(k);
        if (profileId) void persistItem(profileId, k, null).then(() => refreshPending());
        outCh.current?.postMessage({ t: 'del', id: k });
      });
      setItems((prev) => {
        const next = { ...prev };
        ids.forEach((k) => delete next[k]);
        return next;
      });
      return true;
    },
    [descendants, supabase, profileId, refreshPending]
  );

  const move = useCallback(
    (id: string, parentId: string | null, position?: number) => {
      if (id === parentId) return;
      if (parentId && descendants(id).includes(parentId)) return; // não entra em si mesma
      const siblings = Object.values(itemsRef.current).filter((i) => i.parent_id === parentId && i.id !== id);
      const pos = position ?? (siblings.length ? Math.max(...siblings.map((s) => s.position)) + 1 : 1);
      update(id, { parent_id: parentId, position: pos });
    },
    [descendants, update]
  );

  // ------------------------------------------------------------ revisões
  const listRevisions = useCallback(
    async (id: string) => {
      const { data } = await supabase
        .from('notebook_revisions')
        .select('id, title, content, blocks, data, word_count, created_at, label')
        .eq('item_id', id)
        .order('created_at', { ascending: false })
        .limit(100);
      return (data || []) as NotebookRevision[];
    },
    [supabase]
  );

  const saveRevisionNow = useCallback(
    async (id: string, label?: string | null) => {
      const cur = itemsRef.current[id];
      if (!cur || !profileId) return;
      const name = (label || '').trim().slice(0, 80) || null;
      lastRevision.current.set(id, Date.now());
      await supabase.from('notebook_revisions').insert({
        item_id: id,
        profile_id: profileId,
        title: cur.title,
        content: cur.content || '',
        blocks: cur.blocks ?? null,
        data: cur.data ?? null,
        word_count: cur.word_count,
        ...(name ? { label: name } : {}),
      });
    },
    [profileId, supabase]
  );

  const renameRevision = useCallback(
    async (revId: string, label: string | null) => {
      await supabase.rpc('notebook_revision_rename', { p_id: revId, p_label: label || '' });
    },
    [supabase]
  );

  const deleteRevision = useCallback(
    async (revId: string) => {
      await supabase.from('notebook_revisions').delete().eq('id', revId);
    },
    [supabase]
  );

  // ------------------------------------------------------------ busca no texto
  /** trecho da busca sem marcas de Markdown ([[ ]], #, - [ ], **) */
  const cleanSnip = (t: string) =>
    t
      .replace(/!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_m, a: string, b?: string) => b || a)
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(^|\n)\s*(#{1,6}\s+|>\s?|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+\.\s+)/g, '$1')
      .replace(/(\*\*|__|~~|==|`)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const searchContent = useCallback(
    async (q: string) => {
      const term = q.trim().replace(/[%_,()]/g, ' ').slice(0, 80);
      if (term.length < 2 || !profileId) return [] as { id: string; snippet: string }[];
      const lower = term.toLowerCase();
      // sem rede: procura nas notas guardadas neste aparelho
      const searchLocal = async () => {
        const docs = await idbAll<NotebookItem>('docs', `${profileId}:doc:`);
        const out: { id: string; snippet: string }[] = [];
        for (const [, d] of docs) {
          const live = itemsRef.current[d.id];
          if (!live || live.archived_at) continue;
          const src = live._full ? live : d;
          // o trecho vem só do corpo (o título já aparece na linha do resultado)
          const body = src.content || htmlToText(String(src.data?.html || src.data?.synopsis || ''));
          const at = body.toLowerCase().indexOf(lower);
          if (at < 0 && !src.title.toLowerCase().includes(lower)) continue;
          out.push({ id: d.id, snippet: cleanSnip(at >= 0 ? body.slice(Math.max(0, at - 50), at + 90) : body.slice(0, 120)) });
          if (out.length >= 60) break;
        }
        return out;
      };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return searchLocal();
      // busca em português (radicais: "castelos" acha "castelo"), com trecho destacado
      const { data: ranked, error: rpcErr } = await supabase.rpc('notebook_search', { p_q: term, p_limit: 60 });
      if (rpcErr && isNetworkError(rpcErr)) return searchLocal();
      if (!rpcErr && Array.isArray(ranked) && ranked.length) {
        return (ranked as { kind: string; id: string; snippet: string }[])
          .filter((r) => r.kind === 'item' && itemsRef.current[r.id])
          .map((r) => ({ id: r.id, snippet: cleanSnip(r.snippet || '').slice(0, 220) }));
      }
      const { data } = await supabase
        .from('notebook_items')
        .select('id, title, content, data')
        .eq('profile_id', profileId)
        .is('archived_at', null)
        .or(`title.ilike.%${term}%,content.ilike.%${term}%,data->>html.ilike.%${term}%,data->>synopsis.ilike.%${term}%`)
        .limit(60);
      return (data || []).map((r: any) => {
        const text: string = r.content || htmlToText(String(r.data?.html || r.data?.synopsis || ''));
        const at = text.toLowerCase().indexOf(lower);
        const snippet = cleanSnip(at >= 0 ? text.slice(Math.max(0, at - 50), at + 90) : text.slice(0, 120));
        return { id: r.id as string, snippet };
      });
    },
    [profileId, supabase]
  );

  // ------------------------------------------------------------ anexos
  const registerAsset = useCallback(
    async (itemId: string | null, r2Key: string | null, url: string) => {
      if (!profileId || !r2Key) return;
      await supabase.from('notebook_assets').insert({ profile_id: profileId, item_id: itemId, r2_key: r2Key, url });
    },
    [profileId, supabase]
  );

  return useMemo(
    () => ({
      items,
      loading,
      offlineEmpty,
      error,
      setError,
      saveState,
      pendingSync,
      reload,
      loadFull,
      update,
      flushAll,
      create,
      duplicate,
      trash,
      restore,
      destroy,
      move,
      listRevisions,
      saveRevisionNow,
      renameRevision,
      deleteRevision,
      searchContent,
      registerAsset,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, loading, offlineEmpty, error, setError, saveState, pendingSync, reload, loadFull, update, flushAll, create, duplicate, trash, restore, destroy, move, listRevisions, saveRevisionNow, renameRevision, deleteRevision, searchContent, registerAsset]
  );
}

export type NotebookApi = ReturnType<typeof useNotebook>;
