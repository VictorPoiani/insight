import type { Metadata } from 'next';
import { Literata } from 'next/font/google';

export const metadata: Metadata = { title: 'Leituras · Insight*' };

const literata = Literata({ subsets: ['latin'], variable: '--font-literata', display: 'swap', style: ['normal', 'italic'] });

export default function LeiturasLayout({ children }: { children: React.ReactNode }) {
  return <div className={literata.variable}>{children}</div>;
}
