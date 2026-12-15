// Entrypoint del Worker: deve esportare solo gli handler (fetch, scheduled).
import { handle } from './app';
import type { Env } from './env';

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
};
