'use client';

/**
 * Confere se a senha já apareceu em vazamentos públicos (base Have I Been Pwned).
 * A senha nunca sai do aparelho: só os 5 primeiros caracteres do hash SHA-1 são
 * enviados ("k-anonimato") e a comparação do resto é feita aqui.
 * Se o serviço não responder, não bloqueia ninguém (retorna false).
 */
export async function isPasswordLeaked(pw: string): Promise<boolean> {
  try {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw));
    const hex = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const prefix = hex.slice(0, 5);
    const suffix = hex.slice(5);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true' },
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return false;
    const body = await res.text();
    return body.split('\n').some((line) => {
      const [suf, count] = line.trim().split(':');
      return suf === suffix && Number(count) > 0;
    });
  } catch {
    return false;
  }
}

export const LEAKED_PASSWORD_MESSAGE =
  'Esta senha já apareceu em vazamentos de dados na internet. Escolha outra para proteger sua conta.';
