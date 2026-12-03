/**
 * IA de escrita do Notebook.
 *
 *   POST { action: 'rewrite', mode, text, before?, after?, instruction? }
 *     → { text }               proposta para o trecho (o app só troca se o autor aceitar)
 *
 *   POST { action: 'continuity', text, entryIds, currentYear? }
 *     → { issues: [{ quote, problem, fact, entryId, severity }], checked }
 *       compara o texto com o que está no Codex (Infobox, resumo, ficha)
 *
 * Só para quem tem o Notebook, com limite diário por pessoa.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { aiConfigured, aiJson, aiQuota } from '@/lib/notebook/ai';
import { codexData, valueText, type CodexField } from '@/lib/notebook/codex';
import { htmlToText } from '@/lib/notebook/markdown';
import { mdToText } from '@/lib/notebook/diff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 90;

const DAILY_LIMIT = 40;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const REWRITE_MODES: Record<string, string> = {
  tenso: 'Deixe o trecho mais tenso: frases mais curtas, mais urgência, ameaça implícita. Não acrescente acontecimentos.',
  curto: 'Enxugue o trecho: corte redundâncias e palavras vazias, mantendo todas as informações e a voz do autor. Fique com uns 60% do tamanho.',
  descritivo: 'Deixe o trecho mais sensorial: imagens concretas (som, cheiro, textura, luz), sem adjetivos genéricos nem clichês. Não mude o que acontece.',
  claro: 'Deixe o trecho mais claro e fluido: ordem das frases, pontuação, repetições e ambiguidades. Mude o mínimo possível.',
  dialogo: 'Transforme o trecho em cena com diálogo, mostrando em vez de contar, mantendo os mesmos personagens e acontecimentos.',
  pov1: 'Reescreva em primeira pessoa, do ponto de vista do personagem principal do trecho.',
  pov3: 'Reescreva em terceira pessoa, mantendo a proximidade com o personagem principal do trecho.',
  formal: 'Reescreva num registro mais formal e literário, sem ficar rebuscado.',
  coloquial: 'Reescreva num registro mais coloquial e natural, como fala do Brasil de hoje, sem gírias datadas.',
};

async function rewrite(body: Record<string, unknown>) {
  const text = str(body.text, 6000);
  if (text.length < 3) return NextResponse.json({ error: 'Selecione um trecho maior.' }, { status: 400 });
  const mode = REWRITE_MODES[str(body.mode, 20)] ? str(body.mode, 20) : '';
  const instruction = str(body.instruction, 300);
  if (!mode && !instruction) return NextResponse.json({ error: 'Diga como reescrever.' }, { status: 400 });
  const before = str(body.before, 800);
  const after = str(body.after, 400);
  const system =
    'Você é um editor literário que trabalha com escritores brasileiros. Reescreva só o trecho pedido, em português do Brasil, preservando nomes, fatos, tempo verbal (a menos que o pedido mude isso) e a voz do autor. Não explique nada, não comente, não acrescente títulos. Separe parágrafos com uma linha em branco. Responda só com JSON válido no formato {"texto":"..."}.';
  const user = [
    `Pedido: ${mode ? REWRITE_MODES[mode] : ''}${instruction ? `${mode ? ' ' : ''}${instruction}` : ''}`,
    before && `Texto logo antes (só para contexto, não reescreva):\n"""${before}"""`,
    `Trecho a reescrever:\n"""${text}"""`,
    after && `Texto logo depois (só para contexto, não reescreva):\n"""${after}"""`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const json = (await aiJson(system, user, { temperature: 0.85, maxTokens: 4096 })) as { texto?: unknown; text?: unknown };
  const out = (typeof json?.texto === 'string' ? json.texto : typeof json?.text === 'string' ? json.text : '').replace(/\r/g, '').trim().slice(0, 12000);
  if (!out) return NextResponse.json({ error: 'A IA devolveu um texto vazio. Tente de novo.' }, { status: 502 });
  return NextResponse.json({ text: out });
}

type Supa = Awaited<ReturnType<typeof createServerSupabase>>;

/** O que o Codex sabe sobre cada verbete citado (lido com a permissão de quem pede). */
async function worldFacts(supabase: Supa, ids: string[]) {
  const { data: entries } = await supabase.from('notebook_entries').select('id, title, aliases, summary, target_id, codex_category_id').in('id', ids);
  const list = (entries || []) as { id: string; title: string; aliases: string[] | null; summary: string | null; target_id: string | null; codex_category_id: string | null }[];
  const targets = list.map((e) => e.target_id).filter((x): x is string => !!x);
  const catIds = Array.from(new Set(list.map((e) => e.codex_category_id).filter((x): x is string => !!x)));
  const [{ data: notes }, { data: cats }] = await Promise.all([
    targets.length ? supabase.from('notebook_items').select('id, template, content, data').in('id', targets) : Promise.resolve({ data: [] }),
    catIds.length ? supabase.from('notebook_codex_categories').select('id, fields').in('id', catIds) : Promise.resolve({ data: [] }),
  ]);
  const noteBy = new Map(((notes || []) as { id: string; template: string; content: string | null; data: unknown }[]).map((n) => [n.id, n]));
  const fieldsBy = new Map(((cats || []) as { id: string; fields: CodexField[] | null }[]).map((c) => [c.id, c.fields || []]));

  // nomes dos verbetes citados dentro das Infoboxes
  const refIds = new Set<string>();
  for (const n of noteBy.values()) for (const v of Object.values(codexData(n.data)?.infobox || {})) v?.refs?.forEach((r) => refIds.add(r.entryId));
  const titles = new Map(list.map((e) => [e.id, e.title]));
  const missing = Array.from(refIds).filter((id) => !titles.has(id));
  if (missing.length) {
    const { data } = await supabase.from('notebook_entries').select('id, title').in('id', missing.slice(0, 300));
    for (const r of (data || []) as { id: string; title: string }[]) titles.set(r.id, r.title);
  }

  return list.map((e) => {
    const note = e.target_id ? noteBy.get(e.target_id) : undefined;
    const cx = note ? codexData(note.data) : null;
    const fields = e.codex_category_id ? fieldsBy.get(e.codex_category_id) || [] : [];
    const infobox = cx
      ? Object.entries(cx.infobox)
          .map(([k, v]) => {
            const label = fields.find((f) => f.key === k)?.label || k;
            const t = valueText(v, (id) => titles.get(id) || null);
            return t ? `${label}: ${t.slice(0, 300)}` : '';
          })
          .filter(Boolean)
      : [];
    const body = note?.content ? mdToText(note.content).replace(/\n{2,}/g, '\n').slice(0, 1800) : '';
    return {
      id: e.id,
      text: [
        `### ${e.title} [id ${e.id}]${e.aliases?.length ? ` (também chamado: ${e.aliases.slice(0, 5).join(', ')})` : ''}`,
        e.summary && `Resumo: ${e.summary.slice(0, 400)}`,
        infobox.length && `Ficha:\n${infobox.join('\n')}`,
        body && `Anotações:\n${body}`,
      ]
        .filter(Boolean)
        .join('\n'),
    };
  });
}

async function continuity(supabase: Supa, body: Record<string, unknown>) {
  const raw = str(body.text, 60000);
  const text = (body.html ? htmlToText(raw) : mdToText(raw)).trim();
  if (text.length < 80) return NextResponse.json({ error: 'O texto ainda é curto demais para checar.' }, { status: 400 });
  const ids = (Array.isArray(body.entryIds) ? body.entryIds : []).filter((x): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 40);
  if (!ids.length) return NextResponse.json({ error: 'Nenhum verbete do Codex aparece neste texto.' }, { status: 400 });
  const facts = await worldFacts(supabase, ids);
  if (!facts.length) return NextResponse.json({ issues: [], checked: 0 });
  const year = Number(body.currentYear);
  const system =
    'Você revisa continuidade de ficção. Compare o TEXTO com a BÍBLIA DO MUNDO (fichas do Codex do autor) e aponte só contradições concretas: idade, datas, aparência, parentesco, cargo, lugar, quem está vivo ou morto, regras de magia ou tecnologia, nomes trocados. Não aponte estilo, gramática, opiniões nem coisas que a bíblia não diz. Se a ficha estiver vaga, não invente. Se não houver contradição, devolva lista vazia. Escreva em português do Brasil. Responda só com JSON válido.';
  const user = [
    Number.isFinite(year) && `Ano atual do mundo (quando o texto se passa, salvo indicação): ${year}.`,
    `BÍBLIA DO MUNDO:\n${facts.map((f) => f.text).join('\n\n').slice(0, 40000)}`,
    `TEXTO:\n"""${text.slice(0, 50000)}"""`,
    'Formato: {"problemas":[{"trecho":"cópia exata e curta (até 120 caracteres) do texto onde está o erro","problema":"o que está errado, numa frase","ficha":"o que a ficha diz","verbete":"id do verbete","gravidade":"alta|media|baixa"}]}. No máximo 12 problemas, os mais graves primeiro.',
  ]
    .filter(Boolean)
    .join('\n\n');
  const json = (await aiJson(system, user, { temperature: 0.2, maxTokens: 3072 })) as { problemas?: unknown };
  const known = new Set(facts.map((f) => f.id));
  const issues = (Array.isArray(json?.problemas) ? json.problemas : [])
    .map((p) => {
      const o = (p || {}) as Record<string, unknown>;
      const sev = str(o.gravidade, 10);
      const entryId = str(o.verbete, 40);
      return {
        quote: str(o.trecho, 200),
        problem: str(o.problema, 400),
        fact: str(o.ficha, 400),
        entryId: known.has(entryId) ? entryId : null,
        severity: sev === 'alta' || sev === 'baixa' ? sev : 'media',
      };
    })
    .filter((i) => i.problem)
    .slice(0, 12);
  return NextResponse.json({ issues, checked: facts.length });
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Entre na sua conta.' }, { status: 401 });
    const { data: allowed } = await supabase.rpc('notebook_has_access');
    if (!allowed) return NextResponse.json({ error: 'Sem acesso ao Notebook.' }, { status: 403 });
    if (!aiConfigured()) return NextResponse.json({ error: 'A IA de escrita não está configurada.' }, { status: 503 });

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action;
    if (action !== 'rewrite' && action !== 'continuity') return NextResponse.json({ error: 'Pedido desconhecido.' }, { status: 400 });
    if (!(await aiQuota('nbwrite', user.id, DAILY_LIMIT)))
      return NextResponse.json({ error: `Você usou os ${DAILY_LIMIT} pedidos de IA de escrita de hoje. Amanhã tem mais.` }, { status: 429 });

    return action === 'rewrite' ? await rewrite(body) : await continuity(supabase, body);
  } catch (err) {
    console.error('[notebook/write]', err);
    return NextResponse.json({ error: 'Não foi possível falar com a IA agora. Tente de novo em instantes.' }, { status: 502 });
  }
}
