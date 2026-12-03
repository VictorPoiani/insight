/**
 * Gerador de mundo com IA (Notebook · Mundo).
 *
 *   POST { kind, style, flavor, prompt?, world: { name, premise, genre, tone, people, places, factions } }
 *   → GenResult (mesmo formato dos geradores procedurais)
 *
 * Usa o Gemini (GEMINI_API_KEY; modelo em GEMINI_MODEL, padrão Flash-Lite). Sem essa chave,
 * usa a OpenAI (OPENAI_API_KEY). Só para quem tem o Notebook, com limite
 * diário por pessoa.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { GenKind, GenResult } from '@/lib/notebook/worldgen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAILY_LIMIT = 25;
const KINDS: GenKind[] = ['nome', 'npc', 'lugar', 'mundo', 'gancho'];

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const list = (v: unknown, n: number) => (Array.isArray(v) ? v.map((x) => str(x, 80)).filter(Boolean).slice(0, n) : []);

const SHAPES: Record<GenKind, string> = {
  nome: '{"title":"Nomes","summary":"","fields":[{"label":"Pessoas","value":"6 nomes separados por vírgula"},{"label":"Lugares","value":"4 nomes"},{"label":"Facções","value":"3 nomes"}]}',
  npc: '{"title":"Nome completo","summary":"uma frase","template":"personagem","fields":[{"label":"Espécie","value":""},{"label":"Idade","value":""},{"label":"Ocupação","value":""},{"label":"Origem","value":""},{"label":"Aparência","value":""},{"label":"Personalidade","value":""},{"label":"Quer","value":""},{"label":"Segredo","value":""},{"label":"Trejeito","value":""}]}',
  lugar:
    '{"title":"Nome do lugar","summary":"uma frase","template":"assentamento","fields":[{"label":"Tipo","value":"Aldeia|Vila|Cidade|Metrópole"},{"label":"População","value":"número"},{"label":"Governo","value":""},{"label":"Economia","value":""},{"label":"Marco","value":""},{"label":"Ao chegar","value":""},{"label":"Problema","value":""},{"label":"Boato","value":""}],"children":[{"title":"Nome de morador","summary":"","template":"personagem","fields":[{"label":"Ocupação","value":""},{"label":"Quer","value":""}]}]}',
  mundo:
    '{"title":"Nome do mundo","summary":"premissa em uma frase","fields":[{"label":"Premissa","value":""},{"label":"Tom","value":""},{"label":"Conflito central","value":""},{"label":"Mistério","value":""},{"label":"Ganchos","value":"4 ganchos, um por linha"}],"children":[{"title":"Facção","summary":"o que quer e como","template":"organizacao","fields":[{"label":"Líder","value":""},{"label":"Objetivo","value":""}]},{"title":"Região","summary":"","template":"local","fields":[{"label":"Paisagem","value":""}]}]}',
  gancho: '{"title":"Ganchos de aventura","summary":"","fields":[{"label":"Gancho 1","value":""},{"label":"Gancho 2","value":""},{"label":"Gancho 3","value":""},{"label":"Gancho 4","value":""},{"label":"Gancho 5","value":""}]}',
};

const WHAT: Record<GenKind, string> = {
  nome: 'uma lista de nomes de pessoas, lugares e facções',
  npc: 'um personagem não jogador (NPC) com motivação e segredo',
  lugar: 'um assentamento com 3 moradores notáveis em children',
  mundo: 'um ponto de partida para um mundo: premissa, conflito, 3 facções e 3 regiões em children',
  gancho: '5 ganchos de aventura que usem nomes do mundo quando fizer sentido',
};

function buildPrompt(kind: GenKind, body: Record<string, unknown>) {
  const w = (body.world || {}) as Record<string, unknown>;
  const ctx = [
    str(w.name, 120) && `Mundo: ${str(w.name, 120)}`,
    str(w.genre, 80) && `Gênero: ${str(w.genre, 80)}`,
    str(w.tone, 120) && `Tom: ${str(w.tone, 120)}`,
    str(w.premise, 800) && `Premissa: ${str(w.premise, 800)}`,
    list(w.people, 25).length && `Personagens que já existem: ${list(w.people, 25).join(', ')}`,
    list(w.places, 25).length && `Lugares que já existem: ${list(w.places, 25).join(', ')}`,
    list(w.factions, 15).length && `Facções que já existem: ${list(w.factions, 15).join(', ')}`,
    str(body.style, 20) && `Estilo de nomes: ${str(body.style, 20)}`,
  ]
    .filter(Boolean)
    .join('\n');
  const extra = str(body.prompt, 400);
  return {
    system:
      'Você ajuda escritores e mestres de RPG a criar mundos originais. Escreva em português do Brasil, com detalhes concretos e surpreendentes, sem clichês. Não copie personagens, lugares ou nomes de obras existentes. Responda só com JSON válido.',
    user: `Crie ${WHAT[kind]}.\n${ctx ? `\nContexto do mundo:\n${ctx}\n` : ''}${extra ? `\nPedido do autor: ${extra}\n` : ''}\nResponda exatamente neste formato JSON (mesmas chaves, valores preenchidos):\n${SHAPES[kind]}`,
  };
}

async function callGemini(system: string, user: string): Promise<string> {
  // apelido que acompanha a versão atual do Flash-Lite; a versão fixa é a reserva
  const models = Array.from(new Set([process.env.GEMINI_MODEL || 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite']));
  let last = '';
  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY as string },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 1.05, maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(40_000),
    });
    if (res.ok) {
      const j = await res.json();
      return (j?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('');
    }
    last = `gemini ${model} ${res.status}: ${(await res.text()).slice(0, 300)}`;
    if (res.status !== 404) break;
  }
  throw new Error(last);
}

async function callOpenAI(system: string, user: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENAI_NOTEBOOK_MODEL || 'gpt-4.1-mini',
      response_format: { type: 'json_object' },
      temperature: 1,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(40_000),
  });
  if (!res.ok) throw new Error(`openai ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  return j?.choices?.[0]?.message?.content || '';
}

const TEMPLATES = new Set(['personagem', 'assentamento', 'organizacao', 'local']);

/** Só o que o app espera, com tamanhos limitados (a resposta é texto de terceiros). */
function clean(raw: unknown, kind: GenKind, depth = 0): GenResult | null {
  const o = (raw || {}) as Record<string, unknown>;
  const title = str(o.title, 120);
  if (!title) return null;
  const fields = (Array.isArray(o.fields) ? o.fields : [])
    .map((f) => ({ label: str((f as Record<string, unknown>)?.label, 40), value: typeof (f as Record<string, unknown>)?.value === 'string' ? String((f as Record<string, unknown>).value).trim().slice(0, 800) : '' }))
    .filter((f) => f.label && f.value)
    .slice(0, 14);
  const template = str(o.template, 30);
  const children =
    depth === 0 && Array.isArray(o.children)
      ? o.children
          .map((c) => clean(c, kind, 1))
          .filter((c): c is GenResult => !!c)
          .slice(0, 8)
      : undefined;
  return {
    id: Math.random().toString(36).slice(2, 10),
    kind,
    title,
    summary: str(o.summary, 300),
    ...(TEMPLATES.has(template) ? { template } : {}),
    fields,
    ...(children?.length ? { children } : {}),
    seed: 'ia',
    ai: true,
  };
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
    if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) return NextResponse.json({ error: 'A geração com IA não está configurada.' }, { status: 503 });

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const kind = KINDS.includes(body.kind as GenKind) ? (body.kind as GenKind) : null;
    if (!kind) return NextResponse.json({ error: 'Gerador desconhecido.' }, { status: 400 });

    // limite diário por pessoa (janela do dia em UTC)
    const { data: ok } = await createAdminClient().rpc('api_rate_hit', { p_bucket: `nbgen:${user.id}`, p_limit: DAILY_LIMIT, p_window_seconds: 86400 });
    if (ok === false) return NextResponse.json({ error: `Você usou as ${DAILY_LIMIT} gerações com IA de hoje. Os geradores sem IA continuam livres.` }, { status: 429 });

    const { system, user: prompt } = buildPrompt(kind, body);
    let text = '';
    try {
      text = process.env.GEMINI_API_KEY ? await callGemini(system, prompt) : await callOpenAI(system, prompt);
    } catch (err) {
      console.error('[notebook/generate] provedor principal', err);
      if (process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY) text = await callOpenAI(system, prompt);
      else throw err;
    }
    const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    const result = clean(json, kind);
    if (!result) return NextResponse.json({ error: 'A IA devolveu um resultado vazio. Tente de novo.' }, { status: 502 });
    return NextResponse.json(result);
  } catch (err) {
    console.error('[notebook/generate]', err);
    return NextResponse.json({ error: 'Não foi possível gerar agora. Tente de novo em instantes.' }, { status: 502 });
  }
}
