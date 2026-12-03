'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

let cached: Promise<string | null> | null = null;

/** id do perfil de quem está lendo (null = visitante sem conta) */
export function useMe() {
  const [me, setMe] = useState<{ id: string | null; ready: boolean }>({ id: null, ready: false });
  useEffect(() => {
    if (!cached) {
      const supabase = createClient();
      cached = supabase.auth
        .getSession()
        .then(async ({ data }) => {
          if (!data.session) return null;
          const { data: pid } = await supabase.rpc('current_profile_id');
          return (pid as string) || null;
        })
        .catch(() => null);
    }
    let live = true;
    void cached.then((id) => live && setMe({ id, ready: true }));
    return () => {
      live = false;
    };
  }, []);
  return me;
}
