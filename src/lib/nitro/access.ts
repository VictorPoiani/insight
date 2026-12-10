/**
 * Quem pode usar cada item do catálogo.
 *
 *  - Itens de Patente (requirement 'level'): EXCLUSIVOS do nível. Quem tem o
 *    nível (ou acima) usa; o Nitro NÃO libera esses itens.
 *  - Itens Nitro: só com Nitro ativo (assinatura em dia ou Nível 5 vitalício).
 *  - Itens de evento: só admin.
 *  - Itens de conquista: quem cumpriu a meta (com ou sem Nitro).
 *  - Itens sazonais: só se equipam dentro da janela; quem já usa continua.
 *  - Admin usa tudo.
 *
 * O banco tem a mesma regra em public.nitro_can_use_item() — mantenha em sincronia.
 */
import { NITRO_SLOTS, getNitroItem, type AchievementKey, type NitroCosmetics, type NitroItem } from './catalog';
import { inSeason } from './features';
import { hasEntitlementColumns, resolveNitroEntitlement, type NitroEntitlementInput } from './entitlement';

export type LockReason = 'nitro' | 'level' | 'event' | 'achievement' | 'season' | null;

export interface LockContext {
  /** Conquistas de quem está logado (RPC my_achievements). */
  achievements?: readonly AchievementKey[];
  /** Item salvo no perfil para este espaço: sazonal já equipado não trava. */
  equipped?: string | null;
  now?: Date;
}

export function itemLockReason(
  item: NitroItem,
  p: NitroEntitlementInput | null | undefined,
  ctx: LockContext = {}
): LockReason {
  if (p?.role === 'admin') return null;
  const req = item.requirement;
  let reason: LockReason;
  if (req.type === 'level') reason = (p?.contributor_level ?? 0) >= req.min && p ? null : 'level';
  else if (req.type === 'event') reason = 'event';
  else if (req.type === 'achievement') reason = p && ctx.achievements?.includes(req.key) ? null : 'achievement';
  else reason = resolveNitroEntitlement(p).active ? null : 'nitro';
  if (reason) return reason;
  if (item.season && ctx.equipped !== item.id && !inSeason(item.season, ctx.now)) return 'season';
  return null;
}

export function canUseItem(item: NitroItem | null | undefined, p: NitroEntitlementInput | null | undefined): boolean {
  return !!item && itemLockReason(item, p) === null;
}


/**
 * Remove dos cosméticos de um perfil os itens que ele não pode mais usar
 * (ex.: assinatura vencida, nível que caiu). Preferências (liga/desliga) ficam.
 */
export function filterCosmetics(
  c: NitroCosmetics | null | undefined,
  p: NitroEntitlementInput | null | undefined,
  /** Ao salvar: confere conquistas de verdade e a janela dos sazonais contra o que já estava salvo. */
  saving?: { achievements: readonly AchievementKey[]; savedCosmetics?: NitroCosmetics | null }
): NitroCosmetics | null {
  if (!c) return null;
  if (saving && c.favorites) {
    // favoritos: só itens liberados (a janela sazonal não importa aqui)
    const favorites: NonNullable<NitroCosmetics['favorites']> = {};
    for (const slot of NITRO_SLOTS) {
      const ids = (c.favorites[slot] || []).filter((id) => {
        const item = getNitroItem(id, slot);
        const r = item ? itemLockReason(item, p, { achievements: saving.achievements, equipped: id }) : 'event';
        return r === null;
      });
      if (ids.length) favorites[slot] = ids.slice(0, 7);
    }
    c = { ...c, favorites };
  }
  // sem as colunas de nível/assinatura no objeto: confia no snapshot (gravado só pela RPC que valida)
  if (!hasEntitlementColumns(p) && p?.role !== 'admin') return c;
  const out: NitroCosmetics = { ...c };
  for (const slot of NITRO_SLOTS) {
    const id = c[slot] as string | null | undefined;
    if (!id) continue;
    const item = getNitroItem(id, slot);
    // exibindo: conquista é permanente no snapshot (a RPC conferiu) e sazonal equipado continua valendo
    const ok = !!item && (saving
      ? itemLockReason(item, p, { achievements: saving.achievements, equipped: saving.savedCosmetics?.[slot] as string | null | undefined }) === null
      : item.requirement.type === 'achievement' || itemLockReason(item, p, { equipped: id }) === null);
    if (!ok) (out as Record<string, unknown>)[slot] = null;
  }
  // arco-íris do logo é benefício do Nitro
  if (!resolveNitroEntitlement(p).active && p?.role !== 'admin') out.rainbow = false;
  return out;
}
