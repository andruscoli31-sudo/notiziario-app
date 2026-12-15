import sourcesJson from '../sources.json';
import excluded from '../excluded-domains.json';
import type { Env } from './env';
import type { ContentLang } from '../../src/data/models';
import type { FeedResponse, NormalizedArticle } from '../../src/sources/types';
import { parseFeed, type FeedSourceInfo } from './rss';
import { annotateGeo } from './geo';
import { classifyTopics } from './topics';
import { scoreImportance } from './importance';

export interface ApprovedSource extends FeedSourceInfo {
  feedUrl: string;
  category: string;
}
export const APPROVED: ApprovedSource[] = sourcesJson.sources.map((s) => ({ ...s, language: s.language as ContentLang }));

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 8000;
const MAX_SOURCES = 12;
const MAX_CUSTOM = 5;

export function isExcludedHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  const tld = h.split('.').pop() ?? '';
  if (excluded.tlds.includes(tld)) return true;
  return excluded.domains.some((d) => h === d || h.endsWith('.' + d));
}

export type CustomUrlCheck = { ok: true; url: URL } | { ok: false; reason: 'invalid' | 'protocol' | 'private' | 'excluded' };

/** Controlla un URL di fonte personale: solo https, host pubblico, mai domini esclusi. */
export function checkCustomFeedUrl(raw: string): CustomUrlCheck {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return { ok: false, reason: 'protocol' };
  const h = u.hostname.toLowerCase();
  const isIp = /^[\d.]+$/.test(h) || h.includes(':') || h.startsWith('[');
  if (isIp || !h.includes('.') || h === 'localhost' || /\.(local|internal|localhost|lan|home|corp)$/.test(h)) return { ok: false, reason: 'private' };
  if (isExcludedHost(h)) return { ok: false, reason: 'excluded' };
  return { ok: true, url: u };
}

async function readLimited(res: Response): Promise<string> {
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) throw new Error('too-large');
  const reader = res.body?.getReader();
  if (!reader) return await res.text();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error('too-large');
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

async function fetchXml(url: string, enforcePublic: boolean): Promise<string> {
  const res = await fetch(url, {
    headers: { accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8', 'user-agent': 'NotiziarioBot/1.0' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // cache dei feed per 10 minuti (opzione specifica di Cloudflare)
    cf: { cacheTtl: 600, cacheEverything: true },
  } as RequestInit);
  if (!res.ok) throw new Error(`http-${res.status}`);
  if (enforcePublic && res.url) {
    const final = checkCustomFeedUrl(res.url); // un redirect non deve portare a domini esclusi o privati
    if (!final.ok) throw new Error(final.reason);
  }
  return readLimited(res);
}

export function enrich(articles: NormalizedArticle[]): NormalizedArticle[] {
  return scoreImportance(articles.map((a) => annotateGeo({ ...a, topics: classifyTopics(a) })));
}

export interface FeedQuery {
  sources: string[];
  topics?: string[];
  countries?: string[];
}

export async function loadFeeds(q: FeedQuery, env: Env, now = Date.now()): Promise<FeedResponse> {
  const overrides: Record<string, string> = env.FEED_OVERRIDES ? JSON.parse(env.FEED_OVERRIDES) : {};
  const requested = q.sources.length ? q.sources.slice(0, MAX_SOURCES) : APPROVED.map((s) => s.id);
  const jobs: { info: FeedSourceInfo; url: string; custom: boolean }[] = [];
  const failed: string[] = [];
  let custom = 0;
  for (const s of requested) {
    const approved = APPROVED.find((a) => a.id === s);
    if (approved) {
      jobs.push({ info: approved, url: overrides[approved.id] ?? approved.feedUrl, custom: false });
    } else if (s.startsWith('https://') && custom < MAX_CUSTOM) {
      const chk = checkCustomFeedUrl(s);
      if (!chk.ok) {
        failed.push(chk.reason === 'excluded' ? 'excluded' : 'invalid-url');
        continue;
      }
      custom++;
      const host = chk.url.hostname.replace(/^www\./, '');
      jobs.push({ info: { id: `custom-${host}`, name: host, language: 'en' }, url: chk.url.toString(), custom: true });
    } else {
      failed.push(s.startsWith('https://') ? 'too-many-custom' : s);
    }
  }
  const results = await Promise.allSettled(jobs.map(async (j) => parseFeed(await fetchXml(j.url, j.custom), j.info, now)));
  let articles: NormalizedArticle[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') articles.push(...r.value);
    else failed.push(jobs[i].info.id);
  });
  articles = enrich(articles);
  if (q.topics?.length) articles = articles.filter((a) => a.topics.some((t) => q.topics!.includes(t)));
  if (q.countries?.length) articles = articles.filter((a) => a.countries.some((c) => q.countries!.includes(c)));
  articles.sort((a, b) => b.publishedAt - a.publishedAt);
  return { articles: articles.slice(0, 200), fetchedAt: now, ...(failed.length ? { failed } : {}) };
}
