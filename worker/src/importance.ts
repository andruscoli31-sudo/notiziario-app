import type { NormalizedArticle } from '../../src/sources/types';

/**
 * Criterio di importanza (0..1), calcolato dal server sugli articoli RSS:
 *  - copertura: la stessa notizia compare in più fonti indipendenti (peso 0.5)
 *  - parole chiave: termini che indicano eventi di rilievo (peso 0.3)
 *  - geografia: l'articolo è collegato a un luogo/paese riconosciuto (peso 0.2)
 */
const STOP = new Set(['della', 'delle', 'dello', 'degli', 'dopo', 'sono', 'come', 'sulla', 'sulle', 'nella', 'nelle', 'with', 'from', 'that', 'this', 'have', 'after', 'over', 'into', 'about', 'their', 'will', 'dans', 'pour', 'avec', 'plus', 'sont', 'cette', 'entre', 'sous', 'tout', 'nous', 'vous', 'comme', 'mais']);

export function titleTokens(title: string): Set<string> {
  const norm = title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  return new Set(norm.split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w)));
}

/** Due titoli parlano della stessa notizia se condividono abbastanza termini distintivi. */
export function sameStory(a: Set<string>, b: Set<string>): boolean {
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared++;
  const jaccard = shared / (a.size + b.size - shared);
  return shared >= 3 ? jaccard >= 0.25 : shared >= 2 && jaccard >= 0.5;
}

const URGENT = ['vertice', 'summit', 'sommet', 'accordo', 'agreement', 'accord', 'crisi', 'crisis', 'crise', 'guerra', 'war', 'guerre', 'tregua', 'ceasefire', 'cessez', 'elezion', 'election', 'élection', 'terremoto', 'earthquake', 'séisme', 'sisma', 'attacco', 'attack', 'attaque', 'sanzion', 'sanction', 'record', 'storico', 'historic', 'historique', 'scoperta', 'discovery', 'découverte', 'emergenza', 'emergency', 'urgence', 'dimission', 'resign', 'démission', 'morto', 'morti', 'killed', 'dead', 'morts', 'alluvione', 'flood', 'inondation', 'incendio', 'wildfire', 'incendie', 'cop2'];

export function keywordScore(a: Pick<NormalizedArticle, 'title' | 'summary'>): number {
  const hay = `${a.title} ${a.title} ${a.summary}`.toLowerCase();
  const hits = URGENT.filter((k) => hay.includes(k)).length;
  return Math.min(1, hits / 3);
}

/** Restituisce una copia degli articoli con `importance` valorizzata. */
export function scoreImportance(articles: NormalizedArticle[]): NormalizedArticle[] {
  const toks = articles.map((a) => titleTokens(a.title));
  return articles.map((a, i) => {
    const sources = new Set<string>([a.sourceId]);
    for (let j = 0; j < articles.length; j++) {
      if (j !== i && articles[j].sourceId !== a.sourceId && sameStory(toks[i], toks[j])) sources.add(articles[j].sourceId);
    }
    const coverage = Math.min(1, (sources.size - 1) / 2); // 3 fonti → 1
    const geo = a.geo ? 1 : a.countries.length ? 0.5 : 0;
    const importance = 0.5 * coverage + 0.3 * keywordScore(a) + 0.2 * geo;
    return { ...a, importance: Math.round(importance * 1000) / 1000 };
  });
}

/** Elimina i doppioni (stessa notizia da fonti diverse) tenendo il più importante, poi il più recente. */
export function dedupeStories(articles: NormalizedArticle[]): NormalizedArticle[] {
  const sorted = [...articles].sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0) || b.publishedAt - a.publishedAt || (a.id < b.id ? -1 : 1));
  const kept: { a: NormalizedArticle; t: Set<string> }[] = [];
  for (const a of sorted) {
    const t = titleTokens(a.title);
    if (!kept.some((k) => sameStory(k.t, t))) kept.push({ a, t });
  }
  return kept.map((k) => k.a);
}
