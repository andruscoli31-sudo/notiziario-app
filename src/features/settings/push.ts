import { DEFAULT_TIME_ZONE, type NewsApi } from '../../sources/types';
import type { Lang } from '../../data/models';

export type PushSupport = 'ok' | 'unsupported' | 'needs-install';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Android: PWA o browser. iPhone: solo iOS 16.4+ con la PWA installata nella schermata Home. */
export function pushSupport(): PushSupport {
  if (isIos() && !isStandalone()) return 'needs-install';
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'ok' : 'unsupported';
}

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIME_ZONE;

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'ok') return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

function toRequest(sub: PushSubscription, times: string[], lang: Lang) {
  const j = sub.toJSON();
  return { endpoint: sub.endpoint, keys: { p256dh: j.keys!.p256dh!, auth: j.keys!.auth! }, times, timeZone: deviceTimeZone(), lang };
}

export type EnableResult = 'ok' | 'denied' | 'unsupported' | 'error';

/** Da chiamare SOLO dopo un'azione esplicita dell'utente: è qui che il browser chiede il permesso. */
export async function enablePush(api: NewsApi, times: string[], lang: Lang): Promise<EnableResult> {
  if (pushSupport() !== 'ok') return 'unsupported';
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return 'denied';
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(await api.getVapidKey()) }));
    const res = await api.subscribePush(toRequest(sub, times, lang));
    return res.ok ? 'ok' : 'error';
  } catch {
    return 'error';
  }
}

export async function disablePush(api: NewsApi): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await api.unsubscribePush({ endpoint: sub.endpoint });
  } finally {
    await sub.unsubscribe();
  }
}

/** Se le notifiche sono attive, comunica al server i nuovi orari/lingua. */
export async function updatePushPrefs(api: NewsApi, times: string[], lang: Lang): Promise<void> {
  const sub = await currentSubscription();
  if (sub) await api.subscribePush(toRequest(sub, times, lang));
}
