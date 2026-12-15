export type FeedValidation =
  | { ok: true; url: string; name: string }
  | { ok: false; error: 'empty' | 'invalid' | 'protocol' | 'credentials' | 'duplicate' };

/**
 * Validazione locale dell'URL di un feed RSS/Atom (Fase 1: il feed non viene letto dal vivo).
 * Accetta solo http(s), senza credenziali incorporate, e rifiuta duplicati.
 */
export function validateFeedUrl(input: string, existing: string[] = []): FeedValidation {
  const raw = input.trim();
  if (!raw) return { ok: false, error: 'empty' };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, error: 'invalid' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, error: 'protocol' };
  if (u.username || u.password) return { ok: false, error: 'credentials' };
  if (!u.hostname.includes('.')) return { ok: false, error: 'invalid' };
  const norm = u.toString();
  if (existing.some((e) => e.replace(/\/$/, '') === norm.replace(/\/$/, ''))) {
    return { ok: false, error: 'duplicate' };
  }
  return { ok: true, url: norm, name: u.hostname.replace(/^www\./, '') };
}
