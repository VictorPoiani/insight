/**
 * Marca do Sonnet: um "S" de pena (o traço de quem escreve), a linha do verso
 * e o ponto final de tinta. Anima como escrita: o S se desenha, a linha corre
 * e o ponto cai por último.
 *
 *  - motion="hover": parado; redesenha quando o elemento pai .sn-host recebe o mouse
 *  - motion="draw":  desenha ao aparecer (abertura do Sonnet)
 */
import './sonnet.css';

export function SonnetMark({ className = '', motion = 'hover', title }: { className?: string; motion?: 'hover' | 'draw' | 'none'; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`sn-mark sn-${motion} ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* o S, escrito de cima para baixo como uma pena */}
      <path className="sn-s" pathLength={1} d="M17 5.2c-1.5-1.6-5-2-7 .1-1.7 1.8-.9 4.2 1.6 5.3l1.9.8c2.5 1.1 3.4 3.7 1.6 5.5-1.8 1.8-5.3 1.5-7.1-.3" />
      {/* a linha do verso */}
      <path className="sn-line" pathLength={1} d="M4 21h11" />
      {/* o ponto final de tinta */}
      <circle className="sn-dot" cx="19.2" cy="21" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}
