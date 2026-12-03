'use client';

/**
 * IA de escrita no editor:
 *  - "Reescrever": o trecho selecionado ganha uma proposta, mostrada ao lado
 *    do original; o texto só muda quando o autor aceita.
 *  - busca de trechos: a aba Continuidade pede para levar o cursor até uma frase.
 *
 * Cada editor monta um <WritingAiHost>; o botão fica no menu da seleção.
 */
import { notify } from '@/lib/ui/feedback';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { Check, Loader2, RotateCcw, Sparkles, X } from 'lucide-react';
import { NbPortal } from '../history/VersionHistory';
import { ReadAloudHost } from './ReadAloud';

export const REWRITE_CHOICES: { id: string; label: string }[] = [
  { id: 'claro', label: 'Mais claro' },
  { id: 'curto', label: 'Mais curto' },
  { id: 'tenso', label: 'Mais tenso' },
  { id: 'descritivo', label: 'Mais sensorial' },
  { id: 'dialogo', label: 'Em diálogo' },
  { id: 'formal', label: 'Mais formal' },
  { id: 'coloquial', label: 'Mais coloquial' },
  { id: 'pov1', label: '1ª pessoa' },
  { id: 'pov3', label: '3ª pessoa' },
];

interface Req {
  from: number;
  to: number;
  original: string;
  before: string;
  after: string;
}

const openers = new Map<Editor, (r: Req) => void>();

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Botão do menu da seleção. */
export function RewriteButton({ editor, compact }: { editor: Editor; compact?: boolean }) {
  return (
    <button
      type="button"
      title="Reescrever com IA"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        const { from, to } = editor.state.selection;
        const doc = editor.state.doc;
        const original = doc.textBetween(from, to, '\n\n').trim();
        if (original.length < 3) return notify('Selecione um trecho para reescrever.');
        if (original.length > 6000) return notify('Selecione até uns 6 mil caracteres por vez.');
        openers.get(editor)?.({
          from,
          to,
          original,
          before: doc.textBetween(Math.max(0, from - 900), from, '\n\n').slice(-800),
          after: doc.textBetween(to, Math.min(doc.content.size, to + 500), '\n\n').slice(0, 400),
        });
      }}
      className={`nb-ai-btn ${compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-[12px]'}`}
    >
      <Sparkles className="w-3.5 h-3.5" /> Reescrever
    </button>
  );
}

/** Mapa texto → posições do documento (para achar uma frase no editor). */
function findText(editor: Editor, needle: string): { from: number; to: number } | null {
  const norm = (s: string) => s.replace(/[\s ]+/g, ' ').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").toLowerCase();
  const want = norm(needle).trim().replace(/^[.…"']+|[.…"']+$/g, '');
  if (want.length < 3) return null;
  let flat = '';
  const map: number[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text) {
      for (let i = 0; i < node.text.length; i++) {
        flat += node.text[i];
        map.push(pos + i);
      }
    } else if (node.isBlock && flat && !flat.endsWith(' ')) {
      flat += ' ';
      map.push(pos);
    }
  });
  const hay = norm(flat);
  // a IA às vezes cita só parte da frase ou muda a pontuação: tenta o começo
  for (const len of [want.length, 60, 30]) {
    const piece = want.slice(0, len).trim();
    if (piece.length < 3) continue;
    const at = hay.indexOf(piece);
    if (at >= 0) return { from: map[at], to: (map[Math.min(at + piece.length, map.length) - 1] ?? map[at]) + 1 };
  }
  return null;
}

/** Leva o editor da nota até um trecho (pedido pela aba Continuidade). */
export function findInNote(itemId: string, text: string) {
  window.dispatchEvent(new CustomEvent('insight-notebook-find', { detail: { id: itemId, text } }));
}

export function WritingAiHost({ editor, itemId }: { editor: Editor; itemId: string }) {
  const [req, setReq] = useState<Req | null>(null);

  useEffect(() => {
    openers.set(editor, setReq);
    return () => {
      openers.delete(editor);
    };
  }, [editor]);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; text: string }>).detail;
      if (!d || d.id !== itemId || editor.isDestroyed) return;
      const hit = findText(editor, d.text);
      if (!hit) return notify('Não achei esse trecho no texto; talvez ele já tenha mudado.');
      editor.chain().focus().setTextSelection(hit).scrollIntoView().run();
    };
    window.addEventListener('insight-notebook-find', on);
    return () => window.removeEventListener('insight-notebook-find', on);
  }, [editor, itemId]);

  return (
    <>
      <ReadAloudHost editor={editor} />
      {req && <RewritePanel key={`${req.from}-${req.to}`} editor={editor} req={req} onClose={() => setReq(null)} />}
    </>
  );
}

function RewritePanel({ editor, req, onClose }: { editor: Editor; req: Req; onClose: () => void }) {
  const [mode, setMode] = useState<string>('');
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [versions, setVersions] = useState<string[]>([]);
  const [shown, setShown] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // perto da seleção no computador; no celular vira uma folha embaixo
  useLayoutEffect(() => {
    if (window.innerWidth < 760) return setPos(null);
    try {
      const end = editor.view.coordsAtPos(Math.min(req.to, editor.state.doc.content.size));
      const start = editor.view.coordsAtPos(req.from);
      const w = 440;
      const left = Math.max(12, Math.min(window.innerWidth - w - 12, start.left));
      const below = end.bottom + 10;
      const h = boxRef.current?.offsetHeight || 360;
      setPos({ top: below + h > window.innerHeight - 12 ? Math.max(12, start.top - h - 10) : below, left });
    } catch {
      setPos(null);
    }
  }, [editor, req, versions.length, busy]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const run = useCallback(
    async (m = mode) => {
      if (!m && !instruction.trim()) return notify('Escolha um jeito de reescrever ou escreva o pedido.');
      setBusy(true);
      try {
        const res = await fetch('/api/notebook/write', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'rewrite', mode: m, instruction, text: req.original, before: req.before, after: req.after }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) return notify(j.error || 'Não foi possível reescrever agora.');
        setVersions((v) => {
          setShown(v.length);
          return [...v, String(j.text)];
        });
      } finally {
        setBusy(false);
      }
    },
    [mode, instruction, req]
  );

  const accept = () => {
    const text = versions[shown];
    if (!text) return;
    const doc = editor.state.doc;
    const still = req.to <= doc.content.size && doc.textBetween(req.from, req.to, '\n\n').trim() === req.original;
    if (!still) {
      notify('O trecho mudou enquanto a IA trabalhava. Selecione de novo.');
      return onClose();
    }
    const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    const content = paras.length > 1 ? paras.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : esc(paras[0] || text);
    editor.chain().focus().insertContentAt({ from: req.from, to: req.to }, content).run();
    notify('Trecho trocado. Ctrl+Z desfaz.');
    onClose();
  };

  const current = versions[shown];

  return (
    <NbPortal>
    <div className={`nb-ai-sheet ${pos ? '' : 'is-sheet'}`} ref={boxRef} style={pos ? { top: pos.top, left: pos.left } : undefined} role="dialog" aria-label="Reescrever trecho">
      <header className="nb-ai-head">
        <span className="nb-ai-mark">
          <Sparkles className="w-3.5 h-3.5" /> Reescrever
        </span>
        <span className="flex-1" />
        <button type="button" onClick={onClose} aria-label="Fechar" className="nb-ai-x">
          <X className="w-4 h-4" />
        </button>
      </header>

      {!current ? (
        <>
          <div className="nb-ai-chips" role="radiogroup" aria-label="Como reescrever">
            {REWRITE_CHOICES.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={mode === c.id} onClick={() => setMode(mode === c.id ? '' : c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <input
            value={instruction}
            onChange={(e) => setInstruction(e.target.value.slice(0, 300))}
            onKeyDown={(e) => e.key === 'Enter' && !busy && void run()}
            placeholder="Ou peça do seu jeito: sem advérbios, mais melancólico…"
            aria-label="Pedido para a IA"
            className="nb-ai-input"
          />
          <p className="nb-ai-orig" title={req.original}>
            {req.original.length > 220 ? `${req.original.slice(0, 220)}…` : req.original}
          </p>
          <footer className="nb-ai-foot">
            <span className="nb-ai-note">{req.original.split(/\s+/).length} palavras</span>
            <span className="flex-1" />
            <button type="button" className="nb-ai-main" disabled={busy || (!mode && !instruction.trim())} onClick={() => void run()}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} {busy ? 'Escrevendo…' : 'Reescrever'}
            </button>
          </footer>
        </>
      ) : (
        <>
          <div className="nb-ai-compare">
            <div>
              <p className="nb-ai-label">Seu texto</p>
              <div className="nb-ai-text is-old">{req.original}</div>
            </div>
            <div>
              <p className="nb-ai-label">
                Proposta{versions.length > 1 ? ` ${shown + 1} de ${versions.length}` : ''}
                {versions.length > 1 && (
                  <span className="nb-ai-pager">
                    <button type="button" disabled={shown === 0} onClick={() => setShown(shown - 1)} aria-label="Proposta anterior">
                      ‹
                    </button>
                    <button type="button" disabled={shown === versions.length - 1} onClick={() => setShown(shown + 1)} aria-label="Próxima proposta">
                      ›
                    </button>
                  </span>
                )}
              </p>
              <div className="nb-ai-text">{current}</div>
            </div>
          </div>
          <footer className="nb-ai-foot">
            <span className="nb-ai-note">
              {req.original.split(/\s+/).length} → {current.split(/\s+/).length} palavras
            </span>
            <span className="flex-1" />
            <button type="button" onClick={onClose}>
              Descartar
            </button>
            <button type="button" disabled={busy} onClick={() => void run()}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />} Outra
            </button>
            <button type="button" className="nb-ai-main" onClick={accept}>
              <Check className="w-3.5 h-3.5" /> Usar esta
            </button>
          </footer>
        </>
      )}
    </div>
    </NbPortal>
  );
}
