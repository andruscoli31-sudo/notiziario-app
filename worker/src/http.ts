import type { Env } from './env';

export function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('origin');
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  const h: Record<string, string> = { vary: 'Origin' };
  if (origin && allowed.includes(origin)) {
    h['access-control-allow-origin'] = origin;
    h['access-control-allow-methods'] = 'GET, POST, DELETE, OPTIONS';
    h['access-control-allow-headers'] = 'content-type, authorization';
    h['access-control-max-age'] = '86400';
  }
  return h;
}

export function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
}

/** Confronto a tempo costante di due stringhe. */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

// Limite in memoria (per istanza): rete di sicurezza quando manca il binding di Cloudflare.
const buckets = new Map<string, { n: number; reset: number }>();

/** Rate limit per IP. L'IP è usato solo come chiave del contatore: non viene mai registrato nei log. */
export async function allowRequest(req: Request, env: Env, now = Date.now()): Promise<boolean> {
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  if (env.RL) return (await env.RL.limit({ key: ip })).success;
  const b = buckets.get(ip);
  if (!b || b.reset < now) {
    if (buckets.size > 5000) buckets.clear();
    buckets.set(ip, { n: 1, reset: now + 60_000 });
    return true;
  }
  b.n++;
  return b.n <= 60;
}

export async function readJson<T>(req: Request, maxBytes = 200_000): Promise<T | null> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > maxBytes) return null;
  try {
    const text = await req.text();
    if (text.length > maxBytes) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
