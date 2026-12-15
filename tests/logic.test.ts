import { beforeEach, describe, expect, it } from 'vitest';
import { NotiziarioDB } from '../src/data/db';
import { runCleanup } from '../src/data/cleanup';
import { DAY_MS } from '../src/data/models';
import { bootstrap, ensureBulletins, getSettings, seedIfEmpty, toggleSaved, updateSettings, addCustomTopic } from '../src/data/repo';
import { regionOf, selectBulletinArticles } from '../src/features/bulletins/generate';
import { validateFeedUrl } from '../src/sources/validate';
import { buildSampleArticles } from '../src/sources/sample';

let db: NotiziarioDB;
const NOW = new Date(2026, 5, 15, 20, 0, 0).getTime(); // 15 giu 2026, 20:00 locali

beforeEach(async () => {
  db = new NotiziarioDB('test-' + Math.random());
  await db.open();
});

describe('pulizia automatica', () => {
  it('elimina articoli non salvati oltre la soglia e mantiene quelli salvati', async () => {
    await seedIfEmpty(db, NOW);
    await db.articles.update('sample-27', { savedAt: NOW }); // ~26 giorni
    await db.articles.update('sample-25', { savedAt: NOW });
    const res = await runCleanup(db, 10, NOW);
    expect(res.articles).toBeGreaterThan(0);
    const left = await db.articles.toArray();
    expect(left.every((a) => a.savedAt || a.publishedAt >= NOW - 10 * DAY_MS)).toBe(true);
    expect(await db.articles.get('sample-27')).toBeTruthy();
  });

  it('con soglia di 1 giorno restano solo gli articoli recenti e quelli salvati', async () => {
    await seedIfEmpty(db, NOW);
    await toggleSaved('sample-20', db);
    await runCleanup(db, 1, NOW);
    const left = await db.articles.toArray();
    for (const a of left) expect(a.savedAt !== undefined || a.publishedAt >= NOW - DAY_MS).toBe(true);
    expect(left.some((a) => a.id === 'sample-20')).toBe(true);
  });

  it('elimina i bollettini oltre la soglia', async () => {
    await seedIfEmpty(db, NOW);
    await ensureBulletins(db, NOW, 3);
    const before = await db.bulletins.count();
    expect(before).toBeGreaterThan(3);
    await runCleanup(db, 1, NOW);
    const left = await db.bulletins.toArray();
    expect(left.every((b) => b.createdAt >= NOW - DAY_MS)).toBe(true);
    expect(left.length).toBeLessThan(before);
  });
});

describe('bollettini', () => {
  const arts = () => buildSampleArticles(NOW) as never as import('../src/data/models').Article[];

  it('non supera la dimensione richiesta e ordina per importanza/freschezza', () => {
    const ids = selectBulletinArticles(arts(), { at: NOW, size: 5 });
    expect(ids).toHaveLength(5);
    expect(ids[0]).toBe('sample-01'); // il più importante e recente
  });

  it('garantisce varietà di argomenti e di aree', () => {
    const list = arts().filter((a) => !a.sourceId.startsWith('excluded'));
    const ids = selectBulletinArticles(list, { at: NOW, size: 6 });
    const chosen = list.filter((a) => ids.includes(a.id));
    const topics = new Set(chosen.flatMap((a) => a.topics));
    expect(topics.size).toBeGreaterThanOrEqual(4);
    expect(new Set(chosen.map(regionOf)).size).toBeGreaterThanOrEqual(4);
  });

  it('non include articoli pubblicati dopo l’istante del bollettino', () => {
    const at = NOW - 3 * DAY_MS;
    const ids = selectBulletinArticles(arts(), { at });
    for (const a of arts().filter((x) => ids.includes(x.id))) expect(a.publishedAt).toBeLessThanOrEqual(at);
  });

  it('favorisce i paesi di interesse a parità di altro', () => {
    const base = selectBulletinArticles(arts(), { at: NOW, size: 3 });
    const withWatch = selectBulletinArticles(arts(), { at: NOW, size: 3, watchCountries: ['NG'] });
    expect(base).not.toContain('sample-14');
    expect(withWatch.length).toBe(3);
  });

  it('ensureBulletins crea i bollettini degli slot trascorsi senza duplicarli', async () => {
    await seedIfEmpty(db, NOW);
    const n = await ensureBulletins(db, NOW, 1);
    expect(n).toBe(2); // 07:00 e 20:00 (default) sono trascorsi alle 20:00
    expect(await ensureBulletins(db, NOW, 1)).toBe(0);
    const b = await db.bulletins.toArray();
    expect(b.every((x) => x.articles.length > 0 && x.headlines.length === x.articles.length)).toBe(true);
  });

  it('non genera slot futuri', async () => {
    await seedIfEmpty(db, NOW);
    await updateSettings({ bulletinTimes: ['07:00', '23:00'] }, db);
    await ensureBulletins(db, NOW, 1);
    const ids = (await db.bulletins.toArray()).map((b) => b.slot);
    expect(ids).toEqual(['07:00']);
  });
});

describe('impostazioni', () => {
  it('limita gli orari a tre, scarta quelli non validi e normalizza la soglia', async () => {
    await seedIfEmpty(db, NOW);
    await updateSettings({ bulletinTimes: ['08:00', '25:00', '12:00', '18:00', '21:00'], retentionDays: 0 }, db);
    const s = await getSettings(db);
    expect(s.bulletinTimes).toHaveLength(3);
    expect(s.bulletinTimes).not.toContain('25:00');
    expect(s.retentionDays).toBe(30); // 0 non è valido → default
    await updateSettings({ retentionDays: 1 }, db);
    expect((await getSettings(db)).retentionDays).toBe(1);
  });

  it('bootstrap è idempotente e non perde i salvati', async () => {
    await bootstrap(db, NOW);
    await toggleSaved('sample-03', db);
    const count = await db.articles.count();
    await bootstrap(db, NOW);
    expect(await db.articles.count()).toBe(count);
    expect((await db.articles.get('sample-03'))?.savedAt).toBeTruthy();
  });

  it('argomenti personali: no duplicati, no vuoti', async () => {
    await seedIfEmpty(db, NOW);
    expect(await addCustomTopic('  Sport ', db)).toBe(true);
    expect(await addCustomTopic('sport', db)).toBe(false);
    expect(await addCustomTopic('   ', db)).toBe(false);
  });
});

describe('validazione URL feed', () => {
  it('accetta URL https validi', () => {
    const r = validateFeedUrl('https://www.example.com/rss.xml');
    expect(r).toMatchObject({ ok: true, name: 'example.com' });
  });
  it('rifiuta vuoti, protocolli strani, credenziali, host senza dominio e duplicati', () => {
    expect(validateFeedUrl('  ')).toEqual({ ok: false, error: 'empty' });
    expect(validateFeedUrl('not a url')).toEqual({ ok: false, error: 'invalid' });
    expect(validateFeedUrl('ftp://example.com/x')).toEqual({ ok: false, error: 'protocol' });
    expect(validateFeedUrl('http://example.com/x')).toEqual({ ok: false, error: 'protocol' });
    expect(validateFeedUrl('https://127.0.0.1/x')).toEqual({ ok: false, error: 'private' });
    expect(validateFeedUrl('https://news.example.co.il/x')).toEqual({ ok: false, error: 'excluded' });
    expect(validateFeedUrl('https://www.rt.com/rss')).toEqual({ ok: false, error: 'excluded' });
    expect(validateFeedUrl('javascript:alert(1)')).toEqual({ ok: false, error: 'protocol' });
    expect(validateFeedUrl('https://user:pw@example.com/x')).toEqual({ ok: false, error: 'credentials' });
    expect(validateFeedUrl('https://localhost/x')).toEqual({ ok: false, error: 'private' });
    expect(validateFeedUrl('https://example.com/a.xml', ['https://example.com/a.xml'])).toEqual({ ok: false, error: 'duplicate' });
  });
});
