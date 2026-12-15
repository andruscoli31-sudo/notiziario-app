// Server locale di feed RSS/Atom per i test di integrazione. Date relative a "adesso", così superano la soglia di conservazione.
import { createServer } from 'node:http';

const WORDS = ['cobalto', 'giacimenti', 'ciclismo', 'turismo', 'vulcano', 'robotica', 'mercato', 'biblioteca', 'ferrovie', 'pescatori', 'orchestra', 'idrogeno', 'satellite', 'agricoltura', 'telescopio', 'cantieri'];
const PLACES = ['Italia', 'Francia', 'Giappone', 'Brasile', 'Kenya', 'Australia', 'Canada', 'Egitto'];
const IDS = ['ansa', 'bbc', 'lemonde', 'ilpost', 'nature', 'science'];

function items(id) {
  const k = IDS.indexOf(id);
  return Array.from({ length: 6 }, (_, i) => {
    const n = k * 6 + i;
    return {
      title: `${id.toUpperCase()}: ${WORDS[n % 16]} e ${WORDS[(n + 7) % 16]} in ${PLACES[n % 8]}`,
      link: `https://example.test/${id}/${i}`,
      guid: `${id}-${i}`,
      date: new Date(Date.now() - (n + 1) * 3600_000),
      desc: `Sintesi della notizia numero ${n} su ${WORDS[(n + 3) % 16]} in ${PLACES[n % 8]}.`,
    };
  });
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

createServer((req, res) => {
  const id = (req.url ?? '').slice(1);
  if (!IDS.includes(id)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8' });
  res.end(`<?xml version="1.0"?><rss version="2.0"><channel><title>${id}</title>${items(id)
    .map((it) => `<item><title>${esc(it.title)}</title><link>${it.link}</link><guid>${it.guid}</guid><pubDate>${it.date.toUTCString()}</pubDate><description>${esc(it.desc)}</description></item>`)
    .join('')}</channel></rss>`);
}).listen(8790, () => console.log('fixture feeds on 8790'));
