'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BellPlus, BellRing, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { notify } from '@/lib/ui/feedback';
import { useMe } from './useMe';

/** Seguir a obra: aviso no sino a cada parte nova. */
export function FollowButton({ workId, ownerId, initialCount }: { workId: string; ownerId: string; initialCount: number }) {
  const me = useMe();
  const [on, setOn] = useState<boolean | null>(null);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me.ready || !me.id) return;
    void createClient()
      .from('notebook_work_follows')
      .select('work_id')
      .eq('work_id', workId)
      .eq('profile_id', me.id)
      .maybeSingle()
      .then(({ data }) => setOn(!!data));
  }, [me, workId]);

  if (!me.ready) return <span className="wk-btn is-ghost" aria-hidden><Loader2 className="w-4 h-4 animate-spin" /></span>;
  if (me.id === ownerId) return <span className="wk-follow-count">{count} {count === 1 ? 'pessoa segue' : 'pessoas seguem'}</span>;
  if (!me.id)
    return (
      <Link href={`/login?next=${encodeURIComponent(`/obra/${workId}`)}`} className="wk-btn">
        <BellPlus className="w-4 h-4" /> Seguir obra
      </Link>
    );

  const toggle = async () => {
    setBusy(true);
    const supabase = createClient();
    const res = on
      ? await supabase.from('notebook_work_follows').delete().eq('work_id', workId).eq('profile_id', me.id!)
      : await supabase.from('notebook_work_follows').insert({ work_id: workId, profile_id: me.id });
    setBusy(false);
    if (res.error) return notify('Não foi possível agora.');
    setCount((c) => Math.max(0, c + (on ? -1 : 1)));
    setOn(!on);
    if (!on) notify('Você vai ser avisado a cada parte nova.');
  };

  return (
    <button type="button" className={`wk-btn ${on ? 'is-on' : ''}`} disabled={busy || on === null} onClick={() => void toggle()} aria-pressed={!!on}>
      {on ? <BellRing className="w-4 h-4" /> : <BellPlus className="w-4 h-4" />} {on ? 'Seguindo' : 'Seguir obra'}
      {count > 0 && <span className="wk-btn-count">{count}</span>}
    </button>
  );
}
