/**
 * Logo do Sonnet: um S recortado e colado em papel rasgado (teal por cima,
 * rosa por baixo), a mesma linguagem dos 14 S que aparecem no hover do botão.
 *
 *  - SonnetMark: a logo em qualquer tamanho (ícone da barra, abertura).
 */
import { SONNET_LOGO } from './sonnetLogo';
import './sonnet.css';

export function SonnetMark({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`sn-mark ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <g className="sn-back" transform="rotate(9 50 50)">
        <path d={SONNET_LOGO.back} fill="#e8577e" />
      </g>
      <g className="sn-front" transform="rotate(-6 50 50)">
        <path d={SONNET_LOGO.front} fill="#0e5a6b" />
        <path d="M22 70 L78 64" stroke="#0b4553" strokeWidth="1.2" opacity=".6" />
        <path d={SONNET_LOGO.s} fill="#c8312b" transform="translate(2.2 2.2)" />
        <path d={SONNET_LOGO.s} fill="#f6efe1" />
      </g>
    </svg>
  );
}
