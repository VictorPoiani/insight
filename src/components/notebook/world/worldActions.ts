import type { NotebookItem } from '@/lib/notebook/types';
import type { CodexCategory, CodexValue } from '@/lib/notebook/codex';
import type { NotebookEntry } from '@/lib/notebook/entries';
import { articleTemplate, templateMarkdown, type ArticleTemplate } from '@/lib/notebook/articleTemplates';
import type { GenResult } from '@/lib/notebook/worldgen';
import { worldSheet } from '@/lib/notebook/worldSheet';
import type { WorldTools } from './WorldContext';

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

const PLURAL: Record<string, string> = {
  personagem: 'Personagens',
  divindade: 'Divindades',
  especie: 'Espécies',
  etnia: 'Culturas',
  criatura: 'Criaturas',
  cargo: 'Títulos e cargos',
  profissao: 'Profissões',
  assentamento: 'Assentamentos',
  local: 'Regiões',
  formacao: 'Formações naturais',
  construcao: 'Construções',
  plano: 'Planos',
  organizacao: 'Organizações',
  religiao: 'Religiões',
  idioma: 'Idiomas',
  tradicao: 'Tradições',
  lei: 'Leis e tratados',
  documento: 'Documentos',
  item: 'Itens',
  material: 'Materiais',
  veiculo: 'Veículos',
  tecnologia: 'Tecnologias',
  magia: 'Sistemas de magia',
  condicao: 'Condições',
  evento: 'Eventos',
  conflito: 'Conflitos',
  mito: 'Mitos e lendas',
};

/**
 * Categoria do Codex para um modelo: a categoria do modelo (criada se faltar)
 * ou uma subcategoria com os campos do modelo dentro dela.
 */
export async function categoryForTemplate(w: WorldTools, projectId: string, t: ArticleTemplate): Promise<string | null> {
  const cats = w.codex.ofProject(projectId);
  const root = cats.find((c) => !c.parent_id && norm(c.name) === norm(t.category));
  const keys = t.fields.map((f) => f.key);
  const covers = (c: CodexCategory) => keys.every((k) => c.fields.some((f) => f.key === k));
  if (!root) {
    const made = await w.codex.create({ project_id: projectId, name: t.category, glyph: t.glyph, kind: t.kind, fields: t.fields });
    return made?.id ?? null;
  }
  if (covers(root)) return root.id;
  const plural = PLURAL[t.id] || t.name;
  const child = cats.find((c) => c.parent_id === root.id && (norm(c.name) === norm(plural) || (c.fields.length && covers(c))));
  if (child) return child.id;
  const made = await w.codex.create({ project_id: projectId, parent_id: root.id, name: plural, glyph: t.glyph, kind: t.kind, fields: t.fields });
  return made?.id ?? root.id;
}

/** Cria um verbete a partir de um modelo (com seções e categoria). */
export async function newFromTemplate(
  w: WorldTools,
  projectId: string,
  templateId: string | null,
  o: { title?: string; summary?: string; infobox?: Record<string, CodexValue>; extra?: string; body?: string; categoryId?: string | null } = {}
): Promise<NotebookItem | null> {
  const t = articleTemplate(templateId);
  const categoryId = o.categoryId !== undefined ? o.categoryId : t ? await categoryForTemplate(w, projectId, t) : null;
  const content = o.body ?? `${t ? templateMarkdown(t) : ''}${o.extra ? `${t ? '\n' : ''}${o.extra}` : ''}`;
  return w.newVerbete(projectId, categoryId, o.title || (t ? `${t.name} sem nome` : 'Novo verbete'), {
    template: t?.id,
    kind: t?.kind,
    summary: o.summary,
    infobox: o.infobox,
    content: content || undefined,
  });
}

/** Procura um verbete do projeto pelo nome. */
export function findEntry(entries: NotebookEntry[], name: string) {
  const n = norm(name);
  return entries.find((e) => norm(e.title) === n || e.aliases.some((a) => norm(a) === n)) || null;
}

/**
 * Guarda um resultado do gerador como verbete: os campos que existem no
 * modelo vão para a Infobox (ligando a verbetes que já existem quando o nome
 * bate); o resto vira uma lista no texto.
 */
/** Campo do gerador → seção do texto do modelo. */
const SECTION_OF: Record<string, string> = {
  'ao chegar': 'Primeiras impressões',
  marco: 'Bairros e marcos',
  problema: 'Problemas atuais',
  boato: 'Boatos',
  governo: 'Governo',
  economia: 'Economia',
  personalidade: 'Personalidade',
  quer: 'Personalidade',
  trejeito: 'Personalidade',
  segredo: 'Segredos',
  aparencia: 'Aparência',
  objetivo: 'Objetivos',
  lider: 'Estrutura',
  paisagem: 'Geografia',
};

export async function saveGenerated(w: WorldTools, project: NotebookItem, r: GenResult, entries: NotebookEntry[]) {
  const t = articleTemplate(r.template);
  const infobox: Record<string, CodexValue> = {};
  const bySection = new Map<string, string[]>();
  const rest: string[] = [];
  const toText = (label: string, value: string) => {
    const sec = t?.sections.find((x) => norm(x) === norm(SECTION_OF[norm(label)] || label));
    const sentence = value.charAt(0).toUpperCase() + value.slice(1) + (/[.!?…]$/.test(value) ? '' : '.');
    const line = value.includes('\n') ? value : SECTION_OF[norm(label)] === 'Personalidade' && norm(label) !== 'personalidade' ? `**${label}:** ${value}` : sentence;
    if (sec) bySection.set(sec, [...(bySection.get(sec) || []), line]);
    else rest.push(value.includes('\n') ? `**${label}**\n\n${value}` : `- **${label}:** ${value}`);
  };
  // idade + ano atual do mundo = ano de nascimento (para a crônica calcular idades)
  const now = worldSheet(project.data).currentYear;
  const age = Number(r.fields.find((f) => norm(f.label) === 'idade')?.value);
  const birthField = t?.fields.find((x) => x.key === 'nascimento');
  if (birthField && now != null && Number.isFinite(age)) infobox[birthField.key] = { text: String(now - age) };
  for (const f of r.fields) {
    if (birthField && now != null && norm(f.label) === 'idade' && Number.isFinite(age)) continue;
    const field = t?.fields.find((x) => norm(x.label) === norm(f.label));
    if (field && (field.type === 'entry' || field.type === 'entries')) {
      const names = f.value.split(/[,;]\s*/).filter(Boolean);
      const refs = names.map((nm) => findEntry(entries, nm)).filter((e): e is NotebookEntry => !!e);
      if (refs.length) infobox[field.key] = { refs: refs.slice(0, field.type === 'entry' ? 1 : 12).map((e) => ({ entryId: e.id })) };
      if (refs.length < names.length) toText(f.label, f.value);
    } else if (field) {
      const value = field.options?.length ? field.options.find((op) => norm(op) === norm(f.value)) || f.value : f.value;
      infobox[field.key] = { text: field.type === 'number' ? value.replace(/[^\d.,-]/g, '') || value : value };
    } else toText(f.label, f.value);
  }
  const kids = r.children?.length ? `## ${r.kind === 'lugar' ? 'Moradores' : 'Também neste resultado'}\n\n${r.children.map((c) => `- **${c.title}**${c.summary ? `: ${c.summary}` : ''}`).join('\n')}\n\n` : '';
  // texto: as seções do modelo, já com o que o gerador trouxe
  const body = t
    ? t.sections.map((sec) => `## ${sec}\n\n${(bySection.get(sec) || []).join('\n\n')}${bySection.has(sec) ? '\n\n' : ''}`).join('')
    : '';
  const content = `${body}${kids}${rest.length ? `## Notas do gerador\n\n${rest.join('\n')}\n` : ''}`;
  return newFromTemplate(w, project.id, t?.id ?? null, { title: r.title, summary: r.summary, infobox, body: content });
}
