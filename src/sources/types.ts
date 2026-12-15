/**
 * Contratto condiviso tra l'app e il server della Fase 2.
 * In Fase 1 viene implementato solo dall'adapter di esempio (sample.ts).
 * Nessun dato personale viaggia verso il server: solo ids delle fonti e il token push.
 */
import type { Article, Bulletin } from '../data/models';

/** Articolo normalizzato come lo restituirà il server (senza stato locale). */
export type NormalizedArticle = Omit<Article, 'savedAt' | 'readAt'>;

/** GET /api/feed?sources=a,b,c */
export interface FeedRequest {
  sources: string[];
  /** Solo articoli successivi a questo istante (epoch ms), opzionale. */
  since?: number;
}
export interface FeedResponse {
  articles: NormalizedArticle[];
  fetchedAt: number;
}

/** GET /api/bulletins/latest */
export interface BulletinResponse {
  bulletin: Bulletin;
  articles: NormalizedArticle[];
}

/** POST /api/notifications/subscribe — solo il token del dispositivo. */
export interface PushSubscribeRequest {
  token: string;
}
export interface PushSubscribeResponse {
  ok: boolean;
}

export const API_PATHS = {
  feed: '/api/feed',
  latestBulletin: '/api/bulletins/latest',
  subscribe: '/api/notifications/subscribe',
} as const;

export interface NewsApi {
  getFeed(req: FeedRequest): Promise<FeedResponse>;
  getLatestBulletin(): Promise<BulletinResponse | null>;
  subscribePush(req: PushSubscribeRequest): Promise<PushSubscribeResponse>;
}
