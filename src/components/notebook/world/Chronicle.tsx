'use client';

import { useEffect, useMemo, useState } from 'react';
import type { NotebookItem } from '@/lib/notebook/types';
import type { NotebookEntry } from '@/lib/notebook/entries';
import { eventEntries, formatWorldYear, normalizeChronos, uid, type ChronoEra, type ChronoEvent, type ChronosData } from '@/lib/notebook/worldtime';
import { worldSheet, yearOf } from '@/lib/notebook/worldSheet';
import { useWorld } from './WorldContext';
import { useCodexValues } from './Dashboard';
import { norm } from './worldActions';

type Line = { item: NotebookItem; data: ChronosData; color: string };
type Row = { ev: ChronoEvent; line: Line };

const LINE_COLORS = ['#a78bfa', '#34d399', '#f59e0b', '#38bdf8', '#f472b6', '#94a3b8'];

/** Vida de um personagem: nascimento e morte pela Infobox ou pelos acontecimentos. */
export function useLifespans(entries: NotebookEntry[], rows: Row[]) {
  const people = entries.filter((e) => e.category === 'personagem');
  const values = useCodexValues(people.filter((e) => e.target_id).map((e) => e.target_id!));
  return useMemo(() => {
    const out = new Map<string, { born: number | null; died: number | null }>();
    for (const e of people) {
      const ib = (e.target_id && values[e.target_id]?.infobox) || {};
      let born = yearOf(ib.nascimento?.text);
      let died = yearOf(ib.morte?.text);
      for (const { ev } of rows) {
        if (!eventEntries(ev).includes(e.id)) continue;
        const t = norm(ev.title);
        if (born == null && /nasc|nasce/.test(t)) born = ev.year;
        if (died == null && /morre|morte|morto|falece|assassin/.test(t)) died = ev.year;
      }
      if (born != null || died != null) out.set(e.id, { born, died });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, rows, people.length]);
}

export function ageAt(life: { born: number | null; died: number | null } | undefined, year: number) {
  if (!life || life.born == null || year < life.born) return null;
  if (life.died != null && year > life.died) return null;
  return year - life.born;
}

/** Crônica: todas as linhas do tempo do mundo numa leitura só, com idades. */
export function Chronicle({ project, entries, inside }: { project: NotebookItem; entries: NotebookEntry[]; inside: NotebookItem[] }) {
  const w = useWorld();
  const sheet = worldSheet((w.api.items[project.id] || project).data);
  const timelines = inside.filter((i) => i.template === 'timeline');
  const key = timelines.map((t) => `${t.id}:${t.updated_at}`).join(',');
  const [lines, setLines] = useState<Line[]>([]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const out: Line[] = [];
      for (const [i, t] of timelines.entries()) {
        const full = await w.api.loadFull(t.id);
        if (full && !full.archived_at) out.push({ item: full, data: normalizeChronos((full.data as Record<string, unknown>)?.chronos), color: LINE_COLORS[i % LINE_COLORS.length] });
      }
      if (alive) setLines(out);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [onlyMajor, setOnlyMajor] = useState(false);
  const [person, setPerson] = useState('');

  const allRows: Row[] = useMemo(() => lines.flatMap((line) => line.data.events.map((ev) => ({ ev, line }))).sort((a, b) => a.ev.year - b.ev.year || (a.ev.month ?? -1) - (b.ev.month ?? -1) || (a.ev.day ?? 0) - (b.ev.day ?? 0)), [lines]);
  const lives = useLifespans(entries, allRows);
  const rows = allRows.filter(({ ev, line }) => !hidden.has(line.item.id) && (!onlyMajor || ev.major) && (!person || eventEntries(ev).includes(person)));

  // eras de todas as linhas visíveis (a primeira que cobre o ano vence)
  const eras: (ChronoEra & { line: Line })[] = lines.filter((l) => !hidden.has(l.item.id)).flatMap((l) => l.data.eras.map((e) => ({ ...e, line: l })));
  const eraOf = (y: number) => eras.find((e) => y >= e.start && y <= e.end) || null;

  const now = sheet.currentYear;
  const people = entries.filter((e) => e.category === 'personagem').sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  const ages = people
    .map((p) => ({ p, life: lives.get(p.id) }))
    .filter((x) => x.life?.born != null)
    .sort((a, b) => (a.life!.born ?? 0) - (b.life!.born ?? 0));

  // novo acontecimento direto na crônica
  const [ny, setNy] = useState('');
  const [nt, setNt] = useState('');
  const [nl, setNl] = useState('');
  const [nw, setNw] = useState('');
  async function addEvent() {
    const target = lines.find((l) => l.item.id === (nl || lines[0]?.item.id));
    const year = Number(ny);
    if (!target || !nt.trim() || !Number.isFinite(year)) return;
    const full = await w.api.loadFull(target.item.id);
    if (!full) return;
    const data = normalizeChronos((full.data as Record<string, unknown>)?.chronos);
    const ev: ChronoEvent = { id: uid(), year: Math.round(year), title: nt.trim().slice(0, 160), summary: '', entryId: nw || null, links: [] };
    w.api.update(full.id, { data: { ...(full.data || {}), chronos: { ...data, events: [...data.events, ev] } } });
    setNt('');
    setNw('');
  }

  if (!timelines.length) return null;

  let lastEra: string | null = null;
  let nowShown = false;
  const fmt = (line: Line, y: number) => formatWorldYear(line.data, y);

  return (
    <section className="nb-chron" aria-label="Crônica do mundo">
      <div className="nb-chron-main">
        <div className="nb-chron-filters">
          {lines.map((l) => (
            <button
              key={l.item.id}
              type="button"
              aria-pressed={!hidden.has(l.item.id)}
              onClick={() =>
                setHidden((h) => {
                  const n = new Set(h);
                  if (n.has(l.item.id)) n.delete(l.item.id);
                  else n.add(l.item.id);
                  return n;
                })
              }
            >
              <i style={{ background: l.color }} aria-hidden />
              {l.item.title}
            </button>
          ))}
          <label>
            <input type="checkbox" checked={onlyMajor} onChange={(e) => setOnlyMajor(e.target.checked)} /> só marcos
          </label>
          <select value={person} onChange={(e) => setPerson(e.target.value)} className="nb-world-select" aria-label="Seguir um verbete">
            <option value="">Todos os verbetes</option>
            {Array.from(new Set(allRows.flatMap((r) => eventEntries(r.ev))))
              .map((id) => w.entriesApi.entries[id])
              .filter(Boolean)
              .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
          </select>
        </div>

        {rows.length === 0 ? (
          <p className="nb-rel-empty">{allRows.length ? 'Nenhum acontecimento com esses filtros.' : 'As linhas do tempo ainda não têm acontecimentos. Adicione o primeiro abaixo.'}</p>
        ) : (
          <ol className="nb-chron-list">
            {rows.map(({ ev, line }) => {
              const era = eraOf(ev.year);
              const eraHead = era && era.id !== lastEra ? era : null;
              if (era) lastEra = era.id;
              const showNow = now != null && !nowShown && ev.year > now;
              if (showNow) nowShown = true;
              return (
                <li key={`${line.item.id}-${ev.id}`} className="contents">
                  {showNow && (
                    <div className="nb-chron-now" role="separator">
                      Agora: {now} {sheet.era}
                    </div>
                  )}
                  {eraHead && (
                    <div className="nb-chron-era" style={{ ['--era' as string]: eraHead.color }}>
                      <span>{eraHead.name}</span>
                      <small>
                        {fmt(line, eraHead.start)} a {fmt(line, eraHead.end)}
                      </small>
                    </div>
                  )}
                  <div className="nb-chron-ev" data-major={ev.major || undefined} data-future={now != null && ev.year > now ? '' : undefined}>
                    <span className="nb-chron-year">{fmt(line, ev.year)}</span>
                    <span className="nb-chron-dot" style={{ background: line.color }} aria-hidden />
                    <div className="min-w-0">
                      <button type="button" className="nb-chron-title" onClick={() => w.open(line.item.id)}>
                        {ev.title}
                      </button>
                      {ev.summary && <p className="nb-chron-sum">{ev.summary}</p>}
                      {eventEntries(ev).length > 0 && (
                        <p className="nb-chron-who">
                          {eventEntries(ev).map((id) => {
                            const e = w.entriesApi.entries[id];
                            if (!e) return null;
                            const age = ageAt(lives.get(id), ev.year);
                            return (
                              <button key={id} type="button" data-ref={id} onClick={() => w.readMore(e)}>
                                {e.title}
                                {age != null && <small>{age === 0 ? ' nasce' : ` ${age} anos`}</small>}
                              </button>
                            );
                          })}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
            {now != null && !nowShown && (
              <li className="nb-chron-now" role="separator">
                Agora: {now} {sheet.era}
              </li>
            )}
          </ol>
        )}

        <form
          className="nb-rel-add mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            void addEvent();
          }}
        >
          <input value={ny} onChange={(e) => setNy(e.target.value.replace(/[^\d-]/g, '').slice(0, 7))} placeholder="Ano" aria-label="Ano" className="nb-world-select w-20" inputMode="numeric" />
          <input value={nt} onChange={(e) => setNt(e.target.value)} placeholder="O que aconteceu" aria-label="Acontecimento" className="nb-world-select min-w-0 flex-1" />
          <select value={nw} onChange={(e) => setNw(e.target.value)} aria-label="Verbete envolvido" className="nb-world-select max-w-[160px]">
            <option value="">Envolvido…</option>
            {entries
              .filter((e) => e.kind === 'elemento')
              .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
          </select>
          {lines.length > 1 && (
            <select value={nl} onChange={(e) => setNl(e.target.value)} aria-label="Linha do tempo" className="nb-world-select max-w-[160px]">
              {lines.map((l) => (
                <option key={l.item.id} value={l.item.id}>
                  {l.item.title}
                </option>
              ))}
            </select>
          )}
          <button type="submit" className="nb-world-btn" disabled={!ny || !nt.trim()}>
            Registrar
          </button>
        </form>
      </div>

      <aside className="nb-chron-side" aria-label="Idades">
        <h3 className="nb-wb-h">{now != null ? `Idades em ${now}` : 'Nascimentos'}</h3>
        {ages.length ? (
          <ul className="nb-world-toc">
            {ages.map(({ p, life }) => {
              const a = now != null ? ageAt(life, now) : null;
              const dead = life!.died != null && now != null && now > life!.died;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => w.readMore(p)}>
                    <span className="flex-1 truncate">{p.title}</span>
                    <span className="nb-world-count">
                      {now == null ? `n. ${life!.born}` : dead ? `† aos ${life!.died! - life!.born!}` : a != null ? `${a} anos` : 'não nasceu'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-[var(--nb-ink-3)]">Preencha Nascimento na Infobox dos personagens (ou registre um acontecimento “Nasce …” ligado a eles) para ver as idades aqui e em cada acontecimento.</p>
        )}
        {now == null && ages.length > 0 && <p className="mt-3 text-[12px] text-[var(--nb-ink-3)]">Defina o ano atual na ficha do mundo para ver as idades de hoje.</p>}
      </aside>
    </section>
  );
}
