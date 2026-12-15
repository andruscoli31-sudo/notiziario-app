// @vitest-environment node
import { describe, expect, it, afterEach } from 'vitest';
import { composeBulletin, ensureBulletin, BULLETIN_SIZE } from '../../worker/src/bulletin';
import { handle } from '../../worker/src/app';
import { enrich } from '../../worker/src/feeds';
import { regionOf } from '../../src/features/bulletins/generate';
import { buildSampleArticles } from '../../src/sources/sample';
import type { NormalizedArticle } from '../../src/sources/types';
import { makeEnv, stubFetch } from './helpers';

const NOW = Date.parse('2026-06-15T05:10:00Z'); // 07:10 a Roma (CEST)
const pool = (): NormalizedArticle[] => enrich(buildSampleArticles(NOW).filter((a) => !a.sourceId.startsWith('excluded')).map((a) => ({ ...a, importance: undefined })));
let restore = () => {};
afterEach(() => restore());

describe('composizione del bollettino', () => {
  it('10–15 notizie, senza doppioni, con argomenti e aree varie', () => {
    const b = composeBulletin(pool(), '07:00', '2026-06-15', 'Europe/Rome', NOW)!;
    expect(b.articles.length).toBeGreaterThanOrEqual(10);
    expect(b.articles.length).toBeLessThanOrEqual(15);
    expect(b.articles).toHaveLength(BULLETIN_SIZE);
    expect(new Set(b.bulletin.articles).size).toBe(b.articles.length);
    expect(new Set(b.articles.flatMap((a) => a.topics)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(b.articles.map(regionOf)).size).toBeGreaterThanOrEqual(6);
    expect(b.bulletin.id).toBe('2026-06-15-07:00');
    expect(b.bulletin.headlines.map((h) => h.id)).toEqual(b.bulletin.articles);
  });
  it('troppi pochi articoli → nessun bollettino', () => {
    expect(composeBulletin(pool().slice(0, 5), '07:00', '2026-06-15', 'Europe/Rome', NOW)).toBeNull();
  });
});

describe('ensureBulletin e generazione automatica', () => {
  it('spenta di default: non genera e non legge feed', async () => {
    const env = makeEnv();
    const s = stubFetch({});
    restore = s.restore;
    expect(await ensureBulletin(env, 'Europe/Rome', '2026-06-15', '07:00', NOW)).toBeNull();
    expect(s.calls).toEqual([]);
  });
  it('accesa: genera una sola volta per slot', async () => {
    const env = makeEnv({ AUTO_BULLETINS: 'true' });
    const WORDS = ['cobalto', 'giacimenti', 'ciclismo', 'turismo', 'vulcano', 'robotica', 'mercato', 'biblioteca', 'ferrovie', 'pescatori', 'orchestra', 'idrogeno', 'satellite', 'agricoltura'];
    const xml = (n: number) => `<rss><channel>${WORDS.map((w, i) => `<item><title>Fonte${n} racconta ${w} ${WORDS[(i + 5) % 14]} ${WORDS[(i + 9) % 14]}${n}</title><link>https://t.test/${n}/${i}</link><pubDate>Mon, 15 Jun 2026 04:00:00 GMT</pubDate></item>`).join('')}</channel></rss>`;
    const o = Object.fromEntries(['ansa', 'bbc'].map((id, k) => [id, `https://f.test/${id}${k}`]));
    const s = stubFetch({ 'https://f.test/ansa0': xml(1), 'https://f.test/bbc1': xml(2) });
    restore = s.restore;
    const e = { ...env, FEED_OVERRIDES: JSON.stringify(o), STORE: env.STORE } as typeof env;
    const first = await ensureBulletin(e, 'Europe/Rome', '2026-06-15', '07:00', NOW);
    expect(first?.articles.length).toBeGreaterThanOrEqual(10);
    const fetchesAfterFirst = s.calls.length;
    const second = await ensureBulletin(e, 'Europe/Rome', '2026-06-15', '07:00', NOW + 60_000);
    expect(second?.bulletin.id).toBe(first?.bulletin.id);
    expect(second?.bulletin.createdAt).toBe(first?.bulletin.createdAt);
    expect(s.calls.length).toBe(fetchesAfterFirst); // nessuna rigenerazione
  });
});

describe('endpoint bollettini', () => {
  const env = makeEnv();
  const mk = (n = 12) => Array.from({ length: n }, (_, i) => ({ ...buildSampleArticles(NOW)[i], id: `up-${i}` }));
  const post = (body: unknown, token?: string) =>
    handle(new Request('https://api.test/api/bulletins', { method: 'POST', body: JSON.stringify(body), headers: token ? { authorization: `Bearer ${token}` } : {} }), env);

  it('latest: 404 se non esiste, poi restituisce quello caricato (anche per slot)', async () => {
    expect((await handle(new Request('https://api.test/api/bulletins/latest'), env)).status).toBe(404);
    expect((await handle(new Request('https://api.test/api/bulletins/latest?slot=7am'), env)).status).toBe(400);
    const up = await post({ slot: '07:00', date: '2026-06-15', articles: mk() }, env.UPLOAD_TOKEN);
    expect(up.status).toBe(201);
    const latest = await (await handle(new Request('https://api.test/api/bulletins/latest?slot=07:00'), env)).json();
    expect(latest.bulletin.id).toBe('2026-06-15-07:00');
    expect(latest.articles).toHaveLength(12);
    expect((await handle(new Request('https://api.test/api/bulletins/latest?slot=20:00'), env)).status).toBe(404);
    expect((await handle(new Request('https://api.test/api/bulletins/latest'), env)).status).toBe(200);
  });
  it('upload: richiede il token, rifiuta duplicati e dati non validi', async () => {
    expect((await post({ slot: '20:00', articles: mk() })).status).toBe(401);
    expect((await post({ slot: '20:00', articles: mk() }, 'sbagliato-sbagliato-sbagliato-1')).status).toBe(401);
    expect((await post({ slot: '20:00', articles: mk(9) }, env.UPLOAD_TOKEN)).status).toBe(400);
    expect((await post({ slot: '20:00', articles: mk(16) }, env.UPLOAD_TOKEN)).status).toBe(400);
    expect((await post({ slot: '25:00', articles: mk() }, env.UPLOAD_TOKEN)).status).toBe(400);
    expect((await post({ slot: '20:00', timeZone: 'Mars/Base', articles: mk() }, env.UPLOAD_TOKEN)).status).toBe(400);
    const bad = mk(); bad[0] = { ...bad[0], url: 'javascript:alert(1)' };
    expect((await post({ slot: '20:00', articles: bad }, env.UPLOAD_TOKEN)).status).toBe(400);
    expect((await post({ slot: '20:00', date: '2026-06-15', articles: mk() }, env.UPLOAD_TOKEN)).status).toBe(201);
    expect((await post({ slot: '20:00', date: '2026-06-15', articles: mk() }, env.UPLOAD_TOKEN)).status).toBe(409);
  });
  it('token non configurato o troppo corto → endpoint disabilitato', async () => {
    const weak = makeEnv({ UPLOAD_TOKEN: 'corto' });
    const r = await handle(new Request('https://api.test/api/bulletins', { method: 'POST', body: '{}', headers: { authorization: 'Bearer corto' } }), weak);
    expect(r.status).toBe(503);
  });
});
