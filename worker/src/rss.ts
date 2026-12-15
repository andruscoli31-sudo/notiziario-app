import { XMLParser } from 'fast-xml-parser';
import type { NormalizedArticle } from '../../src/sources/types';
import type { ContentLang } from '../../src/data/models';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  processEntities: true,
});

export interface FeedSourceInfo {
  id: string;
  name: string;
  language: ContentLang;
  defaultTopics?: string[];
}

const arr = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const text = (v: any): string => {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') return text(v['#text'] ?? '');
  return String(v);
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—' };

export function htmlToParagraphs(html: string): string[] {
  const withBreaks = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n');
  const plain = withBreaks
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
  return plain
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function firstSentences(s: string, max = 280): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 80 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
}

export function safeHttpUrl(u: unknown): string | undefined {
  try {
    const url = new URL(String(u));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function imageOf(item: any, html: string): { url?: string; credit?: string } {
  const media = [...arr(item['media:content']), ...arr(item['media:thumbnail'])];
  for (const m of media) {
    const u = safeHttpUrl(m?.['@_url']);
    if (u && (!m['@_medium'] || m['@_medium'] === 'image') && !/video/.test(m['@_type'] ?? '')) {
      const credit = text(item['media:credit'] ?? m['media:credit']);
      return { url: u, credit: credit || undefined };
    }
  }
  for (const e of arr(item.enclosure)) {
    if (String(e?.['@_type'] ?? '').startsWith('image/')) return { url: safeHttpUrl(e['@_url']) };
  }
  const img = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  return { url: img ? safeHttpUrl(img[1]) : undefined };
}

/** Normalizza un feed RSS 2.0 / Atom. Scarta le voci senza titolo o link valido. */
export function parseFeed(xml: string, src: FeedSourceInfo, now = Date.now()): NormalizedArticle[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const doc: any = parser.parse(xml);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items: any[] = doc?.rss?.channel ? arr(doc.rss.channel.item) : doc?.feed ? arr(doc.feed.entry) : doc?.['rdf:RDF'] ? arr(doc['rdf:RDF'].item) : [];
  const out: NormalizedArticle[] = [];
  for (const it of items) {
    const title = htmlToParagraphs(text(it.title)).join(' ');
    const link = safeHttpUrl(
      typeof it.link === 'string' ? it.link : arr(it.link).find((l) => !l['@_rel'] || l['@_rel'] === 'alternate')?.['@_href'] ?? text(it.link),
    );
    if (!title || !link) continue;
    const html = text(it['content:encoded'] ?? it.content ?? it.description ?? it.summary);
    const paragraphs = htmlToParagraphs(html);
    const full = paragraphs.join(' ');
    const summary = firstSentences(htmlToParagraphs(text(it.description ?? it.summary ?? '')).join(' ') || full || title);
    const dateStr = text(it.pubDate ?? it.published ?? it.updated ?? it['dc:date']);
    const parsed = Date.parse(dateStr);
    const publishedAt = Number.isFinite(parsed) ? Math.min(parsed, now) : now;
    const img = imageOf(it, html);
    out.push({
      id: `${src.id}-${fnv1a(text(it.guid) || link)}`,
      sourceId: src.id,
      title,
      summary,
      body: paragraphs.length ? paragraphs.join('\n\n') : summary,
      url: link,
      imageUrl: img.url,
      imageCredit: img.url ? `© ${img.credit || src.name}` : undefined,
      publishedAt,
      topics: [...(src.defaultTopics ?? [])],
      countries: [],
      language: src.language,
    });
  }
  return out;
}
