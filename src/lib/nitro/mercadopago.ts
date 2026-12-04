import { NITRO_PRICE_BRL } from './entitlement';
import { sendNitroWelcomeOnce } from './welcomeEmail';
/**
 * Insight Nitro × Mercado Pago (só no servidor: usa MERCADOPAGO_ACCESS_TOKEN).
 *
 * - Assinatura = preapproval com external_reference "nitro:<profile_id>".
 * - Nível 5: a assinatura é cancelada e a última mensalidade reembolsada
 *   (fila public.nitro_level5_refunds, preenchida por trigger no banco).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

const MP = 'https://api.mercadopago.com';

function headers(token: string, idem?: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(idem ? { 'X-Idempotency-Key': idem } : {}),
  };
}

export interface MpPreapproval {
  id: string;
  status: 'pending' | 'authorized' | 'paused' | 'cancelled' | string;
  init_point?: string;
  external_reference?: string;
  next_payment_date?: string;
  date_created?: string;
  auto_recurring?: { transaction_amount?: number };
}

/** Assinaturas Nitro deste perfil no Mercado Pago (mais novas primeiro). */
export async function findNitroPreapprovals(token: string, profileId: string): Promise<MpPreapproval[]> {
  const url = `${MP}/preapproval/search?external_reference=${encodeURIComponent(`nitro:${profileId}`)}&limit=20`;
  const res = await fetch(url, { headers: headers(token), cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  const list: MpPreapproval[] = Array.isArray(data?.results) ? data.results : [];
  return list
    .filter((p) => p.external_reference === `nitro:${profileId}`)
    .sort((a, b) => String(b.date_created || '').localeCompare(String(a.date_created || '')));
}

/** Tolerância depois do fim do mês pago (o Mercado Pago tenta cobrar de novo nesses dias). */
export const NITRO_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

/** Acesso provisório logo depois de autorizar, enquanto a 1ª mensalidade é processada. */
const NITRO_FIRST_CHARGE_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

const STATUS_MAP: Record<string, string> = { authorized: 'active', paused: 'past_due', cancelled: 'canceled' };

/** A assinatura é mesmo do Nitro (valor e moeda definidos pelo servidor)? */
function isNitroPrice(pre: MpPreapproval): boolean {
  const ar = (pre as { auto_recurring?: { transaction_amount?: number; currency_id?: string } }).auto_recurring;
  if (ar?.currency_id && ar.currency_id !== 'BRL') return false;
  if (ar?.transaction_amount != null && Number(ar.transaction_amount) + 0.001 < NITRO_PRICE_BRL) return false;
  return true;
}

function addOneMonth(d: Date): Date {
  const out = new Date(d.getTime());
  out.setUTCMonth(out.getUTCMonth() + 1);
  return out;
}

/**
 * Data da última mensalidade PAGA desta assinatura (null = nenhuma).
 * Lança erro quando o Mercado Pago não responde: aí não se mexe na validade.
 */
export async function lastPaidChargeAt(token: string, pre: MpPreapproval, profileId: string): Promise<Date | null> {
  const dates: number[] = [];
  let answered = false;

  // 1) faturas da assinatura
  const res = await fetch(`${MP}/authorized_payments/search?preapproval_id=${encodeURIComponent(String(pre.id))}`, {
    headers: headers(token),
    cache: 'no-store',
  }).catch(() => null);
  if (res?.ok) {
    answered = true;
    const data = await res.json().catch(() => ({}));
    for (const r of Array.isArray(data?.results) ? data.results : []) {
      if (r?.payment?.status !== 'approved') continue;
      const t = new Date(r.payment.date_approved || r.debit_date || r.date_created || '').getTime();
      if (Number.isFinite(t)) dates.push(t);
    }
  }

  // 2) pagamentos aprovados com a referência do Nitro deste perfil
  if (!dates.length) {
    const r2 = await fetch(
      `${MP}/v1/payments/search?external_reference=${encodeURIComponent(`nitro:${profileId}`)}&status=approved&sort=date_created&criteria=desc&limit=5`,
      { headers: headers(token), cache: 'no-store' }
    ).catch(() => null);
    if (r2?.ok) {
      answered = true;
      const data = await r2.json().catch(() => ({}));
      for (const p of Array.isArray(data?.results) ? data.results : []) {
        if (p?.status !== 'approved') continue;
        if (Number(p.transaction_amount) + 0.001 < NITRO_PRICE_BRL) continue;
        const t = new Date(p.date_approved || p.date_created || '').getTime();
        if (Number.isFinite(t)) dates.push(t);
      }
    }
  }

  if (!answered) throw new Error('mp_payments_unavailable');
  return dates.length ? new Date(Math.max(...dates)) : null;
}

/**
 * Campos do perfil a partir de uma assinatura do Mercado Pago.
 *
 * A validade vem SEMPRE de uma mensalidade paga (um mês depois dela + 3 dias de
 * tolerância), nunca só do status "autorizada": o Mercado Pago mantém a
 * assinatura autorizada enquanto tenta de novo um cartão recusado, e isso não
 * pode virar meses de Nitro sem pagamento.
 *
 * `currentExpiresAt` é a validade gravada hoje; ela nunca é encurtada aqui.
 */
export async function nitroFieldsFromMp(
  token: string,
  pre: MpPreapproval,
  profileId: string,
  currentExpiresAt: string | null | undefined
): Promise<Record<string, unknown> | null> {
  const status = STATUS_MAP[pre.status];
  if (!status) return null;
  if (status === 'active' && !isNitroPrice(pre)) return null;

  const out: Record<string, unknown> = { nitro_status: status, nitro_subscription_id: String(pre.id) };
  if (status !== 'active') return out; // pausada/cancelada: vale até o fim do período já pago

  const now = Date.now();
  const current = currentExpiresAt ? new Date(currentExpiresAt).getTime() : NaN;
  let paidAt: Date | null;
  try {
    paidAt = await lastPaidChargeAt(token, pre, profileId);
  } catch {
    return out; // sem resposta do Mercado Pago: não mexe na validade
  }

  let until = NaN;
  if (paidAt) {
    until = addOneMonth(paidAt).getTime() + NITRO_GRACE_MS;
  } else {
    // acabou de assinar e a 1ª cobrança ainda está sendo processada: libera por pouco tempo
    const created = new Date(pre.date_created || '').getTime();
    if (Number.isFinite(created) && now - created < NITRO_FIRST_CHARGE_WINDOW_MS) until = created + NITRO_FIRST_CHARGE_WINDOW_MS;
  }
  if (Number.isFinite(until) && !(Number.isFinite(current) && current >= until)) {
    out.nitro_expires_at = new Date(until).toISOString();
  }
  return out;
}

/**
 * Sincroniza o Nitro de um perfil consultando o Mercado Pago direto
 * (não depende do webhook). Usa a assinatura viva mais recente.
 */
export async function syncNitroForProfile(admin: SupabaseClient, token: string, profileId: string) {
  const subs = await findNitroPreapprovals(token, profileId);
  const pick = subs.find((p) => p.status === 'authorized') || subs.find((p) => p.status === 'paused') || subs.find((p) => p.status === 'cancelled');
  if (!pick) return { synced: false as const, status: 'none' };
  return applyPreapproval(admin, token, pick, profileId);
}

/** Grava no perfil o estado de uma assinatura (e manda as boas-vindas quando o Nitro passa a valer). */
export async function applyPreapproval(admin: SupabaseClient, token: string, pre: MpPreapproval, profileId: string) {
  const { data: prof } = await admin.from('profiles').select('nitro_expires_at').eq('id', profileId).maybeSingle();
  const fields = await nitroFieldsFromMp(token, pre, profileId, prof?.nitro_expires_at ?? null);
  if (!fields) return { synced: false as const, status: pre.status };
  await admin.from('profiles').update(fields).eq('id', profileId);
  const exp = String(fields.nitro_expires_at ?? prof?.nitro_expires_at ?? '');
  const paidUp = !!exp && new Date(exp).getTime() > Date.now();
  if (fields.nitro_status === 'active' && paidUp) await sendNitroWelcomeOnce(admin, profileId);
  // "active" só conta como ativo para quem chamou se houver período pago valendo
  return { synced: true as const, status: fields.nitro_status === 'active' && !paidUp ? 'awaiting_payment' : String(fields.nitro_status) };
}

export async function cancelPreapproval(token: string, id: string): Promise<boolean> {
  const res = await fetch(`${MP}/preapproval/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify({ status: 'cancelled' }),
  });
  return res.ok;
}

/** Última mensalidade aprovada de uma assinatura (id e valor). */
async function latestApprovedPayment(
  token: string,
  preapprovalId: string,
  profileId: string
): Promise<{ id: string; amount: number } | null> {
  // 1) faturas da assinatura (só com um ID de verdade: ID vazio listaria pagamentos de outras pessoas)
  if (preapprovalId) try {
    const res = await fetch(`${MP}/authorized_payments/search?preapproval_id=${encodeURIComponent(preapprovalId)}`, {
      headers: headers(token),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      const list: any[] = Array.isArray(data?.results) ? data.results : [];
      const paid = list
        .filter((r) => r?.payment?.id && (r.payment.status === 'approved' || r.status === 'processed'))
        .sort((a, b) => String(b.date_created || b.debit_date || '').localeCompare(String(a.date_created || a.debit_date || '')));
      if (paid[0]) return { id: String(paid[0].payment.id), amount: Number(paid[0].transaction_amount) || 0 };
    }
  } catch {
    /* tenta o próximo caminho */
  }
  // 2) busca de pagamentos pela referência
  try {
    const res = await fetch(
      `${MP}/v1/payments/search?external_reference=${encodeURIComponent(`nitro:${profileId}`)}&status=approved&sort=date_created&criteria=desc&limit=5`,
      { headers: headers(token), cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      const p = (Array.isArray(data?.results) ? data.results : [])[0];
      if (p?.id) return { id: String(p.id), amount: Number(p.transaction_amount) || 0 };
    }
  } catch {
    /* sem pagamento encontrado */
  }
  return null;
}

async function refundPayment(token: string, paymentId: string, idem: string): Promise<boolean> {
  const res = await fetch(`${MP}/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: 'POST',
    headers: headers(token, idem),
    body: JSON.stringify({}),
  });
  // 400 com "already refunded" também conta como feito
  if (res.ok) return true;
  const body = await res.text().catch(() => '');
  return /refund|already/i.test(body) && res.status === 400;
}

/**
 * Processa a fila do Nível 5: cancela a assinatura e reembolsa a última
 * mensalidade. Idempotente (chave por perfil+assinatura) e com até 5 tentativas.
 */
/** Assinaturas Nitro do perfil; lança erro se o Mercado Pago não responder (para tentar de novo). */
async function findNitroPreapprovalsStrict(token: string, profileId: string): Promise<MpPreapproval[]> {
  const url = `${MP}/preapproval/search?external_reference=${encodeURIComponent(`nitro:${profileId}`)}&limit=20`;
  const res = await fetch(url, { headers: headers(token), cache: 'no-store' });
  if (!res.ok) throw new Error(`preapproval_search_${res.status}`);
  const data = await res.json();
  const list: MpPreapproval[] = Array.isArray(data?.results) ? data.results : [];
  return list
    .filter((p) => p.external_reference === `nitro:${profileId}`)
    .sort((a, b) => String(b.date_created || '').localeCompare(String(a.date_created || '')));
}

/** Marcador usado na fila quando o perfil não tem o ID da assinatura gravado. */
export const LEVEL5_LOOKUP = 'lookup';

export async function processLevel5Refunds(admin: SupabaseClient, token: string, onlyProfileId?: string) {
  let q = admin
    .from('nitro_level5_refunds')
    .select('id, profile_id, subscription_id, attempts')
    .eq('status', 'pending')
    .lt('attempts', 5)
    .order('requested_at', { ascending: true })
    .limit(5);
  if (onlyProfileId) q = q.eq('profile_id', onlyProfileId);
  const { data: rows } = await q;
  const results: { profileId: string; status: string }[] = [];

  for (const row of rows || []) {
    try {
      await admin.from('nitro_level5_refunds').update({ attempts: row.attempts + 1 }).eq('id', row.id);

      // assinaturas vivas deste perfil: a gravada e/ou as encontradas no Mercado Pago
      const found = await findNitroPreapprovalsStrict(token, row.profile_id);
      const live = found.filter((p) => p.status === 'authorized' || p.status === 'paused').map((p) => String(p.id));
      const ids = Array.from(new Set([...(row.subscription_id !== LEVEL5_LOOKUP ? [row.subscription_id] : []), ...live]));
      for (const id of ids) await cancelPreapproval(token, id);

      // reembolsa a última mensalidade (da assinatura mais recente; senão, pela referência nitro:<perfil>)
      const mainId = ids[0] ?? (found[0] ? String(found[0].id) : '');
      const pay = await latestApprovedPayment(token, mainId, row.profile_id);
      let status: 'refunded' | 'canceled_no_payment' = 'canceled_no_payment';
      if (pay) {
        // trava: só reembolsa o valor de uma mensalidade do Nitro (qualquer coisa acima vai para revisão manual)
        if (pay.amount > NITRO_PRICE_BRL + 0.01) throw new Error(`refund_amount_unexpected ${pay.id} ${pay.amount}`);
        const ok = await refundPayment(token, pay.id, `nitro-l5-${row.profile_id}-${pay.id}`);
        if (!ok) throw new Error(`refund_failed ${pay.id}`);
        status = 'refunded';
      }
      await admin
        .from('nitro_level5_refunds')
        .update({
          status,
          subscription_id: mainId || row.subscription_id,
          processed_at: new Date().toISOString(),
          refunded_payment_id: pay?.id ?? null,
          amount: pay?.amount ?? null,
          last_error: null,
        })
        .eq('id', row.id);
      // assinatura encerrada; o Nível 5 já garante o Nitro vitalício
      await admin.from('profiles').update({ nitro_status: 'canceled', has_lifetime_nitro: true }).eq('id', row.profile_id);

      const valor = pay?.amount ? ` A mensalidade de R$ ${pay.amount.toFixed(2).replace('.', ',')} foi reembolsada.` : '';
      const text = `Você chegou ao Nível 5 — Grão-Mestre! Seu Insight Nitro agora é vitalício e a assinatura foi encerrada.${valor}`;
      await admin
        .from('notifications')
        .insert({ recipient_id: row.profile_id, actor_id: row.profile_id, type: 'system', content_preview: text, message: text })
        .then(() => undefined, () => undefined);
      results.push({ profileId: row.profile_id, status });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await admin
        .from('nitro_level5_refunds')
        .update({ last_error: msg.slice(0, 500), status: row.attempts + 1 >= 5 ? 'error' : 'pending' })
        .eq('id', row.id);
      results.push({ profileId: row.profile_id, status: 'error' });
    }
  }
  return results;
}
