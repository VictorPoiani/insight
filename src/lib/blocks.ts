'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * Quem eu silenciei ou bloqueei (uma consulta por sessão, compartilhada por
 * todos os cartões). Silenciar só esconde; bloquear também impede a pessoa de
 * seguir, responder e reagir (regras no banco, ver migração profile_blocks).
 */
export type BlockKind = 'mute' | 'block';

let state: { viewer: string | null; map: Map<string, BlockKind>; loaded: Promise<void> | null } = {
  viewer: null,
  map: new Map(),
  loaded: null,
};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function ensure(viewerId: string | null) {
  if (state.viewer === viewerId && state.loaded) return state.loaded;
  state = { viewer: viewerId, map: new Map(), loaded: null };
  if (!viewerId) {
    state.loaded = Promise.resolve();
    return state.loaded;
  }
  state.loaded = (async () => {
    const { data, error } = await createClient().from('profile_blocks').select('blocked_id, kind').eq('blocker_id', viewerId);
    // falha de rede: não guarda "ninguém bloqueado"; a próxima tela tenta de novo
    if (error) {
      state.loaded = null;
      return;
    }
    const map = new Map<string, BlockKind>();
    for (const r of (data as { blocked_id: string; kind: BlockKind }[] | null) || []) map.set(r.blocked_id, r.kind);
    state.map = map;
    emit();
  })();
  return state.loaded;
}

/** Mapa (id do perfil → mute/block) de quem está logado; atualiza sozinho. */
export function useMyBlocks(viewerId: string | null) {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    void ensure(viewerId);
    return () => {
      listeners.delete(l);
    };
  }, [viewerId]);
  return state.viewer === viewerId ? state.map : new Map<string, BlockKind>();
}

/** Silenciar, bloquear ou desfazer (kind = null). */
export async function setProfileBlock(viewerId: string, targetId: string, kind: BlockKind | null) {
  const prev = state.map.get(targetId) ?? null;
  // mapa novo a cada mudança: quem usa useMemo com ele recalcula
  const set = (k: BlockKind | null) => {
    const map = new Map(state.map);
    if (k) map.set(targetId, k);
    else map.delete(targetId);
    state.map = map;
    emit();
  };
  set(kind);
  const { error } = await createClient().rpc('set_profile_block', { p_target: targetId, p_kind: kind });
  if (error) {
    set(prev);
    return false;
  }
  if (kind === 'block') window.dispatchEvent(new CustomEvent('insight:follows-changed'));
  return true;
}
