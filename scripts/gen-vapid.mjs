// Genera una coppia di chiavi VAPID (P-256). Uso: node scripts/gen-vapid.mjs
// La chiave PRIVATA va salvata solo come secret di Cloudflare, mai nel repository.
import { webcrypto as c } from 'node:crypto';
const pair = await c.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
const raw = Buffer.from(await c.subtle.exportKey('raw', pair.publicKey));
const jwk = await c.subtle.exportKey('jwk', pair.privateKey);
console.log('VAPID_PUBLIC_KEY=' + raw.toString('base64url'));
console.log('VAPID_PRIVATE_KEY=' + jwk.d);
