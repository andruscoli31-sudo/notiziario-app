import type { Env } from './env';
import type { BulletinResponse, PushPayload } from '../../src/sources/types';
import { ensureBulletin } from './bulletin';
import { sendPush } from './push';
import { listSubs, removeSub, type StoredSub } from './subs';
import { dueSlots } from './time';

const SENT_TTL = 2 * 86400;

export function notificationFor(b: BulletinResponse, lang: 'it' | 'en'): PushPayload {
  const first = b.bulletin.headlines[0]?.title ?? '';
  return {
    title: lang === 'en' ? `Bulletin ${b.bulletin.slot} is ready` : `Bollettino delle ${b.bulletin.slot} pronto`,
    body: first.length > 120 ? first.slice(0, 117) + '…' : first,
    url: `#/bulletins?open=${encodeURIComponent(b.bulletin.id)}&slot=${encodeURIComponent(b.bulletin.slot)}`,
    tag: `bulletin-${b.bulletin.id}`,
  };
}

export interface RunStats {
  due: number;
  sent: number;
  skipped: number;
  removed: number;
  failed: number;
}

/**
 * Eseguito dal Cron Trigger (ogni 5 minuti, in UTC). Confronta l'ora LOCALE di ogni sottoscrizione
 * con i suoi orari (ora legale inclusa) e notifica solo chi è in scadenza e non è già stato avvisato.
 */
export async function runScheduled(env: Env, now = Date.now()): Promise<RunStats> {
  const stats: RunStats = { due: 0, sent: 0, skipped: 0, removed: 0, failed: 0 };
  const subs = await listSubs(env);
  const groups = new Map<string, { tz: string; date: string; slot: string; ids: string[] }>();
  for (const s of subs) {
    for (const d of dueSlots(now, s.meta.z, s.meta.t)) {
      const key = `${s.meta.z}|${d.date}|${d.slot}`;
      const g = groups.get(key) ?? { tz: s.meta.z, date: d.date, slot: d.slot, ids: [] };
      g.ids.push(s.id);
      groups.set(key, g);
      stats.due++;
    }
  }
  for (const g of groups.values()) {
    const bulletin = await ensureBulletin(env, g.tz, g.date, g.slot, now);
    if (!bulletin) {
      stats.skipped += g.ids.length; // nessun bollettino pronto: niente notifica (si riprova al giro successivo)
      continue;
    }
    for (const id of g.ids) {
      const sentKey = `sent:${id}:${g.date}-${g.slot}`;
      if (await env.STORE.get(sentKey)) {
        stats.skipped++;
        continue;
      }
      const raw = await env.STORE.get(`sub:${id}`);
      if (!raw) continue;
      const sub = JSON.parse(raw) as StoredSub;
      const result = await sendPush(env, sub, notificationFor(bulletin, sub.lang));
      if (result === 'ok') {
        await env.STORE.put(sentKey, '1', { expirationTtl: SENT_TTL });
        stats.sent++;
      } else if (result === 'gone') {
        await removeSub(env, sub.endpoint);
        stats.removed++;
      } else {
        stats.failed++;
      }
    }
  }
  return stats;
}
