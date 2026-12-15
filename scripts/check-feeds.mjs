// Verifica dal vivo che i feed di worker/sources.json esistano e siano leggibili.
// Uso:  node scripts/check-feeds.mjs           (solo report)
//       node scripts/check-feeds.mjs --write   (aggiorna "verified" in worker/sources.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';

const file = new URL('../worker/sources.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
const parser = new XMLParser({ ignoreAttributes: false });
let allOk = true;

for (const s of data.sources) {
  let verdict;
  try {
    const res = await fetch(s.feedUrl, { headers: { 'user-agent': 'NotiziarioBot/1.0', accept: 'application/rss+xml, application/atom+xml, application/xml' }, signal: AbortSignal.timeout(15000) });
    const xml = await res.text();
    const doc = parser.parse(xml);
    const items = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? doc?.['rdf:RDF']?.item ?? [];
    const n = Array.isArray(items) ? items.length : items ? 1 : 0;
    verdict = res.ok && n > 0 ? { ok: true, text: `OK  ${n} voci` } : { ok: false, text: `KO  HTTP ${res.status}, ${n} voci` };
  } catch (e) {
    verdict = { ok: false, text: `KO  ${e.name}: ${e.message}` };
  }
  s.verified = verdict.ok;
  allOk &&= verdict.ok;
  console.log(`${s.id.padEnd(8)} ${verdict.text}   ${s.feedUrl}`);
}
if (process.argv.includes('--write')) {
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  console.log('worker/sources.json aggiornato.');
}
process.exit(allOk ? 0 : 1);
