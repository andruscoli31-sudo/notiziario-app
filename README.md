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

- **GitHub Pages**: Settings → Pages → Source: *GitHub Actions*; il workflow `.github/workflows/deploy.yml` pubblica a ogni push su `main`.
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
