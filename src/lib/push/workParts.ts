/**
 * Push de parte nova para quem segue a obra. As partes são reservadas no banco
 * (notebook_claim_part_pushes), então cada uma avisa uma vez só, mesmo que a
 * publicação e o cron rodem juntos. Respeita "só avisos oficiais" do aparelho.
 */
import { setVapidDetails, sendNotification } from 'web-push';
import { createAdminClient } from '@/lib/supabase/admin';
import { workPartPayload } from '@/lib/push/payload';

type Claimed = { part_id: string; work_id: string; part_title: string; work_title: string; kind: string; cover_url: string | null; author_id: string; recipients: string[] };

let vapidReady: boolean | null = null;
function ready() {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const priv = process.env.VAPID_PRIVATE_KEY || '';
  vapidReady = Boolean(pub && priv);
  if (vapidReady) setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:contato.insightproject@gmail.com', pub, priv);
  return vapidReady;
}

export async function sendWorkPartPushes(limit = 50): Promise<{ parts: number; sent: number }> {
  if (!ready() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { parts: 0, sent: 0 };
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('notebook_claim_part_pushes', { p_limit: limit });
  if (error || !data?.length) return { parts: 0, sent: 0 };
  const parts = data as Claimed[];

  const authorIds = Array.from(new Set(parts.map((p) => p.author_id)));
  const { data: authors } = await admin.from('profiles').select('id, display_name, username').in('id', authorIds);
  const nameOf = new Map((authors || []).map((a) => [a.id as string, (a.display_name || a.username || '') as string]));

  let sent = 0;
  for (const part of parts) {
    if (!part.recipients?.length) continue;
    const payload = JSON.stringify(workPartPayload(part, nameOf.get(part.author_id) || ''));
    for (let i = 0; i < part.recipients.length; i += 500) {
      const { data: subs } = await admin
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth, notify_mode')
        .in('profile_id', part.recipients.slice(i, i + 500));
      await Promise.allSettled(
        (subs || [])
          .filter((s) => s.notify_mode !== 'official_only')
          .map(async (s) => {
            try {
              await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
              sent++;
            } catch (err) {
              const code = (err as { statusCode?: number })?.statusCode;
              if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
            }
          })
      );
    }
  }
  return { parts: parts.length, sent };
}
