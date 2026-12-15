import { API_URL, createServerApi, serverConfigured } from './server';
import { sampleApi } from './sample';
import type { NewsApi } from './types';

/** Server se configurato (VITE_API_URL), altrimenti dati di esempio locali. */
export const api: NewsApi = serverConfigured ? createServerApi(API_URL) : sampleApi;
