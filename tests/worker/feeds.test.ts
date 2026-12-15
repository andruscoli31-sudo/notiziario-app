// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { parseFeed, htmlToParagraphs } from '../../worker/src/rss';
import { annotateGeo } from '../../worker/src/geo';
import { classifyTopics } from '../../worker/src/topics';
import { checkCustomFeedUrl, isExcludedHost, APPROVED } from '../../worker/src/feeds';
import { dedupeStories, sameStory, scoreImportance, titleTokens } from '../../worker/src/importance';
import { handle } from '../../worker/src/index';
import { makeEnv, stubFetch } from './helpers';

const fx = (n: string) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-06-15T08:00:00Z');
const ansa = { id: 'ansa', name: 'ANSA', language: 'it' as const, defaultTopics: ['geopolitics'] };
const bbc = { id: 'bbc', name: 'BBC News', language: 'en' as const };

let restore = () => {};
afterEach(() => restore());

describe('parser RSS/Atom', () => {
  it('normalizza RSS: titolo, link, data, immagine con credito, corpo a paragrafi', () => {
    const a = parseFeed(fx('rss-ansa.xml'), ansa, NOW);
    expect(a).toHaveLength(2); // scartate voce senza titolo e link non http(s)
    expect(a[0]).toMatchObject({ sourceId: 'ansa', url: 'https://example.test/ansa/1', imageUrl: 'https://example.test/img/ansa1.jpg', imageCredit: '© Foto ANSA', language: 'it' });
    expect(a[0].publishedAt).toBe(Date.parse('2026-06-15T06:30:00Z'));
    expect(a[0].body.split('\n\n')).toHaveLength(2);
    expect(a[0].body).toContain("sull'energia"); // entità HTML decodificate
    expect(a[0].topics).toEqual(['geopolitics']);
    expect(a[1].imageUrl).toBeUndefined();
    expect(a[1].imageCredit).toBeUndefined();
  });
  it('normalizza Atom (link con rel/href)', () => {
    const a = parseFeed(fx('atom-bbc.xml'), bbc, NOW);
    expect(a.map((x) => x.url)).toEqual(['https://example.test/bbc/1', 'https://example.test/bbc/2']);
    expect(a[0].publishedAt).toBe(Date.parse('2026-06-15T07:10:00Z'));
  });
  it('id stabili e date future ridotte a "adesso"', () => {
    const x = parseFeed(fx('rss-ansa.xml'), ansa, NOW);
    const y = parseFeed(fx('rss-ansa.xml'), ansa, NOW + 1000);
    expect(x.map((a) => a.id)).toEqual(y.map((a) => a.id));
    expect(parseFeed(fx('rss-ansa.xml'), ansa, Date.parse('2026-01-01'))[0].publishedAt).toBe(Date.parse('2026-01-01'));
  });
  it('XML non valido o vuoto non solleva errori', () => {
    expect(parseFeed('<html>no</html>', ansa, NOW)).toEqual([]);
    expect(parseFeed('', ansa, NOW)).toEqual([]);
  });
  it('rimuove script e tag dal testo', () => {
    expect(htmlToParagraphs('<p>Uno <b>due</b></p><script>alert(1)</script><p>tre &amp; quattro</p>')).toEqual(['Uno due', 'tre & quattro']);
  });
});

describe('luoghi e argomenti', () => {
  it('riconosce paese e coordinate dal titolo', () => {
    const [a] = parseFeed(fx('rss-ansa.xml'), ansa, NOW);
    const g = annotateGeo(a);
    expect(g.geo).toMatchObject({ label: 'Belgium', lat: 50.85 });
    expect(g.countries).toContain('BE');
  });
  it('non confonde sottostringhe (es. "indiana" non è India)', () => {
    const g = annotateGeo({ ...parseFeed(fx('rss-ansa.xml'), ansa, NOW)[0], title: 'Una scena indiana', summary: 'nulla' });
    expect(g.geo).toBeUndefined();
  });
  it('assegna argomenti dalle parole chiave', () => {
    const [, b] = parseFeed(fx('rss-ansa.xml'), { ...ansa, defaultTopics: [] }, NOW);
    expect(classifyTopics(b)).toContain('economy');
  });
});

describe('importanza', () => {
  const art = (id: string, sourceId: string, title: string) => ({ ...parseFeed(fx('rss-ansa.xml'), ansa, NOW)[0], id, sourceId, title, summary: '' });
  it('stessa storia: riconosciuta tra lingue/fonti simili, non tra storie diverse', () => {
    expect(sameStory(titleTokens('EU leaders agree energy deal at Brussels summit'), titleTokens('Brussels summit: EU leaders agree on energy deal'))).toBe(true);
    expect(sameStory(titleTokens('EU leaders agree energy deal at Brussels summit'), titleTokens('Glacier loss in Iceland hits record'))).toBe(false);
  });
  it('più fonti sulla stessa notizia → importanza più alta', () => {
    const list = scoreImportance([
      art('a', 'ansa', 'Vertice Bruxelles accordo energia leader europei'),
      art('b', 'bbc', 'Leader europei accordo energia vertice Bruxelles'),
      art('c', 'lemonde', 'Accordo energia: vertice Bruxelles, leader europei'),
      art('d', 'nature', 'Una ricerca su coralli tropicali oceano'),
    ]);
    const imp = Object.fromEntries(list.map((x) => [x.id, x.importance!]));
    expect(imp.a).toBeGreaterThan(imp.d);
    expect(imp.a).toBeCloseTo(imp.b, 5);
    expect(list.every((x) => x.importance! >= 0 && x.importance! <= 1)).toBe(true);
  });
  it('parole chiave e geografia contano', () => {
    const [kw, plain] = scoreImportance([
      { ...art('k', 'ansa', 'Storico accordo di tregua dopo la guerra'), geo: { lat: 1, lng: 1, label: 'X' } },
      art('p', 'bbc', 'Una giornata qualunque di cronaca locale'),
    ]);
    expect(kw.importance!).toBeGreaterThan(plain.importance!);
  });
  it('dedupe tiene un solo articolo per storia (il più importante)', () => {
    const scored = scoreImportance([
      art('a', 'ansa', 'Vertice Bruxelles accordo energia leader europei'),
      art('b', 'bbc', 'Leader europei accordo energia vertice Bruxelles'),
      art('d', 'nature', 'Una ricerca su coralli tropicali oceano'),
    ]);
    expect(dedupeStories(scored)).toHaveLength(2);
  });
});

describe('fonti personali ed esclusioni', () => {
  it('accetta solo https pubblico', () => {
    expect(checkCustomFeedUrl('https://www.example.com/feed.xml').ok).toBe(true);
    for (const bad of ['http://example.com/f', 'ftp://example.com/f', 'https://localhost/f', 'https://127.0.0.1/f', 'https://[::1]/f', 'https://intranet/f', 'https://nas.local/f', 'https://example.com:8443/f', 'https://u:p@example.com/f', 'non-un-url']) {
      expect(checkCustomFeedUrl(bad).ok, bad).toBe(false);
    }
  });
  it('rifiuta domini esclusi (israeliani .il e propaganda), anche sottodomini', () => {
    expect(checkCustomFeedUrl('https://www.example.co.il/rss')).toEqual({ ok: false, reason: 'excluded' });
    expect(checkCustomFeedUrl('https://news.rt.com/rss')).toEqual({ ok: false, reason: 'excluded' });
    expect(isExcludedHost('timesofisrael.com')).toBe(true);
    expect(isExcludedHost('notrt.com')).toBe(false);
    expect(isExcludedHost('bbc.co.uk')).toBe(false);
  });
  it('nessuna fonte approvata è esclusa e Reuters/AP non sono tra quelle attive', () => {
    for (const s of APPROVED) expect(isExcludedHost(new URL(s.feedUrl).hostname), s.id).toBe(false);
    expect(APPROVED.map((s) => s.id)).toEqual(['ansa', 'bbc', 'lemonde', 'ilpost', 'nature', 'science']);
  });
});

describe('endpoint /health e /api/feed', () => {
  const env = makeEnv({ FEED_OVERRIDES: JSON.stringify({ ansa: 'https://feeds.test/ansa', bbc: 'https://feeds.test/bbc' }) });
  const get = (path: string, init?: RequestInit) => handle(new Request('https://api.test' + path, init), env);

  it('GET /health', async () => {
    const r = await get('/health');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, autoBulletins: false });
  });
  it('GET /api/feed aggrega, arricchisce e riporta le fonti in errore', async () => {
    ({ restore } = stubFetch({ 'https://feeds.test/ansa': fx('rss-ansa.xml'), 'https://feeds.test/bbc': { status: 500 } }));
    const r = await get('/api/feed?sources=ansa,bbc,inventata');
    const body = await r.json();
    expect(r.status).toBe(200);
    expect(body.articles).toHaveLength(2);
    expect(body.failed.sort()).toEqual(['bbc', 'inventata']);
    expect(body.articles[0]).toMatchObject({ sourceId: 'ansa', geo: { label: 'Belgium' } });
    expect(body.articles[0].importance).toBeGreaterThanOrEqual(0);
  });
  it('filtra per argomenti e paesi', async () => {
    ({ restore } = stubFetch({ 'https://feeds.test/ansa': fx('rss-ansa.xml'), 'https://feeds.test/bbc': fx('atom-bbc.xml') }));
    const byCountry = await (await get('/api/feed?sources=ansa,bbc&countries=IS')).json();
    expect(byCountry.articles.map((a: { sourceId: string }) => a.sourceId)).toEqual(['bbc']);
    const byTopic = await (await get('/api/feed?sources=ansa,bbc&topics=environment')).json();
    expect(byTopic.articles.every((a: { topics: string[] }) => a.topics.includes('environment'))).toBe(true);
  });
  it('fonte personale esclusa o privata non viene mai richiesta in rete', async () => {
    const s = stubFetch({});
    restore = s.restore;
    const body = await (await get('/api/feed?sources=https://news.example.co.il/rss,https://127.0.0.1/x')).json();
    expect(s.calls).toEqual([]);
    expect(body.articles).toEqual([]);
    expect(body.failed).toEqual(['excluded', 'invalid-url']);
  });
  it('un redirect verso un dominio escluso scarta la fonte personale', async () => {
    const s = stubFetch({ 'https://ok.example.com/feed': { status: 200, body: fx('rss-ansa.xml'), url: 'https://www.rt.com/feed' } });
    restore = s.restore;
    const body = await (await get('/api/feed?sources=https://ok.example.com/feed')).json();
    expect(body.articles).toEqual([]);
    expect(body.failed).toEqual(['custom-ok.example.com']);
  });
  it('CORS: solo l’origine della PWA', async () => {
    const ok = await get('/health', { headers: { origin: 'https://app.example.test' } });
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://app.example.test');
    const bad = await get('/health', { headers: { origin: 'https://evil.test' } });
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
    const pre = await get('/api/feed', { method: 'OPTIONS', headers: { origin: 'https://app.example.test' } });
    expect(pre.status).toBe(204);
  });
  it('rate limit per IP: 429 oltre 60 richieste al minuto', async () => {
    ({ restore } = stubFetch({}));
    let last = 200;
    for (let i = 0; i < 70; i++) last = (await get('/api/feed?sources=ansa', { headers: { 'cf-connecting-ip': '203.0.113.9' } })).status;
    expect(last).toBe(429);
    expect((await get('/api/feed?sources=ansa', { headers: { 'cf-connecting-ip': '203.0.113.77' } })).status).toBe(200);
  });
  it('percorso sconosciuto → 404', async () => {
    expect((await get('/nope')).status).toBe(404);
  });
});
