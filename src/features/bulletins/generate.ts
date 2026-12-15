/**
 * Criteri di composizione dei bollettini (gli stessi che userà il server in Fase 2):
 *  1. importanza (importance + freschezza),
 *  2. varietà di argomenti,
 *  3. copertura geografica.
 * Selezione greedy: a ogni passo si sceglie l'articolo con il punteggio più alto,
 * penalizzando argomenti e aree già presenti nel bollettino.
 */
import type { Article } from '../../data/models';

export const BULLETIN_SIZE = 6;
const FRESH_HALF_LIFE_H = 12;
const TOPIC_PENALTY = 0.2;
const REGION_PENALTY = 0.2;
const WATCH_BONUS = 0.1;

/** Cella geografica grossolana (30°) usata per misurare la copertura. */
export function regionOf(a: Pick<Article, 'geo' | 'countries'>): string {
  if (a.geo) return `${Math.floor((a.geo.lat + 90) / 30)}:${Math.floor((a.geo.lng + 180) / 30)}`;
  return a.countries[0] ?? 'none';
}

export interface GenerateOptions {
  at: number; // istante del bollettino (epoch ms)
  size?: number;
  watchCountries?: string[];
}

export function baseScore(a: Article, at: number, watch: Set<string>): number {
  const ageH = Math.max(0, (at - a.publishedAt) / 3_600_000);
  const fresh = Math.pow(0.5, ageH / FRESH_HALF_LIFE_H);
  const imp = a.importance ?? 0.3;
  const bonus = a.countries.some((c) => watch.has(c)) ? WATCH_BONUS : 0;
  return imp * 0.6 + fresh * 0.4 + bonus;
}

/** Restituisce gli id scelti, in ordine di importanza. Funzione pura e deterministica. */
export function selectBulletinArticles(candidates: Article[], opts: GenerateOptions): string[] {
  const size = opts.size ?? BULLETIN_SIZE;
  const watch = new Set(opts.watchCountries ?? []);
  const pool = candidates.filter((a) => a.publishedAt <= opts.at);
  const topicCount = new Map<string, number>();
  const regionCount = new Map<string, number>();
  const chosen: string[] = [];
  const remaining = [...pool];

  while (chosen.length < size && remaining.length) {
    let best = -1;
    let bestScore = -Infinity;
    remaining.forEach((a, idx) => {
      const tPen = Math.max(0, ...a.topics.map((t) => topicCount.get(t) ?? 0)) * TOPIC_PENALTY;
      const rPen = (regionCount.get(regionOf(a)) ?? 0) * REGION_PENALTY;
      const s = baseScore(a, opts.at, watch) - tPen - rPen;
      if (s > bestScore || (s === bestScore && best >= 0 && a.id < remaining[best].id)) {
        best = idx;
        bestScore = s;
      }
    });
    const [pick] = remaining.splice(best, 1);
    chosen.push(pick.id);
    pick.topics.forEach((t) => topicCount.set(t, (topicCount.get(t) ?? 0) + 1));
    const r = regionOf(pick);
    regionCount.set(r, (regionCount.get(r) ?? 0) + 1);
  }
  return chosen;
}

/** "07:00" + giorno → timestamp locale. */
export function slotTimestamp(day: Date, slot: string): number {
  const [h, m] = slot.split(':').map(Number);
  const d = new Date(day);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.getTime();
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function isValidSlot(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}
