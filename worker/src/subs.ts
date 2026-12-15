import type { Env } from './env';
import type { PushSubscribeRequest } from '../../src/sources/types';
import { isValidSlot, isValidTimeZone } from './time';

export interface StoredSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  times: string[];
  timeZone: string;
  lang: 'it' | 'en';
}
/** Copia minima nei metadati della chiave: permette al cron di leggere tutto con una sola `list`. */
export interface SubMeta {
  t: string[];
  z: string;
}

/** Servizi push noti: il Worker non invierà mai nulla ad altri host. */
const PUSH_HOST_SUFFIXES = ['.googleapis.com', '.push.services.mozilla.com', '.mozaws.net', '.push.apple.com', '.notify.windows.com'];
export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && endpoint.length <= 1000 && PUSH_HOST_SUFFIXES.some((s) => u.hostname === s.slice(1) || u.hostname.endsWith(s));
  } catch {
    return false;
  }
}

export async function subId(endpoint: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(d)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export function validateSubscription(b: Partial<PushSubscribeRequest> | null): { ok: true; sub: StoredSub } | { ok: false; error: string } {
  if (!b || typeof b.endpoint !== 'string' || !isAllowedPushEndpoint(b.endpoint)) return { ok: false, error: 'invalid-endpoint' };
  const k = b.keys;
  if (!k || typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || !B64URL.test(k.p256dh) || !B64URL.test(k.auth) || k.p256dh.length > 200 || k.auth.length > 50) return { ok: false, error: 'invalid-keys' };
  if (!Array.isArray(b.times) || b.times.length < 1 || b.times.length > 3 || !b.times.every((t) => typeof t === 'string' && isValidSlot(t))) return { ok: false, error: 'invalid-times' };
  if (typeof b.timeZone !== 'string' || !isValidTimeZone(b.timeZone)) return { ok: false, error: 'invalid-timezone' };
  return { ok: true, sub: { endpoint: b.endpoint, keys: { p256dh: k.p256dh, auth: k.auth }, times: [...new Set(b.times)].sort(), timeZone: b.timeZone, lang: b.lang === 'en' ? 'en' : 'it' } };
}

export async function saveSub(env: Env, sub: StoredSub) {
  const id = await subId(sub.endpoint);
  const meta: SubMeta = { t: sub.times, z: sub.timeZone };
  await env.STORE.put(`sub:${id}`, JSON.stringify(sub), { metadata: meta });
  return id;
}

export async function removeSub(env: Env, endpoint: string) {
  await env.STORE.delete(`sub:${await subId(endpoint)}`);
}

export async function listSubs(env: Env): Promise<{ id: string; meta: SubMeta }[]> {
  const out: { id: string; meta: SubMeta }[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.STORE.list<SubMeta>({ prefix: 'sub:', cursor });
    for (const k of page.keys) if (k.metadata) out.push({ id: k.name.slice(4), meta: k.metadata });
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return out;
}
