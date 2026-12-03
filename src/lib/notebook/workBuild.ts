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

/** cada verso numa linha: força a quebra de linha do Markdown */
const hardBreaks = (md: string) =>
  md
    .split('\n')
    .map((l) => (l.trim() && !/^\s*(#|>|[-*] |\d+\. |```)/.test(l) && !/ {2}$/.test(l) ? `${l}  ` : l))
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
