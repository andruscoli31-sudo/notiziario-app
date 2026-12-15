import excluded from '../../worker/excluded-domains.json';

export type FeedValidation =
  | { ok: true; url: string; name: string }
  | { ok: false; error: 'empty' | 'invalid' | 'protocol' | 'credentials' | 'duplicate' | 'private' | 'excluded' };

/** Fonti israeliane e di propaganda: escluse sempre (stessa lista del server, modificabile in worker/excluded-domains.json). */
export function isExcludedHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  if (excluded.tlds.includes(h.split('.').pop() ?? '')) return true;
  return excluded.domains.some((d) => h === d || h.endsWith('.' + d));
}

/**
 * Validazione locale dell'URL di una fonte personale (RSS/Atom). Il server ripete gli stessi controlli.
 * Solo https, host pubblico, nessuna credenziale, nessun dominio escluso, nessun duplicato.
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
  if (u.protocol !== 'https:') return { ok: false, error: 'protocol' };
  if (u.username || u.password) return { ok: false, error: 'credentials' };
  const h = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(h) || h.includes(':') || !h.includes('.') || /\.(local|internal|localhost|lan|home|corp)$/.test(h)) return { ok: false, error: 'private' };
  if (u.port && u.port !== '443') return { ok: false, error: 'private' };
  if (isExcludedHost(h)) return { ok: false, error: 'excluded' };
  const norm = u.toString();
  if (existing.some((e) => e.replace(/\/$/, '') === norm.replace(/\/$/, ''))) return { ok: false, error: 'duplicate' };
  return { ok: true, url: norm, name: h.replace(/^www\./, '') };
}
