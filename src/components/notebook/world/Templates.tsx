'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { fieldType } from '@/lib/notebook/codex';
import { ARTICLE_GROUPS, ARTICLE_TEMPLATES, articleTemplate } from '@/lib/notebook/articleTemplates';
import { Glyph } from '../icons/Glyph';
import { NbPortal } from '../history/VersionHistory';
import { norm } from './worldActions';

/** Escolha do modelo de um verbete novo. */
export function TemplateDialog({ onPick, onClose }: { onPick: (templateId: string | null, title: string) => void; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [q, setQ] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const groups = useMemo(() => {
    const t = norm(q);
    return ARTICLE_GROUPS.map((g) => ({
      name: g.name,
      items: g.ids.map((id) => articleTemplate(id)!).filter((x) => x && (!t || norm(x.name).includes(t) || norm(x.hint).includes(t))),
    })).filter((g) => g.items.length);
  }, [q]);
  const shown = articleTemplate(hover) || null;
  const pick = (id: string | null) => onPick(id, title.trim());

  return (
    <NbPortal>
      <div className="nb-modal-back" onClick={onClose}>
        <div className="nb-modal nb-tpl" role="dialog" aria-label="Novo verbete" onClick={(e) => e.stopPropagation()}>
          <div className="nb-tpl-head">
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 160))}
              onKeyDown={(e) => e.key === 'Enter' && pick(null)}
              placeholder="Nome do verbete"
              aria-label="Nome do verbete"
              className="nb-tpl-title"
              data-big-text
            />
            <p className="text-[13px] text-[var(--nb-ink-3)]">Escolha um modelo: ele traz os campos da Infobox, as seções do texto e perguntas para guiar a escrita.</p>
          </div>
          <div className="nb-tpl-body">
            <div className="nb-tpl-list">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar modelos" aria-label="Filtrar modelos" className="nb-tpl-filter" />
              <button type="button" className="nb-tpl-item" onMouseEnter={() => setHover(null)} onFocus={() => setHover(null)} onClick={() => pick(null)}>
                <span className="nb-tpl-glyph">
                  <Glyph name="note" />
                </span>
                <span>Em branco</span>
              </button>
              {groups.map((g) => (
                <div key={g.name}>
                  <p className="nb-tpl-group">{g.name}</p>
                  {g.items.map((t) => (
                    <button key={t.id} type="button" className="nb-tpl-item" onMouseEnter={() => setHover(t.id)} onFocus={() => setHover(t.id)} onClick={() => pick(t.id)}>
                      <span className="nb-tpl-glyph">
                        <Glyph name={t.glyph} />
                      </span>
                      <span className="min-w-0">
                        <span className="block">{t.name}</span>
                        <span className="nb-tpl-hint">{t.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <div className="nb-tpl-preview" aria-live="polite">
              {shown ? (
                <>
                  <h3 className="nb-world-serif text-[22px] leading-tight">{shown.name}</h3>
                  <p className="mt-1 text-[13px] text-[var(--nb-ink-3)]">{shown.hint}</p>
                  <dl className="nb-tpl-fields">
                    {shown.fields.map((f) => (
                      <div key={f.key}>
                        <dt>{f.label}</dt>
                        <dd>{f.options?.length ? `${f.options.slice(0, 3).join(', ')}…` : fieldType(f.type).label.toLowerCase()}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="nb-wb-h mt-5">Começa com</p>
                  <p className="text-[13px] text-[var(--nb-ink-2)]">{shown.sections.join(', ')}</p>
                  <p className="nb-wb-h mt-5">Uma pergunta para começar</p>
                  <p className="nb-world-serif text-[15px] italic font-normal text-[var(--nb-ink-2)]">{shown.questions[0]}</p>
                </>
              ) : (
                <p className="text-[13px] text-[var(--nb-ink-3)]">
                  {ARTICLE_TEMPLATES.length} modelos, de personagens a sistemas de magia. Passe o mouse sobre um para ver os campos que ele traz. Os campos continuam editáveis depois.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </NbPortal>
  );
}

/** Perguntas-guia do modelo, ao lado do texto do verbete. */
export function TemplateGuide({ templateId }: { templateId?: string }) {
  const t = articleTemplate(templateId);
  const key = `insight-nb-guide:${templateId}`;
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(key) !== 'closed');
    } catch {
      /* ignora */
    }
  }, [key]);
  if (!t) return null;
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(key, open ? 'closed' : 'open');
    } catch {
      /* ignora */
    }
  };
  return (
    <aside className="nb-guide" aria-label="Perguntas para escrever">
      <button type="button" onClick={toggle} aria-expanded={open} className="nb-guide-toggle">
        <span>Perguntas para escrever</span>
        <span className="text-[var(--nb-ink-3)]">{open ? 'Esconder' : t.questions.length}</span>
      </button>
      {open && (
        <ol>
          {t.questions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
      )}
    </aside>
  );
}
