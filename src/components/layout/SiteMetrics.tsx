'use client';

import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

/**
 * Métricas da Vercel montadas só depois da hidratação.
 * Os dois leem a URL (useSearchParams) e, renderizados no servidor, deixam
 * blocos "monta no navegador" no começo do <body>; se a hidratação começa cedo
 * (código já em cache), o React se perde nesses blocos e refaz a página inteira
 * (erro #418). Como eles só injetam um script, montar depois não muda nada.
 */
export function SiteMetrics() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  if (!on) return null;
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
