'use client';

/**
 * Checagem de continuidade: lê o texto da nota e compara com o que o Codex
 * diz dos verbetes citados nele (Infobox, resumo e anotações).
 */
import { notify } from '@/lib/ui/feedback';
import { useMemo, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import type { NotebookItem } from '@/lib/notebook/types';
import type { NotebookApi } from '@/lib/notebook/useNotebook';
import type { NotebookEntry } from '@/lib/notebook/entries';
import { findUnlinked, scanMode } from '@/lib/notebook/mentionScan';
import { worldSheet } from '@/lib/notebook/worldSheet';
import { projectOf } from '../entries/MentionContext';
import { findInNote } from './WritingAi';

interface Issue {
  quote: string;
  problem: string;
  fact: string;
  entryId: string | null;
  severity: 'alta' | 'media' | 'baixa';
}
interface Report {
  issues: Issue[];
  checked: number;
  stamp: string;
  at: number;
}

const SEV: Record<Issue['severity'], string> = { alta: 'Grave', media: 'Atenção', baixa: 'Detalhe' };
const reports = new Map<string, Report>();

const textOf = (item: NotebookItem) => (item.template === 'chapter' ? String(item.data?.html || '') : item.content || '');
/** assinatura barata do texto, para saber se mudou desde a checagem */
const stampOf = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `${s.length}:${h}`;
};

export function Continuity({
  item,
  api,
  entries,
  onReadMore,
}: {
  item: NotebookItem;
  api: NotebookApi;
  entries: Record<string, NotebookEntry>;
  onReadMore?: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(() => reports.get(item.id) || null);
  const [shownFor, setShownFor] = useState(item.id);
  if (shownFor !== item.id) {
    setShownFor(item.id);
    setReport(reports.get(item.id) || null);
  }

  const project = projectOf(api.items, item);
  const cited = useMemo(() => {
    const pool = Object.values(entries).filter((e) => e.kind === 'elemento' && (!e.project_id || e.project_id === project));
    const ids = new Set<string>((item.entry_refs || []).filter((id) => entries[id]));
    if (scanMode(item)) for (const h of findUnlinked(item, pool)) ids.add(h.entryId);
    // só vale checar contra verbetes que dizem alguma coisa
    return Array.from(ids)
      .map((id) => entries[id])
      .filter((e): e is NotebookEntry => !!e && (!!e.target_id || !!e.summary?.trim()));
  }, [entries, item, project]);

  const text = textOf(item);
  const stale = report && report.stamp !== stampOf(text);

  async function check() {
    if (!cited.length) return;
    setBusy(true);
    try {
      let currentYear: number | null = null;
      if (project) {
        const full = await api.loadFull(project);
        currentYear = full ? worldSheet(full.data).currentYear : null;
      }
      const res = await fetch('/api/notebook/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'continuity', text, html: item.template === 'chapter', entryIds: cited.map((e) => e.id).slice(0, 40), currentYear }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return notify(j.error || 'Não foi possível checar agora.');
      const r: Report = { issues: j.issues || [], checked: j.checked || 0, stamp: stampOf(text), at: Date.now() };
      reports.set(item.id, r);
      setReport(r);
    } finally {
      setBusy(false);
    }
  }

  if (!scanMode(item)) return <p className="px-2 text-[12px] text-[var(--nb-ink-3)]">A checagem funciona em notas de texto e capítulos.</p>;

  return (
    <div className="nb-cont">
      <div className="nb-cont-intro">
        <p>
          A IA lê este texto e compara com as fichas do Codex dos verbetes citados: idades, datas, aparência, parentesco, quem está vivo. Ela só aponta; nada muda sem você.
        </p>
        {cited.length ? (
          <p className="nb-cont-who">
            {cited.length === 1 ? 'Verbete citado: ' : `${cited.length} verbetes citados: `}
            {cited
              .slice(0, 8)
              .map((e) => e.title)
              .join(', ')}
            {cited.length > 8 ? '…' : ''}
          </p>
        ) : (
          <p className="nb-cont-who">Nenhum verbete com ficha aparece neste texto ainda. Cite personagens e lugares do Codex (com @ ou pelo nome) para checar.</p>
        )}
        <button type="button" className="nb-ai-main w-full justify-center" disabled={busy || !cited.length} onClick={() => void check()}>
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          {busy ? 'Lendo o texto…' : report ? 'Checar de novo' : 'Checar continuidade'}
        </button>
      </div>

      {report && (
        <div className="nb-cont-out" aria-live="polite">
          {stale && <p className="nb-cont-stale">O texto mudou desde esta checagem.</p>}
          {report.issues.length === 0 ? (
            <p className="nb-cont-ok">Nada contradiz as fichas de {report.checked === 1 ? '1 verbete' : `${report.checked} verbetes`}.</p>
          ) : (
            <ol className="nb-cont-list">
              {report.issues.map((i, n) => (
                <li key={n} className={`is-${i.severity}`}>
                  <span className="nb-cont-sev">{SEV[i.severity]}</span>
                  <p className="nb-cont-problem">{i.problem}</p>
                  {i.quote && (
                    <button type="button" className="nb-cont-quote" title="Ir até o trecho" onClick={() => findInNote(item.id, i.quote)}>
                      “{i.quote}”
                    </button>
                  )}
                  {i.fact && (
                    <p className="nb-cont-fact">
                      <span>Ficha</span> {i.fact}
                      {i.entryId && entries[i.entryId] && (
                        <>
                          {' '}
                          <button type="button" onClick={() => onReadMore?.(i.entryId!)}>
                            {entries[i.entryId].title}
                          </button>
                        </>
                      )}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
          <p className="nb-cont-foot">A IA pode errar: confira antes de mudar o texto ou a ficha.</p>
        </div>
      )}
    </div>
  );
}
