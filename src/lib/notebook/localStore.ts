'use client';

/**
 * Armazenamento local do Notebook (IndexedDB), a base do modo local-first.
 *
 *   outbox  → mudanças que ainda não chegaram ao Supabase (nunca se perdem)
 *   docs    → cópia das notas, canvases e listas para abrir sem conexão
 *   blobs   → arquivos esperando subir ao R2 (enviados quando a rede voltar)
 *
 * Tudo é por perfil (a chave começa com o id do perfil). Sem IndexedDB
 * (modo privado antigo, cota cheia), as funções falham em silêncio e o app
 * segue como antes: salva direto no servidor.
 */

const DB_NAME = 'insight-notebook';
const DB_VERSION = 1;
export type Store = 'outbox' | 'docs' | 'blobs';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of ['outbox', 'docs', 'blobs'] as Store[]) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tx<T>(store: Store, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const t = db.transaction(store, mode);
          const req = fn(t.objectStore(store));
          t.oncomplete = () => resolve(req ? (req.result as T) : undefined);
          t.onerror = () => resolve(undefined);
          t.onabort = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      })
  );
}

export const idbGet = <T>(store: Store, key: string) => tx<T>(store, 'readonly', (s) => s.get(key) as IDBRequest<T>);
export const idbPut = (store: Store, key: string, value: unknown) => tx(store, 'readwrite', (s) => void s.put(value, key));
export const idbDel = (store: Store, key: string) => tx(store, 'readwrite', (s) => void s.delete(key));

/** Todas as entradas cujo nome começa com `prefix`. */
export async function idbAll<T>(store: Store, prefix: string): Promise<[string, T][]> {
  const db = await open();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const out: [string, T][] = [];
      const t = db.transaction(store, 'readonly');
      const range = IDBKeyRange.bound(prefix, `${prefix}￿`);
      const req = t.objectStore(store).openCursor(range);
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        out.push([String(c.key), c.value as T]);
        c.continue();
      };
      t.oncomplete = () => resolve(out);
      t.onerror = () => resolve(out);
    } catch {
      resolve([]);
    }
  });
}

/** Erro de rede (sem conexão, DNS, queda) em vez de recusa do servidor. */
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const msg = String((err as { message?: string })?.message || err || '').toLowerCase();
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out|aborted/.test(msg);
}

// ------------------------------------------------------------ fila genérica (verbetes, fontes, Codex)
/**
 * Escrita que precisa chegar ao servidor mesmo sem rede no momento.
 * Guardada no outbox e reenviada na ordem quando a conexão voltar.
 */
export interface QueuedWrite {
  table: string;
  op: 'insert' | 'update' | 'upsert' | 'delete';
  id: string;
  row: Record<string, unknown>;
  ts: number;
}

const qKey = (profileId: string, w: Pick<QueuedWrite, 'table' | 'id' | 'ts'>) => `${profileId}:q:${String(w.ts).padStart(15, '0')}:${w.table}:${w.id}`;

export async function enqueueWrite(profileId: string, w: Omit<QueuedWrite, 'ts'> & { ts?: number }) {
  const item: QueuedWrite = { ...w, ts: w.ts ?? Date.now() + Math.random() };
  // várias edições da mesma linha viram uma só (a última escrita dela na fila absorve os campos)
  if (item.op === 'update') {
    const same = (await idbAll<QueuedWrite>('outbox', `${profileId}:q:`)).filter(([, v]) => v.table === item.table && v.id === item.id);
    const last = same[same.length - 1];
    if (last && last[1].op !== 'delete' && last[1].ts <= item.ts) {
      await idbPut('outbox', last[0], { ...last[1], row: { ...last[1].row, ...item.row } });
      notifyPending();
      return;
    }
  }
  await idbPut('outbox', qKey(profileId, item), item);
  notifyPending();
}

// ------------------------------------------------------------ diário síncrono (fechar a aba)
/**
 * O IndexedDB é assíncrono: ao fechar ou recarregar a aba, a gravação pode
 * não terminar. Por isso toda escrita passa antes por este diário no
 * localStorage (síncrono). A entrada sai daqui só depois que a mesma escrita
 * chegou ao IndexedDB (ou ao servidor). O que sobrar é absorvido uma única vez,
 * quando a próxima página abre — nunca durante a descarga.
 *
 * Tipos de entrada:
 *   item → estado da edição pendente de uma nota (vira `${p}:item:${id}`)
 *   del  → a nota foi apagada de vez (apaga outbox e docs)
 *   q    → escrita da fila genérica (vira `${p}:q:…`, com o mesmo ts: absorver duas vezes não duplica)
 */
type WalEntry =
  | { k: 'item'; p: string; id: string; v: unknown; seq: number; ts?: number }
  | { k: 'del'; p: string; id: string; seq: number }
  | { k: 'q'; p: string; w: QueuedWrite; seq: number };
const WAL = 'insight-nb-wal:';
const SPILL_OLD = 'insight-nb-spill';
let walSeq = 0;
const walRead = (key: string): WalEntry | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as WalEntry) : null;
  } catch {
    return null;
  }
};
function walPut(key: string, e: WalEntry): number {
  try {
    localStorage.setItem(WAL + key, JSON.stringify(e));
  } catch {
    /* cota cheia / sem armazenamento: segue só com o IndexedDB */
  }
  return e.seq;
}
/** Tira do diário só se ninguém regravou a mesma chave depois. */
function walDone(key: string, seq: number) {
  try {
    const cur = walRead(WAL + key);
    if (cur && cur.seq === seq) localStorage.removeItem(WAL + key);
  } catch {
    /* ignora */
  }
}

/** Grava a edição pendente de uma nota: diário síncrono + IndexedDB. */
export function persistItem(profileId: string, id: string, v: unknown | null): Promise<void> {
  const key = `${profileId}:item:${id}`;
  const seq = ++walSeq;
  if (v == null) {
    walPut(key, { k: 'del', p: profileId, id, seq });
    return Promise.all([idbDel('outbox', key), idbDel('docs', `${profileId}:doc:${id}`)]).then(() => walDone(key, seq));
  }
  walPut(key, { k: 'item', p: profileId, id, v, seq });
  return idbPut('outbox', key, v).then(() => walDone(key, seq));
}
/** Aplica uma edição à cópia da nota guardada no aparelho (se houver cópia). */
export async function patchDoc(profileId: string, id: string, patch: Record<string, unknown>): Promise<void> {
  const k = `${profileId}:doc:${id}`;
  const d = await idbGet<Record<string, unknown>>('docs', k);
  if (d) await idbPut('docs', k, { ...d, ...patch });
}
/**
 * Tira a edição do outbox (já chegou ao servidor); a cópia da nota fica.
 * Com `expectTs`, só apaga se o outbox ainda for o que esta aba gravou
 * (outra aba pode ter gravado uma edição mais nova por cima).
 */
export function clearItem(profileId: string, id: string, expectTs?: number | null): Promise<void> {
  const key = `${profileId}:item:${id}`;
  const seq = ++walSeq;
  // marca como "sem pendência" no diário para que um registro antigo não volte
  walPut(key, { k: 'item', p: profileId, id, v: null, seq, ts: expectTs ?? undefined });
  return clearIf(key, expectTs).then(() => {
    walDone(key, seq);
    notifyPending(); // o contador do indicador só pode ler depois de apagado
  });
}
async function clearIf(key: string, expectTs?: number | null) {
  if (expectTs != null) {
    const cur = await idbGet<{ ts?: number }>('outbox', key);
    if (cur && cur.ts !== expectTs) return;
  }
  await idbDel('outbox', key);
}

/** Passa para o IndexedDB o que ficou no diário da última página. Roda uma vez. */
let walPromise: Promise<void> | null = null;
export function walReady(): Promise<void> {
  if (walPromise) return walPromise;
  walPromise = (async () => {
    if (typeof localStorage === 'undefined') return;
    const found: [string, WalEntry][] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(WAL)) continue;
        const e = walRead(k);
        if (e) found.push([k, e]);
      }
      // formato da versão anterior (só a fila genérica)
      const old = JSON.parse(localStorage.getItem(SPILL_OLD) || '[]') as { p: string; w: QueuedWrite }[];
      old.forEach(({ p, w }, i) => found.push([`${SPILL_OLD}#${i}`, { k: 'q', p, w, seq: -1 }]));
    } catch {
      /* ignora */
    }
    for (const [k, e] of found) {
      if (e.k === 'q') await enqueueWrite(e.p, e.w);
      else if (e.k === 'del') {
        await idbDel('outbox', `${e.p}:item:${e.id}`);
        await idbDel('docs', `${e.p}:doc:${e.id}`);
      } else if (e.v == null) await clearIf(`${e.p}:item:${e.id}`, e.ts);
      else {
        await idbPut('outbox', `${e.p}:item:${e.id}`, e.v);
        // a cópia da nota também recebe a edição (a gravação dela pode não ter chegado ao disco)
        const patch = (e.v as { patch?: Record<string, unknown> }).patch;
        if (patch && Object.keys(patch).length) await patchDoc(e.p, e.id, patch);
      }
      // só sai do localStorage depois de gravado no IndexedDB
      try {
        if (k.startsWith(WAL)) {
          const cur = walRead(k);
          if (cur && cur.seq === e.seq) localStorage.removeItem(k);
        }
      } catch {
        /* ignora */
      }
    }
    try {
      if (found.some(([k]) => k.startsWith(SPILL_OLD))) localStorage.removeItem(SPILL_OLD);
    } catch {
      /* ignora */
    }
    if (found.length) notifyPending();
  })();
  return walPromise;
}
// absorve assim que o módulo carrega (antes de qualquer escrita desta página)
if (typeof window !== 'undefined') void walReady();

/** Escritas na fila (na ordem), já com o que ficou do fechar da aba. */
export async function queuedWrites(profileId: string): Promise<QueuedWrite[]> {
  await walReady();
  return (await idbAll<QueuedWrite>('outbox', `${profileId}:q:`)).map(([, v]) => v).sort((a, b) => a.ts - b.ts);
}
/** Tira uma escrita da fila (ex.: a captura que virou nota local). */
export async function dropQueued(profileId: string, w: QueuedWrite) {
  await idbDel('outbox', qKey(profileId, w));
  notifyPending();
}

type Client = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

let draining = false;
/** Reenvia a fila na ordem; para no primeiro erro de rede. */
export async function drainQueue(profileId: string, supabase: Client): Promise<number> {
  if (draining) return 0;
  draining = true;
  await walReady();
  let sent = 0;
  try {
    const list = await idbAll<QueuedWrite>('outbox', `${profileId}:q:`);
    for (const [key, w] of list) {
      const q = supabase.from(w.table);
      const res =
        w.op === 'insert'
          ? await q.insert(w.row)
          : w.op === 'upsert'
            ? await q.upsert(w.row)
            : w.op === 'update'
              ? await q.update(w.row).eq('id', w.id)
              : await q.delete().eq('id', w.id);
      if (res?.error) {
        if (isNetworkError(res.error)) break;
        // recusa definitiva (ex.: já existe, sem permissão): descarta para não travar a fila
        console.warn('[notebook] escrita descartada', w.table, res.error.message);
      }
      await idbDel('outbox', key);
      sent++;
    }
  } finally {
    draining = false;
    notifyPending();
  }
  return sent;
}

/** Quantas escritas esperam a rede (para o indicador). */
export async function pendingCount(profileId: string): Promise<number> {
  await walReady();
  return (await idbAll('outbox', `${profileId}:`)).length;
}

const listeners = new Set<() => void>();
export function onPendingChange(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
export function notifyPending() {
  listeners.forEach((fn) => fn());
}

/**
 * Grava no servidor; sem rede, guarda na fila e devolve sucesso (a tela já
 * mostra a mudança). Só recusas reais do servidor voltam como erro.
 */
export async function writeOrQueue(supabase: Client, profileId: string | null, w: Omit<QueuedWrite, 'ts'>): Promise<{ error: { message: string } | null; queued: boolean }> {
  // diário síncrono primeiro (antes de qualquer await): a aba pode fechar já
  const item: QueuedWrite = { ...w, ts: Date.now() + Math.random() };
  const wkey = profileId ? `${profileId}:q:${item.ts}` : '';
  const seq = profileId ? walPut(wkey, { k: 'q', p: profileId, w: item, seq: ++walSeq }) : 0;
  const done = () => profileId && walDone(wkey, seq);
  // sem rede: direto para a fila (não espera a tentativa falhar)
  if (profileId && typeof navigator !== 'undefined' && navigator.onLine === false) {
    await enqueueWrite(profileId, item);
    done();
    return { error: null, queued: true };
  }
  const q = supabase.from(w.table);
  let res: { error: { message: string } | null } | null = null;
  try {
    res =
      w.op === 'insert' ? await q.insert(w.row) : w.op === 'upsert' ? await q.upsert(w.row) : w.op === 'update' ? await q.update(w.row).eq('id', w.id) : await q.delete().eq('id', w.id);
  } catch (err) {
    res = { error: { message: String((err as Error)?.message || err) } };
  }
  if (res?.error && isNetworkError(res.error) && profileId) {
    await enqueueWrite(profileId, item);
    done();
    return { error: null, queued: true };
  }
  done();
  return { error: res?.error || null, queued: false };
}
