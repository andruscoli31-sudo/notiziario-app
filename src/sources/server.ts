import type { NewsApi } from './types';

/**
 * Punto di aggancio per il server (Fase 2). Non è collegato all'app:
 * in Fase 1 nessuna richiesta di rete verso server esterni.
 */
export function createServerApi(_baseUrl: string): NewsApi {
  const notReady = () => Promise.reject(new Error('Server API non disponibile in Fase 1'));
  return {
    getFeed: notReady,
    getLatestBulletin: notReady,
    subscribePush: notReady,
  };
}
