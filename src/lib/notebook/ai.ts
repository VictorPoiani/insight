/**
 * Chamada de IA do Notebook (só no servidor).
 * Usa o Gemini (GEMINI_API_KEY; modelo em GEMINI_MODEL, padrão Flash-Lite) e,
 * se ele falhar ou não estiver configurado, a OpenAI (OPENAI_API_KEY).
 */
import { createAdminClient } from '@/lib/supabase/admin';

export const aiConfigured = () => !!(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);

async function callGemini(system: string, user: string, temperature: number, maxTokens: number): Promise<string> {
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
        generationConfig: { responseMimeType: 'application/json', temperature, maxOutputTokens: maxTokens },
      }),
      signal: AbortSignal.timeout(50_000),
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

async function callOpenAI(system: string, user: string, temperature: number, maxTokens: number): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENAI_NOTEBOOK_MODEL || 'gpt-4.1-mini',
      response_format: { type: 'json_object' },
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(50_000),
  });
  if (!res.ok) throw new Error(`openai ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  return j?.choices?.[0]?.message?.content || '';
}

/** Pede JSON à IA e devolve o objeto (lança erro se não vier JSON). */
export async function aiJson(system: string, user: string, o: { temperature?: number; maxTokens?: number } = {}): Promise<unknown> {
  const t = o.temperature ?? 0.9;
  const max = o.maxTokens ?? 2048;
  let text = '';
  try {
    text = process.env.GEMINI_API_KEY ? await callGemini(system, user, t, max) : await callOpenAI(system, user, t, max);
  } catch (err) {
    console.error('[notebook/ai] provedor principal', err);
    if (process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY) text = await callOpenAI(system, user, t, max);
    else throw err;
  }
  return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
}

/** Limite diário por pessoa (janela de 24 h). Devolve false se estourou. */
export async function aiQuota(bucket: string, userId: string, limit: number): Promise<boolean> {
  const { data: ok } = await createAdminClient().rpc('api_rate_hit', { p_bucket: `${bucket}:${userId}`, p_limit: limit, p_window_seconds: 86400 });
  return ok !== false;
}
