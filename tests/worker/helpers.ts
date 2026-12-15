import type { Env, KV } from '../../worker/src/env';

export class MemoryKV implements KV {
  data = new Map<string, { value: string; metadata?: unknown; ttl?: number }>();
  puts = 0;
  async get(k: string) { return this.data.get(k)?.value ?? null; }
  async put(k: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }) {
    this.puts++;
    this.data.set(k, { value, metadata: opts?.metadata, ttl: opts?.expirationTtl });
  }
  async delete(k: string) { this.data.delete(k); }
  async list<M>(opts?: { prefix?: string; cursor?: string; limit?: number }) {
    const keys = [...this.data.entries()].filter(([k]) => k.startsWith(opts?.prefix ?? '')).map(([name, v]) => ({ name, metadata: v.metadata as M }));
    return { keys, list_complete: true as const };
  }
}

export function makeEnv(over: Partial<Env> = {}): Env & { STORE: MemoryKV } {
  return {
    STORE: new MemoryKV(),
    ALLOWED_ORIGINS: 'https://app.example.test',
    AUTO_BULLETINS: 'false',
    VAPID_PUBLIC_KEY: '',
    VAPID_PRIVATE_KEY: '',
    VAPID_SUBJECT: 'mailto:test@example.test',
    UPLOAD_TOKEN: 'test-only-token-0123456789abcdef',
    ...over,
  } as Env & { STORE: MemoryKV };
}

/** Sostituisce fetch con una mappa url → risposta, senza rete. */
export function stubFetch(routes: Record<string, string | { status: number; body?: string; url?: string }>) {
  const calls: string[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = String(input instanceof Request ? input.url : input);
    calls.push(u);
    const r = routes[u];
    if (r === undefined) return new Response('nope', { status: 404 });
    if (typeof r === 'string') return Object.defineProperty(new Response(r, { status: 200 }), 'url', { value: u });
    return Object.defineProperty(new Response(r.body ?? '', { status: r.status }), 'url', { value: r.url ?? u });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
