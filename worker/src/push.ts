import { buildPushPayload } from '@block65/webcrypto-web-push';
import type { Env } from './env';
import type { StoredSub } from './subs';
import type { PushPayload } from '../../src/sources/types';

export type PushResult = 'ok' | 'gone' | 'error';

/** Invia una notifica Web Push (RFC 8291 + VAPID RFC 8292). 404/410 = sottoscrizione scaduta. */
export async function sendPush(env: Env, sub: StoredSub, payload: PushPayload): Promise<PushResult> {
  try {
    const req = await buildPushPayload(
      { data: payload as unknown as Record<string, string>, options: { ttl: 6 * 3600, urgency: 'normal', topic: payload.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || undefined } },
      { endpoint: sub.endpoint, expirationTime: null, keys: sub.keys },
      { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
    );
    const res = await fetch(sub.endpoint, req);
    if (res.status === 404 || res.status === 410) return 'gone';
    return res.ok ? 'ok' : 'error';
  } catch {
    return 'error';
  }
}
