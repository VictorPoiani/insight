'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpAZ,
  Bold,
  Columns3,
  Download,
  Italic,
  PaintBucket,
  Redo2,
  Rows3,
  Sigma,
  Strikethrough,
  Type,
  Undo2,
  MoreHorizontal,
} from 'lucide-react';
import type { NotebookItem } from '@/lib/notebook/types';
import type { NotebookApi } from '@/lib/notebook/useNotebook';
import {
  type Align,
  type NumFmt,
  type SheetCell,
  type SheetData,
  SHEET_FUNCTIONS,
  SHEET_MAX_COLS,
  SHEET_MAX_ROWS,
  SheetEngine,
  addr,
  colIndex,
  colName,
  formatValue,
  isErrorVal,
  parseAddr,
  readSheet,
  sheetToCsv,
  sheetToMarkdown,
  shiftFormula,
} from '@/lib/notebook/sheet';
import { useNotebookMenu } from '../menu/ContextMenu';

const ROW_H = 28;
const HEAD_W = 46;
const DEF_W = 112;
const COLORS = ['', '#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#ddd6fe', '#fecaca', '#e5e7eb', '#1e293b'];
const INKS = ['', '#dc2626', '#16a34a', '#2563eb', '#9333ea', '#ea580c', '#64748b'];
const FMTS: { id: NumFmt; label: string }[] = [
  { id: 'auto', label: 'Automático' },
  { id: 'num', label: 'Número 1.234,56' },
  { id: 'int', label: 'Inteiro 1.235' },
  { id: 'brl', label: 'Moeda R$' },
  { id: 'pct', label: 'Porcentagem %' },
];

type Pos = { r: number; c: number };
type Sel = { a: Pos; f: Pos };
type Edit = { r: number; c: number; text: string; caret?: 'end' } | null;

const norm = (s: Sel) => ({ r1: Math.min(s.a.r, s.f.r), r2: Math.max(s.a.r, s.f.r), c1: Math.min(s.a.c, s.f.c), c2: Math.max(s.a.c, s.f.c) });

/** Reescreve referências de uma fórmula (inserir/excluir linhas e colunas). */
function remapRefs(raw: string, fn: (r: number, c: number) => Pos | null): string {
  if (!raw.startsWith('=')) return raw;
  let inStr = false;
  let out = '';
  const re = /(\$?)([A-Za-z]{1,2})(\$?)(\d{1,5})(?![A-Za-z0-9(])/y;
  for (let i = 1; i < raw.length; ) {
    const ch = raw[i];
    if (ch === '"') {
      inStr = !inStr;
      out += ch;
      i++;
      continue;
    }
    if (!inStr && /[A-Za-z$]/.test(ch) && !/[A-Za-zÀ-ú0-9_.]/.test(raw[i - 1] || '')) {
      re.lastIndex = i;
      const m = re.exec(raw);
      if (m) {
        const p = fn(Number(m[4]) - 1, colIndex(m[2]));
        out += p ? `${m[1]}${colName(p.c)}${m[3]}${p.r + 1}` : '#REF!';
        i = re.lastIndex;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return '=' + out;
}

function moveCells(d: SheetData, fn: (r: number, c: number) => Pos | null): SheetData {
  const cells: Record<string, SheetCell> = {};
  for (const [k, cell] of Object.entries(d.cells)) {
    const p = parseAddr(k);
    if (!p) continue;
    const to = fn(p.r, p.c);
    if (!to) continue;
    cells[addr(to.r, to.c)] = { ...cell, v: remapRefs(cell.v, fn) };
  }
  return { ...d, cells };
}

export function SheetStudio({ item, api, onRename }: { item: NotebookItem; api: NotebookApi; onRename: (t: string) => void }) {
  const [data, setData] = useState<SheetData>(() => readSheet((item.data as Record<string, unknown>)?.sheet));
  const [sel, setSel] = useState<Sel>({ a: { r: 0, c: 0 }, f: { r: 0, c: 0 } });
  const [edit, setEdit] = useState<Edit>(null);
  const [pop, setPop] = useState<null | 'fill' | 'ink' | 'fmt' | 'fx' | 'more'>(null);
  const [scroll, setScroll] = useState({ top: 0, h: 600 });
  const undo = useRef<SheetData[]>([]);
  const redo = useRef<SheetData[]>([]);
  const gridRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  const menu = useNotebookMenu();

  const engine = useMemo(() => new SheetEngine(data), [data]);
  const width = (c: number) => data.colW?.[c] ?? DEF_W;
  const colX = useMemo(() => {
    const xs = [0];
    for (let c = 0; c < data.cols; c++) xs.push(xs[c] + (data.colW?.[c] ?? DEF_W));
    return xs;
  }, [data.cols, data.colW]);

  // ------------------------------------------------------------ salvar
  const first = useRef(true);
  const adopted = useRef(false);
  const lastOut = useRef(JSON.stringify((item.data as Record<string, unknown>)?.sheet ?? null));
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (adopted.current) {
      adopted.current = false;
      return;
    }
    const sheet = data;
    lastOut.current = JSON.stringify(sheet);
    api.update(item.id, { data: { ...(item.data || {}), sheet }, content: sheetToMarkdown(sheet) }, { debounce: 500, fresh: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  // outra aba gravou a planilha: troca os dados sem remontar (a célula em edição continua)
  const extSheet = (item.data as Record<string, unknown>)?.sheet;
  useEffect(() => {
    const j = JSON.stringify(extSheet ?? null);
    if (j === lastOut.current) return;
    lastOut.current = j;
    adopted.current = true;
    setData(readSheet(extSheet));
  }, [extSheet]);

  const commit = useCallback((next: SheetData | ((d: SheetData) => SheetData)) => {
    setData((prev) => {
      const n = typeof next === 'function' ? next(prev) : next;
      if (n === prev) return prev;
      undo.current.push(prev);
      if (undo.current.length > 120) undo.current.shift();
      redo.current = [];
      return n;
    });
  }, []);

  const doUndo = () => {
    const p = undo.current.pop();
    if (!p) return;
    redo.current.push(data);
    setData(p);
  };
  const doRedo = () => {
    const n = redo.current.pop();
    if (!n) return;
    undo.current.push(data);
    setData(n);
  };

  const setCells = (patch: (cell: SheetCell, r: number, c: number) => SheetCell | null, range = norm(sel)) =>
    commit((d) => {
      const cells = { ...d.cells };
      for (let r = range.r1; r <= range.r2; r++)
        for (let c = range.c1; c <= range.c2; c++) {
          const k = addr(r, c);
          const n = patch(cells[k] || { v: '' }, r, c);
          if (!n || (!n.v && Object.keys(n).length === 1)) delete cells[k];
          else cells[k] = n;
        }
      return { ...d, cells };
    });

  const writeValue = (r: number, c: number, v: string) => setCells((cell) => ({ ...cell, v }), { r1: r, r2: r, c1: c, c2: c });

  // ------------------------------------------------------------ seleção e rolagem
  const cur = sel.f;
  const curCell = data.cells[addr(sel.a.r, sel.a.c)];
  const ensureVisible = useCallback(
    (p: Pos) => {
      const el = gridRef.current;
      if (!el) return;
      const top = p.r * ROW_H;
      const headH = ROW_H;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + ROW_H > el.scrollTop + el.clientHeight - headH) el.scrollTop = top + ROW_H - el.clientHeight + headH;
      const left = colX[p.c];
      const right = colX[p.c + 1];
      if (left < el.scrollLeft) el.scrollLeft = left;
      else if (right > el.scrollLeft + el.clientWidth - HEAD_W) el.scrollLeft = right - el.clientWidth + HEAD_W;
    },
    [colX]
  );

  const go = (p: Pos, extend = false) => {
    const q = { r: Math.max(0, Math.min(data.rows - 1, p.r)), c: Math.max(0, Math.min(data.cols - 1, p.c)) };
    setSel((s) => (extend ? { a: s.a, f: q } : { a: q, f: q }));
    ensureVisible(q);
  };

  // ------------------------------------------------------------ edição
  const startEdit = (text?: string) => {
    const { r, c } = sel.a;
    setEdit({ r, c, text: text ?? data.cells[addr(r, c)]?.v ?? '', caret: 'end' });
  };
  const finishEdit = (move?: Pos) => {
    if (!edit) return;
    if ((data.cells[addr(edit.r, edit.c)]?.v ?? '') !== edit.text) writeValue(edit.r, edit.c, edit.text);
    setEdit(null);
    if (move) go(move);
    requestAnimationFrame(() => gridRef.current?.focus({ preventScroll: true }));
  };
  useLayoutEffect(() => {
    if (edit && document.activeElement !== barRef.current) editRef.current?.focus();
  }, [edit?.r, edit?.c]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Fórmula esperando uma referência: clicar numa célula insere o endereço. */
  const wantsRef = (t: string) => t.startsWith('=') && /[=(;,+\-*/^&<>:]\s*$/.test(t);

  const onKey = (e: React.KeyboardEvent) => {
    if (edit) return;
    const mod = e.ctrlKey || e.metaKey;
    const { r, c } = sel.f;
    const k = e.key;
    if (mod && k.toLowerCase() === 'z') return e.preventDefault(), e.shiftKey ? doRedo() : doUndo();
    if (mod && k.toLowerCase() === 'y') return e.preventDefault(), doRedo();
    if (mod && k.toLowerCase() === 'b') return e.preventDefault(), toggle('b');
    if (mod && k.toLowerCase() === 'i') return e.preventDefault(), toggle('i');
    if (mod && k.toLowerCase() === 'a') return e.preventDefault(), setSel({ a: { r: 0, c: 0 }, f: { r: data.rows - 1, c: data.cols - 1 } });
    if (mod && k.toLowerCase() === 'd') return e.preventDefault(), fillDown();
    if (mod && k.toLowerCase() === 'r') return e.preventDefault(), fillRight();
    if (mod && k === '\\') return e.preventDefault(), setCells((cell) => (cell.v ? { v: cell.v } : null));
    if (e.altKey && e.shiftKey && e.code === 'Digit5') return e.preventDefault(), toggle('s');
    if (mod && e.shiftKey) {
      const fmtKey: Record<string, NumFmt> = { Digit1: 'num', Digit4: 'brl', Digit5: 'pct', Digit6: 'int', Digit0: 'auto' };
      if (fmtKey[e.code]) return e.preventDefault(), setFmt(fmtKey[e.code]);
      const al: Record<string, Align> = { KeyL: 'l', KeyE: 'c', KeyR: 'r' };
      if (al[e.code]) return e.preventDefault(), setAlign(al[e.code]);
    }
    if (k === ' ' && e.shiftKey && !mod) return e.preventDefault(), setSel({ a: { r: sel.a.r, c: 0 }, f: { r: sel.f.r, c: data.cols - 1 } });
    if (k === ' ' && mod) return e.preventDefault(), setSel({ a: { r: 0, c: sel.a.c }, f: { r: data.rows - 1, c: sel.f.c } });
    if (k === 'Escape' && pop) return e.preventDefault(), setPop(null);
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      const step = mod ? 1000 : 1;
      const d = k === 'ArrowUp' ? { r: -step, c: 0 } : k === 'ArrowDown' ? { r: step, c: 0 } : k === 'ArrowLeft' ? { r: 0, c: -step } : { r: 0, c: step };
      return go({ r: r + d.r, c: c + d.c }, e.shiftKey);
    }
    if (k === 'Tab') return e.preventDefault(), go({ r: sel.a.r, c: sel.a.c + (e.shiftKey ? -1 : 1) });
    if (k === 'Enter') return e.preventDefault(), e.shiftKey ? go({ r: sel.a.r - 1, c: sel.a.c }) : startEdit();
    if (k === 'F2') return e.preventDefault(), startEdit();
    if (k === 'Delete' || k === 'Backspace') return e.preventDefault(), setCells((cell) => ({ ...cell, v: '' }));
    if (k === 'Home') return e.preventDefault(), go({ r: mod ? 0 : r, c: 0 }, e.shiftKey);
    if (k === 'End') return e.preventDefault(), go({ r: mod ? data.rows - 1 : r, c: data.cols - 1 }, e.shiftKey);
    if (k === 'PageDown' || k === 'PageUp') return e.preventDefault(), go({ r: r + (k === 'PageDown' ? 20 : -20), c }, e.shiftKey);
    if (!mod && !e.altKey && k.length === 1) {
      e.preventDefault();
      startEdit(k);
    }
  };

  const onEditKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!edit) return;
    if (e.key === 'Enter') return e.preventDefault(), finishEdit({ r: edit.r + (e.shiftKey ? -1 : 1), c: edit.c });
    if (e.key === 'Tab') return e.preventDefault(), finishEdit({ r: edit.r, c: edit.c + (e.shiftKey ? -1 : 1) });
    if (e.key === 'Escape') {
      e.preventDefault();
      setEdit(null);
      gridRef.current?.focus({ preventScroll: true });
    }
  };

  // ------------------------------------------------------------ formatação
  const toggle = (key: 'b' | 'i' | 's') => {
    const on = !curCell?.[key];
    setCells((cell) => ({ ...cell, [key]: on || undefined }));
  };
  const setAlign = (al: Align) => setCells((cell) => ({ ...cell, al: cell.al === al ? undefined : al }));
  const setFmt = (fmt: NumFmt) => (setCells((cell) => ({ ...cell, fmt: fmt === 'auto' ? undefined : fmt })), setPop(null));
  const setColor = (key: 'bg' | 'fc', v: string) => (setCells((cell) => ({ ...cell, [key]: v || undefined })), setPop(null));

  const fillDown = () => {
    const n = norm(sel);
    if (n.r1 === n.r2) return;
    setCells((_cell, r, c) => {
      const src = data.cells[addr(n.r1, c)];
      return src ? { ...src, v: shiftFormula(src.v, r - n.r1, 0) } : null;
    }, { ...n, r1: n.r1 + 1 });
  };

  const fillRight = () => {
    const n = norm(sel);
    if (n.c1 === n.c2) return;
    setCells((_cell, r, c) => {
      const src = data.cells[addr(r, n.c1)];
      return src ? { ...src, v: shiftFormula(src.v, 0, c - n.c1) } : null;
    }, { ...n, c1: n.c1 + 1 });
  };

  // ------------------------------------------------------------ linhas e colunas
  const insertRow = (at: number) =>
    commit((d) => ({ ...moveCells(d, (r, c) => ({ r: r >= at ? r + 1 : r, c })), rows: Math.min(SHEET_MAX_ROWS, d.rows + 1) }));
  const deleteRow = (at: number) =>
    commit((d) => ({ ...moveCells(d, (r, c) => (r === at ? null : { r: r > at ? r - 1 : r, c })), rows: Math.max(1, d.rows - 1) }));
  const insertCol = (at: number) =>
    commit((d) => {
      const m = moveCells(d, (r, c) => ({ r, c: c >= at ? c + 1 : c }));
      const colW: Record<string, number> = {};
      for (const [k, w] of Object.entries(d.colW || {})) colW[+k >= at ? +k + 1 : +k] = w;
      return { ...m, colW, cols: Math.min(SHEET_MAX_COLS, d.cols + 1) };
    });
  const deleteCol = (at: number) =>
    commit((d) => {
      const m = moveCells(d, (r, c) => (c === at ? null : { r, c: c > at ? c - 1 : c }));
      const colW: Record<string, number> = {};
      for (const [k, w] of Object.entries(d.colW || {})) if (+k !== at) colW[+k > at ? +k - 1 : +k] = w;
      return { ...m, colW, cols: Math.max(1, d.cols - 1) };
    });

  const sortBy = (col: number, dir: 1 | -1) =>
    commit((d) => {
      const start = d.header ? 1 : 0;
      let last = start - 1;
      for (const k of Object.keys(d.cells)) {
        const p = parseAddr(k);
        if (p && d.cells[k]?.v) last = Math.max(last, p.r);
      }
      if (last <= start) return d;
      const eng = new SheetEngine(d);
      const rows = Array.from({ length: last - start + 1 }, (_, i) => start + i);
      const key = (r: number) => eng.value(r, col);
      rows.sort((x, y) => {
        const a = key(x);
        const b = key(y);
        if (a == null || a === '') return 1;
        if (b == null || b === '') return -1;
        if (typeof a === 'number' && typeof b === 'number') return (a - b) * dir;
        return String(a).localeCompare(String(b), 'pt-BR', { numeric: true }) * dir;
      });
      const map = new Map(rows.map((from, i) => [from, start + i]));
      const cells: Record<string, SheetCell> = {};
      for (const [k, cell] of Object.entries(d.cells)) {
        const p = parseAddr(k);
        if (!p) continue;
        const to = map.get(p.r) ?? p.r;
        cells[addr(to, p.c)] = { ...cell, v: shiftFormula(cell.v, to - p.r, 0) };
      }
      return { ...d, cells };
    });

  const rowMenu = (e: React.MouseEvent, r: number) =>
    menu?.open(e, [
      { label: 'Inserir linha acima', icon: <Rows3 />, run: () => insertRow(r) },
      { label: 'Inserir linha abaixo', icon: <Rows3 />, run: () => insertRow(r + 1) },
      'sep',
      { label: 'Excluir linha', danger: true, run: () => deleteRow(r) },
    ], `Linha ${r + 1}`);
  const colMenu = (e: React.MouseEvent, c: number) =>
    menu?.open(e, [
      { label: 'Ordenar A → Z', icon: <ArrowDownAZ />, run: () => sortBy(c, 1) },
      { label: 'Ordenar Z → A', icon: <ArrowUpAZ />, run: () => sortBy(c, -1) },
      'sep',
      { label: 'Inserir coluna à esquerda', icon: <Columns3 />, run: () => insertCol(c) },
      { label: 'Inserir coluna à direita', icon: <Columns3 />, run: () => insertCol(c + 1) },
      { label: 'Ajustar largura ao conteúdo', run: () => autoWidth(c) },
      'sep',
      { label: 'Excluir coluna', danger: true, run: () => deleteCol(c) },
    ], `Coluna ${colName(c)}`);
  const cellMenu = (e: React.MouseEvent) =>
    menu?.open(e, [
      { label: 'Recortar', shortcut: 'Ctrl+X', run: () => void clip('cut') },
      { label: 'Copiar', shortcut: 'Ctrl+C', run: () => void clip('copy') },
      { label: 'Colar', shortcut: 'Ctrl+V', run: () => void navigator.clipboard?.readText().then(pasteText).catch(() => undefined) },
      'sep',
      { label: 'Preencher para baixo', shortcut: 'Ctrl+D', run: fillDown },
      { label: 'Limpar conteúdo', shortcut: 'Del', run: () => setCells((cell) => ({ ...cell, v: '' })) },
      { label: 'Limpar formatação', run: () => setCells((cell) => ({ v: cell.v })) },
      'sep',
      { label: 'Inserir linha acima', run: () => insertRow(norm(sel).r1) },
      { label: 'Inserir coluna à esquerda', run: () => insertCol(norm(sel).c1) },
    ]);

  const autoWidth = (c: number) => {
    let max = 60;
    const ctx = document.createElement('canvas').getContext('2d');
    if (ctx) ctx.font = '13px Inter, system-ui, sans-serif';
    for (let r = 0; r < data.rows; r++) {
      const cell = data.cells[addr(r, c)];
      if (!cell?.v) continue;
      const t = formatValue(engine.value(r, c), cell.fmt);
      max = Math.max(max, (ctx?.measureText(t).width ?? t.length * 7) + 22);
    }
    commit((d) => ({ ...d, colW: { ...d.colW, [c]: Math.min(480, Math.ceil(max)) } }));
  };

  // ------------------------------------------------------------ área de transferência
  const selectionText = () => {
    const n = norm(sel);
    const lines: string[] = [];
    for (let r = n.r1; r <= n.r2; r++) {
      const row: string[] = [];
      for (let c = n.c1; c <= n.c2; c++) row.push(formatValue(engine.value(r, c), data.cells[addr(r, c)]?.fmt));
      lines.push(row.join('\t'));
    }
    return lines.join('\n');
  };
  const clipBuf = useRef<{ text: string; cells: (SheetCell | undefined)[][]; origin: Pos } | null>(null);
  const clip = async (kind: 'copy' | 'cut') => {
    const n = norm(sel);
    const cells: (SheetCell | undefined)[][] = [];
    for (let r = n.r1; r <= n.r2; r++) {
      const row: (SheetCell | undefined)[] = [];
      for (let c = n.c1; c <= n.c2; c++) row.push(data.cells[addr(r, c)]);
      cells.push(row);
    }
    const text = selectionText();
    clipBuf.current = { text, cells, origin: { r: n.r1, c: n.c1 } };
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      /* sem permissão: o evento copy cobre */
    }
    if (kind === 'cut') setCells((cell) => ({ ...cell, v: '' }));
  };
  const pasteText = (text: string) => {
    const at = norm(sel);
    const buf = clipBuf.current;
    if (buf && buf.text === text) {
      const dr = at.r1 - buf.origin.r;
      const dc = at.c1 - buf.origin.c;
      commit((d) => {
        const cells = { ...d.cells };
        buf.cells.forEach((row, i) =>
          row.forEach((cell, j) => {
            const k = addr(at.r1 + i, at.c1 + j);
            if (cell) cells[k] = { ...cell, v: shiftFormula(cell.v, dr, dc) };
            else delete cells[k];
          })
        );
        return { ...d, cells, rows: Math.max(d.rows, at.r1 + buf.cells.length), cols: Math.min(SHEET_MAX_COLS, Math.max(d.cols, at.c1 + (buf.cells[0]?.length || 0))) };
      });
      return;
    }
    const rows = text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    commit((d) => {
      const cells = { ...d.cells };
      rows.forEach((row, i) =>
        row.forEach((v, j) => {
          const k = addr(at.r1 + i, at.c1 + j);
          if (v) cells[k] = { ...(cells[k] || {}), v };
          else if (cells[k]) cells[k] = { ...cells[k], v: '' };
        })
      );
      return {
        ...d,
        cells,
        rows: Math.min(SHEET_MAX_ROWS, Math.max(d.rows, at.r1 + rows.length)),
        cols: Math.min(SHEET_MAX_COLS, Math.max(d.cols, at.c1 + Math.max(...rows.map((r) => r.length)))),
      };
    });
  };

  // ------------------------------------------------------------ mouse
  const cellAt = (e: React.PointerEvent | PointerEvent): Pos | null => {
    const el = (e.target as HTMLElement).closest?.('[data-rc]') as HTMLElement | null;
    if (!el) return null;
    const [r, c] = el.dataset.rc!.split(':').map(Number);
    return { r, c };
  };
  const onCellDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = cellAt(e);
    if (!p) return;
    if (edit && wantsRef(edit.text)) {
      e.preventDefault();
      setEdit({ ...edit, text: edit.text + addr(p.r, p.c) });
      requestAnimationFrame(() => editRef.current?.focus());
      return;
    }
    if (edit) finishEdit();
    go(p, e.shiftKey);
    dragging.current = true;
    gridRef.current?.focus({ preventScroll: true });
  };
  const onCellMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-rc]') as HTMLElement | null;
    if (!el) return;
    const [r, c] = el.dataset.rc!.split(':').map(Number);
    if (r !== sel.f.r || c !== sel.f.c) setSel((s) => ({ a: s.a, f: { r, c } }));
  };
  useEffect(() => {
    const up = () => (dragging.current = false);
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const startResize = (e: React.PointerEvent, c: number) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const w0 = width(c);
    let last = w0;
    const move = (ev: PointerEvent) => {
      last = Math.max(40, Math.min(600, w0 + ev.clientX - x0));
      setData((d) => ({ ...d, colW: { ...d.colW, [c]: last } }));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      undo.current.push({ ...data });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ------------------------------------------------------------ desenho
  const range = norm(sel);
  const r0 = Math.max(0, Math.floor(scroll.top / ROW_H) - 8);
  const r1 = Math.min(data.rows, Math.ceil((scroll.top + scroll.h) / ROW_H) + 8);
  const totalW = colX[data.cols];
  const inRange = (r: number, c: number) => r >= range.r1 && r <= range.r2 && c >= range.c1 && c <= range.c2;

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const on = () => setScroll({ top: el.scrollTop, h: el.clientHeight });
    on();
    el.addEventListener('scroll', on, { passive: true });
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => (el.removeEventListener('scroll', on), ro.disconnect());
  }, []);

  const stats = useMemo(() => {
    if (range.r1 === range.r2 && range.c1 === range.c2) return null;
    let sum = 0;
    let n = 0;
    let count = 0;
    for (let r = range.r1; r <= Math.min(range.r2, data.rows - 1); r++)
      for (let c = range.c1; c <= range.c2; c++) {
        const v = engine.value(r, c);
        if (v != null && v !== '') count++;
        if (typeof v === 'number') (sum += v), n++;
      }
    return { sum, avg: n ? sum / n : 0, n, count };
  }, [range.r1, range.r2, range.c1, range.c2, engine, data.rows]);

  const nameBox = range.r1 === range.r2 && range.c1 === range.c2 ? addr(range.r1, range.c1) : `${addr(range.r1, range.c1)}:${addr(range.r2, range.c2)}`;
  const barValue = edit ? edit.text : data.cells[addr(sel.a.r, sel.a.c)]?.v ?? '';

  const download = () => {
    const blob = new Blob(['﻿' + sheetToCsv(data)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${item.title || 'planilha'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const Tb = ({ label, on, onClick, children, disabled, hide }: { label: string; on?: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean; hide?: boolean }) => (
    <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick} className={hide ? 'nb-sh-tb nb-sh-wide' : 'nb-sh-tb'} data-on={on || undefined}>
      {children}
    </button>
  );

  return (
    <div className="nb-sheet-app">
      <div className="nb-sh-head">
        <input className="nb-sh-title" defaultValue={item.title} aria-label="Nome da planilha" onBlur={(e) => e.target.value.trim() && e.target.value !== item.title && onRename(e.target.value.trim())} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
      </div>

      <div className="nb-sh-toolbar" role="toolbar" aria-label="Formatação da planilha">
        <Tb label="Desfazer (Ctrl+Z)" onClick={doUndo} disabled={!undo.current.length}>
          <Undo2 />
        </Tb>
        <Tb label="Refazer (Ctrl+Y)" onClick={doRedo} disabled={!redo.current.length}>
          <Redo2 />
        </Tb>
        <i className="nb-sh-sep" />
        <div className="nb-sh-popwrap">
          <button type="button" className="nb-sh-tb nb-sh-fmtbtn" onMouseDown={(e) => e.preventDefault()} onClick={() => setPop(pop === 'fmt' ? null : 'fmt')} aria-haspopup="menu">
            {FMTS.find((f) => f.id === (curCell?.fmt || 'auto'))!.label.split(' ')[0]} ▾
          </button>
          {pop === 'fmt' && (
            <div className="nb-sh-pop" role="menu">
              {FMTS.map((f) => (
                <button key={f.id} type="button" role="menuitem" className="nb-sh-popitem" data-on={(curCell?.fmt || 'auto') === f.id || undefined} onClick={() => setFmt(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <i className="nb-sh-sep" />
        <Tb label="Negrito (Ctrl+B)" on={!!curCell?.b} onClick={() => toggle('b')}>
          <Bold />
        </Tb>
        <Tb label="Itálico (Ctrl+I)" on={!!curCell?.i} onClick={() => toggle('i')}>
          <Italic />
        </Tb>
        <Tb hide label="Tachado" on={!!curCell?.s} onClick={() => toggle('s')}>
          <Strikethrough />
        </Tb>
        <div className="nb-sh-popwrap">
          <Tb label="Cor do texto" onClick={() => setPop(pop === 'ink' ? null : 'ink')}>
            <Type style={{ color: curCell?.fc || undefined }} />
          </Tb>
          {pop === 'ink' && (
            <div className="nb-sh-pop nb-sh-swatches">
              {INKS.map((c) => (
                <button key={c || 'none'} type="button" aria-label={c || 'Padrão'} className="nb-sh-sw" style={{ background: c || undefined }} data-none={!c || undefined} onClick={() => setColor('fc', c)} />
              ))}
            </div>
          )}
        </div>
        <div className="nb-sh-popwrap">
          <Tb label="Cor de preenchimento" onClick={() => setPop(pop === 'fill' ? null : 'fill')}>
            <PaintBucket />
          </Tb>
          {pop === 'fill' && (
            <div className="nb-sh-pop nb-sh-swatches">
              {COLORS.map((c) => (
                <button key={c || 'none'} type="button" aria-label={c || 'Sem cor'} className="nb-sh-sw" style={{ background: c || undefined }} data-none={!c || undefined} onClick={() => setColor('bg', c)} />
              ))}
            </div>
          )}
        </div>
        <i className="nb-sh-sep" />
        <Tb hide label="Alinhar à esquerda" on={curCell?.al === 'l'} onClick={() => setAlign('l')}>
          <AlignLeft />
        </Tb>
        <Tb hide label="Centralizar" on={curCell?.al === 'c'} onClick={() => setAlign('c')}>
          <AlignCenter />
        </Tb>
        <Tb hide label="Alinhar à direita" on={curCell?.al === 'r'} onClick={() => setAlign('r')}>
          <AlignRight />
        </Tb>
        <i className="nb-sh-sep" />
        <Tb hide label="Ordenar A → Z pela coluna" onClick={() => sortBy(sel.a.c, 1)}>
          <ArrowDownAZ />
        </Tb>
        <Tb hide label="Ordenar Z → A pela coluna" onClick={() => sortBy(sel.a.c, -1)}>
          <ArrowUpAZ />
        </Tb>
        <Tb hide label="Primeira linha como cabeçalho" on={data.header} onClick={() => commit((d) => ({ ...d, header: !d.header }))}>
          <Rows3 />
        </Tb>
        <div className="nb-sh-popwrap">
          <Tb label="Funções" on={pop === 'fx'} onClick={() => setPop(pop === 'fx' ? null : 'fx')}>
            <Sigma />
          </Tb>
          {pop === 'fx' && (
            <div className="nb-sh-pop nb-sh-fx" role="menu">
              <p className="nb-sh-fxhint">Comece com “=”. Separe argumentos com “;”. Clique numa célula enquanto escreve para inserir o endereço.</p>
              <p className="nb-sh-fxhint">
                <b>Atalhos:</b> Ctrl+B/I negrito/itálico · Alt+Shift+5 tachado · Ctrl+Shift+4 R$ · Ctrl+Shift+5 % · Ctrl+Shift+1 número · Ctrl+Shift+L/E/R alinhar · Ctrl+D/R preencher ↓/→ · Ctrl+\ limpar formato · Shift+Espaço linha · Ctrl+Espaço coluna · Ctrl+setas pular · F2 editar
              </p>
              {SHEET_FUNCTIONS.map(([name, desc, ex]) => (
                <button
                  key={name}
                  type="button"
                  role="menuitem"
                  className="nb-sh-popitem"
                  onClick={() => {
                    setPop(null);
                    const fn = name.split(' ')[0];
                    setEdit({ r: sel.a.r, c: sel.a.c, text: `=${fn}(`, caret: 'end' });
                  }}
                >
                  <b>{name}</b>
                  <span>{desc}</span>
                  <code>={ex}</code>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="nb-sh-popwrap nb-sh-more">
          <Tb label="Mais opções" on={pop === 'more'} onClick={() => setPop(pop === 'more' ? null : 'more')}>
            <MoreHorizontal />
          </Tb>
          {pop === 'more' && (
            <div className="nb-sh-pop" role="menu">
              {(
                [
                  ['Tachado', () => toggle('s'), !!curCell?.s],
                  ['Alinhar à esquerda', () => setAlign('l'), curCell?.al === 'l'],
                  ['Centralizar', () => setAlign('c'), curCell?.al === 'c'],
                  ['Alinhar à direita', () => setAlign('r'), curCell?.al === 'r'],
                  ['Ordenar coluna A → Z', () => sortBy(sel.a.c, 1), false],
                  ['Ordenar coluna Z → A', () => sortBy(sel.a.c, -1), false],
                  ['Primeira linha como cabeçalho', () => commit((d) => ({ ...d, header: !d.header })), data.header],
                  ['Baixar CSV', download, false],
                ] as [string, () => void, boolean][]
              ).map(([label, run, on]) => (
                <button key={label} type="button" role="menuitem" className="nb-sh-popitem" data-on={on || undefined} onClick={() => { setPop(null); run(); }}>
                  {on ? '✓ ' : ''}{label}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="flex-1" />
        <Tb hide label="Baixar CSV" onClick={download}>
          <Download />
        </Tb>
      </div>

      <div className="nb-sh-bar">
        <span className="nb-sh-name">{nameBox}</span>
        <span className="nb-sh-fxicon">fx</span>
        <input
          ref={barRef}
          className="nb-sh-input"
          value={barValue}
          aria-label="Conteúdo da célula"
          onFocus={() => !edit && setEdit({ r: sel.a.r, c: sel.a.c, text: barValue })}
          onChange={(e) => setEdit((x) => (x ? { ...x, text: e.target.value } : { r: sel.a.r, c: sel.a.c, text: e.target.value }))}
          onKeyDown={onEditKey}
          onBlur={() => edit && !wantsRef(edit.text) && finishEdit()}
        />
      </div>

      <div
        ref={gridRef}
        className="nb-sh-grid nb-scroll"
        tabIndex={0}
        onKeyDown={onKey}
        onCopy={(e) => {
          if (edit) return;
          e.preventDefault();
          e.clipboardData.setData('text/plain', selectionText());
          void clip('copy');
        }}
        onCut={(e) => {
          if (edit) return;
          e.preventDefault();
          e.clipboardData.setData('text/plain', selectionText());
          void clip('cut');
        }}
        onPaste={(e) => {
          if (edit) return;
          e.preventDefault();
          pasteText(e.clipboardData.getData('text/plain'));
        }}
        onClick={() => pop && setPop(null)}
      >
        <div className="nb-sh-canvas" style={{ width: totalW + HEAD_W, height: (data.rows + 1) * ROW_H }}>
          {/* cabeçalho das colunas */}
          <div className="nb-sh-colhead" style={{ width: totalW + HEAD_W }}>
            <button type="button" className="nb-sh-corner" aria-label="Selecionar tudo" onClick={() => setSel({ a: { r: 0, c: 0 }, f: { r: data.rows - 1, c: data.cols - 1 } })} />
            {Array.from({ length: data.cols }, (_, c) => (
              <div
                key={c}
                className="nb-sh-ch"
                data-on={(c >= range.c1 && c <= range.c2) || undefined}
                style={{ left: HEAD_W + colX[c], width: width(c) }}
                onPointerDown={(e) => e.button === 0 && setSel({ a: { r: 0, c: e.shiftKey ? sel.a.c : c }, f: { r: data.rows - 1, c } })}
                onContextMenu={(e) => colMenu(e, c)}
              >
                {colName(c)}
                <span className="nb-sh-resize" onPointerDown={(e) => startResize(e, c)} onDoubleClick={() => autoWidth(c)} />
              </div>
            ))}
          </div>

          {/* linhas visíveis */}
          {Array.from({ length: r1 - r0 }, (_, i) => {
            const r = r0 + i;
            const head = data.header && r === 0;
            return (
              <div key={r} className="nb-sh-row" data-head={head || undefined} style={{ top: (r + 1) * ROW_H, width: totalW + HEAD_W }}>
                <div
                  className="nb-sh-rh"
                  data-on={(r >= range.r1 && r <= range.r2) || undefined}
                  onPointerDown={(e) => e.button === 0 && setSel({ a: { r: e.shiftKey ? sel.a.r : r, c: 0 }, f: { r, c: data.cols - 1 } })}
                  onContextMenu={(e) => rowMenu(e, r)}
                >
                  {r + 1}
                </div>
                {Array.from({ length: data.cols }, (_, c) => {
                  const cell = data.cells[addr(r, c)];
                  const v = cell?.v ? engine.value(r, c) : null;
                  const shown = formatValue(v, cell?.fmt);
                  const al = cell?.al || (typeof v === 'number' ? 'r' : isErrorVal(v) || typeof v === 'boolean' ? 'c' : 'l');
                  const active = r === sel.a.r && c === sel.a.c;
                  return (
                    <div
                      key={c}
                      data-rc={`${r}:${c}`}
                      className="nb-sh-c"
                      data-sel={inRange(r, c) || undefined}
                      data-active={active || undefined}
                      data-err={isErrorVal(v) || undefined}
                      style={{
                        left: HEAD_W + colX[c],
                        width: width(c),
                        textAlign: al === 'r' ? 'right' : al === 'c' ? 'center' : 'left',
                        background: cell?.bg || undefined,
                        color: cell?.fc || (cell?.bg === '#1e293b' ? '#f8fafc' : undefined),
                        fontWeight: cell?.b || head ? 600 : undefined,
                        fontStyle: cell?.i ? 'italic' : undefined,
                        textDecoration: cell?.s ? 'line-through' : undefined,
                      }}
                      onPointerDown={onCellDown}
                      onPointerMove={onCellMove}
                      onDoubleClick={() => startEdit()}
                      onContextMenu={(e) => {
                        if (!inRange(r, c)) go({ r, c });
                        cellMenu(e);
                      }}
                      title={isErrorVal(v) ? errorHint(String(v)) : undefined}
                    >
                      {shown}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* moldura da seleção */}
          <div
            className="nb-sh-selbox"
            style={{
              top: (range.r1 + 1) * ROW_H,
              left: HEAD_W + colX[range.c1],
              width: colX[range.c2 + 1] - colX[range.c1],
              height: (range.r2 - range.r1 + 1) * ROW_H,
            }}
          >
            <span
              className="nb-sh-fill"
              title="Arraste para baixo para preencher (Ctrl+D)"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const startY = e.clientY;
                const base = norm(sel);
                const move = (ev: PointerEvent) => {
                  const rows = Math.max(0, Math.round((ev.clientY - startY) / ROW_H));
                  setSel({ a: { r: base.r1, c: base.c1 }, f: { r: Math.min(data.rows - 1, base.r2 + rows), c: base.c2 } });
                };
                const up = () => {
                  window.removeEventListener('pointermove', move);
                  window.removeEventListener('pointerup', up);
                  requestAnimationFrame(() => document.dispatchEvent(new CustomEvent('nb-sheet-filldown')));
                };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', up);
              }}
            />
          </div>

          {/* editor da célula */}
          {edit && (
            <input
              ref={editRef}
              className="nb-sh-edit"
              value={edit.text}
              style={{ top: (edit.r + 1) * ROW_H, left: HEAD_W + colX[edit.c], minWidth: width(edit.c), height: ROW_H }}
              onChange={(e) => setEdit({ ...edit, text: e.target.value })}
              onKeyDown={onEditKey}
              onBlur={(e) => {
                if (e.relatedTarget === barRef.current || wantsRef(edit.text)) return;
                finishEdit();
              }}
              aria-label={`Editar ${addr(edit.r, edit.c)}`}
            />
          )}
        </div>
      </div>

      <div className="nb-sh-status">
        <button type="button" onClick={() => commit((d) => ({ ...d, rows: Math.min(SHEET_MAX_ROWS, d.rows + 50) }))}>+ 50 linhas</button>
        <button type="button" onClick={() => commit((d) => ({ ...d, cols: Math.min(SHEET_MAX_COLS, d.cols + 1) }))}>+ coluna</button>
        <span className="flex-1" />
        {stats && stats.count > 0 && (
          <span className="nb-sh-stats">
            {stats.n > 0 && (
              <>
                Soma: <b>{formatValue(stats.sum)}</b> · Média: <b>{formatValue(Math.round(stats.avg * 100) / 100)}</b> ·{' '}
              </>
            )}
            Contagem: <b>{stats.count}</b>
          </span>
        )}
      </div>
      <FillDownBridge onFill={fillDown} />
    </div>
  );
}

/** a alça de preenchimento termina fora do ciclo do React: este ouvinte chama o preenchimento com a seleção já atualizada */
function FillDownBridge({ onFill }: { onFill: () => void }) {
  const ref = useRef(onFill);
  ref.current = onFill;
  useEffect(() => {
    const h = () => ref.current();
    document.addEventListener('nb-sheet-filldown', h);
    return () => document.removeEventListener('nb-sheet-filldown', h);
  }, []);
  return null;
}

function errorHint(code: string) {
  switch (code) {
    case '#DIV/0!':
      return 'Divisão por zero';
    case '#REF!':
      return 'Referência a uma célula que não existe mais';
    case '#NOME?':
      return 'Função desconhecida';
    case '#VALOR!':
      return 'Texto onde se esperava número';
    case '#CIRC!':
      return 'A fórmula depende dela mesma';
    default:
      return 'Fórmula com erro';
  }
}
