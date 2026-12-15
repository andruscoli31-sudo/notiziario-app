// @vitest-environment node
import { webcrypto as c } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { handle } from '../../worker/src/app';
import { sendPush } from '../../worker/src/push';
import { runScheduled, notificationFor } from '../../worker/src/schedule';
import { isAllowedPushEndpoint, saveSub, validateSubscription, listSubs } from '../../worker/src/subs';
import { buildSampleArticles } from '../../src/sources/sample';
import { makeEnv } from './helpers';

const b64u = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString('base64url');

async function vapid() {
  const pair = await c.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  return { VAPID_PUBLIC_KEY: b64u(await c.subtle.exportKey('raw', pair.publicKey)), VAPID_PRIVATE_KEY: ((await c.subtle.exportKey('jwk', pair.privateKey)).d as string) };
}
async function clientKeys() {
  const pair = await c.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return { p256dh: b64u(await c.subtle.exportKey('raw', pair.publicKey)), auth: b64u(c.getRandomValues(new Uint8Array(16))) };
}

const ENDPOINT = (n: number) => `https://fcm.googleapis.com/fcm/send/device-${n}`;

/** fetch simulato per gli endpoint push: registra le richieste e risponde con lo stato scelto. */
function pushServer(status: (url: string) => number) {
  const sent: { url: string; headers: Headers; body: unknown }[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    sent.push({ url, headers: new Headers(init?.headers), body: init?.body });
    return new Response(null, { status: status(url) });
  }) as typeof fetch;
  return { sent, restore: () => { globalThis.fetch = orig; } };
}
let restore = () => {};
afterEach(() => restore());

describe('validazione sottoscrizioni', () => {
  const ok = { endpoint: ENDPOINT(1), keys: { p256dh: 'BPubKey_-abc', auth: 'authKey_-1' }, times: ['20:00', '07:00'], timeZone: 'Europe/Rome' };
  it('accetta una sottoscrizione valida e ordina gli orari', () => {
    const v = validateSubscription(ok);
    expect(v.ok && v.sub.times).toEqual(['07:00', '20:00']);
  });
  it('rifiuta endpoint non https o di host non noti (niente invii verso host arbitrari)', () => {
    for (const e of ['http://fcm.googleapis.com/x', 'https://evil.example.com/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.evil.com/x', 'nonurl']) {
      expect(isAllowedPushEndpoint(e), e).toBe(false);
    }
    for (const e of ['https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2.notify.windows.com/x']) expect(isAllowedPushEndpoint(e), e).toBe(true);
  });
  it('rifiuta orari/fuso/chiavi non validi e più di tre orari', () => {
    for (const bad of [{ times: [] }, { times: ['07:00', '08:00', '09:00', '10:00'] }, { times: ['7:00'] }, { timeZone: 'Mars/Base' }, { keys: { p256dh: 'x y', auth: 'a' } }, { keys: undefined }]) {
      expect(validateSubscription({ ...ok, ...bad } as never).ok, JSON.stringify(bad)).toBe(false);
    }
  });
});

describe('invio Web Push', () => {
  it('cifra il messaggio e lo invia con intestazioni VAPID e aes128gcm', async () => {
    const env = makeEnv(await vapid());
    const srv = pushServer(() => 201);
    restore = srv.restore;
    const sub = { endpoint: ENDPOINT(1), keys: await clientKeys(), times: ['07:00'], timeZone: 'Europe/Rome', lang: 'it' as const };
    expect(await sendPush(env, sub, { title: 'T', body: 'B', url: '#/bulletins', tag: 'bulletin-1' })).toBe('ok');
    expect(srv.sent).toHaveLength(1);
    expect(srv.sent[0].url).toBe(sub.endpoint);
    expect(srv.sent[0].headers.get('authorization')).toMatch(/^vapid t=.+, k=.+/);
    expect(srv.sent[0].headers.get('content-encoding')).toBe('aes128gcm');
    expect(srv.sent[0].headers.get('ttl')).toBe('21600');
  });
  it('404/410 → sottoscrizione scaduta; 500 → errore transitorio; chiavi cliente rotte → errore', async () => {
    const env = makeEnv(await vapid());
    const sub = { endpoint: ENDPOINT(1), keys: await clientKeys(), times: ['07:00'], timeZone: 'Europe/Rome', lang: 'it' as const };
    for (const [status, expected] of [[410, 'gone'], [404, 'gone'], [500, 'error']] as const) {
      const srv = pushServer(() => status);
      restore = srv.restore;
      expect(await sendPush(env, sub, { title: 'T', body: 'B', url: '#', tag: 't' })).toBe(expected);
      srv.restore();
    }
    expect(await sendPush(env, { ...sub, keys: { p256dh: 'AAAA', auth: 'AAAA' } }, { title: 'T', body: 'B', url: '#', tag: 't' })).toBe('error');
  });
});

describe('Cron: invio agli orari scelti', () => {
  const bulletinBody = (date: string, slot: string) => {
    const articles = buildSampleArticles(0).slice(0, 12).map((a, i) => ({ ...a, id: `${date}-${slot}-${i}` }));
    return { slot, date, articles };
  };
  async function setup(subs: { n: number; times: string[]; tz: string; lang?: 'it' | 'en' }[]) {
    const env = makeEnv(await vapid());
    for (const s of subs) await saveSub(env, { endpoint: ENDPOINT(s.n), keys: await clientKeys(), times: s.times, timeZone: s.tz, lang: s.lang ?? 'it' });
    return env;
  }
  const upload = (env: ReturnType<typeof makeEnv>, date: string, slot: string) =>
    handle(new Request('https://api.test/api/bulletins', { method: 'POST', headers: { authorization: `Bearer ${env.UPLOAD_TOKEN}` }, body: JSON.stringify(bulletinBody(date, slot)) }), env);
  const at = (iso: string) => Date.parse(iso);

  it('invia una volta sola per slot, anche con più giri del cron nella finestra', async () => {
    const env = await setup([{ n: 1, times: ['07:00', '20:00'], tz: 'Europe/Rome' }]);
    const srv = pushServer(() => 201);
    restore = srv.restore;
    await upload(env, '2026-06-15', '07:00');
    expect((await runScheduled(env, at('2026-06-15T05:02:00Z'))).sent).toBe(1);
    expect((await runScheduled(env, at('2026-06-15T05:07:00Z'))).sent).toBe(0);
    expect(srv.sent).toHaveLength(1);
    expect((await runScheduled(env, at('2026-06-15T09:00:00Z'))).due).toBe(0); // 11:00 locali: nessuno slot
  });
  it('niente bollettino pronto → niente notifica; arriva al giro successivo se il bollettino compare nella finestra', async () => {
    const env = await setup([{ n: 1, times: ['07:00'], tz: 'Europe/Rome' }]);
    const srv = pushServer(() => 201);
    restore = srv.restore;
    expect(await runScheduled(env, at('2026-06-15T05:00:00Z'))).toMatchObject({ due: 1, sent: 0, skipped: 1 });
    await upload(env, '2026-06-15', '07:00');
    expect((await runScheduled(env, at('2026-06-15T05:05:00Z'))).sent).toBe(1);
  });
  it('rispetta l’ora legale: lo stesso 07:00 scatta a 05:00Z in estate e 06:00Z in inverno', async () => {
    const env = await setup([{ n: 1, times: ['07:00'], tz: 'Europe/Rome' }]);
    const srv = pushServer(() => 201);
    restore = srv.restore;
    await upload(env, '2026-01-15', '07:00');
    expect((await runScheduled(env, at('2026-01-15T05:02:00Z'))).sent).toBe(0);
    expect((await runScheduled(env, at('2026-01-15T06:02:00Z'))).sent).toBe(1);
  });
  it('fusi diversi nello stesso giro: ognuno al proprio orario locale', async () => {
    const env = await setup([{ n: 1, times: ['07:00'], tz: 'Europe/Rome' }, { n: 2, times: ['07:00'], tz: 'America/New_York' }]);
    const srv = pushServer(() => 201);
    restore = srv.restore;
    await upload(env, '2026-06-15', '07:00');
    await runScheduled(env, at('2026-06-15T05:01:00Z'));
    expect(srv.sent.map((s) => s.url)).toEqual([ENDPOINT(1)]);
    await runScheduled(env, at('2026-06-15T11:01:00Z')); // New York 07:01
    // il bollettino è lo stesso (slot Europe/Rome): per New York non esiste ancora → nessun invio
    expect(srv.sent).toHaveLength(1);
  });
  it('rimuove le sottoscrizioni scadute (410) e riprova quelle con errore transitorio', async () => {
    const env = await setup([{ n: 1, times: ['07:00'], tz: 'Europe/Rome' }, { n: 2, times: ['07:00'], tz: 'Europe/Rome' }]);
    let n2 = 500;
    const srv = pushServer((u) => (u === ENDPOINT(1) ? 410 : n2));
    restore = srv.restore;
    await upload(env, '2026-06-15', '07:00');
    expect(await runScheduled(env, at('2026-06-15T05:00:00Z'))).toMatchObject({ removed: 1, failed: 1, sent: 0 });
    expect(await listSubs(env)).toHaveLength(1);
    n2 = 201;
    expect(await runScheduled(env, at('2026-06-15T05:05:00Z'))).toMatchObject({ sent: 1 });
  });
  it('la notifica apre il bollettino corrispondente ed è localizzata', () => {
    const body = bulletinBody('2026-06-15', '07:00');
    const b = { bulletin: { id: '2026-06-15-07:00', createdAt: 0, slot: '07:00', articles: [], headlines: [{ id: 'x', title: 'Titolo di prova' }], summary: '' }, articles: body.articles, date: '2026-06-15', timeZone: 'Europe/Rome' };
    const it = notificationFor(b, 'it');
    expect(it.title).toBe('Bollettino delle 07:00 pronto');
    expect(it.url).toBe('#/bulletins?open=2026-06-15-07%3A00&slot=07%3A00');
    expect(notificationFor(b, 'en').title).toBe('Bulletin 07:00 is ready');
  });
});

describe('API sottoscrizioni', () => {
  it('POST salva (con metadati per il cron), DELETE rimuove, la chiave pubblica è esposta', async () => {
    const env = makeEnv({ ...(await vapid()) });
    const body = { endpoint: ENDPOINT(9), keys: await clientKeys(), times: ['07:00', '20:00'], timeZone: 'Europe/Rome' };
    const post = await handle(new Request('https://api.test/api/push/subscribe', { method: 'POST', body: JSON.stringify(body) }), env);
    expect(post.status).toBe(201);
    expect((await listSubs(env))[0].meta).toEqual({ t: ['07:00', '20:00'], z: 'Europe/Rome' });
    expect((await handle(new Request('https://api.test/api/push/subscribe', { method: 'POST', body: JSON.stringify({ ...body, endpoint: 'https://evil.test/x' }) }), env)).status).toBe(400);
    expect((await handle(new Request('https://api.test/api/push/subscribe', { method: 'DELETE', body: JSON.stringify({ endpoint: body.endpoint }) }), env)).status).toBe(200);
    expect(await listSubs(env)).toHaveLength(0);
    const key = await (await handle(new Request('https://api.test/api/push/key'), env)).json();
    expect(key.key).toBe(env.VAPID_PUBLIC_KEY);
    expect((await handle(new Request('https://api.test/api/push/key'), makeEnv())).status).toBe(503);
  });
  it('nei log non compaiono endpoint, IP o chiavi', async () => {
    const lines: string[] = [];
    const spy = [console.log, console.error, console.warn].map((fn) => fn);
    console.error = (...a: unknown[]) => lines.push(a.join(' '));
    const env = makeEnv();
    env.STORE.put = async () => { throw new Error('boom ' + ENDPOINT(7)); };
    const body = { endpoint: ENDPOINT(7), keys: await clientKeys(), times: ['07:00'], timeZone: 'Europe/Rome' };
    const r = await handle(new Request('https://api.test/api/push/subscribe', { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': '203.0.113.5' } }), env);
    console.log = spy[0]; console.error = spy[1]; console.warn = spy[2];
    expect(r.status).toBe(500);
    expect(lines.join('\n')).not.toMatch(/device-7|203\.0\.113|fcm\.googleapis/);
  });
});
