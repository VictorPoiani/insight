'use client';

import { notify } from '@/lib/ui/feedback';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { idbGet, idbPut, isNetworkError, writeOrQueue } from './localStore';
import { DEFAULT_CATEGORIES, type CodexCategory, type CodexField } from './codex';

const COLS = 'id, profile_id, project_id, parent_id, name, glyph, kind, fields, position, created_at, updated_at';

/** Categorias do Codex de todos os mundos do usuário (são poucas). */
export function useCodex(profileId: string | null) {
  const supabase = useMemo(() => createClient(), []);
  const [cats, setCats] = useState<Record<string, CodexCategory>>({});
  const catsRef = useRef(cats);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  catsRef.current = cats;
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!profileId) return;
    let alive = true;
    const cacheKey = `${profileId}:codex-cats`;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    void (async () => {
      let data: CodexCategory[] | null = null;
      if (!offline) {
        const res = await supabase.from('notebook_codex_categories').select(COLS).eq('profile_id', profileId).is('deleted_at', null).order('position').limit(2000);
        if (!res.error) {
          data = (res.data || []) as CodexCategory[];
          void idbPut('docs', cacheKey, data);
        } else if (!isNetworkError(res.error)) data = [];
      }
      // sem rede: a última cópia guardada no aparelho
      if (!data) data = (await idbGet<CodexCategory[]>('docs', cacheKey)) || [];
      {
        if (!alive) return;
        const m: Record<string, CodexCategory> = {};
        for (const c of (data || []) as CodexCategory[]) m[c.id] = { ...c, fields: Array.isArray(c.fields) ? c.fields : [] };
        setCats(m);
        setLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [profileId, supabase, nonce]);

  const ofProject = useCallback(
    (projectId: string) =>
      Object.values(cats)
        .filter((c) => c.project_id === projectId)
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR')),
    [cats]
  );

  const create = useCallback(
    async (c: { project_id: string; parent_id?: string | null; name: string; glyph?: string; kind?: CodexCategory['kind']; fields?: CodexField[]; position?: number }) => {
      if (!profileId) return null;
      const base = { profile_id: profileId, parent_id: null, glyph: 'book', kind: 'conceito' as const, fields: [] as CodexField[], position: Date.now() % 1_000_000, ...c, name: c.name.trim().slice(0, 60) || 'Categoria' };
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const { data, error } = offline
        ? { data: null, error: { message: 'Failed to fetch (offline)' } }
        : await supabase.from('notebook_codex_categories').insert(base).select(COLS).single();
      if (error && isNetworkError(error)) {
        // sem rede: cria aqui com id próprio e manda quando a conexão voltar
        const at = new Date().toISOString();
        const row = { ...base, id: crypto.randomUUID(), created_at: at, updated_at: at } as CodexCategory;
        await writeOrQueue(supabase, profileId, { table: 'notebook_codex_categories', op: 'insert', id: row.id, row: { ...base, id: row.id } });
        setCats((p) => ({ ...p, [row.id]: row }));
        const key = `${profileId}:codex-cats`;
        void idbPut('docs', key, [...((await idbGet<CodexCategory[]>('docs', key)) || []), row]);
        return row;
      }
      if (error || !data) {
        notify('Não foi possível criar a categoria.');
        return null;
      }
      const row = data as CodexCategory;
      setCats((p) => ({ ...p, [row.id]: row }));
      return row;
    },
    [profileId, supabase]
  );

  /** Cria as categorias iniciais de um mundo (só se ainda não houver nenhuma). */
  const seed = useCallback(
    async (projectId: string) => {
      if (!profileId || Object.values(cats).some((c) => c.project_id === projectId)) return;
      const rows = DEFAULT_CATEGORIES.map((d, i) => ({ profile_id: profileId, project_id: projectId, name: d.name, glyph: d.glyph, kind: d.kind, fields: d.fields, position: (i + 1) * 10 }));
      const { data, error } = await supabase.from('notebook_codex_categories').insert(rows).select(COLS);
      if (error || !data) return;
      const made = data as CodexCategory[];
      const kids: Record<string, unknown>[] = [];
      for (const d of DEFAULT_CATEGORIES) {
        const parent = made.find((m) => m.name === d.name);
        if (!parent || !d.children) continue;
        d.children.forEach((name, j) =>
          kids.push({ profile_id: profileId, project_id: projectId, parent_id: parent.id, name, glyph: d.glyph, kind: d.kind, fields: d.fields, position: (j + 1) * 10 })
        );
      }
      let sub: CodexCategory[] = [];
      if (kids.length) {
        const { data: k } = await supabase.from('notebook_codex_categories').insert(kids).select(COLS);
        sub = (k || []) as CodexCategory[];
      }
      setCats((p) => {
        const n = { ...p };
        [...made, ...sub].forEach((c) => (n[c.id] = c));
        return n;
      });
    },
    [cats, profileId, supabase]
  );

  const update = useCallback(
    async (id: string, patch: Partial<Pick<CodexCategory, 'name' | 'glyph' | 'kind' | 'fields' | 'position' | 'parent_id'>>) => {
      setCats((p) => (p[id] ? { ...p, [id]: { ...p[id], ...patch } } : p));
      const { error } = await writeOrQueue(supabase, profileId, { table: 'notebook_codex_categories', op: 'update', id, row: patch as Record<string, unknown> });
      if (error) notify('Não foi possível salvar a categoria.');
    },
    [supabase, profileId]
  );

  const remove = useCallback(
    async (id: string) => {
      // a categoria e as subcategorias vão para a lixeira (30 dias)
      const ids = [id, ...Object.values(catsRef.current).filter((c) => c.parent_id === id).map((c) => c.id)];
      setCats((p) => {
        const n = { ...p };
        ids.forEach((k) => delete n[k]);
        return n;
      });
      const at = new Date().toISOString();
      for (const k of ids) await writeOrQueue(supabase, profileId, { table: 'notebook_codex_categories', op: 'update', id: k, row: { deleted_at: at } });
    },
    [supabase, profileId]
  );

  return useMemo(() => ({ cats, loaded, ofProject, create, seed, update, remove, reload }), [cats, loaded, ofProject, create, seed, update, remove, reload]);
}

export type CodexApi = ReturnType<typeof useCodex>;
