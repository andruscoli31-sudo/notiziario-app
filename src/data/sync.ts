import type { NotiziarioDB } from './db';
import { DAY_MS, type Article, type Source } from './models';
import { getSettings } from './repo';
import type { NewsApi, NormalizedArticle } from '../sources/types';

/** Inserisce o aggiorna articoli conservando lo stato locale (salvato / letto). */
async function upsertArticles(d: NotiziarioDB, list: NormalizedArticle[], minPublished: number): Promise<number> {
  let added = 0;
  const rows: Article[] = [];
  for (const a of list) {
    const prev = await d.articles.get(a.id);
    if (!prev) {
      if (a.publishedAt < minPublished) continue; // la pulizia lo eliminerebbe subito
      added++;
    }
    rows.push({ ...a, savedAt: prev?.savedAt, readAt: prev?.readAt } as Article);
  }
  await d.articles.bulkPut(rows);
  return added;
}

/** Id da richiedere al server: fonti approvate per id, fonti personali per URL. */
export function requestedSources(sources: Source[]): string[] {
  return sources.filter((s) => s.enabled).map((s) => (s.builtin ? s.id : s.feedUrl));
}

export async function syncFeed(d: NotiziarioDB, api: NewsApi, now = Date.now()): Promise<number> {
  const settings = await getSettings(d);
  const sources = await d.sources.toArray();
  const ids = requestedSources(sources);
  if (!ids.length) return 0;
  const res = await api.getFeed({ sources: ids });
  // Le fonti personali tornano con id "custom-<host>": le riportiamo all'id locale della fonte.
  const customByHost = new Map<string, string>();
  for (const s of sources.filter((x) => !x.builtin)) {
    try {
      customByHost.set(`custom-${new URL(s.feedUrl).hostname.replace(/^www\./, '')}`, s.id);
    } catch {
      /* URL non valido: ignorata */
    }
  }
  const known = new Set(sources.map((s) => s.id));
  const mapped = res.articles
    .map((a) => (known.has(a.sourceId) ? a : { ...a, sourceId: customByHost.get(a.sourceId) ?? a.sourceId }))
    .filter((a) => known.has(a.sourceId));
  const added = await upsertArticles(d, mapped, now - settings.retentionDays * DAY_MS);
  await d.settings.update('main', { lastSyncAt: now });
  return added;
}

/** Scarica l'ultimo bollettino di ciascun orario scelto e lo conserva nell'archivio locale. */
export async function syncBulletins(d: NotiziarioDB, api: NewsApi, now = Date.now()): Promise<number> {
  const settings = await getSettings(d);
  let created = 0;
  for (const slot of settings.bulletinTimes) {
    const res = await api.getLatestBulletin(slot);
    if (!res) continue;
    if (res.bulletin.createdAt < now - settings.retentionDays * DAY_MS) continue;
    await upsertArticles(d, res.articles, 0);
    if (!(await d.bulletins.get(res.bulletin.id))) created++;
    await d.bulletins.put(res.bulletin);
  }
  return created;
}

export interface SyncResult {
  articles: number;
  bulletins: number;
  ok: boolean;
}

/** Aggiornamento completo; con il server irraggiungibile (offline) non cambia nulla e non solleva errori. */
export async function syncAll(d: NotiziarioDB, api: NewsApi, now = Date.now()): Promise<SyncResult> {
  const out: SyncResult = { articles: 0, bulletins: 0, ok: true };
  try {
    out.articles = await syncFeed(d, api, now);
  } catch {
    out.ok = false;
  }
  try {
    out.bulletins = await syncBulletins(d, api, now);
  } catch {
    out.ok = false;
  }
  return out;
}

/** Passaggio dai dati di esempio a quelli reali: toglie fonti e articoli fittizi (tranne quelli salvati dall'utente). */
export async function migrateToServerMode(d: NotiziarioDB, realSources: Source[]) {
  const s = await getSettings(d);
  if (s.dataMode === 'server') return;
  const saved = await d.articles.filter((a) => a.savedAt !== undefined && a.id.startsWith('sample-')).toArray();
  const keepSources = new Set(saved.map((a) => a.sourceId));
  await d.transaction('rw', [d.articles, d.sources, d.bulletins, d.settings], async () => {
    await d.articles.filter((a) => a.id.startsWith('sample-') && a.savedAt === undefined).delete();
    await d.bulletins.clear();
    await d.sources.filter((x) => x.builtin && !keepSources.has(x.id)).delete();
    for (const r of realSources) if (!(await d.sources.get(r.id))) await d.sources.put(r);
    for (const x of await d.sources.filter((x) => x.builtin && keepSources.has(x.id)).toArray()) await d.sources.update(x.id, { enabled: false });
    await d.settings.update('main', { dataMode: 'server' });
  });
}
