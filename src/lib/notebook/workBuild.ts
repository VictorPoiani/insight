/**
 * Monta uma parte de obra (servidor). Mesmo leitor da publicação avulsa, com
 * dois ajustes para o formato padrão de obra:
 *  - o cabeçalho de propriedades (--- … ---) do autor não vai para o leitor;
 *  - poemas mantêm a quebra de cada verso e perdem as notas do autor.
 */
import { buildPublication, type PublicationInput, type PublicationOutput } from './publication';
import { htmlToText, countWords } from './markdown';

const stripFrontmatter = (md: string) => md.replace(/^﻿?---\n[\s\S]*?\n---\n?/, '');

/** tira os destaques de nota do autor (> [!nota] …) */
const stripNoteCallouts = (md: string) => {
  const out: string[] = [];
  let skipping = false;
  for (const line of md.split('\n')) {
    if (/^\s*>\s*\[!\s*nota\s*\]/i.test(line)) {
      skipping = true;
      continue;
    }
    if (skipping && /^\s*>/.test(line)) continue;
    skipping = false;
    out.push(line);
  }
  return out.join('\n');
};

const NBSP = '\u00a0';

/**
 * Recuo e espaços do verso como o autor escreveu: o Markdown apagaria o recuo
 * (ou faria dele um bloco de código, com 4 espaços) e juntaria espaços repetidos.
 * Viram espaço não separável, que o HTML mantém sem precisar de pre-wrap.
 */
const keepVerseSpacing = (l: string) =>
  l
    .replace(/^[ \t]+/, (m) => NBSP.repeat(m.replace(/\t/g, '    ').length))
    .replace(/(\S) {2,}(?=\S)/g, (_m, c: string) => c + NBSP.repeat(_m.length - 2) + ' ');

/** cada verso numa linha: força a quebra de linha do Markdown */
export const hardBreaks = (md: string) =>
  md
    .split('\n')
    .map((raw) => {
      const l = raw.replace(/\s+$/, '');
      if (!l.trim() || /^\s*(#|>|[-*] |\d+\. |```)/.test(l)) return raw;
      return `${keepVerseSpacing(l)}  `;
    })
    .join('\n');

export function buildPart(item: PublicationInput['item'], entries: PublicationInput['entries']): PublicationOutput & { words: number } {
  let content = item.content || '';
  if (item.template !== 'chapter' && item.template !== 'article') {
    content = stripFrontmatter(content);
    if (item.template === 'poem') content = hardBreaks(stripNoteCallouts(content).trim());
  }
  const out = buildPublication({ item: { ...item, content }, entries });
  // o título vai no cabeçalho da parte; um # repetido no começo do texto sai
  let html = out.html.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>/, (m) => (htmlToText(m).trim().toLowerCase() === item.title.trim().toLowerCase() ? '' : m));
  if (item.template === 'poem') html = `<div class="pub-poem">${html}</div>`;
  return { ...out, html, words: countWords(htmlToText(html)) };
}
