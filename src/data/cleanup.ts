import type { NotiziarioDB } from './db';
import { DAY_MS } from './models';

export interface CleanupResult {
  articles: number;
  bulletins: number;
}

/**
 * Elimina articoli NON salvati e bollettini più vecchi di `retentionDays`.
 * Gli articoli salvati non vengono mai cancellati automaticamente.
 */
export async function runCleanup(db: NotiziarioDB, retentionDays: number, now = Date.now()): Promise<CleanupResult> {
  const cutoff = now - retentionDays * DAY_MS;
  const oldArticles = await db.articles
    .where('publishedAt')
    .below(cutoff)
    .filter((a) => a.savedAt === undefined)
    .primaryKeys();
  await db.articles.bulkDelete(oldArticles);
  const oldBulletins = await db.bulletins.where('createdAt').below(cutoff).primaryKeys();
  await db.bulletins.bulkDelete(oldBulletins);
  await db.settings.update('main', { lastCleanupAt: now });
  return { articles: oldArticles.length, bulletins: oldBulletins.length };
}
