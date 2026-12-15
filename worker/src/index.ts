// Entrypoint del Worker: deve esportare solo gli handler (fetch, scheduled).
import { handle } from './app';
import { runScheduled } from './schedule';
import type { Env } from './env';

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
  scheduled: async (_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) => {
    ctx.waitUntil(
      runScheduled(env)
        .then((s) => console.log('cron', JSON.stringify(s))) // solo contatori, nessun dato personale
        .catch((e) => console.error('cron-error', (e as Error).name)),
    );
  },
};
