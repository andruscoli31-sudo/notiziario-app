import { API_PATHS, type BulletinResponse, type FeedRequest, type FeedResponse, type NewsApi, type PushSubscribeRequest, type PushSubscribeResponse, type PushUnsubscribeRequest } from './types';

/** Indirizzo del Worker, impostato in fase di build (VITE_API_URL). Vuoto = modalità esempio, nessuna rete. */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const serverConfigured = API_URL !== '';

/** Client HTTP del Worker. L'app invia solo ids delle fonti, filtri generici e, per le notifiche, la sottoscrizione push. */
export function createServerApi(baseUrl: string, fetchImpl: typeof fetch = (...a) => fetch(...a)): NewsApi {
  const call = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const res = await fetchImpl(baseUrl + path, { ...init, headers: { 'content-type': 'application/json', ...init?.headers }, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (res.status === 204) return null as T; // nessun bollettino ancora (204 evita errori in console)
    if (!res.ok) throw new Error(`api-${res.status}`);
    return (await res.json()) as T;
  };
  const q = (r: FeedRequest) => {
    const p = new URLSearchParams();
    if (r.sources.length) p.set('sources', r.sources.join(','));
    if (r.topics?.length) p.set('topics', r.topics.join(','));
    if (r.countries?.length) p.set('countries', r.countries.join(','));
    return p.toString();
  };
  return {
    getFeed: (req) => call<FeedResponse>(`${API_PATHS.feed}?${q(req)}`),
    getLatestBulletin: (slot) => call<BulletinResponse | null>(`${API_PATHS.latestBulletin}${slot ? `?slot=${encodeURIComponent(slot)}` : ''}`),
    getVapidKey: async () => (await call<{ key: string }>(API_PATHS.vapidKey)).key,
    subscribePush: (req: PushSubscribeRequest) => call<PushSubscribeResponse>(API_PATHS.subscribe, { method: 'POST', body: JSON.stringify(req) }),
    unsubscribePush: (req: PushUnsubscribeRequest) => call<PushSubscribeResponse>(API_PATHS.subscribe, { method: 'DELETE', body: JSON.stringify(req) }),
  };
}
