import DOMPurify from 'isomorphic-dompurify';

/**
 * Sanitizador único para HTML vindo de usuários (blocos de Insights, tópicos,
 * atualizações). Antes havia um filtro por regex que deixava passar, por
 * exemplo, `<img src="x"/onerror="...">` e `href="jav&#x61;script:..."`.
 *
 * DOMPurify interpreta o HTML como o navegador faz e mantém só o que está na
 * lista branca abaixo (o que o editor de blocos produz).
 */
const ALLOWED_TAGS = [
  'p', 'br', 'div', 'span', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'mark',
  'sub', 'sup', 'small', 'code', 'pre', 'kbd', 'blockquote', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'a', 'font', 'hr',
];
const ALLOWED_ATTR = ['href', 'title', 'style', 'class', 'color', 'target', 'rel', 'data-mention'];
const SAFE_URL = /^(?:https?:|mailto:|\/(?!\/)|#)/i;

/**
 * Classes e estilos que o editor realmente produz. Cor de texto (`color`) não
 * entra: o editor não tem essa ferramenta (só destaque de fundo), e toda cor de
 * texto gravada veio de colagem, com a cor do tema de onde foi copiada (o branco
 * do tema escuro sumia no tema claro). O resto sai: HTML colado de
 * outro site (ou do próprio Insight) trazia classes de layout do Tailwind, como
 * `grid grid-cols-12` (texto espremido numa coluna) ou `fixed inset-0 z-50`
 * (um post podia cobrir a tela inteira).
 */
const ALLOWED_CLASSES = new Set(['mention-link']);
const ALLOWED_STYLE: Record<string, RegExp> = {
  'background-color': /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|[a-z]{3,20})$/i,
  'font-weight': /^(normal|bold|bolder|lighter|[1-9]00)$/i,
  'font-style': /^(normal|italic|oblique)$/i,
  'text-decoration': /^[a-z\s-]{1,40}$/i,
  'text-decoration-line': /^[a-z\s-]{1,40}$/i,
  'text-align': /^(left|right|center|justify|start|end)$/i,
  'font-size': /^(\d{1,2}(\.\d+)?(px|em|rem|%)|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/i,
};

// destaque em bloco inteiro nunca vem do editor (ele marca trechos, em <span>):
// vem de texto colado, com o fundo do tema de onde foi copiado
const BLOCK_TAGS = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'LI', 'UL', 'OL', 'PRE']);
const COLOR_PROPS = new Set(['background-color']);

function cleanStyle(style: string, keepColor = true): string {
  const out: string[] = [];
  for (const decl of style.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim().toLowerCase();
    if (!keepColor && COLOR_PROPS.has(prop)) continue;
    const value = decl.slice(i + 1).replace(/!important/gi, '').trim();
    const rule = ALLOWED_STYLE[prop];
    if (rule && value.length <= 60 && rule.test(value)) out.push(`${prop}: ${value}`);
  }
  return out.join('; ');
}

let hooked = false;
function ensureHooks() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName === 'A') {
      const href = node.getAttribute('href') || '';
      if (!SAFE_URL.test(href.trim())) node.removeAttribute('href');
      if (node.getAttribute('target') === '_blank' || /^https?:/i.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }
    // CSS inline: só os estilos de texto do editor (lista acima); layout, posição,
    // url() e expressões saem
    const style = node.getAttribute?.('style');
    if (style != null) {
      // "--tw-…" no style = estilo computado copiado de uma página (o editor nunca gera)
      const pasted = /--tw-/i.test(style);
      const clean = cleanStyle(style, !pasted && !BLOCK_TAGS.has(node.nodeName));
      if (clean) node.setAttribute('style', clean);
      else node.removeAttribute('style');
    }
    // classes: só as do próprio editor (menções)
    const cls = node.getAttribute?.('class');
    if (cls != null) {
      const keep = cls.split(/\s+/).filter((c) => ALLOWED_CLASSES.has(c));
      if (keep.length) node.setAttribute('class', keep.join(' '));
      else node.removeAttribute('class');
    }
  });
}

export function sanitizeUserHtml(dirty?: string | null): string {
  if (!dirty) return '';
  ensureHooks();
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: SAFE_URL,
  });
}

/**
 * HTML colado no editor de posts: fica só o texto com negrito, itálico,
 * sublinhado, riscado, código, links e quebras de linha. Some o layout de onde
 * veio (divs, classes, estilos, ícones, botões de outro post).
 */
export function sanitizePastedHtml(dirty?: string | null): string {
  if (!dirty) return '';
  ensureHooks();
  // fim de bloco vira quebra de linha antes de as tags de bloco sumirem
  const flat = dirty
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|pre|tr)>/gi, '$&<br>')
    .replace(/<(hr)\b[^>]*>/gi, '<br>');
  const clean = DOMPurify.sanitize(flat, {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'code', 'a', 'br'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: SAFE_URL,
    KEEP_CONTENT: true,
  });
  // no máximo uma linha em branco seguida; sem quebras no começo e no fim
  return clean
    .replace(/(\s*<br\s*\/?>\s*){3,}/gi, '<br><br>')
    .replace(/^(\s*<br\s*\/?>)+|(<br\s*\/?>\s*)+$/gi, '')
    .trim();
}

/**
 * Transforma "@usuario" em link para o perfil nos trechos de texto de um HTML já
 * sanitizado (ignora o que já está dentro de <a>, <code> e <pre>).
 */
export function linkifyMentionsHtml(html: string): string {
  if (!html || !html.includes('@')) return html;
  let skip = 0;
  return html
    .split(/(<[^>]+>)/g)
    .map((part) => {
      if (part.startsWith('<')) {
        const m = /^<(\/?)(a|code|pre)\b/i.exec(part);
        if (m) skip = Math.max(0, skip + (m[1] ? -1 : 1));
        return part;
      }
      if (skip > 0 || !part.includes('@')) return part;
      return part.replace(
        /(^|[^\w@/.&])@([A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?)/g,
        (_all, pre: string, handle: string) =>
          `${pre}<a href="/u/${handle}" data-mention="${handle}" class="mention-link">@${handle}</a>`
      );
    })
    .join('');
}
