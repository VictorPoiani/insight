/**
 * Planilha do Sonnet: modelo de dados e motor de fórmulas (sem dependências).
 *
 * Células guardam o texto digitado (`v`). O que começa com "=" é fórmula:
 * números, textos entre aspas, referências (A1, $B$2), intervalos (A1:C9),
 * operadores + - * / ^ & = <> < > <= >= e funções em português ou inglês
 * (SOMA/SUM, MÉDIA/AVERAGE, SE/IF…). Argumentos separados por ; ou ,.
 */

export type Align = 'l' | 'c' | 'r';
export type NumFmt = 'auto' | 'num' | 'brl' | 'pct' | 'int';

export interface SheetCell {
  v: string;
  b?: boolean;
  i?: boolean;
  s?: boolean;
  al?: Align;
  bg?: string;
  fc?: string;
  fmt?: NumFmt;
}

export interface SheetData {
  rows: number;
  cols: number;
  cells: Record<string, SheetCell>;
  colW?: Record<string, number>;
  /** primeira linha fixa e destacada como cabeçalho */
  header?: boolean;
}

export const SHEET_MAX_ROWS = 1000;
export const SHEET_MAX_COLS = 52;

export function emptySheet(): SheetData {
  return { rows: 50, cols: 12, cells: {}, colW: {}, header: true };
}

export function readSheet(raw: unknown): SheetData {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<SheetData>;
  const base = emptySheet();
  return {
    rows: clamp(Number(s.rows) || base.rows, 1, SHEET_MAX_ROWS),
    cols: clamp(Number(s.cols) || base.cols, 1, SHEET_MAX_COLS),
    cells: s.cells && typeof s.cells === 'object' ? s.cells : {},
    colW: s.colW && typeof s.colW === 'object' ? s.colW : {},
    header: s.header !== false,
  };
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, Math.round(n)));
}

// ---------------------------------------------------------------- endereços

export function colName(c: number): string {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function colIndex(name: string): number {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export const addr = (r: number, c: number) => `${colName(c)}${r + 1}`;

export function parseAddr(a: string): { r: number; c: number } | null {
  const m = /^\$?([A-Za-z]{1,2})\$?(\d{1,5})$/.exec(a.trim());
  if (!m) return null;
  return { r: Number(m[2]) - 1, c: colIndex(m[1]) };
}

// ---------------------------------------------------------------- valores

export type Val = number | string | boolean | null | SheetError;
export class SheetError {
  constructor(public code: string) {}
  toString() {
    return this.code;
  }
}
const ERR = (c: string) => new SheetError(c);
const isErr = (v: unknown): v is SheetError => v instanceof SheetError;

/** "1.234,5" | "1234.5" | "12%" | "R$ 10" → número; senão null */
export function toNumberLoose(s: string): number | null {
  let t = s.trim();
  if (!t) return null;
  let pct = false;
  if (t.endsWith('%')) {
    pct = true;
    t = t.slice(0, -1).trim();
  }
  t = t.replace(/^R\$\s?/i, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return pct ? n / 100 : n;
}

function num(v: Val): number | SheetError {
  if (isErr(v)) return v;
  if (v == null || v === '') return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const n = toNumberLoose(v);
  return n == null ? ERR('#VALOR!') : n;
}
const str = (v: Val) => (v == null ? '' : typeof v === 'boolean' ? (v ? 'VERDADEIRO' : 'FALSO') : typeof v === 'number' ? fmtAuto(v) : String(v));
const truthy = (v: Val) => (typeof v === 'string' ? v !== '' && v.toUpperCase() !== 'FALSO' && v.toUpperCase() !== 'FALSE' : !!v);

function fmtAuto(n: number) {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1e10) / 1e10);
}

// ---------------------------------------------------------------- tokens

type Tok =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'ref'; v: string }
  | { t: 'range'; a: string; b: string }
  | { t: 'fn'; v: string }
  | { t: 'op'; v: string }
  | { t: '('; v?: undefined }
  | { t: ')'; v?: undefined }
  | { t: 'sep'; v?: undefined }
  | { t: 'bool'; v: boolean };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let s = '';
      while (j < src.length) {
        if (src[j] === '"' && src[j + 1] === '"') {
          s += '"';
          j += 2;
        } else if (src[j] === '"') break;
        else s += src[j++];
      }
      out.push({ t: 'str', v: s });
      i = j + 1;
      continue;
    }
    const numM = /^(\d+([.,]\d+)?|\.\d+)(e[+-]?\d+)?%?/i.exec(src.slice(i));
    if (numM && !/^[A-Za-z]/.test(src.slice(i))) {
      // vírgula decimal só quando não é separador de argumentos (ex.: SOMA(1,5) é ambíguo: tratamos 1,5 como número só fora de funções com ;)
      let raw = numM[0];
      const usesSemicolon = src.includes(';');
      if (!usesSemicolon && raw.includes(',')) raw = raw.split(',')[0];
      const pct = raw.endsWith('%');
      let n = Number(raw.replace('%', '').replace(',', '.'));
      if (pct) n /= 100;
      out.push({ t: 'num', v: n });
      i += raw.length;
      continue;
    }
    const idM = /^\$?[A-Za-z]{1,2}\$?\d{1,5}(:\$?[A-Za-z]{1,2}\$?\d{1,5})?/.exec(src.slice(i));
    if (idM && !/^[A-Za-zÀ-ú._]/.test(src.slice(i + idM[0].length))) {
      const [a, b] = idM[0].split(':');
      out.push(b ? { t: 'range', a, b } : { t: 'ref', v: a });
      i += idM[0].length;
      continue;
    }
    const fnM = /^[A-Za-zÀ-ú_][A-Za-zÀ-ú0-9_.]*/.exec(src.slice(i));
    if (fnM) {
      const w = fnM[0].toUpperCase();
      i += fnM[0].length;
      if (w === 'VERDADEIRO' || w === 'TRUE') out.push({ t: 'bool', v: true });
      else if (w === 'FALSO' || w === 'FALSE') out.push({ t: 'bool', v: false });
      else out.push({ t: 'fn', v: w });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<>' || two === '<=' || two === '>=') {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/^&=<>'.includes(ch)) {
      out.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      out.push({ t: ch });
      i++;
      continue;
    }
    if (ch === ';' || ch === ',') {
      out.push({ t: 'sep' });
      i++;
      continue;
    }
    throw ERR('#ERRO!');
  }
  return out;
}

// ---------------------------------------------------------------- árvore

type Node =
  | { k: 'lit'; v: Val }
  | { k: 'ref'; r: number; c: number }
  | { k: 'range'; r1: number; c1: number; r2: number; c2: number }
  | { k: 'un'; op: string; a: Node }
  | { k: 'bin'; op: string; a: Node; b: Node }
  | { k: 'call'; fn: string; args: Node[] };

function parse(toks: Tok[]): Node {
  let p = 0;
  const peek = () => toks[p];
  const eat = () => toks[p++];
  const PREC: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

  function primary(): Node {
    const t = eat();
    if (!t) throw ERR('#ERRO!');
    if (t.t === 'num') return { k: 'lit', v: t.v };
    if (t.t === 'str') return { k: 'lit', v: t.v };
    if (t.t === 'bool') return { k: 'lit', v: t.v };
    if (t.t === 'ref') {
      const a = parseAddr(t.v);
      if (!a) throw ERR('#REF!');
      return { k: 'ref', ...a };
    }
    if (t.t === 'range') {
      const a = parseAddr(t.a);
      const b = parseAddr(t.b);
      if (!a || !b) throw ERR('#REF!');
      return { k: 'range', r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c) };
    }
    if (t.t === 'op' && (t.v === '-' || t.v === '+')) return { k: 'un', op: t.v, a: expr(5) };
    if (t.t === '(') {
      const e = expr(0);
      if (eat()?.t !== ')') throw ERR('#ERRO!');
      return e;
    }
    if (t.t === 'fn') {
      if (eat()?.t !== '(') throw ERR('#NOME?');
      const args: Node[] = [];
      if (peek()?.t === ')') {
        eat();
        return { k: 'call', fn: t.v, args };
      }
      for (;;) {
        args.push(expr(0));
        const n = eat();
        if (n?.t === ')') break;
        if (n?.t !== 'sep') throw ERR('#ERRO!');
      }
      return { k: 'call', fn: t.v, args };
    }
    throw ERR('#ERRO!');
  }

  function expr(min: number): Node {
    let left = primary();
    for (;;) {
      const t = peek();
      if (!t || t.t !== 'op') break;
      const pr = PREC[t.v];
      if (pr == null || pr < min) break;
      eat();
      const right = expr(t.v === '^' ? pr : pr + 1);
      left = { k: 'bin', op: t.v, a: left, b: right };
    }
    return left;
  }

  const n = expr(0);
  if (p < toks.length) throw ERR('#ERRO!');
  return n;
}

// ---------------------------------------------------------------- avaliação

type Flat = Val[];

const ALIAS: Record<string, string> = {
  SUM: 'SOMA',
  AVERAGE: 'MEDIA',
  'MÉDIA': 'MEDIA',
  COUNT: 'CONT.NUM',
  CONT: 'CONT.NUM',
  COUNTA: 'CONT.VALORES',
  IF: 'SE',
  ROUND: 'ARRED',
  ARREDONDAR: 'ARRED',
  CONCAT: 'CONCATENAR',
  CONCATENATE: 'CONCATENAR',
  AND: 'E',
  OR: 'OU',
  NOT: 'NAO',
  'NÃO': 'NAO',
  PRODUCT: 'MULT',
  TODAY: 'HOJE',
  NOW: 'AGORA',
  SUMIF: 'SOMASE',
  COUNTIF: 'CONT.SE',
  LEN: 'NUM.CARACT',
  'NÚM.CARACT': 'NUM.CARACT',
  UPPER: 'MAIUSCULA',
  'MAIÚSCULA': 'MAIUSCULA',
  LOWER: 'MINUSCULA',
  'MINÚSCULA': 'MINUSCULA',
  IFERROR: 'SEERRO',
  POWER: 'POTENCIA',
  'POTÊNCIA': 'POTENCIA',
  SQRT: 'RAIZ',
  MEDIAN: 'MED',
  'MEDIANA': 'MED',
};

export const SHEET_FUNCTIONS = [
  ['SOMA', 'Soma os valores', 'SOMA(A1:A10)'],
  ['MÉDIA', 'Média aritmética', 'MÉDIA(B2:B20)'],
  ['MÍN', 'Menor valor', 'MÍN(A1:A10)'],
  ['MÁX', 'Maior valor', 'MÁX(A1:A10)'],
  ['CONT.NUM', 'Quantas células têm número', 'CONT.NUM(A1:A20)'],
  ['CONT.VALORES', 'Quantas células não estão vazias', 'CONT.VALORES(A1:A10)'],
  ['CONT.SE', 'Conta as que atendem a um critério', 'CONT.SE(A1:A10; ">5")'],
  ['SOMASE', 'Soma as que atendem a um critério', 'SOMASE(A1:A10; "x"; B1:B10)'],
  ['SE', 'Escolhe pelo teste', 'SE(A1>10; "alto"; "baixo")'],
  ['SEERRO', 'Valor alternativo se der erro', 'SEERRO(A1/B1; 0)'],
  ['E / OU / NÃO', 'Lógica', 'E(A1>0; B1>0)'],
  ['ARRED', 'Arredonda', 'ARRED(A1; 2)'],
  ['ABS', 'Valor absoluto', 'ABS(A1)'],
  ['RAIZ', 'Raiz quadrada', 'RAIZ(A1)'],
  ['POTÊNCIA', 'Potência', 'POTÊNCIA(2; 8)'],
  ['MULT', 'Multiplica todos', 'MULT(A1:A3)'],
  ['MED', 'Mediana', 'MED(A1:A9)'],
  ['CONCATENAR', 'Junta textos (ou use &)', 'CONCATENAR(A1; " "; B1)'],
  ['NÚM.CARACT', 'Tamanho do texto', 'NÚM.CARACT(A1)'],
  ['MAIÚSCULA / MINÚSCULA', 'Caixa do texto', 'MAIÚSCULA(A1)'],
  ['HOJE / AGORA', 'Data de hoje', 'HOJE()'],
] as const;

function matcher(crit: Val): (v: Val) => boolean {
  if (typeof crit === 'number') return (v) => num(v) === crit;
  const s = str(crit);
  const m = /^(<>|<=|>=|=|<|>)(.*)$/.exec(s);
  const op = m ? m[1] : '=';
  const rhs = m ? m[2] : s;
  const rn = toNumberLoose(rhs);
  return (v) => {
    if (rn != null) {
      const ln = typeof v === 'number' ? v : typeof v === 'string' ? toNumberLoose(v) : null;
      if (ln == null) return op === '<>';
      return op === '=' ? ln === rn : op === '<>' ? ln !== rn : op === '<' ? ln < rn : op === '>' ? ln > rn : op === '<=' ? ln <= rn : ln >= rn;
    }
    const a = str(v).toLowerCase();
    const b = rhs.toLowerCase();
    const pat = b.includes('*') || b.includes('?') ? new RegExp('^' + b.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : null;
    const eq = pat ? pat.test(a) : a === b;
    return op === '<>' ? !eq : op === '=' ? eq : false;
  };
}

export class SheetEngine {
  private cache = new Map<string, Val>();
  private visiting = new Set<string>();
  private ast = new Map<string, Node | SheetError>();
  constructor(private data: SheetData) {}

  raw(r: number, c: number) {
    return this.data.cells[addr(r, c)]?.v ?? '';
  }

  value(r: number, c: number): Val {
    const k = addr(r, c);
    if (this.cache.has(k)) return this.cache.get(k)!;
    const raw = this.data.cells[k]?.v ?? '';
    let out: Val;
    if (!raw) out = null;
    else if (raw.startsWith('=') && raw.length > 1) {
      if (this.visiting.has(k)) return ERR('#CIRC!');
      this.visiting.add(k);
      try {
        let tree = this.ast.get(k);
        if (!tree) {
          try {
            tree = parse(tokenize(raw.slice(1)));
          } catch (e) {
            tree = isErr(e) ? e : ERR('#ERRO!');
          }
          this.ast.set(k, tree);
        }
        out = isErr(tree) ? tree : this.ev(tree);
        if (typeof out === 'number' && !Number.isFinite(out)) out = ERR('#NÚM!');
      } catch (e) {
        out = isErr(e) ? e : ERR('#ERRO!');
      } finally {
        this.visiting.delete(k);
      }
    } else {
      const n = toNumberLoose(raw);
      out = n != null && !/^0\d/.test(raw.trim()) ? n : raw.startsWith("'") ? raw.slice(1) : raw;
    }
    this.cache.set(k, out);
    return out;
  }

  private flat(n: Node): Flat {
    if (n.k === 'range') {
      const out: Flat = [];
      const r2 = Math.min(n.r2, this.data.rows - 1);
      const c2 = Math.min(n.c2, this.data.cols - 1);
      for (let r = n.r1; r <= r2; r++) for (let c = n.c1; c <= c2; c++) out.push(this.value(r, c));
      return out;
    }
    return [this.ev(n)];
  }

  private ev(n: Node): Val {
    switch (n.k) {
      case 'lit':
        return n.v;
      case 'ref':
        if (n.r >= SHEET_MAX_ROWS || n.c >= SHEET_MAX_COLS) return ERR('#REF!');
        return this.value(n.r, n.c);
      case 'range':
        return this.value(n.r1, n.c1);
      case 'un': {
        const a = num(this.ev(n.a));
        if (isErr(a)) return a;
        return n.op === '-' ? -a : a;
      }
      case 'bin': {
        const A = this.ev(n.a);
        const B = this.ev(n.b);
        if (isErr(A)) return A;
        if (isErr(B)) return B;
        if (n.op === '&') return str(A) + str(B);
        if (['=', '<>', '<', '>', '<=', '>='].includes(n.op)) {
          const an = typeof A === 'number' ? A : null;
          const bn = typeof B === 'number' ? B : null;
          const x: number | string = an != null && bn != null ? an : str(A).toLowerCase();
          const y: number | string = an != null && bn != null ? bn : str(B).toLowerCase();
          switch (n.op) {
            case '=':
              return x === y;
            case '<>':
              return x !== y;
            case '<':
              return x < y;
            case '>':
              return x > y;
            case '<=':
              return x <= y;
            default:
              return x >= y;
          }
        }
        const a = num(A);
        const b = num(B);
        if (isErr(a)) return a;
        if (isErr(b)) return b;
        switch (n.op) {
          case '+':
            return a + b;
          case '-':
            return a - b;
          case '*':
            return a * b;
          case '/':
            return b === 0 ? ERR('#DIV/0!') : a / b;
          default:
            return Math.pow(a, b);
        }
      }
      case 'call':
        return this.call(n.fn, n.args);
    }
  }

  private nums(args: Node[]): number[] | SheetError {
    const out: number[] = [];
    for (const a of args) {
      for (const v of this.flat(a)) {
        if (isErr(v)) return v;
        if (typeof v === 'number') out.push(v);
        else if (typeof v === 'boolean' && a.k !== 'range') out.push(v ? 1 : 0);
        else if (typeof v === 'string' && a.k !== 'range') {
          const n = toNumberLoose(v);
          if (n == null) return ERR('#VALOR!');
          out.push(n);
        }
      }
    }
    return out;
  }

  private call(name: string, args: Node[]): Val {
    const fn = ALIAS[name] || name.replace('Í', 'I').replace('Á', 'A').replace('É', 'E');
    const one = (i: number) => (args[i] ? this.ev(args[i]) : null);
    switch (fn) {
      case 'SOMA': {
        const ns = this.nums(args);
        return isErr(ns) ? ns : ns.reduce((s, x) => s + x, 0);
      }
      case 'MEDIA': {
        const ns = this.nums(args);
        if (isErr(ns)) return ns;
        return ns.length ? ns.reduce((s, x) => s + x, 0) / ns.length : ERR('#DIV/0!');
      }
      case 'MIN':
      case 'MAX': {
        const ns = this.nums(args);
        if (isErr(ns)) return ns;
        return ns.length ? (fn === 'MIN' ? Math.min(...ns) : Math.max(...ns)) : 0;
      }
      case 'MED': {
        const ns = this.nums(args);
        if (isErr(ns)) return ns;
        if (!ns.length) return ERR('#NÚM!');
        const s = [...ns].sort((a, b) => a - b);
        const m = Math.floor(s.length / 2);
        return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
      }
      case 'MULT': {
        const ns = this.nums(args);
        return isErr(ns) ? ns : ns.reduce((s, x) => s * x, 1);
      }
      case 'CONT.NUM':
        return args.flatMap((a) => this.flat(a)).filter((v) => typeof v === 'number').length;
      case 'CONT.VALORES':
        return args.flatMap((a) => this.flat(a)).filter((v) => v != null && v !== '').length;
      case 'CONT.SE': {
        const m = matcher(one(1));
        return this.flat(args[0]).filter(m).length;
      }
      case 'SOMASE': {
        const test = this.flat(args[0]);
        const sum = args[2] ? this.flat(args[2]) : test;
        const m = matcher(one(1));
        let s = 0;
        test.forEach((v, i) => {
          if (m(v)) {
            const n = num(sum[i] ?? null);
            if (!isErr(n)) s += n;
          }
        });
        return s;
      }
      case 'SE': {
        const t = one(0);
        if (isErr(t)) return t;
        return truthy(t) ? (args[1] ? this.ev(args[1]) : true) : args[2] ? this.ev(args[2]) : false;
      }
      case 'SEERRO': {
        const v = one(0);
        return isErr(v) ? one(1) : v;
      }
      case 'E':
        return args.flatMap((a) => this.flat(a)).every((v) => truthy(v));
      case 'OU':
        return args.flatMap((a) => this.flat(a)).some((v) => truthy(v));
      case 'NAO':
        return !truthy(one(0));
      case 'ARRED': {
        const a = num(one(0));
        const d = args[1] ? num(one(1)) : 0;
        if (isErr(a)) return a;
        if (isErr(d)) return d;
        const f = Math.pow(10, d);
        return Math.round(a * f) / f;
      }
      case 'ABS':
      case 'RAIZ': {
        const a = num(one(0));
        if (isErr(a)) return a;
        if (fn === 'ABS') return Math.abs(a);
        return a < 0 ? ERR('#NÚM!') : Math.sqrt(a);
      }
      case 'POTENCIA': {
        const a = num(one(0));
        const b = num(one(1));
        if (isErr(a)) return a;
        if (isErr(b)) return b;
        return Math.pow(a, b);
      }
      case 'CONCATENAR':
        return args.flatMap((a) => this.flat(a)).map(str).join('');
      case 'NUM.CARACT':
        return str(one(0)).length;
      case 'MAIUSCULA':
        return str(one(0)).toUpperCase();
      case 'MINUSCULA':
        return str(one(0)).toLowerCase();
      case 'HOJE':
        return new Date().toLocaleDateString('pt-BR');
      case 'AGORA':
        return new Date().toLocaleString('pt-BR');
      default:
        return ERR('#NOME?');
    }
  }
}

// ---------------------------------------------------------------- exibição

export function formatValue(v: Val, fmt: NumFmt = 'auto'): string {
  if (v == null) return '';
  if (isErr(v)) return v.code;
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
  if (typeof v === 'number') {
    switch (fmt) {
      case 'brl':
        return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      case 'pct':
        return (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
      case 'int':
        return Math.round(v).toLocaleString('pt-BR');
      case 'num':
        return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      default:
        return Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 10 });
    }
  }
  return v;
}

export const isNumberVal = (v: Val) => typeof v === 'number';
export const isErrorVal = isErr;

/**
 * Ajusta as referências relativas de uma fórmula ao copiar/preencher
 * (A1 → A2 ao descer uma linha; $A$1 fica fixo).
 */
export function shiftFormula(raw: string, dr: number, dc: number): string {
  if (!raw.startsWith('=')) return raw;
  let out = '';
  let inStr = false;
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
        const c = m[1] ? colIndex(m[2]) : Math.max(0, colIndex(m[2]) + dc);
        const r = m[3] ? Number(m[4]) : Math.max(1, Number(m[4]) + dr);
        out += `${m[1]}${colName(c)}${m[3]}${r}`;
        i = re.lastIndex;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return '=' + out;
}

/** Tabela em Markdown com os valores calculados (busca, exportação e prévia). */
export function sheetToMarkdown(data: SheetData): string {
  const eng = new SheetEngine(data);
  let maxR = -1;
  let maxC = -1;
  for (const k of Object.keys(data.cells)) {
    if (!data.cells[k]?.v) continue;
    const a = parseAddr(k);
    if (!a) continue;
    maxR = Math.max(maxR, a.r);
    maxC = Math.max(maxC, a.c);
  }
  if (maxR < 0) return '';
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const row = (r: number) => '| ' + Array.from({ length: maxC + 1 }, (_, c) => esc(formatValue(eng.value(r, c), data.cells[addr(r, c)]?.fmt))).join(' | ') + ' |';
  const lines = [row(0), '| ' + Array.from({ length: maxC + 1 }, () => '---').join(' | ') + ' |'];
  for (let r = 1; r <= maxR; r++) lines.push(row(r));
  return lines.join('\n');
}

export function sheetToCsv(data: SheetData): string {
  const eng = new SheetEngine(data);
  let maxR = -1;
  let maxC = -1;
  for (const k of Object.keys(data.cells)) {
    const a = data.cells[k]?.v ? parseAddr(k) : null;
    if (a) {
      maxR = Math.max(maxR, a.r);
      maxC = Math.max(maxC, a.c);
    }
  }
  const q = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines: string[] = [];
  for (let r = 0; r <= maxR; r++) {
    const cells: string[] = [];
    for (let c = 0; c <= maxC; c++) {
      const v = eng.value(r, c);
      cells.push(q(typeof v === 'number' ? String(v).replace('.', ',') : formatValue(v)));
    }
    lines.push(cells.join(';'));
  }
  return lines.join('\n');
}
