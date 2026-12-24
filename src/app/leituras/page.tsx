'use client';

/**
 * Minhas leituras: onde parei em cada obra, os marcadores (estilo lembretes)
 * e as obras que sigo.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BellRing, Bookmark, BookOpen, Compass, Search, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { kindDef, partHref, statusLabel, workHref } from '@/lib/notebook/works';
import { WorkCover } from '@/components/works/WorkCover';
import { useMe } from '@/components/works/useMe';
import '@/components/works/works.css';

interface W {
  id: string;
  title: string;
  kind: string;
  status: string;
  cover_url: string | null;
  cover_color: string | null;
}
interface Prog {
  work_id: string;
  part_id: string;
  ratio: number;
  updated_at: string;
}
interface Mark {
  id: string;
  work_id: string;
  part_id: string;
  quote: string;
  note: string;
  ratio: number;
  created_at: string;
}
interface PartLite {
  id: string;
  work_id: string;
  title: string;
  position: number;
}

type Tab = 'lendo' | 'marcadores' | 'seguindo' | 'descobrir';

export default function LeiturasPage() {
  const me = useMe();
  const [tab, setTab] = useState<Tab>('lendo');
  const [works, setWorks] = useState<Record<string, W>>({});
  const [parts, setParts] = useState<Record<string, PartLite>>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [prog, setProg] = useState<Prog[] | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [follows, setFollows] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [discover, setDiscover] = useState<(W & { genre?: string })[] | null>(null);

  // obras públicas da comunidade (as só para seguidores ou por link ficam fora)
  useEffect(() => {
    if (tab !== 'descobrir' || discover || !me.id) return;
    void (async () => {
      const { data } = await createClient()
        .from('notebook_works')
        .select('id, title, kind, status, cover_url, cover_color, genre')
        .eq('is_public', true)
        .eq('visibility', 'public')
        .not('published_at', 'is', null)
        .order('updated_at', { ascending: false })
        .limit(60);
      setDiscover((data || []) as (W & { genre?: string })[]);
    })();
  }, [tab, discover, me.id]);

  const load = useCallback(async () => {
    if (!me.id) return;
    const supabase = createClient();
    const [{ data: p }, { data: m }, { data: f }] = await Promise.all([
      supabase.from('notebook_reading_progress').select('work_id, part_id, ratio, updated_at').eq('profile_id', me.id).order('updated_at', { ascending: false }).limit(200),
      supabase.from('notebook_bookmarks').select('id, work_id, part_id, quote, note, ratio, created_at').eq('profile_id', me.id).order('created_at', { ascending: false }).limit(500),
      supabase.from('notebook_work_follows').select('work_id').eq('profile_id', me.id).limit(500),
    ]);
    const progRows = (p || []) as Prog[];
    const markRows = (m || []) as Mark[];
    const followIds = ((f || []) as { work_id: string }[]).map((x) => x.work_id);
    const workIds = [...new Set([...progRows.map((x) => x.work_id), ...markRows.map((x) => x.work_id), ...followIds])];
    if (workIds.length) {
      const [{ data: ws }, { data: ps }] = await Promise.all([
        supabase.from('notebook_works').select('id, title, kind, status, cover_url, cover_color').in('id', workIds),
        // as partes já lançadas (o RLS esconde agendadas) para títulos e "quantas faltam"
        supabase.from('notebook_work_parts').select('id, work_id, title, position').in('work_id', workIds).not('published_at', 'is', null).lte('published_at', new Date().toISOString()).order('position').limit(5000),
      ]);
      setWorks(Object.fromEntries(((ws || []) as W[]).map((w) => [w.id, w])));
      const pl = (ps || []) as PartLite[];
      setParts(Object.fromEntries(pl.map((x) => [x.id, x])));
      const c: Record<string, number> = {};
      for (const x of pl) c[x.work_id] = (c[x.work_id] || 0) + 1;
      setCounts(c);
    }
    setProg(progRows);
    setMarks(markRows);
    setFollows(followIds);
  }, [me.id]);
  useEffect(() => {
    if (me.ready) void load();
  }, [me.ready, load]);

  // número da parte dentro da obra (1, 2, 3…) pela ordem
  const partNo = useMemo(() => {
    const byWork: Record<string, PartLite[]> = {};
    for (const p of Object.values(parts)) (byWork[p.work_id] ||= []).push(p);
    const n: Record<string, number> = {};
    for (const list of Object.values(byWork)) list.sort((a, b) => a.position - b.position).forEach((p, i) => (n[p.id] = i + 1));
    return n;
  }, [parts]);

  const filteredMarks = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return marks;
    return marks.filter((m) => `${m.quote} ${m.note} ${works[m.work_id]?.title || ''} ${parts[m.part_id]?.title || ''}`.toLowerCase().includes(t));
  }, [marks, q, works, parts]);

  const delMark = async (id: string) => {
    setMarks((x) => x.filter((m) => m.id !== id));
    await createClient().from('notebook_bookmarks').delete().eq('id', id);
  };
  const unfollow = async (id: string) => {
    if (!me.id) return;
    setFollows((x) => x.filter((w) => w !== id));
    await createClient().from('notebook_work_follows').delete().eq('work_id', id).eq('profile_id', me.id);
  };

  if (me.ready && !me.id)
    return (
      <div className="wk">
        <h1 className="wk-lt-title">Minhas leituras</h1>
        <p className="wk-empty">
          <Link href="/login?next=%2Fleituras" className="text-accent font-semibold">
            Entre na sua conta
          </Link>{' '}
          para guardar onde parou, marcar trechos e seguir obras.
        </p>
      </div>
    );

  const tabs: { id: Tab; label: string; icon: typeof BookOpen; n: number }[] = [
    { id: 'lendo', label: 'Lendo', icon: BookOpen, n: prog?.filter((p) => works[p.work_id]).length || 0 },
    { id: 'marcadores', label: 'Marcadores', icon: Bookmark, n: marks.length },
    { id: 'seguindo', label: 'Seguindo', icon: BellRing, n: follows.filter((id) => works[id]).length },
    { id: 'descobrir', label: 'Descobrir', icon: Compass, n: 0 },
  ];

  return (
    <div className="wk">
      <h1 className="wk-lt-title">Minhas leituras</h1>
      <nav className="wk-lt-tabs" aria-label="Seções">
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            <t.icon className="w-4 h-4" /> {t.label}
            {t.n > 0 && <span>{t.n}</span>}
          </button>
        ))}
      </nav>

      {prog === null ? (
        <p className="wk-empty">Carregando…</p>
      ) : tab === 'lendo' ? (
        (() => {
          const rows = prog.filter((p) => works[p.work_id]);
          if (!rows.length) return <p className="wk-empty">Quando você abrir uma obra no Insight, ela aparece aqui para continuar de onde parou.</p>;
          return (
            <ul className="wk-lt-list">
              {rows.map((p) => {
                const w = works[p.work_id];
                const no = partNo[p.part_id] || 0;
                const total = counts[w.id] || 0;
                const done = total ? Math.min(1, (Math.max(0, no - 1) + p.ratio) / total) : p.ratio;
                const k = kindDef(w.kind);
                const pt = parts[p.part_id];
                const ahead = total - no;
                return (
                  <li key={w.id}>
                    <Link href={workHref(w.id)} className="wk-lt-cover">
                      <WorkCover title={w.title} kind={w.kind} cover={w.cover_url} color={w.cover_color} size="sm" />
                    </Link>
                    <div className="wk-lt-main">
                      <Link href={workHref(w.id)} className="wk-lt-name">
                        {w.title}
                      </Link>
                      <span className="wk-lt-meta">
                        {pt ? `${no}. ${pt.title}` : `${k.part[0].toUpperCase()}${k.part.slice(1)} retirado pelo autor`} · {Math.round(p.ratio * 100)}%
                      </span>
                      <span className="wk-continue-bar" aria-hidden>
                        <i style={{ width: `${Math.round(done * 100)}%` }} />
                      </span>
                      {ahead > 0 && p.ratio > 0.95 && <span className="wk-lt-new">{ahead === 1 ? `1 ${k.part} novo para ler` : `${ahead} ${k.parts} pela frente`}</span>}
                    </div>
                    {pt && (
                      <Link href={partHref(w.id, p.part_id)} className="wk-btn is-main">
                        Continuar
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          );
        })()
      ) : tab === 'marcadores' ? (
        <>
          {marks.length > 4 && (
            <label className="wk-lt-search">
              <Search className="w-4 h-4" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nos marcadores e notas" />
            </label>
          )}
          {!filteredMarks.length ? (
            <p className="wk-empty">{marks.length ? 'Nada encontrado.' : 'Selecione um trecho enquanto lê e toque em “Marcar”. Seus marcadores e notas ficam aqui, como lembretes.'}</p>
          ) : (
            <ul className="wk-drawer-marks wk-lt-marks">
              {filteredMarks.map((m) => {
                const w = works[m.work_id];
                const pt = parts[m.part_id];
                const href = `${partHref(m.work_id, m.part_id)}?${m.quote ? `q=${encodeURIComponent(m.quote.slice(0, 80))}` : `at=${m.ratio}`}`;
                return (
                  <li key={m.id}>
                    <Link href={href}>
                      <small>
                        {w?.title || 'Obra'}
                        {pt ? ` · ${partNo[pt.id] || ''}. ${pt.title}` : ''} · {new Date(m.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                      </small>
                      {m.quote ? <q>{m.quote}</q> : <em>Página marcada ({Math.round(m.ratio * 100)}%)</em>}
                      {m.note && <span className="wk-mark-note">{m.note}</span>}
                    </Link>
                    <button type="button" aria-label="Apagar marcador" onClick={() => void delMark(m.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : tab === 'descobrir' ? (
        discover === null ? (
          <p className="wk-empty">Carregando…</p>
        ) : !discover.length ? (
          <p className="wk-empty">Ainda não há obras públicas. Quando alguém publicar pelo Sonnet, elas aparecem aqui.</p>
        ) : (
          <div className="wk-shelf-grid wk-lt-shelf">
            {discover.map((w) => (
              <div key={w.id} className="wk-shelf-item">
                <Link href={workHref(w.id)}>
                  <WorkCover title={w.title} kind={w.kind} cover={w.cover_url} color={w.cover_color} size="md" />
                </Link>
                <Link href={workHref(w.id)} className="wk-shelf-t">
                  {w.title}
                </Link>
                <span className="wk-shelf-m">
                  {kindDef(w.kind).label}
                  {w.genre ? ` · ${w.genre}` : ''} · {statusLabel(w.status)}
                </span>
              </div>
            ))}
          </div>
        )
      ) : (
        (() => {
          const ws = follows.map((id) => works[id]).filter(Boolean);
          if (!ws.length) return <p className="wk-empty">Siga uma obra para ser avisado no sino a cada parte nova.</p>;
          return (
            <div className="wk-shelf-grid wk-lt-shelf">
              {ws.map((w) => (
                <div key={w.id} className="wk-shelf-item">
                  <Link href={workHref(w.id)}>
                    <WorkCover title={w.title} kind={w.kind} cover={w.cover_url} color={w.cover_color} size="md" />
                  </Link>
                  <Link href={workHref(w.id)} className="wk-shelf-t">
                    {w.title}
                  </Link>
                  <span className="wk-shelf-m">
                    {kindDef(w.kind).label} · {statusLabel(w.status)}
                  </span>
                  <button type="button" className="wk-lt-unf" onClick={() => void unfollow(w.id)}>
                    Deixar de seguir
                  </button>
                </div>
              ))}
            </div>
          );
        })()
      )}
    </div>
  );
}
