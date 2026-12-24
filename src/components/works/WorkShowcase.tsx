'use client';

/**
 * Vitrine de obras no perfil: um tópico próprio com as capas que o autor
 * escolheu, na ordem que ele quis. O dono edita título, obras e ordem.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, BookOpen, Check, Pencil, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ask, notify } from '@/lib/ui/feedback';
import { kindDef, statusLabel, workHref } from '@/lib/notebook/works';
import type { FeedTabItem } from '@/components/feed/TopicTabsManager';
import { WorkCover } from './WorkCover';
import './works.css';

export const SHOWCASE_TAB_ID = 'obras';

interface ShelfWork {
  id: string;
  title: string;
  kind: string;
  status: string;
  cover_url: string | null;
  cover_color: string | null;
  is_public: boolean;
  visibility?: string;
  updated_at: string;
}
interface Showcase {
  title: string;
  work_ids: string[];
}

/** a aba da vitrine: aparece para quem visita se houver vitrine; para o dono, se ele tiver obras */
export function useShowcaseTab(profileId: string | null | undefined, isOwner: boolean) {
  const [tab, setTab] = useState<FeedTabItem | null>(null);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    if (!profileId) return;
    let live = true;
    const supabase = createClient();
    void (async () => {
      const { data: s } = await supabase.from('notebook_showcases').select('title, work_ids').eq('profile_id', profileId).maybeSingle();
      let show = !!(s && (s as Showcase).work_ids.length);
      if (!show && isOwner) {
        const { count } = await supabase.from('notebook_works').select('id', { count: 'exact', head: true }).eq('profile_id', profileId);
        show = (count || 0) > 0;
      }
      if (live) setTab(show ? { id: SHOWCASE_TAB_ID, label: (s as Showcase | null)?.title || 'Obras', tag: null, color: '#b45309', isDefault: true } : null);
    })();
    return () => {
      live = false;
    };
  }, [profileId, isOwner, rev]);
  return { tab, reload: () => setRev((n) => n + 1) };
}

export function WorkShowcase({ profileId, isOwner, onChanged }: { profileId: string; isOwner: boolean; onChanged?: () => void }) {
  const [show, setShow] = useState<Showcase | null>(null);
  const [works, setWorks] = useState<ShelfWork[] | null>(null);
  const [edit, setEdit] = useState<Showcase | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [{ data: s }, { data: w }] = await Promise.all([
      supabase.from('notebook_showcases').select('title, work_ids').eq('profile_id', profileId).maybeSingle(),
      supabase.from('notebook_works').select('id, title, kind, status, cover_url, cover_color, is_public, visibility, updated_at').eq('profile_id', profileId).order('updated_at', { ascending: false }).limit(100),
    ]);
    setShow((s as Showcase) || null);
    setWorks((w || []) as ShelfWork[]);
  }, [profileId]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!works) return <p className="px-6 py-16 text-center text-xs text-muted">Carregando obras…</p>;

  const byId = new Map(works.map((w) => [w.id, w]));
  const shown = (show?.work_ids || []).map((id) => byId.get(id)).filter((w): w is ShelfWork => !!w && w.is_public && (isOwner || w.visibility !== 'link'));

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    const title = edit.title.trim().slice(0, 60) || 'Obras';
    const { error } = await createClient().from('notebook_showcases').upsert({ profile_id: profileId, title, work_ids: edit.work_ids.slice(0, 24), updated_at: new Date().toISOString() });
    setBusy(false);
    if (error) return notify('Não foi possível salvar a vitrine.', 'error');
    setEdit(null);
    await load();
    onChanged?.();
    notify('Vitrine atualizada.', 'success');
  };
  const removeAll = async () => {
    if (!(await ask({ message: 'Tirar a vitrine do seu perfil? As obras continuam publicadas.', confirmLabel: 'Tirar', danger: true }))) return;
    await createClient().from('notebook_showcases').delete().eq('profile_id', profileId);
    setEdit(null);
    await load();
    onChanged?.();
  };

  if (edit) {
    const pub = works.filter((w) => w.is_public);
    const chosen = edit.work_ids.map((id) => byId.get(id)).filter((w): w is ShelfWork => !!w);
    const rest = pub.filter((w) => !edit.work_ids.includes(w.id));
    const move = (i: number, d: number) => {
      const ids = [...edit.work_ids];
      const j = i + d;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      setEdit({ ...edit, work_ids: ids });
    };
    return (
      <section className="wk-sc-edit">
        <label className="wk-sc-field">
          <span>Nome do tópico</span>
          <input value={edit.title} maxLength={60} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="Obras" />
        </label>
        <p className="wk-sc-hint">Escolha as obras e a ordem. Só obras visíveis aparecem para quem visita.</p>
        {chosen.length > 0 && (
          <ol className="wk-sc-list">
            {chosen.map((w, i) => (
              <li key={w.id}>
                <WorkCover title={w.title} kind={w.kind} cover={w.cover_url} color={w.cover_color} size="sm" />
                <span className="wk-sc-name">
                  {w.title}
                  {!w.is_public && <small> · oculta</small>}
                </span>
                <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button type="button" aria-label="Descer" disabled={i === chosen.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button type="button" aria-label="Tirar da vitrine" onClick={() => setEdit({ ...edit, work_ids: edit.work_ids.filter((x) => x !== w.id) })}>
                  <X className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ol>
        )}
        {rest.length > 0 && (
          <>
            <p className="wk-sc-sub">Suas outras obras</p>
            <ul className="wk-sc-list">
              {rest.map((w) => (
                <li key={w.id}>
                  <WorkCover title={w.title} kind={w.kind} cover={w.cover_url} color={w.cover_color} size="sm" />
                  <span className="wk-sc-name">{w.title}</span>
                  <button
                    type="button"
                    className="wk-sc-add"
                    disabled={edit.work_ids.length >= 24}
                    onClick={() => setEdit({ ...edit, work_ids: [...edit.work_ids, w.id] })}
                  >
                    Pôr na vitrine
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {!pub.length && <p className="wk-sc-hint">Nenhuma obra visível ainda. Publique pelo Sonnet (“Publicar no Insight”).</p>}
        <footer className="wk-sc-foot">
          {show && (
            <button type="button" className="wk-btn is-ghost" onClick={() => void removeAll()}>
              Tirar vitrine do perfil
            </button>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" className="wk-btn" onClick={() => setEdit(null)}>
            Cancelar
          </button>
          <button type="button" className="wk-btn is-main" disabled={busy} onClick={() => void save()}>
            <Check className="w-4 h-4" /> Salvar vitrine
          </button>
        </footer>
      </section>
    );
  }

  return (
    <section className="wk-sc">
      {isOwner && (
        <div className="wk-sc-bar">
          <span>{show ? 'Esta é a sua vitrine. Escolha quais obras aparecem e em que ordem.' : 'Monte a vitrine com suas obras publicadas.'}</span>
          <button
            type="button"
            className="wk-btn"
            onClick={() => setEdit({ title: show?.title || 'Obras', work_ids: show ? [...show.work_ids] : works.filter((w) => w.is_public).map((w) => w.id).slice(0, 24) })}
          >
            <Pencil className="w-4 h-4" /> {show ? 'Editar vitrine' : 'Montar vitrine'}
          </button>
        </div>
      )}
      {shown.length ? (
        <div className="wk-shelf-grid">
          {shown.map((w) => (
            <Link key={w.id} href={workHref(w.id)} className="wk-shelf-item">
              <WorkCover title={w.title} kind={w.kind} cover={w.cover_url} color={w.cover_color} size="md" />
              <span className="wk-shelf-t">{w.title}</span>
              <span className="wk-shelf-m">
                {kindDef(w.kind).label} · {statusLabel(w.status)}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="wk-sc-empty">
          <BookOpen className="w-5 h-5" />
          {isOwner ? 'Sua vitrine ainda está vazia.' : 'Nenhuma obra por aqui ainda.'}
        </p>
      )}
    </section>
  );
}
