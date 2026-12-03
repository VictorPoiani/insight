'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, KeyRound, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ask, notify } from '@/lib/ui/feedback';

interface CodeRow {
  code: string;
  note: string | null;
  max_uses: number;
  uses: number;
  revoked_at: string | null;
  created_at: string;
}

/** Configurações → Equipe (só admin): códigos de acesso antecipado ao My Notebook. */
export function NotebookCodesPanel() {
  const supabase = useMemo(() => createClient(), []);
  const [isAdmin, setIsAdmin] = useState(false);
  const [rows, setRows] = useState<CodeRow[]>([]);
  const [count, setCount] = useState(1);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('notebook_access_codes')
      .select('code, note, max_uses, uses, revoked_at, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    setRows((data as CodeRow[]) || []);
  }, [supabase]);

  useEffect(() => {
    void supabase.rpc('is_insight_admin').then(({ data }) => {
      if (data === true) {
        setIsAdmin(true);
        void load();
      }
    });
  }, [supabase, load]);

  if (!isAdmin) return null;

  async function generate() {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('admin_create_notebook_codes', {
      p_count: Math.min(100, Math.max(1, count || 1)),
      p_note: note.trim() || null,
      p_max_uses: 1,
    });
    setBusy(false);
    if (error) {
      notify('Não foi possível gerar os códigos.', 'error');
      return;
    }
    const codes = (data as string[]) || [];
    navigator.clipboard?.writeText(codes.join('\n')).catch(() => {});
    notify(`${codes.length} código(s) gerado(s) e copiado(s).`, 'success');
    setNote('');
    void load();
  }

  function copy(code: string) {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(null), 1500);
  }

  async function revoke(code: string) {
    const ok = await ask({
      title: 'Revogar código?',
      message: `${code} deixará de funcionar. Quem já liberou o acesso com ele continua com acesso.`,
      confirmLabel: 'Revogar',
      danger: true,
    });
    if (!ok) return;
    await supabase.from('notebook_access_codes').update({ revoked_at: new Date().toISOString() }).eq('code', code);
    void load();
  }

  const available = rows.filter((r) => !r.revoked_at && r.uses < r.max_uses).length;

  return (
    <div className="px-6 py-6 space-y-4">
      <div>
        <h2 className="text-base font-extrabold text-primary flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-accent" /> Códigos do My Notebook ({available} disponíveis)
        </h2>
        <p className="text-xs text-muted mt-1">
          Cada código libera o My Notebook para uma pessoa. Ela digita o código na tela do Notebook.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={1}
          max={100}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="w-20 h-9 px-3 rounded-lg bg-background border border-border text-sm text-primary"
          aria-label="Quantidade"
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Para quem? (opcional)"
          maxLength={80}
          className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-background border border-border text-sm text-primary placeholder:text-muted"
        />
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="h-9 px-4 rounded-lg bg-accent text-white text-sm font-bold disabled:opacity-50"
        >
          {busy ? 'Gerando…' : 'Gerar'}
        </button>
      </div>
      <div className="max-h-72 overflow-y-auto rounded-xl border border-border divide-y divide-border">
        {rows.length === 0 && <p className="p-4 text-xs text-muted">Nenhum código ainda.</p>}
        {rows.map((r) => {
          const used = r.uses >= r.max_uses;
          const status = r.revoked_at ? 'Revogado' : used ? 'Usado' : 'Disponível';
          return (
            <div key={r.code} className="flex items-center gap-3 px-3 py-2">
              <span className={`font-mono text-sm ${r.revoked_at || used ? 'text-muted line-through' : 'text-primary'}`}>{r.code}</span>
              <span className="text-[11px] text-muted truncate flex-1">{r.note || ''}</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${status === 'Disponível' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-elevated text-muted'}`}>
                {status}
              </span>
              {status === 'Disponível' && (
                <>
                  <button type="button" onClick={() => copy(r.code)} title="Copiar" className="p-1.5 rounded-md text-muted hover:text-accent">
                    {copied === r.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button type="button" onClick={() => void revoke(r.code)} title="Revogar" className="p-1.5 rounded-md text-muted hover:text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
