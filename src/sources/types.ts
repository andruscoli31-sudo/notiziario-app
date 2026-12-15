/**
 * Contratto condiviso tra l'app e il server (Cloudflare Worker).
 * Il server non conserva dati personali: articoli, preferenze e archivio restano sul dispositivo.
 * Del dispositivo conosce solo la sottoscrizione push (endpoint, chiavi), il fuso e gli orari scelti.
 */
import type { Article, Bulletin } from '../data/models';

/** Articolo normalizzato come lo restituisce il server (senza stato locale). */
export type NormalizedArticle = Omit<Article, 'savedAt' | 'readAt'>;

/** GET /api/feed?sources=a,b&topics=geopolitics&countries=IT,FR */
export interface FeedRequest {
  /** id delle fonti approvate, oppure URL https di fonti personali (validate dal server). */
  sources: string[];
  topics?: string[];
  countries?: string[];
}
export interface FeedResponse {
  articles: NormalizedArticle[];
  fetchedAt: number;
  /** Fonti che non è stato possibile leggere (id o host). */
  failed?: string[];
}

/** GET /api/bulletins/latest?slot=07:00 */
export interface BulletinResponse {
  bulletin: Bulletin;
  articles: NormalizedArticle[];
  /** Data locale (YYYY-MM-DD) e fuso a cui si riferisce lo slot. */
  date: string;
  timeZone: string;
}

/** POST /api/push/subscribe */
export interface PushSubscribeRequest {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  /** Fino a tre orari "HH:MM", nel fuso `timeZone`. */
  times: string[];
  /** Nome IANA, es. "Europe/Rome". */
  timeZone: string;
  /** Lingua del testo della notifica (default it). */
  lang?: 'it' | 'en';
}
export interface PushSubscribeResponse {
  ok: boolean;
}
/** DELETE /api/push/subscribe */
export interface PushUnsubscribeRequest {
  endpoint: string;
}

/** GET /health */
export interface HealthResponse {
  ok: boolean;
  version: string;
  autoBulletins: boolean;
}

/** Payload (JSON) della notifica push. */
export interface PushPayload {
  title: string;
  body: string;
  /** Percorso relativo dell'app, es. "#/bulletins?open=2026-06-15-07:00". */
  url: string;
  tag: string;
}

/** POST /api/bulletins (protetto da token): bollettino preparato da un'attività pianificata di Claude. */
export interface BulletinUploadRequest {
  slot: string;
  /** Data locale YYYY-MM-DD; se assente è oggi nel fuso indicato. */
  date?: string;
  timeZone?: string; // default Europe/Rome
  summary?: string;
  /** 10–15 notizie. */
  articles: NormalizedArticle[];
}

export const API_PATHS = {
  health: '/health',
  feed: '/api/feed',
  latestBulletin: '/api/bulletins/latest',
  uploadBulletin: '/api/bulletins',
  subscribe: '/api/push/subscribe',
  vapidKey: '/api/push/key',
} as const;

export const BULLETIN_MIN = 10;
export const BULLETIN_MAX = 15;
export const DEFAULT_TIME_ZONE = 'Europe/Rome';
export const DEFAULT_BULLETIN_TIMES = ['07:00', '20:00'];

export interface NewsApi {
  getFeed(req: FeedRequest): Promise<FeedResponse>;
  getLatestBulletin(slot?: string): Promise<BulletinResponse | null>;
  getVapidKey(): Promise<string>;
  subscribePush(req: PushSubscribeRequest): Promise<PushSubscribeResponse>;
  unsubscribePush(req: PushUnsubscribeRequest): Promise<PushSubscribeResponse>;
}
