import type { Env } from './env';
import { API_PATHS, type HealthResponse } from '../../src/sources/types';
import { allowRequest, corsHeaders, json, readJson, safeEqual } from './http';
import { loadFeeds } from './feeds';
import { acceptUpload, readLatest } from './bulletin';
import { isValidSlot } from './time';
import { removeSub, saveSub, validateSubscription } from './subs';
import type { BulletinUploadRequest, PushSubscribeRequest, PushUnsubscribeRequest } from '../../src/sources/types';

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
    if (url.pathname === API_PATHS.latestBulletin && req.method === 'GET') {
      const slot = url.searchParams.get('slot') ?? undefined;
      if (slot && !isValidSlot(slot)) return reply(json({ error: 'invalid-slot' }, 400));
      const latest = await readLatest(env, slot);
      return latest ? reply(json(latest, 200, { 'cache-control': 'public, max-age=60' })) : reply(json({ error: 'no-bulletin' }, 404));
    }

    if (url.pathname === API_PATHS.uploadBulletin && req.method === 'POST') {
      // Endpoint riservato alle attività pianificate: richiede il token segreto.
      if (!env.UPLOAD_TOKEN || env.UPLOAD_TOKEN.length < 24) return reply(json({ error: 'upload-disabled' }, 503));
      const auth = req.headers.get('authorization') ?? '';
      if (!auth.startsWith('Bearer ') || !safeEqual(auth.slice(7), env.UPLOAD_TOKEN)) return reply(json({ error: 'unauthorized' }, 401));
      const body = await readJson<BulletinUploadRequest>(req, 400_000);
      if (!body) return reply(json({ error: 'invalid-body' }, 400));
      const res = await acceptUpload(env, body);
      return reply(res.ok ? json(res, 201) : json(res, res.error === 'already-exists' ? 409 : 400));
    }

    if (url.pathname === API_PATHS.vapidKey && req.method === 'GET') {
      return env.VAPID_PUBLIC_KEY ? reply(json({ key: env.VAPID_PUBLIC_KEY }, 200, { 'cache-control': 'public, max-age=3600' })) : reply(json({ error: 'push-disabled' }, 503));
    }

    if (url.pathname === API_PATHS.subscribe && req.method === 'POST') {
      const v = validateSubscription(await readJson<PushSubscribeRequest>(req, 5000));
      if (!v.ok) return reply(json({ error: v.error }, 400));
      await saveSub(env, v.sub);
      return reply(json({ ok: true }, 201));
    }
    if (url.pathname === API_PATHS.subscribe && req.method === 'DELETE') {
      const b = await readJson<PushUnsubscribeRequest>(req, 2000);
      if (!b || typeof b.endpoint !== 'string' || b.endpoint.length > 1000) return reply(json({ error: 'invalid-body' }, 400));
      await removeSub(env, b.endpoint);
      return reply(json({ ok: true }));
    }

    return reply(json({ error: 'not-found' }, 404));
  } catch (e) {
    console.error('unhandled', (e as Error).name); // nessun dato della richiesta nei log
    return reply(json({ error: 'internal' }, 500));
  }
}

