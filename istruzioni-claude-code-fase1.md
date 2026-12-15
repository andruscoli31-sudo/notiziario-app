# Notiziario App: istruzioni per Claude Code, Fase 1 (PWA locale)

## Obiettivo
Costruire una Progressive Web App (PWA) in italiano e inglese per leggere notizie da fonti selezionate, con mappa, sezioni per argomento, lettura integrata, raccolta delle notizie e archivio dei bollettini. In questa fase tutti i dati restano sul dispositivo (IndexedDB). Non usare Supabase né altri servizi di sincronizzazione. Il server per RSS e notifiche è la Fase 2: in questa fase usa dati di esempio locali e lascia predisposta un'interfaccia verso il server.

## Stack
- Vite + TypeScript + React (o Preact se preferisci leggerezza).
- Mappa: Leaflet con tile di OpenStreetMap (nessuna chiave API).
- Grafici e animazioni: Framer Motion.
- Archiviazione locale: IndexedDB tramite Dexie.js.
- PWA: vite-plugin-pwa (manifest, service worker, installazione su schermo home).
- Lingua: i18next con file it.json e en.json.
- Test: Vitest per la logica, Playwright per i flussi principali.

## Struttura cartelle
```
/src
  /app           routing, layout, provider
  /features
    /feed        feed verticale a scorrimento
    /reader      lettura integrata di una notizia
    /sections    sezioni per argomento
    /map         mappa mondiale e selezione di area
    /settings    fonti, argomenti, paesi, pulizia dati
    /bulletins   bollettini e archivio
    /saved       notizie raccolte
  /data          modelli, repository IndexedDB, pulizia automatica
  /sources       adapter delle fonti (RSS, JSON, dati di esempio)
  /i18n          it.json, en.json
  /ui            componenti condivisi, design system
/public          icone PWA, immagini di esempio
/tests
```

## Modello dati (IndexedDB)
- **Article**: id, sourceId, title, summary, body, url, imageUrl, imageCredit, publishedAt, topics[], countries[], geo {lat, lng, label}?, language, savedAt?, readAt?
- **Source**: id, name, feedUrl, language, category, enabled, builtin (bool), excludedReason?
- **Topic**: id, name, enabled, order, builtin
- **Country watchlist**: iso2, enabled
- **Bulletin**: id, createdAt, slot (es. "07:00"), articles[] (riferimenti), summary
- **Settings**: theme ("auto" | "light" | "dark"), animations ("calm" | "lively"), language, retentionDays (default 30, modificabile), bulletinTimes[] (fino a 3 orari)

Pulizia automatica: all'avvio e ogni giorno, elimina articoli non salvati più vecchi di `retentionDays` e bollettini più vecchi della stessa soglia. Gli articoli salvati non vengono mai cancellati automaticamente.

## Funzioni della Fase 1
1. **Feed verticale**: scorrimento a schermo intero, card con immagine, titolo, fonte, data e argomenti. Azioni: salva, condividi, apri lettura.
2. **Lettura integrata**: testo con titolo, fonte, data, credito dell'immagine, link all'originale. Modalità lettura con carattere regolabile.
3. **Sezioni**: una vista per argomento (Geopolitica, Scienza e scoperte, Economia, Ambiente e clima, più quelle aggiunte dall'utente).
4. **Fonti e argomenti**: attiva o disattiva fonti, aggiungi argomenti personali, scegli i paesi di interesse. Le fonti israeliane e di propaganda sono escluse di default, ma la lista è modificabile. Aggiunta di fonti personali tramite URL RSS (validazione del feed, anche se in Fase 1 non viene letto dal vivo).
5. **Mappa**: mappa mondiale con pin sui luoghi degli eventi (geo.label). Tap su un pin apre le notizie collegate. Selezione di un'area (rettangolo o continente) per filtrare il feed.
6. **Raccolta**: elenco delle notizie salvate, con ricerca e ordinamento.
7. **Bollettini**: schermata che mostra il bollettino più recente e l'archivio. In Fase 1 i bollettini sono generati localmente da dati di esempio, usando gli stessi criteri che poi userà il server: importanza, varietà di argomenti, copertura geografica.
8. **Impostazioni**: tema (auto, chiaro, scuro), animazioni (calme o vivaci), lingua (it/en), orari dei bollettini (fino a tre), soglia di pulizia (default 30 giorni, modificabile).
9. **Design**: sistema di colori con tema automatico, tipografia da quotidiano, transizioni fluide ma misurate. Versione mobile prima di tutto.

## Interfaccia verso il server (Fase 2, da predisporre ma non implementare)
- `GET /api/feed?sources=...` restituisce articoli normalizzati.
- `GET /api/bulletins/latest` restituisce il bollettino più recente.
- `POST /api/notifications/subscribe` registra il token push del dispositivo (solo token, nessun dato personale).
- Definisci i tipi condivisi in `/src/sources/types.ts`.

## Requisiti di qualità
- Nessun dato personale viene inviato a server esterni in Fase 1.
- Funziona offline per gli articoli già caricati.
- Accessibilità: contrasto WCAG AA, navigazione da tastiera, etichette per lettori di schermo.
- Prestazioni: bundle iniziale sotto 300 KB gzip, immagini caricate in modo pigro.
- Le immagini devono riportare il credito e rispettare la licenza.

## Test da fare sul telefono
1. Installazione come PWA su Android e iPhone.
2. Scorrimento del feed, apertura e chiusura della lettura.
3. Salvataggio di una notizia e verifica che resti dopo il riavvio.
4. Cambio di tema, lingua e animazioni.
5. Attivazione e disattivazione di una fonte.
6. Mappa: tap su un pin e selezione di un'area.
7. Impostazione della soglia di pulizia (es. 1 giorno) e verifica della cancellazione.

## Criteri di accettazione Fase 1
- Tutte le funzioni elencate funzionano con dati di esempio.
- Nessun errore in console nei flussi principali.
- Test Vitest e Playwright passano.
- Il deploy statico su GitHub Pages o Vercel funziona e la PWA si installa.

## Istruzioni per Claude Code
- Procedi per milestone: scheletro, dati e archiviazione, feed e lettura, sezioni, mappa, impostazioni, bollettini, PWA e test.
- Dopo ogni milestone, fai una commit su Git con un messaggio chiaro.
- Se una decisione non è coperta da queste istruzioni, scegli l'opzione più semplice e segnalala nel riepilogo finale.
