import { db, type NotiziarioDB } from './db';
import type { Article, Topic } from './models';

export interface Area {
  /** [sud, ovest, nord, est] */
  bounds: [number, number, number, number];
  labelKey?: string; // chiave i18n (continente)
  label?: string;
}

export function inArea(a: Article, area?: Area | null): boolean {
  if (!area) return true;
  if (!a.geo) return false;
  const [s, w, n, e] = area.bounds;
  const { lat, lng } = a.geo;
  const lngOk = w <= e ? lng >= w && lng <= e : lng >= w || lng <= e; // gestisce l’antimeridiano
  return lat >= s && lat <= n && lngOk;
}

/** Articoli visibili: fonte attiva e almeno un argomento attivo (o nessun argomento). */
export async function queryVisible(d: NotiziarioDB = db): Promise<Article[]> {
  const [sources, topics, list] = await Promise.all([
    d.sources.toArray(),
    d.topics.toArray(),
    d.articles.orderBy('publishedAt').reverse().toArray(),
  ]);
  const okSources = new Set(sources.filter((s) => s.enabled).map((s) => s.id));
  const offTopics = new Set(topics.filter((t) => !t.enabled).map((t) => t.id));
  return list.filter(
    (a) => okSources.has(a.sourceId) && (a.topics.length === 0 || a.topics.some((t) => !offTopics.has(t))),
  );
}

export async function queryTopics(d: NotiziarioDB = db): Promise<Topic[]> {
  return (await d.topics.orderBy('order').toArray()).filter((t) => t.enabled);
}
