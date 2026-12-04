/**
 * Doações via Mercado Pago (só no servidor).
 *
 *  - confirmDonation: marca a doação como aprovada. Só quem fizer a transição
 *    de fato (pendente → aprovada) avisa a pessoa e confere o Nível 5, então a
 *    página que consulta o PIX e o webhook podem chegar em qualquer ordem.
 *  - reverseDonation: estorno ou contestação no cartão. Tira os pontos (o
 *    gatilho do banco recalcula nível e patente) e, se a pessoa perder o
 *    Nível 5 que vinha das doações, perde também o Nitro vitalício.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { processLevel5Refunds } from '@/lib/nitro/mercadopago';

export interface MpPayment {
  id: string | number;
  status: string;
  transaction_amount?: number;
  metadata?: { profile_id?: string | null; donor_name?: string | null; message?: string | null } | null;
}

/** Status do Mercado Pago que desfazem uma doação aprovada. */
export const REVERSED_STATUSES = new Set(['refunded', 'charged_back', 'cancelled']);

function brl(v: number) {
  return v.toFixed(2).replace('.', ',');
}

async function notify(admin: SupabaseClient, profileId: string, text: string) {
  await admin
    .from('notifications')
    .insert({ recipient_id: profileId, actor_id: profileId, type: 'system', content_preview: text, message: text })
    .then(
      () => undefined,
      () => undefined
    );
}

/** Aprova a doação deste pagamento (já conferido como "approved" na API do Mercado Pago). */
export async function confirmDonation(admin: SupabaseClient, token: string, payment: MpPayment) {
  const paymentId = String(payment.id);
  const paid = Number(payment.transaction_amount) || 0;
  if (paid <= 0) return { approved: false, first: false };

  let profileId: string | null = null;
  let first = false;

  // transição atômica: só uma das chamadas concorrentes encontra a linha ainda não aprovada
  const { data: moved } = await admin
    .from('donations')
    .update({ status: 'approved', amount: paid })
    .eq('external_payment_id', paymentId)
    .neq('status', 'approved')
    .select('profile_id');
  if (moved && moved.length) {
    first = true;
    profileId = moved[0].profile_id ?? null;
  } else {
    const { data: existing } = await admin.from('donations').select('id').eq('external_payment_id', paymentId).maybeSingle();
    if (!existing) {
      // o PIX não passou pelo nosso registro (ou ele se perdeu): cria a partir do pagamento
      const meta = payment.metadata || {};
      profileId = meta.profile_id || null;
      const { error } = await admin.from('donations').insert({
        profile_id: profileId,
        donor_name: profileId ? null : meta.donor_name || 'Apoiador da Comunidade',
        amount: paid,
        message: meta.message || null,
        status: 'approved',
        provider: 'mercadopago',
        external_payment_id: paymentId,
      });
      first = !error; // conflito na chave única = outra chamada já registrou
    }
  }

  if (first && profileId) {
    const pts = Math.floor(paid);
    await notify(
      admin,
      profileId,
      `Seu apoio de R$ ${brl(paid)} foi confirmado (+${pts} ${pts === 1 ? 'ponto' : 'pontos'} de contribuinte).`
    );
  }
  // a doação pode ter levado ao Nível 5: assinatura do Nitro vira vitalício (com reembolso)
  if (first) await processLevel5Refunds(admin, token, profileId ?? undefined).catch(() => []);
  return { approved: true, first };
}

/** Desfaz uma doação aprovada cujo pagamento foi estornado ou contestado. */
export async function reverseDonation(admin: SupabaseClient, payment: MpPayment) {
  const paymentId = String(payment.id);
  const newStatus = String(payment.status);

  const { data: before } = await admin
    .from('donations')
    .select('id, profile_id, amount, status')
    .eq('external_payment_id', paymentId)
    .maybeSingle();
  if (!before || before.status !== 'approved') {
    if (before && before.status !== newStatus) await admin.from('donations').update({ status: newStatus }).eq('id', before.id);
    return { reversed: false };
  }

  let prevLevel = 0;
  if (before.profile_id) {
    const { data: p } = await admin.from('profiles').select('contributor_level').eq('id', before.profile_id).maybeSingle();
    prevLevel = p?.contributor_level ?? 0;
  }

  // o gatilho trg_sync_contributor_level recalcula pontos, total e nível
  const { data: moved } = await admin
    .from('donations')
    .update({ status: newStatus })
    .eq('id', before.id)
    .eq('status', 'approved')
    .select('id');
  if (!moved?.length || !before.profile_id) return { reversed: !!moved?.length };

  // perdeu o Nível 5 que vinha das doações: o vitalício ganho por ele também sai
  await admin.rpc('revoke_level_lifetime_nitro', { p_profile_id: before.profile_id, p_prev_level: prevLevel }).then(
    () => undefined,
    () => undefined
  );

  const what = newStatus === 'charged_back' ? 'contestado no cartão' : newStatus === 'cancelled' ? 'cancelado' : 'estornado';
  await notify(
    admin,
    before.profile_id,
    `Seu apoio de R$ ${brl(Number(before.amount) || 0)} foi ${what}, e os pontos de contribuinte dele foram retirados.`
  );
  return { reversed: true };
}
