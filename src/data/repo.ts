import { db, type NotiziarioDB } from './db';
import { runCleanup } from './cleanup';
import { DEFAULT_SETTINGS, DAY_MS, MAX_BULLETIN_TIMES, type Article, type Bulletin, type Settings, type Topic } from './models';
import { BUILTIN_TOPICS, buildSampleArticles } from '../sources/sample';
import { initialSources } from '../sources/catalog';
import { serverConfigured } from '../sources/server';
import { migrateToServerMode } from './sync';
import { dayKey, isValidSlot, selectBulletinArticles, slotTimestamp } from '../features/bulletins/generate';

export async function getSettings(d: NotiziarioDB = db): Promise<Settings> {
  return (await d.settings.get('main')) ?? DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<Settings>, d: NotiziarioDB = db) {
  const cur = await getSettings(d);
  const next: Settings = { ...cur, ...patch, id: 'main' };
  next.retentionDays = Math.max(1, Math.min(365, Math.round(next.retentionDays) || 30));
  next.bulletinTimes = [...new Set(next.bulletinTimes.filter(isValidSlot))].sort().slice(0, MAX_BULLETIN_TIMES);
  await d.settings.put(next);
}

export async function seedIfEmpty(d: NotiziarioDB = db, now = Date.now(), lang?: 'it' | 'en') {
  const existing = await d.settings.get('main');
  if (existing) return;
  await d.transaction('rw', [d.settings, d.sources, d.topics, d.articles], async () => {
    await d.settings.put({ ...DEFAULT_SETTINGS, language: lang ?? DEFAULT_SETTINGS.language, dataMode: serverConfigured ? 'server' : 'sample' });
    await d.sources.bulkPut(initialSources());
    await d.topics.bulkPut(BUILTIN_TOPICS);
    if (!serverConfigured) await d.articles.bulkPut(buildSampleArticles(now));
  });
}

/** Ripristina gli articoli di esempio (mantiene gli articoli salvati). */
export async function resetSampleData(d: NotiziarioDB = db, now = Date.now()) {
  const fresh = buildSampleArticles(now);
  const saved = await d.articles.filter((a) => a.savedAt !== undefined).toArray();
  const savedIds = new Set(saved.map((a) => a.id));
  await d.articles.filter((a) => a.savedAt === undefined).delete();
  await d.articles.bulkPut(fresh.filter((a) => !savedIds.has(a.id)) as Article[]);
}

export async function toggleSaved(id: string, d: NotiziarioDB = db) {
  const a = await d.articles.get(id);
  if (!a) return;
  await d.articles.update(id, { savedAt: a.savedAt ? undefined : Date.now() });
}

export async function markRead(id: string, d: NotiziarioDB = db) {
  await d.articles.update(id, { readAt: Date.now() });
}

export async function setSourceEnabled(id: string, enabled: boolean, d: NotiziarioDB = db) {
  await d.sources.update(id, { enabled });
}

export async function addCustomSource(name: string, feedUrl: string, language: 'it' | 'en', d: NotiziarioDB = db) {
  await d.sources.put({
    id: `custom-${Date.now().toString(36)}`,
    name,
    feedUrl,
    language,
    category: 'custom',
    enabled: true,
    builtin: false,
  });
}

export async function removeSource(id: string, d: NotiziarioDB = db) {
  const s = await d.sources.get(id);
  if (s && !s.builtin) await d.sources.delete(id);
}

export async function setTopicEnabled(id: string, enabled: boolean, d: NotiziarioDB = db) {
  await d.topics.update(id, { enabled });
}

export async function addCustomTopic(name: string, d: NotiziarioDB = db): Promise<boolean> {
  const clean = name.trim();
  if (!clean) return false;
  const all = await d.topics.toArray();
  if (all.some((t) => t.name.toLowerCase() === clean.toLowerCase())) return false;
  const topic: Topic = {
    id: `custom-${Date.now().toString(36)}`,
    name: clean,
    enabled: true,
    order: all.length,
    builtin: false,
  };
  await d.topics.put(topic);
  return true;
}

export async function removeTopic(id: string, d: NotiziarioDB = db) {
  const t = await d.topics.get(id);
  if (t && !t.builtin) await d.topics.delete(id);
}

export async function setCountryEnabled(iso2: string, enabled: boolean, d: NotiziarioDB = db) {
  if (enabled) await d.countries.put({ iso2, enabled: true });
  else await d.countries.delete(iso2);
}

/** Articoli visibili: fonte attiva. */
export async function visibleArticles(d: NotiziarioDB = db): Promise<Article[]> {
  const enabled = new Set((await d.sources.filter((s) => s.enabled).toArray()).map((s) => s.id));
  const list = await d.articles.orderBy('publishedAt').reverse().toArray();
  return list.filter((a) => enabled.has(a.sourceId));
}

export function makeSummary(titles: string[], max = 3): string {
  return titles.slice(0, max).join(' · ');
}

/**
 * Genera i bollettini mancanti per gli ultimi giorni (oggi incluso), solo per gli slot già trascorsi
 * e non più vecchi della soglia di conservazione.
 */
export async function ensureBulletins(d: NotiziarioDB = db, now = Date.now(), daysBack = 3): Promise<number> {
  const settings = await getSettings(d);
  const watch = (await d.countries.toArray()).filter((c) => c.enabled).map((c) => c.iso2);
  const sources = new Set((await d.sources.filter((s) => s.enabled).toArray()).map((s) => s.id));
  const all = (await d.articles.toArray()).filter((a) => sources.has(a.sourceId));
  const cutoff = now - settings.retentionDays * DAY_MS;
  let created = 0;
  for (let back = Math.min(daysBack, settings.retentionDays) - 1; back >= 0; back--) {
    const day = new Date(now - back * DAY_MS);
    for (const slot of settings.bulletinTimes) {
      const at = slotTimestamp(day, slot);
      if (at > now || at < cutoff) continue;
      const id = `${dayKey(day)}-${slot}`;
      if (await d.bulletins.get(id)) continue;
      const ids = selectBulletinArticles(all, { at, watchCountries: watch });
      if (!ids.length) continue;
      const byId = new Map(all.map((a) => [a.id, a]));
      const headlines = ids.map((i) => ({ id: i, title: byId.get(i)!.title }));
      const bulletin: Bulletin = {
        id,
        createdAt: at,
        slot,
        articles: ids,
        headlines,
        summary: makeSummary(headlines.map((h) => h.title)),
      };
      await d.bulletins.put(bulletin);
      created++;
    }
  }
  return created;
}

/** Avvio: seed, pulizia, bollettini. */
export async function bootstrap(d: NotiziarioDB = db, now = Date.now()) {
  const lang = typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'it';
  await seedIfEmpty(d, now, lang);
  if (serverConfigured) await migrateToServerMode(d, initialSources());
  const s = await getSettings(d);
  await runCleanup(d, s.retentionDays, now);
  await ensureBulletins(d, now);
}

/** Ripete pulizia e bollettini ogni giorno (e al ritorno in primo piano se è passato un giorno). */
export function startDailyMaintenance(d: NotiziarioDB = db): () => void {
  const run = async () => {
    const s = await getSettings(d);
    if (s.lastCleanupAt && Date.now() - s.lastCleanupAt < DAY_MS) {
      await ensureBulletins(d);
      return;
    }
    await runCleanup(d, s.retentionDays);
    await ensureBulletins(d);
  };
  const timer = setInterval(run, 60 * 60 * 1000);
  const onVisible = () => {
    if (document.visibilityState === 'visible') void run();
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
