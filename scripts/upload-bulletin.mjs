// Prepara un bollettino dalle notizie del Worker e lo carica (modalità "b": attività pianificate / prove).
// Uso:  UPLOAD_TOKEN=... node scripts/upload-bulletin.mjs <URL-del-Worker> <orario HH:MM> [fuso, default Europe/Rome]
// Il token viene letto dalla variabile d'ambiente, così non resta nella cronologia del terminale.
const [base, slot, tz = 'Europe/Rome'] = process.argv.slice(2);
const token = process.env.UPLOAD_TOKEN;
if (!base || !slot || !token) {
  console.error('Uso: UPLOAD_TOKEN=... node scripts/upload-bulletin.mjs https://<worker> 07:00 [Europe/Rome]');
  process.exit(2);
}
const feed = await (await fetch(`${base.replace(/\/$/, '')}/api/feed`)).json();
const picked = [...feed.articles].sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0) || b.publishedAt - a.publishedAt).slice(0, 12);
if (picked.length < 10) {
  console.error(`Servono almeno 10 articoli, trovati ${picked.length}.`);
  process.exit(1);
}
const date = new Date().toLocaleDateString('en-CA', { timeZone: tz });
const res = await fetch(`${base.replace(/\/$/, '')}/api/bulletins`, {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ slot, date, timeZone: tz, articles: picked }),
});
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
