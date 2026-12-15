import type { Env } from './env';
import type { BulletinResponse, BulletinUploadRequest, NormalizedArticle } from '../../src/sources/types';
import { BULLETIN_MAX, BULLETIN_MIN, DEFAULT_TIME_ZONE } from '../../src/sources/types';
import { selectBulletinArticles } from '../../src/features/bulletins/generate';
import { dedupeStories } from './importance';
import { loadFeeds } from './feeds';
import { isValidSlot, isValidTimeZone, zonedParts } from './time';

export const BULLETIN_SIZE = 12;

export function bulletinKey(tz: string, date: string, slot: string) {
  return `bul:${tz}:${date}-${slot}`;
}
const LATEST_ANY = 'bul:latest';
const latestSlot = (slot: string) => `bul:latest:${slot}`;
const TTL = 14 * 86400;

/** Seleziona 10–15 notizie: importanza, varietà di argomenti, copertura geografica; nessun doppione. */
export function composeBulletin(pool: NormalizedArticle[], slot: string, date: string, tz: string, at: number, size = BULLETIN_SIZE): BulletinResponse | null {
  const unique = dedupeStories(pool);
  const ids = selectBulletinArticles(unique, { at, size });
  if (ids.length < BULLETIN_MIN) return null;
  const byId = new Map(unique.map((a) => [a.id, a]));
  const articles = ids.map((i) => byId.get(i)!);
  const headlines = articles.map((a) => ({ id: a.id, title: a.title }));
  return {
    bulletin: { id: `${date}-${slot}`, createdAt: at, slot, articles: ids, headlines, summary: headlines.slice(0, 3).map((h) => h.title).join(' · ') },
    articles,
    date,
    timeZone: tz,
  };
}

export async function storeBulletin(env: Env, b: BulletinResponse) {
  const body = JSON.stringify(b);
  await env.STORE.put(bulletinKey(b.timeZone, b.date, b.bulletin.slot), body, { expirationTtl: TTL });
  await env.STORE.put(latestSlot(b.bulletin.slot), body, { expirationTtl: TTL });
  await env.STORE.put(LATEST_ANY, body, { expirationTtl: TTL });
}

export async function readLatest(env: Env, slot?: string): Promise<BulletinResponse | null> {
  const raw = await env.STORE.get(slot ? latestSlot(slot) : LATEST_ANY);
  return raw ? (JSON.parse(raw) as BulletinResponse) : null;
}

export const autoEnabled = (env: Env) => env.AUTO_BULLETINS === 'true';

/**
 * Restituisce il bollettino dello slot, creandolo (solo se la generazione automatica è attiva)
 * se manca. Non rigenera mai uno slot già presente.
 */
export async function ensureBulletin(env: Env, tz: string, date: string, slot: string, now = Date.now()): Promise<BulletinResponse | null> {
  const existing = await env.STORE.get(bulletinKey(tz, date, slot));
  if (existing) return JSON.parse(existing) as BulletinResponse;
  if (!autoEnabled(env)) return null;
  const feed = await loadFeeds({ sources: [] }, env, now);
  const made = composeBulletin(feed.articles, slot, date, tz, now);
  if (!made) return null;
  await storeBulletin(env, made);
  return made;
}

export type UploadResult = { ok: true; id: string } | { ok: false; error: string };

/** Valida e conserva un bollettino caricato da un'attività pianificata. */
export async function acceptUpload(env: Env, body: BulletinUploadRequest, now = Date.now()): Promise<UploadResult> {
  const tz = body.timeZone ?? DEFAULT_TIME_ZONE;
  if (!isValidTimeZone(tz)) return { ok: false, error: 'invalid-timezone' };
  if (!isValidSlot(body.slot ?? '')) return { ok: false, error: 'invalid-slot' };
  const date = body.date ?? zonedParts(now, tz).date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'invalid-date' };
  const list = body.articles;
  if (!Array.isArray(list) || list.length < BULLETIN_MIN || list.length > BULLETIN_MAX) return { ok: false, error: `articles-must-be-${BULLETIN_MIN}-${BULLETIN_MAX}` };
  const articles: NormalizedArticle[] = [];
  for (const a of list) {
    const url = safeUrl(a?.url);
    if (!a?.id || !a.title || !a.summary || !url || !a.sourceId) return { ok: false, error: 'invalid-article' };
    articles.push({
      id: String(a.id).slice(0, 80),
      sourceId: String(a.sourceId).slice(0, 60),
      title: String(a.title).slice(0, 300),
      summary: String(a.summary).slice(0, 600),
      body: String(a.body ?? a.summary).slice(0, 8000),
      url,
      imageUrl: safeUrl(a.imageUrl),
      imageCredit: a.imageCredit ? String(a.imageCredit).slice(0, 200) : undefined,
      publishedAt: Number.isFinite(a.publishedAt) ? a.publishedAt : now,
      topics: Array.isArray(a.topics) ? a.topics.map(String).slice(0, 4) : [],
      countries: Array.isArray(a.countries) ? a.countries.map(String).slice(0, 4) : [],
      geo: a.geo && Number.isFinite(a.geo.lat) && Number.isFinite(a.geo.lng) ? { lat: a.geo.lat, lng: a.geo.lng, label: String(a.geo.label ?? '').slice(0, 80) } : undefined,
      language: a.language ?? 'it',
      importance: a.importance,
    });
  }
  const headlines = articles.map((a) => ({ id: a.id, title: a.title }));
  const id = `${date}-${body.slot}`;
  const resp: BulletinResponse = {
    bulletin: { id, createdAt: now, slot: body.slot, articles: articles.map((a) => a.id), headlines, summary: (body.summary ?? headlines.slice(0, 3).map((h) => h.title).join(' · ')).slice(0, 500) },
    articles,
    date,
    timeZone: tz,
  };
  if (await env.STORE.get(bulletinKey(tz, date, body.slot))) return { ok: false, error: 'already-exists' };
  await storeBulletin(env, resp);
  return { ok: true, id };
}

function safeUrl(u: unknown): string | undefined {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.toString() : undefined;
  } catch {
    return undefined;
  }
}
