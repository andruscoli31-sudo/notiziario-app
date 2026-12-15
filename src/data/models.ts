export type Theme = 'auto' | 'light' | 'dark';
export type Animations = 'calm' | 'lively';
export type Lang = 'it' | 'en';
/** Lingua dei contenuti (può essere diversa da quella dell'interfaccia). */
export type ContentLang = Lang | 'fr';

export interface Geo {
  lat: number;
  lng: number;
  label: string;
}

export interface Article {
  id: string;
  sourceId: string;
  title: string;
  summary: string;
  body: string;
  url: string;
  imageUrl?: string;
  imageCredit?: string;
  publishedAt: number; // epoch ms
  topics: string[];
  countries: string[]; // ISO 3166-1 alpha-2
  geo?: Geo;
  language: ContentLang;
  savedAt?: number;
  readAt?: number;
  /** 0..1, assegnata dalla fonte/server; usata dai bollettini. */
  importance?: number;
}

export interface Source {
  id: string;
  name: string;
  feedUrl: string;
  language: ContentLang;
  category: string;
  enabled: boolean;
  builtin: boolean;
  excludedReason?: 'israeli' | 'propaganda';
}

export interface Topic {
  id: string;
  name: string;
  enabled: boolean;
  order: number;
  builtin: boolean;
}

export interface CountryWatch {
  iso2: string;
  enabled: boolean;
}

export interface BulletinHeadline {
  id: string;
  title: string;
}

export interface Bulletin {
  id: string;
  createdAt: number;
  slot: string; // "07:00"
  articles: string[]; // riferimenti agli id degli articoli
  /** Copia dei titoli: l'archivio resta leggibile anche se gli articoli vengono ripuliti. */
  headlines: BulletinHeadline[];
  summary: string;
}

export interface Settings {
  id: 'main';
  theme: Theme;
  animations: Animations;
  language: Lang;
  retentionDays: number;
  bulletinTimes: string[]; // fino a 3
  readerFontSize: number; // percentuale, 100 = normale
  lastCleanupAt?: number;
  /** 'server' dopo il collegamento al Worker (articoli reali); 'sample' = dati di esempio. */
  dataMode?: 'sample' | 'server';
  lastSyncAt?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  theme: 'auto',
  animations: 'calm',
  language: 'it',
  retentionDays: 30,
  bulletinTimes: ['07:00', '20:00'],
  readerFontSize: 100,
};

export const MAX_BULLETIN_TIMES = 3;
export const DAY_MS = 86_400_000;
