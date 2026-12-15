# Notiziario — Fase 1 (PWA locale)

PWA in italiano e inglese per leggere notizie da fonti selezionate: feed verticale, lettura integrata, sezioni,
mappa, raccolta, bollettini, impostazioni. **Tutti i dati restano sul dispositivo** (IndexedDB via Dexie);
nessuna richiesta verso server esterni, salvo i tile di OpenStreetMap per la mappa.
Fonti e articoli sono **dati di esempio fittizi** (`src/sources/sample.ts`).

## Comandi

```bash
npm install
npm run dev        # sviluppo
npm test           # Vitest (logica: pulizia, bollettini, validazione feed)
npm run build      # build statica in dist/
npm run e2e        # Playwright (compila e avvia il preview da solo)
```

## Struttura

- `src/data` modelli, IndexedDB, pulizia automatica, repository, avvio
- `src/sources` adapter di esempio, validazione URL RSS, **contratto col server (Fase 2) in `types.ts`**
- `src/features/*` feed, reader, sections, map, settings, bulletins, saved
- `src/i18n` it.json / en.json · `src/ui` componenti condivisi · `tests` Vitest + Playwright

## Deploy

Build completamente statica con percorsi relativi e `HashRouter`: funziona in qualsiasi sottocartella.

- **GitHub Pages (da branch)**: la versione compilata sta nella cartella `docs/` e Pages la serve così com'è. Nel repository: *Settings → Pages → Build and deployment → Source: Deploy from a branch*, poi *Branch: `main`*, *cartella: `/docs`*, *Save*. Dopo ogni modifica al codice dell'app bisogna ricompilare e committare `docs/` (`npm run build:pages`, poi `git add docs` e commit): senza GitHub Actions non c'è una compilazione automatica.
- **Vercel**: importa il repository; Build command `npm run build`, Output directory `dist`.

Per installare la PWA serve HTTPS (Pages e Vercel lo forniscono).

## Test da fare sul telefono

1. Android (Chrome): menu ⋮ → *Installa app*. iPhone (Safari): Condividi → *Aggiungi a schermata Home*.
2. Feed: scorri; «Leggi» apre la lettura; «←» la chiude. In lettura A− / A+ cambiano il carattere.
3. Salva una notizia (segnalibro), chiudi del tutto l'app e riaprila: resta in *Raccolta*.
4. *Impostazioni*: cambia tema, lingua e animazioni.
5. Attiva/disattiva una fonte (es. «Fonte esclusa A»): il feed cambia.
6. *Mappa*: tocca un pin; scegli un continente o «Disegna rettangolo» (due tocchi) → «Mostra nel feed».
7. Soglia di pulizia = 1 giorno → «Esegui la pulizia ora»: le notizie vecchie spariscono, quelle salvate restano.
   (Il pulsante «Ripristina i dati di esempio» le rigenera.)

## Fase 2 (non implementata)

`src/sources/types.ts` definisce `GET /api/feed`, `GET /api/bulletins/latest`, `POST /api/notifications/subscribe`
(solo token push). `src/sources/server.ts` è il punto di aggancio, non collegato all'app.

---

# Fase 2 — Server (Cloudflare Worker): RSS, bollettini, notifiche push

Il Worker (`worker/`) legge i feed, compone i bollettini e invia le notifiche Web Push. **Non conserva dati personali**:
articoli, preferenze, raccolta e archivio restano sul dispositivo. In KV tiene solo le sottoscrizioni push
(endpoint, chiavi, fuso, orari, lingua), i bollettini pubblici (14 giorni) e i marcatori «già inviato» (2 giorni).
L'app parla col server solo se è stata compilata con `VITE_API_URL`; senza, funziona con i dati di esempio come in Fase 1.

## Cosa fa

| Endpoint | Scopo |
|---|---|
| `GET /health` | stato del server |
| `GET /api/feed?sources=&topics=&countries=` | articoli normalizzati (ids delle fonti approvate, oppure URL https di fonti personali) |
| `GET /api/bulletins/latest?slot=07:00` | ultimo bollettino (204 se non ce n'è ancora) |
| `POST /api/bulletins` | caricamento di un bollettino (richiede `Authorization: Bearer <UPLOAD_TOKEN>`) |
| `GET /api/push/key` | chiave pubblica VAPID (serve all'app per iscriversi) |
| `POST` / `DELETE /api/push/subscribe` | iscrizione / disiscrizione push |

I tipi sono in `src/sources/types.ts`, usati sia dal Worker sia dall'app.

- **Fonti approvate**: `worker/sources.json` (ANSA, BBC, Le Monde, Il Post, Nature, Science). **Reuters e AP non hanno feed RSS pubblici**: sono elencate in `unavailable` con il motivo.
- **Esclusioni**: `worker/excluded-domains.json` (suffisso `.il` e domini di propaganda). Vale anche per le fonti personali (anche dopo un reindirizzamento). È una lista modificabile: rivedila.
- **Importanza** (`worker/src/importance.ts`): copertura della stessa notizia da più fonti (50%), parole chiave (30%), geografia (20%); poi varietà di argomenti e di aree (`src/features/bulletins/generate.ts`, lo stesso criterio dell'app) e rimozione dei doppioni. 12 notizie per bollettino (10–15).
- **Cron** ogni 5 minuti (UTC): per ogni sottoscrizione confronta l'ora **locale** del suo fuso con i suoi orari. Ora legale gestita con `Intl`: un orario che non esiste per il salto d'ora (es. 02:30 a Roma l'ultima domenica di marzo) non scatta; uno che capita due volte (ottobre) invia una sola volta grazie al marcatore.
- **Due modalità di bollettino**: (a) automatico dai feed RSS — **spento** (`AUTO_BULLETINS = "false"`) finché non lo approvi; (b) caricato con token, es. da un'attività pianificata di Claude (`scripts/upload-bulletin.mjs`).
- **Web Push**: libreria `@block65/webcrypto-web-push` (solo Web Crypto, RFC 8291 + VAPID RFC 8292, dichiarata compatibile con Workers; i test la usano con chiavi reali e `wrangler dev` conferma che gira in workerd). La libreria `web-push` classica non va bene perché usa il modulo `crypto` di Node.
- **Privacy/sicurezza**: nessun IP, endpoint o chiave nei log (solo contatori); rate limit per IP; CORS limitato all'origine della PWA; invii solo verso servizi push noti (Google, Mozilla, Apple, Microsoft); segreti solo come secret di Cloudflare.

## Messa online, passo per passo

Tutti i comandi vanno dati in un terminale **nella cartella del progetto** (quella che contiene `package.json`). Serve un account Cloudflare gratuito.

1. **Installa le dipendenze**: `npm install`.
2. **Collega Wrangler al tuo account**: `npx wrangler login` apre il browser; accedi e premi «Allow».
3. **Crea l'archivio KV**: `npx wrangler kv namespace create STORE --config worker/wrangler.toml`. Copia l'`id` stampato e incollalo nel file `worker/wrangler.toml` al posto di `SOSTITUISCI_CON_ID_KV`.
4. **Genera le chiavi VAPID**: `npm run gen-vapid`. Stampa due righe:
   - `VAPID_PUBLIC_KEY=...` → incolla il valore in `worker/wrangler.toml`, nella riga `VAPID_PUBLIC_KEY = ""` (non è un segreto).
   - `VAPID_PRIVATE_KEY=...` → **è segreta**: non scriverla in nessun file. Dai `npx wrangler secret put VAPID_PRIVATE_KEY --config worker/wrangler.toml` e incolla il valore quando richiesto.
5. **Crea il token per i bollettini**: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` stampa una stringa di 64 caratteri. Poi `npx wrangler secret put UPLOAD_TOKEN --config worker/wrangler.toml` e incollala. Conservala in un gestore di password.
6. **Controlla `worker/wrangler.toml`**: `ALLOWED_ORIGINS` deve essere l'indirizzo della PWA senza percorso (`https://andruscoli31-sudo.github.io`); per provare in locale aggiungi `,http://localhost:5173`.
7. **Pubblica il Worker**: `npm run worker:deploy`. Alla fine stampa l'indirizzo, del tipo `https://notiziario-api.<tuo-nome>.workers.dev`. Aprendo `<indirizzo>/health` deve comparire `{"ok":true,...}`.
8. **Verifica i feed reali** (non è stato possibile farlo dall'ambiente di sviluppo): `npm run check-feeds`. Se qualche riga dice `KO`, correggi l'URL in `worker/sources.json`; con `node scripts/check-feeds.mjs --write` il campo `verified` viene aggiornato.
9. **Collega l'app**: ricompila la versione pubblicata indicando l'indirizzo del Worker (senza `/` finale). Su macOS/Linux: `VITE_API_URL=https://notiziario-api.<tuo-nome>.workers.dev npm run build:pages`. Su Windows (PowerShell): `$env:VITE_API_URL="https://notiziario-api.<tuo-nome>.workers.dev"; npm run build:pages`. Poi committa e invia la cartella `docs/` (`git add docs`, `git commit -m "Ricompila l'app"`, `git push`) e, dopo il merge su `main`, Pages la pubblica da sola.
10. **Pubblicazione automatica del Worker** (Workers Builds): nel pannello Cloudflare, *Workers & Pages → notiziario-api → Settings → Builds → Connect*, scegli il repository, branch `main`; *Root directory* `/`; *Build command* `npm ci`; *Deploy command* `npx wrangler deploy --config worker/wrangler.toml`.

### Costi e limiti (piano gratuito)
Il Worker usa un `list` di KV ogni 5 minuti (288 al giorno) e poche scritture per bollettino e per notifica. I limiti gratuiti che ricordo sono 100.000 letture, 1.000 scritture, 1.000 cancellazioni e 1.000 `list` al giorno, e 100.000 richieste Worker al giorno: **non ho potuto riverificarli sul sito Cloudflare** da questo ambiente, controllali su developers.cloudflare.com prima di pubblicare. Per un uso personale restano ampiamente dentro i limiti.

### Caricare un bollettino a mano o da un'attività pianificata
`UPLOAD_TOKEN=<il tuo token> node scripts/upload-bulletin.mjs https://<worker> 07:00` prende le 12 notizie più importanti dal Worker e le carica per lo slot indicato. Un bollettino per slot e giorno: un secondo caricamento risponde `409`.

### Prova di una notifica
1. Apri la PWA **installata** → Impostazioni → «Attiva le notifiche» (Android: Chrome; iPhone: iOS 16.4+ e app aggiunta alla schermata Home, aperta da lì) e consenti.
2. Imposta un orario di bollettino tra 3–4 minuti (per esempio se sono le 14:20, `14:24`).
3. Carica il bollettino per quello slot con il comando qui sopra (il giorno è quello di oggi).
4. Entro 5–10 minuti arriva la notifica; toccandola l'app si apre sul bollettino.

### Abilitare la generazione automatica (solo dopo la tua conferma)
Cambia `AUTO_BULLETINS = "true"` in `worker/wrangler.toml` e ripubblica. Da quel momento, agli orari delle sottoscrizioni senza bollettino caricato, il Worker lo compone dai feed reali.

## Test

- `npm test` — Vitest: logica dell'app e del Worker (parser, importanza, esclusioni, orari con ora legale, sottoscrizioni, invio push con chiavi reali, Cron).
- `npm run e2e` — Playwright: oltre ai flussi della Fase 1, avvia in locale feed di prova, **Worker in `wrangler dev` (workerd)** e l'app compilata in modalità server, e verifica feed, bollettino, link della notifica e uso offline.
- La consegna reale di una notifica (servizi push di Google/Apple) **non** è automatizzabile: va provata a mano come sopra.
