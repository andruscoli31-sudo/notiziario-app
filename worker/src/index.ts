import type { Env } from './env';
import { API_PATHS, type HealthResponse } from '../../src/sources/types';
import { allowRequest, corsHeaders, json } from './http';
import { loadFeeds } from './feeds';

export const VERSION = '0.2.0';
const csv = (v: string | null) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20) : []);

export async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const cors = corsHeaders(req, env);
  const reply = (r: Response) => {
    for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
    return r;
  };
  if (req.method === 'OPTIONS') return reply(new Response(null, { status: 204 }));

  try {
    if (url.pathname === API_PATHS.health && req.method === 'GET') {
      const body: HealthResponse = { ok: true, version: VERSION, autoBulletins: env.AUTO_BULLETINS === 'true' };
      return reply(json(body));
    }
    if (!(await allowRequest(req, env))) return reply(json({ error: 'rate-limited' }, 429, { 'retry-after': '60' }));

    if (url.pathname === API_PATHS.feed && req.method === 'GET') {
      const feed = await loadFeeds(
        { sources: csv(url.searchParams.get('sources')), topics: csv(url.searchParams.get('topics')), countries: csv(url.searchParams.get('countries')).map((c) => c.toUpperCase()) },
        env,
      );
      return reply(json(feed, 200, { 'cache-control': 'public, max-age=300' }));
    }
    return reply(json({ error: 'not-found' }, 404));
  } catch (e) {
    console.error('unhandled', (e as Error).name); // nessun dato della richiesta nei log
    return reply(json({ error: 'internal' }, 500));
  }
}

export default { fetch: handle };
