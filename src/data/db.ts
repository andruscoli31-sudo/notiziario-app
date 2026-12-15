import Dexie, { type Table } from 'dexie';
import type { Article, Bulletin, CountryWatch, Settings, Source, Topic } from './models';

export class NotiziarioDB extends Dexie {
  articles!: Table<Article, string>;
  sources!: Table<Source, string>;
  topics!: Table<Topic, string>;
  countries!: Table<CountryWatch, string>;
  bulletins!: Table<Bulletin, string>;
  settings!: Table<Settings, string>;

  constructor(name = 'notiziario') {
    super(name);
    this.version(1).stores({
      articles: 'id, sourceId, publishedAt, savedAt, *topics, *countries',
      sources: 'id, enabled',
      topics: 'id, order',
      countries: 'iso2',
      bulletins: 'id, createdAt',
      settings: 'id',
    });
  }
}

export const db = new NotiziarioDB();
