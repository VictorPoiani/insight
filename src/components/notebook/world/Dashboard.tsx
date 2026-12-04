'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { NotebookItem } from '@/lib/notebook/types';
import { codexData, isEmptyValue, type CodexCategory, type CodexData } from '@/lib/notebook/codex';
import type { NotebookEntry } from '@/lib/notebook/entries';
import { GENRES, MAGIC_LEVELS, TECH_LEVELS, worldSheet, type WorldSheet } from '@/lib/notebook/worldSheet';
import { NAME_STYLES } from '@/lib/notebook/worldgen';
import { useWorld, type WorldTools } from './WorldContext';
import { newFromTemplate } from './worldActions';

/** Grava uma chave em project.data sem apagar as outras (carrega o projeto inteiro antes). */
export async function patchProject(w: WorldTools, projectId: string, key: string, value: unknown, debounce = 600) {
  const full = await w.api.loadFull(projectId);
  if (!full) return;
  w.api.update(projectId, { data: { ...(full.data || {}), [key]: value } }, { debounce });
}

/** Lê o projeto inteiro (com data) e acompanha as mudanças. */
export function useFullProject(project: NotebookItem) {
  const w = useWorld();
  const live = w.api.items[project.id] || project;
  useEffect(() => {
    if (!live._full) void w.api.loadFull(project.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, live._full]);
  return live;
}

// ============================================================================
// Ficha do mundo
// ============================================================================

export function WorldSheetPanel({ project }: { project: NotebookItem }) {
  const w = useWorld();
  const live = useFullProject(project);
  const saved = worldSheet(live.data);
  const [sheet, setSheet] = useState<WorldSheet>(saved);
  const savedKey = JSON.stringify(saved);
  useEffect(() => setSheet(worldSheet(live.data)), [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof WorldSheet>(k: K, v: WorldSheet[K]) => {
    const next = { ...sheet, [k]: v };
    if (k === 'genre' || k === 'tech') next.flavor = /ficção|space/i.test(next.genre) || next.tech === 'futurista' ? 'futuro' : 'fantasia';
    setSheet(next);
    void patchProject(w, project.id, 'worldSheet', next);
  };

  return (
    <section aria-label="Ficha do mundo">
      <h3 className="nb-wb-h">Ficha do mundo</h3>
      <dl className="nb-sheet">
        <div>
          <dt>Gênero</dt>
          <dd>
            <input list="nb-genres" value={sheet.genre} onChange={(e) => set('genre', e.target.value.slice(0, 60))} placeholder="Alta fantasia, ficção científica…" />
            <datalist id="nb-genres">
              {GENRES.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </dd>
        </div>
        <div>
          <dt>Tom</dt>
          <dd>
            <input value={sheet.tone} onChange={(e) => set('tone', e.target.value.slice(0, 120))} placeholder="Melancólico, heroico, cínico…" />
          </dd>
        </div>
        <div>
          <dt>Temas</dt>
          <dd>
            <input value={sheet.themes} onChange={(e) => set('themes', e.target.value.slice(0, 160))} placeholder="Herança, fé, o preço do poder" />
          </dd>
        </div>
        <div>
          <dt>Agora</dt>
          <dd className="flex gap-2">
            <input
              type="number"
              value={sheet.currentYear ?? ''}
              onChange={(e) => set('currentYear', e.target.value === '' ? null : Math.max(-999999, Math.min(999999, Math.round(Number(e.target.value)))))}
              placeholder="Ano"
              aria-label="Ano atual do mundo"
              className="!w-24"
            />
            <input value={sheet.era} onChange={(e) => set('era', e.target.value.slice(0, 40))} placeholder="Era ou sigla (D.Q.)" aria-label="Era atual" />
          </dd>
        </div>
        <div>
          <dt>Magia</dt>
          <dd>
            <span className="nb-seg" role="radiogroup" aria-label="Quanto de magia">
              {MAGIC_LEVELS.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={sheet.magic === m.id} onClick={() => set('magic', sheet.magic === m.id ? '' : m.id)}>
                  {m.label}
                </button>
              ))}
            </span>
          </dd>
        </div>
        <div>
          <dt>Tecnologia</dt>
          <dd>
            <select value={sheet.tech} onChange={(e) => set('tech', e.target.value as WorldSheet['tech'])} aria-label="Nível de tecnologia">
              <option value="">não definido</option>
              {TECH_LEVELS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </dd>
        </div>
        <div>
          <dt>Nomes</dt>
          <dd>
            <select value={sheet.nameStyle} onChange={(e) => set('nameStyle', e.target.value as WorldSheet['nameStyle'])} aria-label="Estilo de nomes dos geradores">
              {NAME_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}: {s.sample}
                </option>
              ))}
            </select>
          </dd>
        </div>
        <div>
          <dt>Uso</dt>
          <dd>
            <span className="nb-seg" role="radiogroup" aria-label="Para que é este mundo">
              {(
                [
                  ['escrita', 'Escrita'],
                  ['mesa', 'Mesa de RPG'],
                  ['ambos', 'Os dois'],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={sheet.use === id} onClick={() => set('use', id)}>
                  {label}
                </button>
              ))}
            </span>
          </dd>
        </div>
      </dl>
    </section>
  );
}

// ============================================================================
// Progresso e sugestões
// ============================================================================

/** Infobox de todos os verbetes do mundo (uma consulta, só a parte do Codex). */
export function useCodexValues(ids: string[]) {
  const supabase = useMemo(() => createClient(), []);
  const [map, setMap] = useState<Record<string, CodexData>>({});
  const key = ids.slice().sort().join(',');
  useEffect(() => {
    if (!ids.length) return setMap({});
    let alive = true;
    void (async () => {
      const out: Record<string, CodexData> = {};
      for (let i = 0; i < ids.length; i += 150) {
        const { data } = await supabase.from('notebook_items').select('id, data').in('id', ids.slice(i, i + 150));
        for (const r of (data || []) as { id: string; data: unknown }[]) {
          const c = codexData(r.data);
          if (c) out[r.id] = c;
        }
      }
      if (alive) setMap(out);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, supabase]);
  return map;
}

export function WorldPulse({
  project,
  entries,
  inside,
  cats,
  onTab,
  onCat,
}: {
  project: NotebookItem;
  entries: NotebookEntry[];
  inside: NotebookItem[];
  cats: CodexCategory[];
  onTab: (t: 'relacoes' | 'mapas' | 'cronologia' | 'gerar' | 'mesa') => void;
  onCat: (id: string) => void;
}) {
  const w = useWorld();
  const live = w.api.items[project.id] || project;
  const sheet = worldSheet(live.data);
  const verbetes = entries.filter((e) => e.codex_category_id && e.target_id);
  const values = useCodexValues(verbetes.map((e) => e.target_id!));

  // quanto de cada verbete está preenchido: campos da Infobox + resumo + texto
  const score = (e: NotebookEntry) => {
    const cat = e.codex_category_id ? w.codex.cats[e.codex_category_id] : null;
    const parent = cat?.parent_id ? w.codex.cats[cat.parent_id] : null;
    const fields = cat?.fields?.length ? cat.fields : parent?.fields || [];
    const cx = values[e.target_id!];
    const filled = fields.filter((f) => !isEmptyValue(cx?.infobox?.[f.key])).length;
    const words = w.api.items[e.target_id!]?.word_count ?? 0;
    const parts = [fields.length ? filled / fields.length : 1, e.summary ? 1 : 0, Math.min(1, words / 250)];
    return parts.reduce((a, b) => a + b, 0) / parts.length;
  };
  const loaded = Object.keys(values).length > 0 || !verbetes.length;
  const scored = loaded ? verbetes.map((e) => ({ e, s: score(e) })) : [];
  const overall = scored.length ? scored.reduce((a, b) => a + b.s, 0) / scored.length : 0;
  const shallow = scored
    .filter((x) => x.s < 0.4)
    .sort((a, b) => a.s - b.s)
    .slice(0, 5);

  const roots = cats.filter((c) => !c.parent_id);
  const byRoot = roots
    .map((c) => {
      const ids = new Set([c.id, ...cats.filter((x) => x.parent_id === c.id).map((x) => x.id)]);
      const mine = scored.filter((x) => ids.has(x.e.codex_category_id!));
      return { c, n: mine.length, s: mine.length ? mine.reduce((a, b) => a + b.s, 0) / mine.length : 0 };
    })
    .filter((x) => x.n > 0);

  // sugestões: o que falta para o mundo ficar de pé
  const linksFrom = new Set(w.entriesApi.links.flatMap((l) => [l.from_id, l.to_id]));
  const ofKind = (k: string) => entries.filter((e) => e.category === k && e.kind === 'elemento');
  const lonely = ofKind('personagem').filter((e) => !linksFrom.has(e.id));
  const has = (re: RegExp) => entries.some((e) => {
    const c = e.codex_category_id ? w.codex.cats[e.codex_category_id] : null;
    return !!c && re.test(c.name);
  });
  const maps = inside.filter((i) => i.template === 'map').length;
  const timelines = inside.filter((i) => i.template === 'timeline').length;

  type Tip = { id: string; text: string; action: string; run: () => void };
  const tips: Tip[] = [];
  const make = (tpl: string) => async () => {
    const it = await newFromTemplate(w, project.id, tpl);
    if (it) w.open(it.id);
  };
  if (!projectDesc(live)) tips.push({ id: 'premise', text: 'O mundo ainda não tem premissa. Uma frase basta para orientar tudo o que vier depois.', action: 'Gerar um ponto de partida', run: () => onTab('gerar') });
  if (ofKind('organizacao').length < 2) tips.push({ id: 'fac', text: 'Conflito nasce de forças com objetivos opostos. Crie pelo menos duas facções.', action: 'Nova organização', run: make('organizacao') });
  if (ofKind('personagem').length === 0) tips.push({ id: 'char', text: 'Nenhum personagem ainda. Quem vive aqui, e o que quer?', action: 'Novo personagem', run: make('personagem') });
  if (ofKind('lugar').length < 2) tips.push({ id: 'place', text: 'Poucos lugares. Um assentamento com um problema atual já rende histórias.', action: 'Novo assentamento', run: make('assentamento') });
  if (lonely.length >= 2) tips.push({ id: 'rel', text: `${lonely.length} personagens não têm nenhuma relação com ninguém.`, action: 'Ligar relações', run: () => onTab('relacoes') });
  if (!has(/religi|mito|divind/i) && verbetes.length >= 5) tips.push({ id: 'faith', text: 'No que as pessoas deste mundo acreditam? Nenhuma religião registrada.', action: 'Nova religião', run: make('religiao') });
  if (sheet.magic && sheet.magic !== 'nenhuma' && !has(/magia/i)) tips.push({ id: 'magic', text: 'A ficha diz que há magia, mas ela ainda não tem regras. O que ela custa?', action: 'Sistema de magia', run: make('magia') });
  if (!maps && verbetes.length >= 4) tips.push({ id: 'map', text: 'Ainda sem mapa. Ver as distâncias muda as histórias.', action: 'Abrir Mapas', run: () => onTab('mapas') });
  if (!timelines && verbetes.length >= 4) tips.push({ id: 'time', text: 'Sem linha do tempo. O que aconteceu antes do começo da história?', action: 'Abrir Cronologia', run: () => onTab('cronologia') });
  if (timelines && sheet.currentYear == null) tips.push({ id: 'year', text: 'Defina o ano atual na ficha para ver a idade dos personagens na cronologia.', action: '', run: () => undefined });
  if (sheet.use !== 'escrita' && !(live.data as Record<string, unknown> | undefined)?.rpg) tips.push({ id: 'rpg', text: 'Vai mestrar neste mundo? A Mesa guarda campanhas, jogadores e o diário das sessões.', action: 'Abrir a Mesa', run: () => onTab('mesa') });

  return (
    <div className="nb-cols grid gap-x-12 gap-y-10 md:grid-cols-2">
      <section aria-label="Progresso do Codex">
        <h3 className="nb-wb-h">Quanto do mundo já está escrito</h3>
        {verbetes.length ? (
          <>
            <p className="nb-pulse-big">
              <span>{loaded ? Math.round(overall * 100) : '…'}</span>% <small>preenchido, considerando Infobox, resumo e texto</small>
            </p>
            <ul className="nb-pulse-rows">
              {byRoot.map(({ c, n, s }) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onCat(c.id)}>
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="nb-pulse-bar" aria-hidden>
                      <i style={{ width: `${Math.round(s * 100)}%` }} />
                    </span>
                    <span className="nb-world-count w-14 text-right">
                      {n} {n === 1 ? 'verbete' : 'verb.'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {shallow.length > 0 && (
              <>
                <h3 className="nb-wb-h mt-8">Verbetes rasos</h3>
                <ul className="nb-world-toc">
                  {shallow.map(({ e, s }) => (
                    <li key={e.id}>
                      <button type="button" onClick={() => e.target_id && w.open(e.target_id)}>
                        <span className="flex-1 truncate">{e.title}</span>
                        <span className="nb-world-count">{Math.round(s * 100)}%</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <p className="text-[13px] text-[var(--nb-ink-3)]">Crie verbetes no Codex para acompanhar o que falta escrever.</p>
        )}
      </section>

      <section aria-label="Próximos passos">
        <h3 className="nb-wb-h">O que criar em seguida</h3>
        {tips.length ? (
          <ul className="nb-tips">
            {tips.slice(0, 5).map((t) => (
              <li key={t.id}>
                <p>{t.text}</p>
                {t.action && (
                  <button type="button" onClick={t.run}>
                    {t.action}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[var(--nb-ink-3)]">O essencial está de pé. Use os geradores para povoar os cantos vazios.</p>
        )}
      </section>
    </div>
  );
}

function projectDesc(p: NotebookItem) {
  return ((p.data as Record<string, { description?: string }> | undefined)?.project?.description || '').trim();
}

