import type { Lang } from '../data/models';

export function assetUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (/^https?:/.test(path)) return path;
  return import.meta.env.BASE_URL + path.replace(/^\//, '');
}

export function formatDate(ts: number, lang: Lang, withTime = true): string {
  return new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' }),
  }).format(ts);
}

export function countryName(iso2: string, lang: Lang): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(iso2) ?? iso2;
  } catch {
    return iso2;
  }
}

export function topicLabel(t: { id: string; name: string; builtin: boolean }, tr: (k: string) => string): string {
  return t.builtin ? tr(`topics.${t.id}`) : t.name;
}
