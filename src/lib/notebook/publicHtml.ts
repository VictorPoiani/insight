import DOMPurify from 'isomorphic-dompurify';

/**
 * HTML público de obras e notas publicadas. Limpo ao publicar E de novo ao
 * mostrar: o que está no banco pode ter sido gravado por outro caminho.
 */
const ALLOWED_TAGS = ['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'sub', 'sup', 'small', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'span', 'div', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'section', 'header'];
const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'class', 'data-ref', 'data-kind', 'data-layout', 'data-width', 'colspan', 'rowspan', 'start', 'id', 'loading'];

export function sanitizePublicHtml(html: string): string {
  return DOMPurify.sanitize((html || '').replace(/<svg[\s\S]*?<\/svg>/gi, ''), { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false });
}
