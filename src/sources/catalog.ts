import catalog from '../../worker/sources.json';
import type { ContentLang, Source } from '../data/models';
import { BUILTIN_SOURCES } from './sample';
import { serverConfigured } from './server';

/** Fonti reali approvate (le stesse del server). Nessuna fonte esclusa di default: le liste di esclusione sono applicate dal server. */
export const REAL_SOURCES: Source[] = catalog.sources.map((s) => ({
  id: s.id,
  name: s.name,
  feedUrl: s.feedUrl,
  language: s.language as ContentLang,
  category: s.category,
  enabled: true,
  builtin: true,
}));

export const initialSources = (): Source[] => (serverConfigured ? REAL_SOURCES : BUILTIN_SOURCES);
