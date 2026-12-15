import { beforeEach, describe, expect, it } from 'vitest';
import { NotiziarioDB } from '../src/data/db';
import { DAY_MS } from '../src/data/models';
import { seedIfEmpty, toggleSaved, updateSettings } from '../src/data/repo';
import { migrateToServerMode, requestedSources, syncAll, syncBulletins, syncFeed } from '../src/data/sync';
import { REAL_SOURCES } from '../src/sources/catalog';
import { buildSampleArticles } from '../src/sources/sample';
import type { BulletinResponse, FeedRequest, NewsApi, NormalizedArticle } from '../src/sources/types';

const NOW = new Date(2026, 5, 15, 20, 0, 0).getTime();
let db: NotiziarioDB;

const art = (id: string, sourceId: string, ageH = 1, over: Partial<NormalizedArticle> = {}): NormalizedArticle => ({
  id, sourceId, title: `Titolo ${id}`, summary: 's', body: 'b', url: `https://example.test/${id}`, publishedAt: NOW - ageH * 3_600_000,
  topics: ['geopolitics'], countries: [], language: 'it', ...over,
});

function fakeApi(opts: { feed?: NormalizedArticle[]; bulletins?: Record<string, BulletinResponse>; fail?: boolean } = {}) {
  const requests: FeedRequest[] = [];
  const api: NewsApi = {
    async getFeed(r) { if (opts.fail) throw new Error('offline'); requests.push(r); return { articles: opts.feed ?? [], fetchedAt: NOW }; },
    async getLatestBulletin(slot) { if (opts.fail) throw new Error('offline'); return opts.bulletins?.[slot ?? ''] ?? null; },
    async getVapidKey() { return 'k'; },
    async subscribePush() { return { ok: true }; },
    async unsubscribePush() { return { ok: true }; },
  };
  return { api, requests };
}

beforeEach(async () => {
  db = new NotiziarioDB('sync-' + Math.random());
  await db.open();
  await db.settings.put({ id: 'main', theme: 'auto', animations: 'calm', language: 'it', retentionDays: 30, bulletinTimes: ['07:00', '20:00'], readerFontSize: 100 });
  await db.sources.bulkPut(REAL_SOURCES);
});

describe('sincronizzazione feed', () => {
  it('chiede solo le fonti attive (ids per le approvate, URL per le personali)', async () => {
    await db.sources.update('bbc', { enabled: false });
    await db.sources.put({ id: 'custom-1', name: 'Mio', feedUrl: 'https://blog.example.org/rss', language: 'it', category: 'custom', enabled: true, builtin: false });
    const { api, requests } = fakeApi();
    await syncFeed(db, api, NOW);
    expect([...requests[0].sources].sort()).toEqual(['ansa', 'ilpost', 'lemonde', 'nature', 'science', 'https://blog.example.org/rss'].sort());
    expect(requestedSources(await db.sources.toArray())).not.toContain('bbc');
  });
  it('salva gli articoli, mantiene salvato/letto e non duplica', async () => {
    const { api } = fakeApi({ feed: [art('a', 'ansa'), art('b', 'bbc')] });
    expect(await syncFeed(db, api, NOW)).toBe(2);
    await toggleSaved('a', db);
    await db.articles.update('a', { readAt: 123 });
    const { api: api2 } = fakeApi({ feed: [art('a', 'ansa', 1, { title: 'Titolo aggiornato' }), art('c', 'nature')] });
    expect(await syncFeed(db, api2, NOW)).toBe(1);
    const a = (await db.articles.get('a'))!;
    expect(a.title).toBe('Titolo aggiornato');
    expect(a.savedAt).toBeDefined();
    expect(a.readAt).toBe(123);
    expect(await db.articles.count()).toBe(3);
  });
  it('ignora articoli già oltre la soglia di conservazione e di fonti sconosciute', async () => {
    const { api } = fakeApi({ feed: [art('old', 'ansa', 24 * 40), art('x', 'sconosciuta')] });
    await syncFeed(db, api, NOW);
    expect(await db.articles.count()).toBe(0);
  });
  it('le fonti personali tornano con id "custom-host" e sono riportate alla fonte locale', async () => {
    await db.sources.put({ id: 'custom-9', name: 'Blog', feedUrl: 'https://www.blog.example.org/rss', language: 'it', category: 'custom', enabled: true, builtin: false });
    const { api } = fakeApi({ feed: [art('p', 'custom-blog.example.org')] });
    await syncFeed(db, api, NOW);
    expect((await db.articles.get('p'))?.sourceId).toBe('custom-9');
  });
  it('offline: nessun errore e i dati locali restano', async () => {
    await db.articles.put(art('keep', 'ansa') as never);
    const r = await syncAll(db, fakeApi({ fail: true }).api, NOW);
    expect(r.ok).toBe(false);
    expect(await db.articles.count()).toBe(1);
  });
});

describe('sincronizzazione bollettini', () => {
  const bulletin = (slot: string): BulletinResponse => {
    const articles = [art(`${slot}-1`, 'ansa'), art(`${slot}-2`, 'bbc')];
    return { bulletin: { id: `2026-06-15-${slot}`, createdAt: NOW - 3_600_000, slot, articles: articles.map((a) => a.id), headlines: articles.map((a) => ({ id: a.id, title: a.title })), summary: 'x' }, articles, date: '2026-06-15', timeZone: 'Europe/Rome' };
  };
  it('scarica un bollettino per orario, con i relativi articoli, e non lo duplica', async () => {
    const { api } = fakeApi({ bulletins: { '07:00': bulletin('07:00'), '20:00': bulletin('20:00') } });
    expect(await syncBulletins(db, api, NOW)).toBe(2);
    expect(await syncBulletins(db, api, NOW)).toBe(0);
    expect(await db.bulletins.count()).toBe(2);
    expect(await db.articles.get('07:00-1')).toBeTruthy();
  });
  it('rispetta gli orari scelti dall’utente e la soglia di conservazione', async () => {
    await updateSettings({ bulletinTimes: ['07:00'] }, db);
    const { api } = fakeApi({ bulletins: { '07:00': bulletin('07:00'), '20:00': bulletin('20:00') } });
    await syncBulletins(db, api, NOW);
    expect((await db.bulletins.toArray()).map((b) => b.slot)).toEqual(['07:00']);
    await db.bulletins.clear();
    await syncBulletins(db, api, NOW + 40 * DAY_MS);
    expect(await db.bulletins.count()).toBe(0);
  });
});

describe('passaggio dai dati di esempio a quelli reali', () => {
  it('toglie fonti/articoli fittizi, tiene quelli salvati dall’utente, aggiunge le fonti reali', async () => {
    const d2 = new NotiziarioDB('mig-' + Math.random());
    await d2.open();
    await seedIfEmpty(d2, NOW);
    await toggleSaved('sample-03', d2);
    await migrateToServerMode(d2, REAL_SOURCES);
    const ids = (await d2.articles.toArray()).map((a) => a.id);
    expect(ids).toEqual(['sample-03']);
    expect((await d2.sources.toArray()).map((s) => s.id)).toEqual(expect.arrayContaining(['ansa', 'bbc', 'nature']));
    const src = await d2.sources.get('scienza-oggi');
    expect(src?.enabled).toBe(false); // conservata (disattivata) perché referenziata da un articolo salvato
    expect(await d2.bulletins.count()).toBe(0);
    expect((await d2.settings.get('main'))?.dataMode).toBe('server');
    await migrateToServerMode(d2, REAL_SOURCES); // idempotente
    expect(await d2.articles.count()).toBe(1);
    expect(buildSampleArticles(NOW).length).toBeGreaterThan(10);
  });
});
