'use client';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

function b64urlToBytes(s: string): Uint8Array {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

/**
 * Inscrições feitas com a chave de push antiga deixam de receber alertas.
 * Se o navegador ainda guarda uma dessas, refaz a inscrição com a chave atual
 * (sem pedir permissão de novo) e atualiza o servidor. Devolve a inscrição válida.
 */
export async function repairPushSubscription(reg: ServiceWorkerRegistration): Promise<PushSubscription | null> {
  const sub = await reg.pushManager.getSubscription();
  if (!sub || !PUBLIC_KEY) return sub;
  const key = b64urlToBytes(PUBLIC_KEY);
  if (sameKey(sub.options?.applicationServerKey, key)) return sub;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return sub;

  try {
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'unsubscribe', endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe();
    const fresh = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as unknown as BufferSource });
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'subscribe', subscription: fresh.toJSON(), notifyMode: 'all', interestedTags: [] }),
    });
    return fresh;
  } catch {
    return null;
  }
}
