'use client';

import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ENTRY_RELS, entryLook, entryRel, type EntryLink, type EntryRel, type NotebookEntry } from '@/lib/notebook/entries';
import { useWorld } from './WorldContext';

const DIPLO: EntryRel[] = ['aliado', 'tratado', 'comercio', 'vassalo', 'rival', 'inimigo', 'guerra'];

const byTitle = (a: NotebookEntry, b: NotebookEntry) => a.title.localeCompare(b.title, 'pt-BR');

// ============================================================================
// Diplomacia
// ============================================================================

/** Facções num círculo; cada linha é uma relação entre elas. */
export function Diplomacy({ entries }: { entries: NotebookEntry[] }) {
  const w = useWorld();
  const links = w.entriesApi.links;
  const ids = new Set(entries.map((e) => e.id));
  const dl = links.filter((l) => DIPLO.includes(l.rel) && ids.has(l.from_id) && ids.has(l.to_id));
  const inDiplo = new Set(dl.flatMap((l) => [l.from_id, l.to_id]));
  const powers = entries.filter((e) => e.kind === 'elemento' && (e.category === 'organizacao' || inDiplo.has(e.id))).sort(byTitle);

  const [focus, setFocus] = useState<string | null>(null);
  const [a, setA] = useState('');
  const [rel, setRel] = useState<EntryRel>('aliado');
  const [b, setB] = useState('');

  if (powers.length < 2)
    return (
      <p className="nb-rel-empty">
        A diplomacia aparece quando o mundo tem pelo menos duas organizações. Crie facções no Codex (modelo Organização) e defina quem é aliado, inimigo, parceiro de comércio ou está em guerra.
      </p>
    );

  const S = 420;
  const R = 160;
  const pos = new Map(powers.map((e, i) => {
    const t = (i / powers.length) * Math.PI * 2 - Math.PI / 2;
    return [e.id, { x: S / 2 + R * Math.cos(t), y: S / 2 + R * Math.sin(t), t }];
  }));
  const lit = (l: EntryLink) => !focus || l.from_id === focus || l.to_id === focus;
  const title = (id: string) => w.entriesApi.entries[id]?.title || '?';

  return (
    <div className="nb-diplo">
      <figure className="nb-diplo-fig">
        <svg viewBox={`-110 0 ${S + 220} ${S}`} role="img" aria-label="Mapa de diplomacia entre facções">
          <circle cx={S / 2} cy={S / 2} r={R} className="nb-diplo-ring" />
          {dl.map((l) => {
            const p = pos.get(l.from_id)!;
            const q = pos.get(l.to_id)!;
            const c = entryRel(l.rel).color;
            // curva puxada para o centro: relações cruzam o círculo sem se sobrepor aos nomes
            const mx = (p.x + q.x) / 2;
            const my = (p.y + q.y) / 2;
            const cx = mx + (S / 2 - mx) * 0.55;
            const cy = my + (S / 2 - my) * 0.55;
            return (
              <path
                key={l.id}
                d={`M${p.x},${p.y} Q${cx},${cy} ${q.x},${q.y}`}
                stroke={c}
                strokeWidth={lit(l) ? 2.2 : 1}
                strokeDasharray={l.rel === 'comercio' ? '5 4' : l.rel === 'tratado' ? '1 4' : undefined}
                strokeLinecap="round"
                fill="none"
                opacity={lit(l) ? 0.95 : 0.12}
              >
                <title>{`${title(l.from_id)} ${entryRel(l.rel).phrase} ${title(l.to_id)}`}</title>
              </path>
            );
          })}
          {powers.map((e) => {
            const p = pos.get(e.id)!;
            const right = Math.cos(p.t) >= 0;
            const n = dl.filter((l) => l.from_id === e.id || l.to_id === e.id).length;
            return (
              <g
                key={e.id}
                tabIndex={0}
                role="button"
                aria-label={`${e.title}: ${n} relações`}
                onMouseEnter={() => setFocus(e.id)}
                onMouseLeave={() => setFocus(null)}
                onFocus={() => setFocus(e.id)}
                onBlur={() => setFocus(null)}
                onClick={() => w.readMore(e)}
                className="nb-diplo-node"
                opacity={!focus || focus === e.id || dl.some((l) => (l.from_id === focus && l.to_id === e.id) || (l.to_id === focus && l.from_id === e.id)) ? 1 : 0.35}
              >
                <circle cx={p.x} cy={p.y} r={4 + Math.min(6, n * 1.5)} fill={entryLook(e).color} />
                <text x={p.x + (right ? 12 : -12)} y={p.y + 4} textAnchor={right ? 'start' : 'end'}>
                  {e.title.length > 22 ? `${e.title.slice(0, 21)}…` : e.title}
                </text>
              </g>
            );
          })}
        </svg>
        <figcaption className="nb-diplo-key">
          {DIPLO.map((r) => (
            <span key={r}>
              <svg width="22" height="6" aria-hidden>
                <line x1="1" y1="3" x2="21" y2="3" stroke={entryRel(r).color} strokeWidth="2" strokeDasharray={r === 'comercio' ? '5 4' : r === 'tratado' ? '1 4' : undefined} strokeLinecap="round" />
              </svg>
              {entryRel(r).label.replace(/ (de|com)$/, '')}
            </span>
          ))}
        </figcaption>
      </figure>

      <div className="min-w-0">
        <form
          className="nb-rel-add"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!a || !b || a === b) return;
            void w.entriesApi.addLink(a, b, rel);
            setB('');
          }}
        >
          <select value={a} onChange={(e) => setA(e.target.value)} aria-label="Primeira facção" className="nb-world-select">
            <option value="">Facção…</option>
            {powers.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
          <select value={rel} onChange={(e) => setRel(e.target.value as EntryRel)} aria-label="Relação" className="nb-world-select">
            {DIPLO.map((r) => (
              <option key={r} value={r}>
                {entryRel(r).label.toLowerCase()}
              </option>
            ))}
          </select>
          <select value={b} onChange={(e) => setB(e.target.value)} aria-label="Segunda facção" className="nb-world-select">
            <option value="">Facção…</option>
            {powers
              .filter((e) => e.id !== a)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
          </select>
          <button type="submit" className="nb-world-btn" disabled={!a || !b}>
            Ligar
          </button>
        </form>

        {dl.length ? (
          <ul className="nb-rel-list">
            {DIPLO.flatMap((r) => dl.filter((l) => l.rel === r)).map((l) => (
              <li key={l.id} onMouseEnter={() => setFocus(l.from_id)} onMouseLeave={() => setFocus(null)}>
                <i style={{ background: entryRel(l.rel).color }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <b>{title(l.from_id)}</b> {entryRel(l.rel).phrase} <b>{title(l.to_id)}</b>
                </span>
                <button type="button" aria-label="Remover relação" onClick={() => void w.entriesApi.removeLink(l.id)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-[13px] text-[var(--nb-ink-3)]">Nenhuma relação entre facções ainda. Ligue duas acima.</p>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Árvore genealógica
// ============================================================================

interface Person {
  id: string;
  gen: number;
  x: number;
}

/** Gerações a partir de uma pessoa, seguindo pai/mãe, cônjuge e irmãos. */
function family(rootId: string, links: EntryLink[], up = 3, down = 3) {
  const parentsOf = new Map<string, string[]>();
  const kidsOf = new Map<string, string[]>();
  const side = new Map<string, { id: string; rel: 'conjuge' | 'irmao' }[]>();
  const push = <T,>(m: Map<string, T[]>, k: string, v: T) => m.set(k, [...(m.get(k) || []), v]);
  for (const l of links) {
    if (l.rel === 'pai') {
      push(parentsOf, l.to_id, l.from_id);
      push(kidsOf, l.from_id, l.to_id);
    } else if (l.rel === 'conjuge' || l.rel === 'irmao') {
      push(side, l.from_id, { id: l.to_id, rel: l.rel });
      push(side, l.to_id, { id: l.from_id, rel: l.rel });
    }
  }
  const gen = new Map<string, number>([[rootId, 0]]);
  const queue = [rootId];
  while (queue.length && gen.size < 120) {
    const id = queue.shift()!;
    const g = gen.get(id)!;
    const step = (other: string, ng: number) => {
      if (gen.has(other) || ng < -up || ng > down) return;
      gen.set(other, ng);
      queue.push(other);
    };
    (parentsOf.get(id) || []).forEach((p) => step(p, g - 1));
    (kidsOf.get(id) || []).forEach((k) => step(k, g + 1));
    (side.get(id) || []).forEach((s) => step(s.id, g));
  }
  return { gen, parentsOf, kidsOf, side };
}

export function FamilyTree({ entries }: { entries: NotebookEntry[] }) {
  const w = useWorld();
  const people = entries.filter((e) => e.kind === 'elemento' && (e.category === 'personagem' || !e.category)).sort(byTitle);
  const famLinks = w.entriesApi.links.filter((l) => ENTRY_RELS.find((r) => r.id === l.rel)?.family);
  const withFamily = people.filter((p) => famLinks.some((l) => l.from_id === p.id || l.to_id === p.id));
  const [rootPick, setRoot] = useState<string | null>(null);
  const root = rootPick && w.entriesApi.entries[rootPick] ? rootPick : withFamily[0]?.id || null;

  const [who, setWho] = useState('');
  const [kind, setKind] = useState<'pai' | 'filho' | 'conjuge' | 'irmao'>('filho');
  const [other, setOther] = useState('');

  const layout = useMemo(() => {
    if (!root) return null;
    const { gen, parentsOf, side } = family(root, famLinks);
    const rows = new Map<number, string[]>();
    gen.forEach((g, id) => rows.set(g, [...(rows.get(g) || []), id]));
    const gens = Array.from(rows.keys()).sort((x, y) => x - y);
    const xOf = new Map<string, number>();
    // ordena cada geração pela média dos pais (de cima para baixo), mantendo casais juntos
    for (const g of gens) {
      const ids = rows.get(g)!;
      const key = (id: string) => {
        const ps = (parentsOf.get(id) || []).filter((p) => xOf.has(p));
        if (ps.length) return ps.reduce((s, p) => s + xOf.get(p)!, 0) / ps.length;
        const sp = (side.get(id) || []).find((s) => s.rel === 'conjuge' && xOf.has(s.id));
        return sp ? xOf.get(sp.id)! + 0.5 : id === root ? 0 : 1e6;
      };
      const ordered = [...ids].sort((p, q) => key(p) - key(q));
      const out: string[] = [];
      for (const id of ordered) {
        if (out.includes(id)) continue;
        out.push(id);
        (side.get(id) || []).filter((s) => s.rel === 'conjuge' && ordered.includes(s.id) && !out.includes(s.id)).forEach((s) => out.push(s.id));
      }
      out.forEach((id, i) => xOf.set(id, i - (out.length - 1) / 2));
      rows.set(g, out);
    }
    const nodes: Person[] = [];
    rows.forEach((ids, g) => ids.forEach((id) => nodes.push({ id, gen: g, x: xOf.get(id)! })));
    return { nodes, gens, parentsOf, side };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, famLinks.map((l) => l.id).join(',')]);

  const add = () => {
    if (!who || !other || who === other) return;
    if (kind === 'pai') void w.entriesApi.addLink(who, other, 'pai');
    else if (kind === 'filho') void w.entriesApi.addLink(other, who, 'pai');
    else void w.entriesApi.addLink(who, other, kind);
    setOther('');
    if (!root) setRoot(who);
  };

  const addForm = (
    <form
      className="nb-rel-add"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Personagem" className="nb-world-select">
        <option value="">Personagem…</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
      <span className="text-[13px] text-[var(--nb-ink-3)]">é</span>
      <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Parentesco" className="nb-world-select">
        <option value="filho">filho ou filha de</option>
        <option value="pai">pai ou mãe de</option>
        <option value="conjuge">cônjuge de</option>
        <option value="irmao">irmão ou irmã de</option>
      </select>
      <select value={other} onChange={(e) => setOther(e.target.value)} aria-label="Parente" className="nb-world-select">
        <option value="">Personagem…</option>
        {people
          .filter((p) => p.id !== who)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
      </select>
      <button type="submit" className="nb-world-btn" disabled={!who || !other}>
        Ligar
      </button>
    </form>
  );

  if (!layout || !root)
    return (
      <div>
        <p className="nb-rel-empty">Nenhum parentesco registrado. Diga quem é filho, cônjuge ou irmão de quem e a árvore se monta sozinha.</p>
        {people.length >= 2 && addForm}
      </div>
    );

  const BW = 148;
  const BH = 46;
  const GX = 28;
  const GY = 64;
  const minX = Math.min(...layout.nodes.map((n) => n.x));
  const maxX = Math.max(...layout.nodes.map((n) => n.x));
  const minG = layout.gens[0];
  const W = (maxX - minX + 1) * (BW + GX);
  const H = layout.gens.length * (BH + GY) - GY + 8;
  const px = (n: Person) => (n.x - minX) * (BW + GX) + GX / 2;
  const py = (n: Person) => (n.gen - minG) * (BH + GY) + 4;
  const at = new Map(layout.nodes.map((n) => [n.id, n]));

  // linhas: casal (horizontal) e pais → filho (cotovelo saindo do meio do casal)
  const lines: React.ReactNode[] = [];
  const seenCouple = new Set<string>();
  for (const n of layout.nodes) {
    for (const s of layout.side.get(n.id) || []) {
      const m = at.get(s.id);
      if (!m || s.rel !== 'conjuge' || m.gen !== n.gen) continue;
      const k = [n.id, m.id].sort().join();
      if (seenCouple.has(k)) continue;
      seenCouple.add(k);
      const [l, r] = n.x < m.x ? [n, m] : [m, n];
      lines.push(<line key={`c${k}`} x1={px(l) + BW} y1={py(l) + BH / 2} x2={px(r)} y2={py(r) + BH / 2} className="nb-tree-couple" />);
    }
    const ps = (layout.parentsOf.get(n.id) || []).map((p) => at.get(p)).filter((p): p is Person => !!p && p.gen === n.gen - 1);
    if (!ps.length) continue;
    const fromX = ps.reduce((s, p) => s + px(p) + BW / 2, 0) / ps.length;
    const fromY = ps.length > 1 ? py(ps[0]) + BH / 2 : py(ps[0]) + BH;
    const toX = px(n) + BW / 2;
    const toY = py(n);
    const midY = toY - GY / 2;
    lines.push(<path key={`p${n.id}`} d={`M${fromX},${fromY} V${midY} H${toX} V${toY}`} className="nb-tree-line" />);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-[12px] text-[var(--nb-ink-3)]">
        <label className="flex items-center gap-2">
          Família de
          <select value={root} onChange={(e) => setRoot(e.target.value)} className="nb-world-select">
            {withFamily.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <span>Clique num nome para centralizar a árvore nele.</span>
      </div>
      <div className="nb-tree nb-scroll">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Árvore genealógica">
          {lines}
          {layout.nodes.map((n) => {
            const e = w.entriesApi.entries[n.id];
            if (!e) return null;
            return (
              <g key={n.id} transform={`translate(${px(n)},${py(n)})`} className="nb-tree-node" data-root={n.id === root || undefined} tabIndex={0} role="button" aria-label={e.title} onClick={() => setRoot(n.id)} onDoubleClick={() => w.readMore(e)} onKeyDown={(ev) => ev.key === 'Enter' && w.readMore(e)}>
                <rect width={BW} height={BH} rx={n.id === root ? 3 : 23} />
                <text x={BW / 2} y={BH / 2 + 1} textAnchor="middle" dominantBaseline="middle">
                  {e.title.length > 20 ? `${e.title.slice(0, 19)}…` : e.title}
                </text>
                <title>{`${e.title}${e.summary ? `: ${e.summary}` : ''} (dois cliques para abrir)`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-5">{addForm}</div>
    </div>
  );
}

