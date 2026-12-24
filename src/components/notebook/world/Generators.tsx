'use client';

import { notify } from '@/lib/ui/feedback';
import { useEffect, useMemo, useState } from 'react';
import { Dices, Sparkles } from 'lucide-react';
import type { NotebookItem } from '@/lib/notebook/types';
import type { NotebookEntry } from '@/lib/notebook/entries';
import { generate, newSeed, NAME_STYLES, type GenContext, type GenFlavor, type GenKind, type GenResult, type NameStyle } from '@/lib/notebook/worldgen';
import { worldSheet } from '@/lib/notebook/worldSheet';
import { projectData } from '@/lib/notebook/projects';
import { useWorld } from './WorldContext';
import { saveGenerated } from './worldActions';
import { patchProject, useFullProject } from './Dashboard';

const KINDS: { id: GenKind; label: string; hint: string; roll: string }[] = [
  { id: 'npc', label: 'Personagem ou NPC', hint: 'Com ocupação, desejo, segredo e um trejeito.', roll: 'Rolar personagem' },
  { id: 'lugar', label: 'Assentamento', hint: 'Aldeia a metrópole, com problema, boato e três moradores.', roll: 'Rolar assentamento' },
  { id: 'nome', label: 'Nomes', hint: 'Pessoas, lugares e facções no estilo escolhido.', roll: 'Rolar nomes' },
  { id: 'gancho', label: 'Ganchos', hint: 'Começos de aventura que usam os nomes do seu mundo.', roll: 'Rolar ganchos' },
  { id: 'mundo', label: 'Mundo inicial', hint: 'Premissa, conflito, três facções e três regiões.', roll: 'Rolar um mundo' },
];

/** No celular os resultados ficam abaixo dos controles: leva a tela até eles. */
const reveal = () =>
  window.setTimeout(() => {
    if (window.innerWidth < 900) document.querySelector('.nb-gen-out')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 30);

const STORE = (id: string) => `insight-nb-gen:${id}`;

export function Generators({ project, entries }: { project: NotebookItem; entries: NotebookEntry[] }) {
  const w = useWorld();
  const live = useFullProject(project);
  const sheet = worldSheet(live.data);
  const [kind, setKind] = useState<GenKind>('npc');
  const [style, setStyle] = useState<NameStyle>(sheet.nameStyle);
  const [flavor, setFlavor] = useState<GenFlavor>(sheet.flavor);
  const [seed, setSeed] = useState('');
  const [ask, setAsk] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GenResult[]>([]);
  const [saved, setSaved] = useState<Record<string, string>>({});

  useEffect(() => {
    setStyle(sheet.nameStyle);
    setFlavor(sheet.flavor);
  }, [sheet.nameStyle, sheet.flavor]);
  useEffect(() => {
    try {
      setResults(JSON.parse(sessionStorage.getItem(STORE(project.id)) || '[]'));
    } catch {
      /* ignora */
    }
  }, [project.id]);
  const keep = (list: GenResult[]) => {
    setResults(list);
    try {
      sessionStorage.setItem(STORE(project.id), JSON.stringify(list.slice(0, 12)));
    } catch {
      /* ignora */
    }
  };

  const ctx: GenContext = useMemo(() => {
    const titles = (k: string) => entries.filter((e) => e.category === k).map((e) => e.title).slice(0, 40);
    const species = entries.filter((e) => {
      const c = e.codex_category_id ? w.codex.cats[e.codex_category_id] : null;
      return !!c && /esp[eé]cie/i.test(c.name);
    });
    return { flavor, style, people: titles('personagem'), places: titles('lugar'), factions: titles('organizacao'), species: species.map((e) => e.title) };
  }, [entries, flavor, style, w.codex.cats]);

  const roll = (k = kind, s?: string) => {
    const sd = (s ?? seed).trim() || newSeed();
    keep([generate(k, sd, ctx), ...results]);
    setSeed('');
    reveal();
  };

  async function withAi() {
    setBusy(true);
    try {
      const res = await fetch('/api/notebook/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          style: NAME_STYLES.find((s) => s.id === style)?.sample,
          prompt: ask,
          world: { name: project.title, premise: projectData(live).description, genre: sheet.genre, tone: sheet.tone, people: ctx.people, places: ctx.places, factions: ctx.factions },
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return notify(j.error || 'Não foi possível gerar agora.');
      keep([j as GenResult, ...results]);
      reveal();
    } finally {
      setBusy(false);
    }
  }

  async function save(r: GenResult) {
    const it = await saveGenerated(w, live, r, entries);
    if (it) {
      setSaved((m) => ({ ...m, [r.id]: it.id }));
      notify(`“${r.title}” guardado no Codex.`);
    }
  }

  async function applyPremise(r: GenResult) {
    const premise = r.fields.find((f) => f.label === 'Premissa')?.value || r.summary;
    const extra = r.fields.filter((f) => f.label !== 'Premissa').map((f) => `${f.label}: ${f.value}`).join('\n');
    const full = await w.api.loadFull(project.id);
    if (!full) return;
    const desc = `${premise}\n\n${extra}`.slice(0, 2000);
    w.api.update(project.id, { data: { ...(full.data || {}), project: { ...projectData(full), description: desc } } });
    void patchProject(w, project.id, 'worldSheet', { ...worldSheet(full.data), tone: sheet.tone || r.fields.find((f) => f.label === 'Tom')?.value || '' }, 0);
    notify('Premissa gravada na Visão geral.');
  }

  const k = KINDS.find((x) => x.id === kind)!;

  return (
    <div className="nb-gen">
      <aside className="nb-gen-rail" aria-label="Geradores">
        <div className="nb-gen-rail-in">
        <ul role="radiogroup" aria-label="O que gerar">
          {KINDS.map((x) => (
            <li key={x.id} role="none">
              <button type="button" role="radio" aria-checked={kind === x.id} onClick={() => setKind(x.id)}>
                <span className="nb-gen-kind">{x.label}</span>
                <span className="nb-gen-hint">{x.hint}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="nb-gen-now">{k.hint}</p>

        <div className="nb-gen-opts">
          <label>
            <span>Nomes</span>
            <select value={style} onChange={(e) => setStyle(e.target.value as NameStyle)} className="nb-world-select">
              {NAME_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Cenário</span>
            <select value={flavor} onChange={(e) => setFlavor(e.target.value as GenFlavor)} className="nb-world-select">
              <option value="fantasia">Fantasia e história</option>
              <option value="futuro">Futuro e ficção científica</option>
            </select>
          </label>
          <label>
            <span>Semente</span>
            <input value={seed} onChange={(e) => setSeed(e.target.value.slice(0, 40))} placeholder="aleatória" className="nb-gen-seed" onKeyDown={(e) => e.key === 'Enter' && roll()} />
          </label>
        </div>
        <button type="button" onClick={() => roll()} className="nb-gen-roll">
          <Dices className="w-4 h-4" /> {k.roll}
        </button>

        <div className="nb-gen-ai">
          <textarea value={ask} onChange={(e) => setAsk(e.target.value.slice(0, 400))} rows={3} placeholder="Peça algo específico à IA (opcional): uma vila pesqueira sob ocupação, um NPC que mente sobre a idade…" aria-label="Pedido para a IA" />
          <button type="button" onClick={() => void withAi()} disabled={busy} className="nb-world-btn w-full justify-center">
            <Sparkles className="w-3.5 h-3.5" /> {busy ? 'Gerando…' : 'Gerar com IA'}
          </button>
          <p>A IA lê a premissa e os nomes que já existem no mundo. Até 25 por dia; os dados sem IA são ilimitados.</p>
        </div>
        </div>
      </aside>

      <div className="nb-gen-out" aria-live="polite">
        {results.length === 0 && (
          <div className="nb-gen-empty">
            <p className="nb-world-serif text-[22px]">Role os dados.</p>
            <p>Cada resultado tem uma semente: digite a mesma semente para obter o mesmo resultado de novo, ou passe-a para outra pessoa.</p>
          </div>
        )}
        {results.map((r) => (
          <Slip
            key={r.id}
            r={r}
            savedId={saved[r.id]}
            savedKids={saved}
            onSave={save}
            onOpen={(id) => w.open(id)}
            onReroll={() => roll(r.kind, newSeed())}
            onDrop={() => keep(results.filter((x) => x.id !== r.id))}
            onPremise={r.kind === 'mundo' && r.children ? () => void applyPremise(r) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

function Slip({
  r,
  savedId,
  savedKids,
  onSave,
  onOpen,
  onReroll,
  onDrop,
  onPremise,
}: {
  r: GenResult;
  savedId?: string;
  savedKids: Record<string, string>;
  onSave: (r: GenResult) => void | Promise<void>;
  onOpen: (id: string) => void;
  onReroll: () => void;
  onDrop: () => void;
  onPremise?: () => void;
}) {
  const multi = r.kind === 'nome';
  return (
    <article className="nb-slip">
      <header>
        <h3 className="nb-slip-title">{r.title}</h3>
        {r.summary && <p className="nb-slip-sum">{r.summary}</p>}
      </header>
      <dl className="nb-slip-fields">
        {r.fields.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>
              {multi ? (
                <span className="nb-slip-names">
                  {f.value.split(/,\s*/).map((n) => (
                    <button key={n} type="button" title="Copiar" onClick={() => void navigator.clipboard?.writeText(n).then(() => notify(`“${n}” copiado.`))}>
                      {n}
                    </button>
                  ))}
                </span>
              ) : f.value.includes('\n') ? (
                <ul className="list-disc pl-4 space-y-1">
                  {f.value.split('\n').filter(Boolean).map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {r.children && r.children.length > 0 && (
        <ul className="nb-slip-kids">
          {r.children.map((c) => (
            <li key={c.id}>
              <span className="min-w-0 flex-1">
                <span className="font-semibold text-[var(--nb-ink)]">{c.title}</span>
                {c.summary && <span className="text-[var(--nb-ink-3)]"> {c.summary}</span>}
              </span>
              {savedKids[c.id] ? (
                <button type="button" onClick={() => onOpen(savedKids[c.id])}>
                  Abrir
                </button>
              ) : (
                <button type="button" onClick={() => void onSave(c)}>
                  Guardar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <footer className="nb-slip-foot">
        <span className="nb-slip-seed" title={r.ai ? 'Gerado com IA' : 'Use esta semente para repetir o resultado'}>
          {r.ai ? 'com IA' : r.seed}
        </span>
        <span className="flex-1" />
        <button type="button" onClick={onDrop}>
          Descartar
        </button>
        {!r.ai && (
          <button type="button" onClick={onReroll}>
            Outro
          </button>
        )}
        {onPremise && (
          <button type="button" onClick={onPremise}>
            Usar como premissa
          </button>
        )}
        {r.template &&
          (savedId ? (
            <button type="button" className="nb-slip-main" onClick={() => onOpen(savedId)}>
              Abrir no Codex
            </button>
          ) : (
            <button type="button" className="nb-slip-main" onClick={() => void onSave(r)}>
              Guardar no Codex
            </button>
          ))}
      </footer>
    </article>
  );
}
