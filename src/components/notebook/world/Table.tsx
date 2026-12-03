'use client';

import { ask as confirmDialog, askText, notify } from '@/lib/ui/feedback';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, Minus, Plus, Trash2 } from 'lucide-react';
import type { NotebookItem } from '@/lib/notebook/types';
import type { NotebookEntry } from '@/lib/notebook/entries';
import { ATTR_PRESETS, newCampaign, newPlayer, newSession, rpgData, rid, worldSheet, type RpgAttr, type RpgCampaign, type RpgData, type RpgPlayer, type RpgSession } from '@/lib/notebook/worldSheet';
import { normalizeChronos, uid } from '@/lib/notebook/worldtime';
import { slugKey } from '@/lib/notebook/codex';
import { useSecrets, useWorld } from './WorldContext';
import { RefList } from './Infobox';
import { patchProject, useFullProject } from './Dashboard';
import { newFromTemplate } from './worldActions';

const CAMP_KEY = (id: string) => `insight-nb-mesa:${id}`;

/** Mesa: campanhas de RPG no mundo, com grupo, fichas de atributos e diário. */
export function Table({ project, entries, inside }: { project: NotebookItem; entries: NotebookEntry[]; inside: NotebookItem[] }) {
  const w = useWorld();
  const live = useFullProject(project);
  const [rpg, setRpg] = useState<RpgData>(() => rpgData(live.data));
  const dirty = useRef(false);
  useEffect(() => {
    // só relê do projeto quando não há edição local esperando para gravar
    if (!dirty.current) setRpg(rpgData(live.data));
  }, [live.data]);
  const save = (next: RpgData) => {
    dirty.current = true;
    setRpg(next);
    void patchProject(w, project.id, 'rpg', next, 800).then(() => window.setTimeout(() => (dirty.current = false), 1200));
  };

  const [campId, setCampId] = useState<string | null>(null);
  useEffect(() => {
    try {
      setCampId(sessionStorage.getItem(CAMP_KEY(project.id)));
    } catch {
      /* ignora */
    }
  }, [project.id]);
  const camp = rpg.campaigns.find((c) => c.id === campId) || rpg.campaigns[0] || null;
  const pickCamp = (id: string) => {
    setCampId(id);
    try {
      sessionStorage.setItem(CAMP_KEY(project.id), id);
    } catch {
      /* ignora */
    }
  };
  const setCamp = (patch: Partial<RpgCampaign>) => camp && save({ campaigns: rpg.campaigns.map((c) => (c.id === camp.id ? { ...c, ...patch } : c)) });

  const [preset, setPreset] = useState('narrativo');
  async function create() {
    const name = await askText({ title: 'Nova campanha', message: 'Nome da campanha:', confirmLabel: 'Criar' });
    if (!name?.trim()) return;
    const c = newCampaign(name.trim().slice(0, 80), preset);
    save({ campaigns: [...rpg.campaigns, c] });
    pickCamp(c.id);
  }

  if (!camp)
    return (
      <div className="nb-mesa-empty">
        <h2 className="nb-world-serif text-[30px] leading-tight">Mesa</h2>
        <p>Para mestrar neste mundo: campanhas, o grupo de jogadores com fichas de atributos e um diário de cada sessão. Personagens ligam aos verbetes do Codex e às fichas do Notebook; sessões podem virar acontecimentos na cronologia.</p>
        <div className="flex flex-wrap items-center gap-3">
          <select value={preset} onChange={(e) => setPreset(e.target.value)} className="nb-world-select" aria-label="Atributos iniciais">
            {ATTR_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button type="button" className="nb-world-btn" onClick={() => void create()}>
            <Plus className="w-3.5 h-3.5" /> Nova campanha
          </button>
        </div>
      </div>
    );

  const sessions = [...camp.sessions].sort((a, b) => b.n - a.n);
  const setSession = (id: string, patch: Partial<RpgSession>) => setCamp({ sessions: camp.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const setPlayer = (id: string, patch: Partial<RpgPlayer>) => setCamp({ players: camp.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const timelines = inside.filter((i) => i.template === 'timeline');
  const sheets = Object.values(w.api.items).filter((i) => i.template === 'character' && !i.archived_at);
  const xpOf = (p: RpgPlayer) => camp.sessions.filter((s) => s.done && s.present.includes(p.id)).reduce((a, s) => a + (s.xp || 0), 0);

  async function toTimeline(s: RpgSession) {
    let tid = camp!.timelineId && timelines.some((t) => t.id === camp!.timelineId) ? camp!.timelineId : timelines[0]?.id;
    if (!tid) {
      const it = await w.api.create({ template: 'timeline', parentId: project.id, title: `Crônica · ${camp!.name}` });
      if (!it) return;
      tid = it.id;
    }
    if (tid !== camp!.timelineId) setCamp({ timelineId: tid });
    const full = await w.api.loadFull(tid);
    if (!full) return;
    const data = normalizeChronos((full.data as Record<string, unknown>)?.chronos);
    const year = s.worldYear ?? worldSheet(live.data).currentYear ?? 0;
    const ev = { id: uid(), year, title: `Sessão ${s.n}${s.title ? `: ${s.title}` : ''}`, summary: s.recap.slice(0, 600), entryId: null, links: s.refs };
    w.api.update(full.id, { data: { ...(full.data || {}), chronos: { ...data, events: [...data.events, ev] } } });
    notify(`Sessão ${s.n} registrada em “${full.title}”.`);
  }

  return (
    <div className="nb-mesa">
      <header className="nb-mesa-head">
        <div className="min-w-0 flex-1">
          <input value={camp.name} onChange={(e) => setCamp({ name: e.target.value.slice(0, 80) })} className="nb-mesa-name" aria-label="Nome da campanha" />
          <div className="nb-mesa-meta">
            <input value={camp.system} onChange={(e) => setCamp({ system: e.target.value.slice(0, 60) })} placeholder="Sistema (ex.: sistema próprio, d20, narrativo)" aria-label="Sistema de regras" />
            <span>
              {camp.sessions.length} {camp.sessions.length === 1 ? 'sessão' : 'sessões'}, {camp.players.filter((p) => p.active).length} no grupo
            </span>
          </div>
          <textarea value={camp.pitch} onChange={(e) => setCamp({ pitch: e.target.value.slice(0, 1200) })} rows={2} placeholder="Do que trata a campanha, em duas frases." aria-label="Premissa da campanha" className="nb-mesa-pitch" />
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          {rpg.campaigns.length > 1 && (
            <select value={camp.id} onChange={(e) => pickCamp(e.target.value)} className="nb-world-select" aria-label="Campanha">
              {rpg.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="text-[12px] text-[var(--nb-ink-3)] hover:text-[var(--nb-ink)]" onClick={() => void create()}>
            Nova campanha
          </button>
          <button
            type="button"
            className="text-[12px] text-[var(--nb-ink-3)] hover:text-red-400"
            onClick={async () => {
              if (await confirmDialog({ message: `Apagar a campanha “${camp.name}” com o grupo e o diário? Verbetes e linhas do tempo continuam.`, danger: true })) save({ campaigns: rpg.campaigns.filter((c) => c.id !== camp.id) });
            }}
          >
            Apagar campanha
          </button>
        </div>
      </header>

      <div className="nb-mesa-grid">
        {/* ------------------------------------------------ diário */}
        <section aria-label="Diário de sessões">
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="nb-wb-h !mb-0">Diário de sessões</h3>
            <button type="button" className="nb-world-btn" onClick={() => setCamp({ sessions: [...camp.sessions, newSession(camp)] })}>
              <Plus className="w-3.5 h-3.5" /> Sessão {(camp.sessions.reduce((m, s) => Math.max(m, s.n), 0) || 0) + 1}
            </button>
          </div>
          {sessions.length ? (
            <ol className="nb-log">
              {sessions.map((s, i) => (
                <SessionRow
                  key={s.id}
                  s={s}
                  camp={camp}
                  open={i === 0 && !s.done}
                  onChange={(p) => setSession(s.id, p)}
                  onRemove={async () => {
                    if (await confirmDialog({ message: `Apagar a sessão ${s.n}?`, danger: true })) setCamp({ sessions: camp.sessions.filter((x) => x.id !== s.id) });
                  }}
                  onTimeline={() => void toTimeline(s)}
                />
              ))}
            </ol>
          ) : (
            <p className="nb-rel-empty">Nenhuma sessão ainda. Abra a primeira para anotar o plano; depois do jogo, escreva o resumo e marque como jogada.</p>
          )}
        </section>

        {/* ------------------------------------------------ grupo */}
        <section aria-label="Grupo">
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="nb-wb-h !mb-0">Grupo</h3>
            <button type="button" className="nb-world-btn" onClick={() => setCamp({ players: [...camp.players, newPlayer(camp)] })}>
              <Plus className="w-3.5 h-3.5" /> Personagem
            </button>
          </div>
          {camp.players.length === 0 && <p className="nb-rel-empty">Adicione os personagens dos jogadores. Os atributos seguem o modelo da campanha, editável abaixo.</p>}
          <ul className="nb-party">
            {camp.players.map((p) => (
              <PlayerCard
                key={p.id}
                p={p}
                attrs={camp.attrs}
                xp={xpOf(p)}
                people={entries.filter((e) => e.category === 'personagem')}
                sheets={sheets}
                onChange={(patch) => setPlayer(p.id, patch)}
                onRemove={async () => {
                  if (await confirmDialog({ message: `Tirar ${p.name} do grupo?`, danger: true })) setCamp({ players: camp.players.filter((x) => x.id !== p.id) });
                }}
                onMakeEntry={async () => {
                  const it = await newFromTemplate(w, project.id, 'personagem', { title: p.name, summary: p.player ? `Personagem de ${p.player}.` : '' });
                  const e = it ? Object.values(w.entriesApi.entries).find((x) => x.target_id === it.id) : null;
                  const entryId = e?.id || (it?.data as { codex?: { entry?: string } } | undefined)?.codex?.entry || null;
                  if (entryId) setPlayer(p.id, { entryId });
                }}
              />
            ))}
          </ul>
          <AttrEditor attrs={camp.attrs} onChange={(attrs) => setCamp({ attrs })} />
        </section>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ sessão

function SessionRow({ s, camp, open: openFirst, onChange, onRemove, onTimeline }: { s: RpgSession; camp: RpgCampaign; open: boolean; onChange: (p: Partial<RpgSession>) => void; onRemove: () => void; onTimeline: () => void }) {
  const w = useWorld();
  const [secrets] = useSecrets();
  const [open, setOpen] = useState(openFirst);
  const date = s.date ? new Date(`${s.date}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
  return (
    <li className="nb-log-item" data-done={s.done || undefined}>
      <button type="button" className="nb-log-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="nb-log-n">{s.n}</span>
        <span className="min-w-0 flex-1">
          <span className="nb-log-title">{s.title || (s.done ? 'Sessão sem título' : 'Planejada')}</span>
          <span className="nb-log-date">
            {date}
            {s.worldYear != null ? `, ano ${s.worldYear} no mundo` : ''}
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 text-[var(--nb-ink-3)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {!open && s.recap && <p className="nb-log-recap">{s.recap}</p>}
      {open && (
        <div className="nb-log-body">
          <div className="nb-log-row">
            <input value={s.title} onChange={(e) => onChange({ title: e.target.value.slice(0, 120) })} placeholder="Título da sessão" aria-label="Título" className="flex-1 min-w-[160px]" />
            <input type="date" value={s.date} onChange={(e) => onChange({ date: e.target.value })} aria-label="Data do jogo" />
            <input
              type="number"
              value={s.worldYear ?? ''}
              onChange={(e) => onChange({ worldYear: e.target.value === '' ? null : Math.round(Number(e.target.value)) })}
              placeholder="Ano no mundo"
              aria-label="Ano no mundo"
              className="w-28"
            />
          </div>
          <label className="nb-log-label">
            {s.done ? 'O que aconteceu' : 'O plano'}
            <textarea value={s.recap} onChange={(e) => onChange({ recap: e.target.value.slice(0, 6000) })} rows={4} placeholder={s.done ? 'Resumo para ler em voz alta no começo da próxima sessão.' : 'Cenas previstas, encontros, o que os jogadores podem descobrir.'} />
          </label>
          {secrets && (
            <label className="nb-log-label">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3 h-3" /> Só para o mestre
              </span>
              <textarea value={s.gmNotes} onChange={(e) => onChange({ gmNotes: e.target.value.slice(0, 6000) })} rows={3} placeholder="Segredos, consequências, o que preparar para a próxima." className="nb-log-secret" />
            </label>
          )}
          <div className="nb-log-label">
            Quem apareceu
            <RefList
              refs={s.refs.map((r) => r.entryId)}
              multi
              label="Verbetes da sessão"
              onChange={(ids) => onChange({ refs: ids.map((entryId) => ({ entryId })) })}
              onOpen={(id) => {
                const e = w.entriesApi.entries[id];
                if (e) w.readMore(e);
              }}
            />
          </div>
          {camp.players.length > 0 && (
            <div className="nb-log-label">
              Presentes
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                {camp.players.map((p) => (
                  <label key={p.id} className="flex items-center gap-1.5 text-[13px] text-[var(--nb-ink-2)]">
                    <input type="checkbox" checked={s.present.includes(p.id)} onChange={(e) => onChange({ present: e.target.checked ? [...s.present, p.id] : s.present.filter((x) => x !== p.id) })} />
                    {p.name}
                  </label>
                ))}
              </span>
            </div>
          )}
          <div className="nb-log-row">
            <input value={s.loot} onChange={(e) => onChange({ loot: e.target.value.slice(0, 300) })} placeholder="Recompensas e itens" aria-label="Recompensas" className="flex-1 min-w-[160px]" />
            <label className="flex items-center gap-2 text-[12px] text-[var(--nb-ink-3)]">
              XP
              <input type="number" min={0} value={s.xp || ''} onChange={(e) => onChange({ xp: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className="w-20" aria-label="Experiência" />
            </label>
          </div>
          <div className="nb-log-actions">
            <label className="flex items-center gap-2 text-[13px] text-[var(--nb-ink-2)]">
              <input type="checkbox" checked={s.done} onChange={(e) => onChange({ done: e.target.checked })} /> Jogada
            </label>
            <span className="flex-1" />
            <button type="button" onClick={onTimeline}>
              Registrar na cronologia
            </button>
            <button type="button" onClick={onRemove} aria-label={`Apagar a sessão ${s.n}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

// ------------------------------------------------------------------ personagem

function PlayerCard({
  p,
  attrs,
  xp,
  people,
  sheets,
  onChange,
  onRemove,
  onMakeEntry,
}: {
  p: RpgPlayer;
  attrs: RpgAttr[];
  xp: number;
  people: NotebookEntry[];
  sheets: NotebookItem[];
  onChange: (p: Partial<RpgPlayer>) => void;
  onRemove: () => void;
  onMakeEntry: () => void;
}) {
  const w = useWorld();
  const [more, setMore] = useState(false);
  const entry = p.entryId ? w.entriesApi.entries[p.entryId] : null;
  const sheet = p.sheetId ? w.api.items[p.sheetId] : null;
  const stats = attrs.filter((a) => !a.pool);
  const pools = attrs.filter((a) => a.pool);
  return (
    <li className="nb-pc" data-off={!p.active || undefined}>
      <div className="nb-pc-head">
        <input value={p.name} onChange={(e) => onChange({ name: e.target.value.slice(0, 80) })} aria-label="Nome do personagem" className="nb-pc-name" />
        <label className="nb-pc-level">
          nível
          <input type="number" min={0} value={p.level} onChange={(e) => onChange({ level: Math.max(0, Math.round(Number(e.target.value) || 0)) })} aria-label="Nível" />
        </label>
      </div>
      <input value={p.player} onChange={(e) => onChange({ player: e.target.value.slice(0, 60) })} placeholder="Quem joga" aria-label="Jogador" className="nb-pc-player" />

      {stats.length > 0 && (
        <dl className="nb-pc-stats">
          {stats.map((a) => (
            <div key={a.key}>
              <dt title={a.label}>{a.label.slice(0, 3)}</dt>
              <dd>
                <input type="number" value={p.values[a.key] ?? 0} onChange={(e) => onChange({ values: { ...p.values, [a.key]: Math.round(Number(e.target.value) || 0) } })} aria-label={a.label} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {pools.map((a) => {
        const max = Math.max(0, p.values[a.key] ?? 0);
        const cur = Math.min(max, p.current[a.key] ?? max);
        return (
          <div key={a.key} className="nb-pc-pool">
            <span className="w-16 shrink-0 text-[12px] text-[var(--nb-ink-3)]">{a.label}</span>
            <button type="button" aria-label={`Menos ${a.label}`} onClick={() => onChange({ current: { ...p.current, [a.key]: Math.max(0, cur - 1) } })}>
              <Minus className="w-3 h-3" />
            </button>
            <span className="nb-pc-meter" aria-hidden>
              <i style={{ width: `${max ? (cur / max) * 100 : 0}%` }} data-low={max && cur / max <= 0.25 ? '' : undefined} />
            </span>
            <button type="button" aria-label={`Mais ${a.label}`} onClick={() => onChange({ current: { ...p.current, [a.key]: Math.min(max, cur + 1) } })}>
              <Plus className="w-3 h-3" />
            </button>
            <span className="nb-pc-num">
              {cur}/
              <input type="number" min={0} value={max} onChange={(e) => onChange({ values: { ...p.values, [a.key]: Math.max(0, Math.round(Number(e.target.value) || 0)) } })} aria-label={`${a.label} máximo`} />
            </span>
          </div>
        );
      })}

      <div className="nb-pc-links">
        {entry ? (
          <button type="button" data-ref={entry.id} onClick={() => w.readMore(entry)}>
            Verbete
          </button>
        ) : (
          <button type="button" onClick={onMakeEntry}>
            Criar verbete
          </button>
        )}
        {sheet && (
          <button type="button" onClick={() => w.open(sheet.id)}>
            Ficha
          </button>
        )}
        <span className="text-[var(--nb-ink-3)]">{xp} XP</span>
        <span className="flex-1" />
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more}>
          {more ? 'Menos' : 'Mais'}
        </button>
      </div>
      {more && (
        <div className="nb-pc-more">
          <label>
            Verbete no Codex
            <select value={p.entryId || ''} onChange={(e) => onChange({ entryId: e.target.value || null })} className="nb-world-select">
              <option value="">nenhum</option>
              {people.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ficha de personagem
            <select value={p.sheetId || ''} onChange={(e) => onChange({ sheetId: e.target.value || null })} className="nb-world-select">
              <option value="">nenhuma</option>
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <textarea value={p.notes} onChange={(e) => onChange({ notes: e.target.value.slice(0, 2000) })} rows={3} placeholder="Equipamento, condições, ganchos pessoais." aria-label="Anotações" />
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={p.active} onChange={(e) => onChange({ active: e.target.checked })} /> No grupo
            </label>
            <span className="flex-1" />
            <button type="button" onClick={onRemove} className="hover:!text-red-400">
              Remover
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

// ------------------------------------------------------------------ atributos

function AttrEditor({ attrs, onChange }: { attrs: RpgAttr[]; onChange: (a: RpgAttr[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="nb-attr">
      <button type="button" className="nb-attr-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        Atributos da campanha: {attrs.map((a) => a.label).join(', ') || 'nenhum'}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {attrs.map((a, i) => (
            <div key={a.key} className="flex items-center gap-2">
              <input value={a.label} onChange={(e) => onChange(attrs.map((x, j) => (j === i ? { ...x, label: e.target.value.slice(0, 24) } : x)))} aria-label="Nome do atributo" className="nb-world-select flex-1" />
              <label className="flex items-center gap-1.5 text-[12px] text-[var(--nb-ink-3)]" title="Recursos se gastam durante o jogo: vida, mana, sanidade">
                <input type="checkbox" checked={!!a.pool} onChange={(e) => onChange(attrs.map((x, j) => (j === i ? { ...x, pool: e.target.checked } : x)))} /> recurso
              </label>
              <button type="button" aria-label={`Remover ${a.label}`} onClick={() => onChange(attrs.filter((_, j) => j !== i))} className="p-1 text-[var(--nb-ink-3)] hover:text-[var(--nb-ink)]">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--nb-ink-3)] hover:text-[var(--nb-ink)]"
            onClick={() => {
              const label = `Atributo ${attrs.length + 1}`;
              onChange([...attrs, { key: `${slugKey(label)}_${rid().slice(0, 4)}`, label }]);
            }}
          >
            <Plus className="w-3.5 h-3.5" /> Atributo
          </button>
        </div>
      )}
    </div>
  );
}
