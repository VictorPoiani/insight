import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { applyPreapproval, processLevel5Refunds, syncNitroForProfile } from '@/lib/nitro/mercadopago';
import { confirmDonation, reverseDonation, REVERSED_STATUSES } from '@/lib/donations/settle';

function verifyMercadoPagoSignature(
    request: Request,
    dataId: string,
    secret: string
): boolean {
    const xSignature = request.headers.get('x-signature');
    const xRequestId = request.headers.get('x-request-id');
    if (!xSignature) return false;

    let ts = '';
    let v1 = '';

    for (const part of xSignature.split(',')) {
        const [key, value] = part.split('=').map((s) => s.trim());
        if (key === 'ts') ts = value;
        if (key === 'v1') v1 = value;
    }

    if (!ts || !v1) return false;

    const manifestParts: string[] = [];
    if (dataId) manifestParts.push(`id:${dataId.toLowerCase()};`);
    if (xRequestId) manifestParts.push(`request-id:${xRequestId};`);
    manifestParts.push(`ts:${ts};`);

    const manifest = manifestParts.join('');
    const expected = crypto
        .createHmac('sha256', secret)
        .update(manifest)
        .digest('hex');

    const expectedBuf = Buffer.from(expected, 'hex');
    const receivedBuf = Buffer.from(v1, 'hex');

    if (expectedBuf.length !== receivedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}


/**
 * Sincroniza uma assinatura do Insight Nitro (preapproval) com o perfil.
 * Fonte da verdade: a API do Mercado Pago (nunca o corpo do webhook).
 */
async function syncNitroPreapproval(preapprovalId: string, accessToken: string) {
    const res = await fetch(
        `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
    );
    if (!res.ok) return { synced: false, reason: 'preapproval_not_found' };
    const pre = await res.json();

    const ref = String(pre.external_reference || '');
    if (!ref.startsWith('nitro:')) return { synced: false, reason: 'not_nitro' };
    const profileId = ref.slice('nitro:'.length);

    // validade só a partir de mensalidade paga (ver nitroFieldsFromMp)
    return applyPreapproval(createAdminClient(), accessToken, pre, profileId);
}

export async function POST(request: Request) {
    try {
        const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
        const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;

        if (!accessToken) {
            return NextResponse.json({ error: 'Token ausente' }, { status: 500 });
        }
        // Em produção a assinatura HMAC do Mercado Pago é obrigatória: sem o
        // segredo configurado o webhook recusa tudo (falha fechada).
        if (!webhookSecret && process.env.VERCEL_ENV === 'production') {
            console.error('[webhook MP] MERCADOPAGO_WEBHOOK_SECRET ausente em produção');
            return NextResponse.json({ error: 'Webhook não configurado' }, { status: 503 });
        }

        const url = new URL(request.url);
        const body = await request.json().catch(() => ({}));

        const topic =
            body?.type ||
            body?.topic ||
            url.searchParams.get('type') ||
            url.searchParams.get('topic');

        const paymentId = String(
            body?.data?.id ||
            url.searchParams.get('data.id') ||
            url.searchParams.get('id') ||
            ''
        );

        // Assinatura do Insight Nitro (preapproval) e cobranças recorrentes dela
        if (paymentId && (topic === 'subscription_preapproval' || topic === 'preapproval' || topic === 'subscription_authorized_payment')) {
            if (webhookSecret && !verifyMercadoPagoSignature(request, paymentId, webhookSecret)) {
                return NextResponse.json({ error: 'Assinatura do webhook inválida' }, { status: 401 });
            }
            let preapprovalId = paymentId;
            if (topic === 'subscription_authorized_payment') {
                const ap = await fetch(
                    `https://api.mercadopago.com/authorized_payments/${encodeURIComponent(paymentId)}`,
                    { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
                );
                if (!ap.ok) return NextResponse.json({ received: true, ignored: true });
                preapprovalId = String((await ap.json()).preapproval_id || '');
                if (!preapprovalId) return NextResponse.json({ received: true, ignored: true });
            }
            const result = await syncNitroPreapproval(preapprovalId, accessToken);
            // Nível 5 com assinatura ativa: cancela e reembolsa (vitalício)
            const refunds = await processLevel5Refunds(createAdminClient(), accessToken).catch(() => []);
            return NextResponse.json({ received: true, nitro: result, level5Refunds: refunds.length });
        }

        // Ignora eventos que não sejam de pagamento (mas devolve 200 pro MP não reenviar)
        if (!paymentId || (topic && topic !== 'payment')) {
            return NextResponse.json({ received: true, ignored: true });
        }

        // 1. Valida assinatura HMAC se o segredo estiver configurado
        if (webhookSecret) {
            const valid = verifyMercadoPagoSignature(request, paymentId, webhookSecret);
            if (!valid) {
                return NextResponse.json(
                    { error: 'Assinatura do webhook inválida' },
                    { status: 401 }
                );
            }
        }

        // 2. Consulta o status REAL direto na API do Mercado Pago (nunca confiar só no body)
        const mpRes = await fetch(
            `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
                cache: 'no-store',
            }
        );

        if (!mpRes.ok) {
            return NextResponse.json({ received: true, paymentNotFound: true });
        }

        const payment = await mpRes.json();
        const mpStatus: string = payment.status; // 'approved' | 'pending' | 'rejected' | 'cancelled'
        const paidAmount = Number(payment.transaction_amount) || 0;

        // Mensalidade do Nitro NÃO é doação: não gera pontos nem patente.
        if (
            payment.operation_type === 'recurring_payment' ||
            String(payment.external_reference || '').startsWith('nitro:')
        ) {
            // mas a mensalidade paga renova a validade do Nitro
            const ref = String(payment.external_reference || '');
            if (ref.startsWith('nitro:')) {
                await syncNitroForProfile(createAdminClient(), accessToken, ref.slice('nitro:'.length)).catch(() => null);
            }
            return NextResponse.json({ received: true, nitroPayment: true });
        }

        const supabaseAdmin = createAdminClient();

        // Estorno ou contestação: tira os pontos (e o vitalício ganho pelo Nível 5)
        if (REVERSED_STATUSES.has(mpStatus)) {
            const r = await reverseDonation(supabaseAdmin, payment);
            return NextResponse.json({ received: true, status: mpStatus, ...r });
        }

        if (mpStatus !== 'approved' || paidAmount <= 0) {
            return NextResponse.json({ received: true, status: mpStatus });
        }

        // Aprova uma vez só: notificação e Nível 5 saem de quem fizer a transição
        // (a página do PIX pode ter confirmado antes deste webhook chegar)
        const r = await confirmDonation(supabaseAdmin, accessToken, payment);
        return NextResponse.json({ received: true, ...r });
    } catch (err: any) {
        return NextResponse.json(
            { error: err?.message || 'Erro ao processar webhook' },
            { status: 500 }
        );
    }
}