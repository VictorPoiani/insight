'use client';

/**
 * Leitura em voz alta: lê o texto da nota com a voz do próprio navegador
 * (sem custo), destacando o parágrafo da vez. Bom para revisar ritmo e diálogos.
 */
import { notify } from '@/lib/ui/feedback';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { NbPortal } from '../history/VersionHistory';

const openers = new Map<Editor, () => void>();

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** Abre a barra de leitura do editor. */
export function openReadAloud(editor: Editor) {
  if (!canSpeak()) return notify('Este navegador não tem leitura em voz alta.');
  openers.get(editor)?.();
}

interface Block {
  el: HTMLElement;
  /** frases curtas: alguns navegadores cortam falas longas no meio */
  parts: string[];
}

/** destaque do parágrafo lido, como decoração do editor (sobrevive a re-renderizações) */
const TTS_KEY = new PluginKey<DecorationSet>('nbReadAloud');
const ttsPlugin = () =>
  new Plugin<DecorationSet>({
    key: TTS_KEY,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, set) {
        const meta = tr.getMeta(TTS_KEY) as { from: number; to: number } | null | undefined;
        if (meta === null) return DecorationSet.empty;
        if (meta) return DecorationSet.create(tr.doc, [Decoration.node(meta.from, meta.to, { class: 'nb-tts-now' })]);
        return set.map(tr.mapping, tr.doc);
      },
    },
    props: { decorations: (state) => TTS_KEY.getState(state) },
  });

const SPEEDS = [0.8, 1, 1.15, 1.3, 1.6];
const PREF = 'insight-nb-tts';

function splitText(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+(?:[.!?…]+["”»’)]*|$)/g) || [clean];
  const out: string[] = [];
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    if (s.length <= 220) out.push(s);
    else for (const piece of s.split(/(?<=[,;:—])\s+/)) out.push(piece);
  }
  return out;
}

function blocksOf(editor: Editor): Block[] {
  const root = editor.view.dom as HTMLElement;
  return Array.from(root.querySelectorAll<HTMLElement>('p, h1, h2, h3, h4'))
    .map((el) => ({ el, parts: splitText(el.innerText || el.textContent || '') }))
    .filter((b) => b.parts.length);
}

export function ReadAloudHost({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    openers.set(editor, () => setOpen(true));
    return () => {
      openers.delete(editor);
    };
  }, [editor]);
  if (!open) return null;
  return <ReadAloudBar editor={editor} onClose={() => setOpen(false)} />;
}

function ReadAloudBar({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState({ b: 0, p: 0 });
  const [total, setTotal] = useState(0);
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceUri, setVoiceUri] = useState('');
  const blocks = useRef<Block[]>([]);
  const posRef = useRef(pos);
  posRef.current = pos;
  const run = useRef(0); // invalida falas antigas ao pular ou pausar
  const lit = useRef<HTMLElement | null>(null);

  // preferências guardadas no aparelho
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREF) || '{}');
      if (typeof p.rate === 'number') setRate(p.rate);
      if (typeof p.voice === 'string') setVoiceUri(p.voice);
    } catch {
      /* ignora */
    }
  }, []);
  const savePref = (o: { rate?: number; voice?: string }) => {
    try {
      localStorage.setItem(PREF, JSON.stringify({ rate, voice: voiceUri, ...o }));
    } catch {
      /* ignora */
    }
  };

  // vozes em português (carregam de forma assíncrona em alguns navegadores)
  useEffect(() => {
    const load = () => {
      const all = window.speechSynthesis.getVoices();
      const pt = all.filter((v) => v.lang.toLowerCase().startsWith('pt'));
      pt.sort((a, b) => Number(b.lang.toLowerCase() === 'pt-br') - Number(a.lang.toLowerCase() === 'pt-br'));
      setVoices(pt);
    };
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const highlight = (el: HTMLElement | null) => {
    lit.current = el;
    if (editor.isDestroyed) return;
    if (!el) return editor.view.dispatch(editor.state.tr.setMeta(TTS_KEY, null));
    try {
      const $p = editor.state.doc.resolve(editor.view.posAtDOM(el, 0));
      const depth = $p.depth;
      if (depth < 1) return;
      editor.view.dispatch(editor.state.tr.setMeta(TTS_KEY, { from: $p.before(depth), to: $p.after(depth) }).setMeta('addToHistory', false));
    } catch {
      /* bloco sumiu */
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const stop = useCallback(() => {
    run.current++;
    window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  const speakFrom = useCallback(
    (b: number, p: number) => {
      const my = ++run.current;
      window.speechSynthesis.cancel();
      const list = blocks.current;
      if (b >= list.length) {
        setPlaying(false);
        highlight(null);
        setPos({ b: 0, p: 0 });
        return;
      }
      const block = list[b];
      if (!block.el.isConnected) {
        // o texto mudou: relê os blocos e segue do mesmo ponto
        blocks.current = blocksOf(editor);
        setTotal(blocks.current.length);
        if (!blocks.current.length) return stop();
        return speakFrom(Math.min(b, blocks.current.length - 1), 0);
      }
      setPos({ b, p });
      setPlaying(true);
      highlight(block.el);
      const u = new SpeechSynthesisUtterance(block.parts[p]);
      u.lang = 'pt-BR';
      const v = voices.find((x) => x.voiceURI === voiceUri) || voices[0];
      if (v) u.voice = v;
      u.rate = rate;
      // uma pausa curta entre parágrafos, como na leitura de verdade
      const next = () => {
        if (my !== run.current) return;
        if (p + 1 < block.parts.length) speakFrom(b, p + 1);
        else window.setTimeout(() => my === run.current && speakFrom(b + 1, 0), block.el.matches('h1,h2,h3,h4') ? 500 : 250);
      };
      u.onend = next;
      u.onerror = (e) => {
        if (my !== run.current || e.error === 'interrupted' || e.error === 'canceled') return;
        notify('A leitura parou: o navegador recusou a voz.');
        setPlaying(false);
      };
      window.speechSynthesis.speak(u);
    },
    [editor, rate, stop, voiceUri, voices]
  );

  // começa no parágrafo do cursor (ou do começo)
  useEffect(() => {
    if (!TTS_KEY.getState(editor.state)) editor.registerPlugin(ttsPlugin());
    blocks.current = blocksOf(editor);
    setTotal(blocks.current.length);
    if (!blocks.current.length) {
      notify('Não há texto para ler.');
      onClose();
      return;
    }
    let start = 0;
    try {
      const at = editor.view.domAtPos(editor.state.selection.from).node;
      const el = (at.nodeType === 1 ? (at as HTMLElement) : at.parentElement)?.closest('p, h1, h2, h3, h4');
      const i = blocks.current.findIndex((b) => b.el === el);
      if (i > 0) start = i;
    } catch {
      /* começa do início */
    }
    setPos({ b: start, p: 0 });
    return () => {
      run.current++;
      window.speechSynthesis.cancel();
      if (!editor.isDestroyed) editor.unregisterPlugin(TTS_KEY);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // Espaço pausa quando o foco não está no texto; Esc fecha
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const toggle = () => (playing ? stop() : speakFrom(posRef.current.b, posRef.current.p));
  const jump = (d: number) => {
    const b = Math.max(0, Math.min(blocks.current.length - 1, posRef.current.b + d));
    if (playing) speakFrom(b, 0);
    else {
      setPos({ b, p: 0 });
      highlight(blocks.current[b]?.el || null);
    }
  };
  const changeRate = (r: number) => {
    setRate(r);
    savePref({ rate: r });
  };
  // mudar velocidade ou voz no meio: recomeça a frase atual com o novo ajuste
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (playing) speakFrom(posRef.current.b, posRef.current.p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate, voiceUri]);

  return (
    <NbPortal>
      <div className="nb-tts" role="region" aria-label="Leitura em voz alta">
        <Volume2 className="w-4 h-4 shrink-0 text-[var(--nb-hl)]" aria-hidden />
        <button type="button" onClick={() => jump(-1)} aria-label="Parágrafo anterior" className="nb-tts-btn">
          <SkipBack className="w-4 h-4" />
        </button>
        <button type="button" onClick={toggle} aria-label={playing ? 'Pausar' : 'Ouvir'} className="nb-tts-play">
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        <button type="button" onClick={() => jump(1)} aria-label="Próximo parágrafo" className="nb-tts-btn">
          <SkipForward className="w-4 h-4" />
        </button>
        <span className="nb-tts-pos" aria-live="off">
          {Math.min(pos.b + 1, total)}/{total}
        </span>
        <select value={rate} onChange={(e) => changeRate(Number(e.target.value))} aria-label="Velocidade" className="nb-tts-select">
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s.toLocaleString('pt-BR')}×
            </option>
          ))}
        </select>
        {voices.length > 1 && (
          <select
            value={voiceUri || voices[0]?.voiceURI}
            onChange={(e) => {
              setVoiceUri(e.target.value);
              savePref({ voice: e.target.value });
            }}
            aria-label="Voz"
            className="nb-tts-select nb-tts-voice"
          >
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*\(.*\)$/, '')}
              </option>
            ))}
          </select>
        )}
        <button type="button" onClick={onClose} aria-label="Fechar leitura" className="nb-tts-btn">
          <X className="w-4 h-4" />
        </button>
      </div>
    </NbPortal>
  );
}
