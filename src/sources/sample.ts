/**
 * Dati di esempio della Fase 1. Tutte le fonti e gli articoli sono FITTIZI:
 * non attribuiscono contenuti a testate reali. In Fase 2 verranno sostituiti
 * dagli articoli normalizzati restituiti dal server (vedi types.ts).
 */
import type { ContentLang, Source, Topic } from '../data/models';
import type { FeedRequest, FeedResponse, NewsApi, NormalizedArticle } from './types';

const HOUR = 3_600_000;

export const BUILTIN_SOURCES: Source[] = [
  { id: 'mondo-esempio', name: 'Mondo Esempio', feedUrl: 'https://example.org/mondo.xml', language: 'it', category: 'general', enabled: true, builtin: true },
  { id: 'scienza-oggi', name: 'Scienza Oggi (esempio)', feedUrl: 'https://example.org/scienza.xml', language: 'it', category: 'science', enabled: true, builtin: true },
  { id: 'economia-campione', name: 'Economia Campione', feedUrl: 'https://example.org/economia.xml', language: 'it', category: 'economy', enabled: true, builtin: true },
  { id: 'world-sample', name: 'World Sample Daily', feedUrl: 'https://example.org/world.xml', language: 'en', category: 'general', enabled: true, builtin: true },
  { id: 'earth-sample', name: 'Earth Sample Wire', feedUrl: 'https://example.org/earth.xml', language: 'en', category: 'environment', enabled: true, builtin: true },
  { id: 'excluded-il', name: 'Fonte esclusa A (esempio)', feedUrl: 'https://example.org/excluded-a.xml', language: 'en', category: 'general', enabled: false, builtin: true, excludedReason: 'israeli' },
  { id: 'excluded-prop', name: 'Fonte esclusa B (esempio)', feedUrl: 'https://example.org/excluded-b.xml', language: 'en', category: 'general', enabled: false, builtin: true, excludedReason: 'propaganda' },
];

export const BUILTIN_TOPICS: Topic[] = [
  { id: 'geopolitics', name: 'Geopolitica', enabled: true, order: 0, builtin: true },
  { id: 'science', name: 'Scienza e scoperte', enabled: true, order: 1, builtin: true },
  { id: 'economy', name: 'Economia', enabled: true, order: 2, builtin: true },
  { id: 'environment', name: 'Ambiente e clima', enabled: true, order: 3, builtin: true },
];

const CREDIT = 'Illustrazione di esempio generata per l’app · CC0';

interface Raw {
  s: string; // sourceId
  t: string[]; // topics
  c: string[]; // countries
  g?: [number, number, string];
  h: number; // età in ore
  i: number; // importanza 0..1
  l: ContentLang;
  title: string;
  summary: string;
  body: string;
}

const RAW: Raw[] = [
  { s: 'mondo-esempio', t: ['geopolitics'], c: ['BE'], g: [50.85, 4.35, 'Bruxelles'], h: 2, i: 0.9, l: 'it',
    title: 'Vertice europeo: accordo di principio sulla cooperazione energetica',
    summary: 'I capi di governo hanno concordato un quadro comune per condividere le infrastrutture energetiche.',
    body: 'Al termine di una lunga sessione a Bruxelles, i rappresentanti dei paesi membri hanno approvato un quadro di principio per la gestione condivisa di reti e depositi energetici.\n\nI dettagli tecnici saranno definiti nei prossimi mesi. Gli osservatori sottolineano che l’intesa riduce i rischi di approvvigionamento ma richiede investimenti coordinati.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'world-sample', t: ['geopolitics'], c: ['CH'], g: [46.2, 6.14, 'Geneva'], h: 5, i: 0.8, l: 'en',
    title: 'Trade talks in Geneva close with a modest agreement on tariffs',
    summary: 'Delegations agreed to a phased reduction of tariffs on agricultural goods.',
    body: 'Negotiators wrapped up a week of talks in Geneva with a limited agreement that lowers tariffs on selected agricultural products over three years.\n\nAnalysts called the deal a cautious step. Broader questions on digital services were postponed to a later round.\n\n(Sample article, fictional content.)' },
  { s: 'scienza-oggi', t: ['science'], c: ['CL'], g: [-30.25, -70.74, 'Osservatorio in Cile'], h: 8, i: 0.7, l: 'it',
    title: 'Un nuovo telescopio osserva galassie nate poco dopo il Big Bang',
    summary: 'Le prime immagini mostrano strutture più ordinate del previsto nell’universo giovane.',
    body: 'Un gruppo internazionale di astronomi ha pubblicato le prime osservazioni di un nuovo telescopio installato sulle Ande cilene.\n\nLe galassie più lontane appaiono già organizzate in dischi, un risultato che mette alla prova alcuni modelli di formazione cosmica.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'earth-sample', t: ['environment'], c: ['IS'], g: [64.15, -21.94, 'Reykjavik'], h: 11, i: 0.6, l: 'en',
    title: 'Glacier retreat in Iceland accelerates, survey finds',
    summary: 'A new survey measures the fastest annual loss of ice in the island’s monitoring record.',
    body: 'Researchers surveying Iceland’s main ice caps report that surface lowering last season exceeded the long-term average by a wide margin.\n\nThe team says meltwater lakes are forming earlier each year, which may speed up further losses.\n\n(Sample article, fictional content.)' },
  { s: 'economia-campione', t: ['economy'], c: ['IT'], g: [41.9, 12.5, 'Roma'], h: 14, i: 0.75, l: 'it',
    title: 'Industria italiana: la produzione cresce per il terzo mese consecutivo',
    summary: 'Gli indici mostrano una ripresa diffusa, trainata da meccanica e alimentare.',
    body: 'I dati diffusi oggi indicano un aumento della produzione industriale, sostenuto dalla domanda estera di macchinari e prodotti alimentari.\n\nGli economisti invitano alla prudenza: i costi dell’energia restano un fattore di incertezza per i prossimi trimestri.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'world-sample', t: ['economy', 'geopolitics'], c: ['JP'], g: [35.68, 139.69, 'Tokyo'], h: 18, i: 0.65, l: 'en',
    title: 'Tokyo markets edge higher as central bank holds rates',
    summary: 'Investors welcomed the steady policy stance, while the yen traded in a narrow range.',
    body: 'Japanese equities closed modestly higher after the central bank kept its policy rate unchanged and signalled a gradual approach.\n\nCurrency traders now look to upcoming inflation data for hints on the next move.\n\n(Sample article, fictional content.)' },
  { s: 'scienza-oggi', t: ['science'], c: ['KE'], g: [-1.29, 36.82, 'Nairobi'], h: 22, i: 0.55, l: 'it',
    title: 'Nairobi: un vaccino sperimentale contro la malaria entra in fase finale di test',
    summary: 'I risultati preliminari indicano una protezione stabile nei bambini sotto i cinque anni.',
    body: 'Un consorzio di ricerca con base a Nairobi ha annunciato l’avvio della fase finale di sperimentazione di un nuovo vaccino antimalarico.\n\nSe i dati saranno confermati, la distribuzione potrebbe partire nelle aree più colpite entro due anni.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'earth-sample', t: ['environment', 'science'], c: ['AU'], g: [-35.28, 149.13, 'Canberra'], h: 30, i: 0.5, l: 'en',
    title: 'Australia trials drone replanting to restore coastal mangroves',
    summary: 'Seed-dropping drones planted thousands of saplings in a single week during a pilot.',
    body: 'A pilot programme near the Australian coast used drones to scatter mangrove seed pods across hard-to-reach tidal flats.\n\nEarly monitoring suggests survival rates comparable with manual planting at a fraction of the cost.\n\n(Sample article, fictional content.)' },
  { s: 'mondo-esempio', t: ['geopolitics'], c: ['BR'], g: [-15.79, -47.88, 'Brasilia'], h: 36, i: 0.6, l: 'it',
    title: 'Brasilia ospita il forum sui paesi emergenti',
    summary: 'Delegati di venti paesi discutono di commercio, debito e cooperazione tecnologica.',
    body: 'Si è aperto a Brasilia un forum che riunisce venti economie emergenti. Al centro dei lavori il tema del debito e degli investimenti in infrastrutture digitali.\n\nÈ prevista una dichiarazione finale al termine dei tre giorni di incontri.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'earth-sample', t: ['environment'], c: ['IN'], g: [19.08, 72.88, 'Mumbai'], h: 44, i: 0.55, l: 'en',
    title: 'Mumbai expands coastal flood barriers ahead of monsoon',
    summary: 'City planners say new barriers and drainage upgrades will protect low-lying districts.',
    body: 'Authorities in Mumbai have completed a first phase of coastal barriers and upgraded stormwater drains in several neighbourhoods.\n\nEngineers warn that more work is needed as sea levels rise and heavy rainfall becomes more frequent.\n\n(Sample article, fictional content.)' },
  { s: 'economia-campione', t: ['economy'], c: ['DE'], g: [52.52, 13.4, 'Berlino'], h: 52, i: 0.5, l: 'it',
    title: 'Berlino: nuove regole per le piattaforme di consegna',
    summary: 'Il governo propone tutele minime per i lavoratori e maggiore trasparenza sugli algoritmi.',
    body: 'Il governo tedesco ha presentato una bozza di legge che introduce standard minimi per i rider e obblighi di trasparenza sui sistemi di assegnazione delle consegne.\n\nLe aziende del settore chiedono un periodo di transizione più lungo.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'scienza-oggi', t: ['science'], c: ['JP'], g: [34.69, 135.5, 'Osaka'], h: 60, i: 0.45, l: 'it',
    title: 'Osaka: batterie allo stato solido superano il test dei mille cicli',
    summary: 'Un prototipo mantiene oltre il 90% della capacità dopo mille ricariche complete.',
    body: 'Un laboratorio universitario di Osaka ha mostrato un prototipo di batteria allo stato solido che conserva la quasi totalità della capacità dopo mille cicli.\n\nResta da verificare la produzione su larga scala e il costo dei materiali.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'world-sample', t: ['geopolitics'], c: ['EG'], g: [30.04, 31.24, 'Cairo'], h: 70, i: 0.6, l: 'en',
    title: 'Cairo summit focuses on regional water cooperation',
    summary: 'Ministers from several countries agreed to share hydrological data more openly.',
    body: 'Water ministers meeting in Cairo agreed to create a common platform for sharing river-flow and rainfall data.\n\nObservers say transparent data could reduce tensions during dry seasons.\n\n(Sample article, fictional content.)' },
  { s: 'earth-sample', t: ['environment'], c: ['NG'], g: [6.52, 3.38, 'Lagos'], h: 84, i: 0.4, l: 'en',
    title: 'Lagos pilots electric ferries to cut urban emissions',
    summary: 'Two electric ferries now connect lagoon districts, replacing diesel boats on a busy route.',
    body: 'Lagos has launched a pilot service with electric ferries on a heavily used lagoon route, aiming to ease road congestion and reduce emissions.\n\nOperators plan to add charging points at three more terminals if ridership targets are met.\n\n(Sample article, fictional content.)' },
  { s: 'economia-campione', t: ['economy', 'environment'], c: ['ES'], g: [40.42, -3.7, 'Madrid'], h: 96, i: 0.5, l: 'it',
    title: 'Madrid: boom dell’idrogeno verde, i primi impianti industriali',
    summary: 'Tre stabilimenti avviano la produzione di idrogeno da fonti rinnovabili per l’industria pesante.',
    body: 'In Spagna entrano in funzione i primi impianti industriali di idrogeno verde, destinati a raffinerie e acciaierie.\n\nIl settore chiede incentivi stabili per rendere competitivo il costo rispetto ai combustibili fossili.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'mondo-esempio', t: ['geopolitics', 'economy'], c: ['US'], g: [38.9, -77.04, 'Washington'], h: 110, i: 0.7, l: 'it',
    title: 'Washington: intesa bipartisan sul bilancio, evitato lo stallo',
    summary: 'Il Congresso approva un compromesso che garantisce i fondi fino alla fine dell’anno fiscale.',
    body: 'Dopo giorni di trattative, i due schieramenti hanno trovato un accordo sul bilancio federale, evitando una sospensione dei servizi pubblici.\n\nIl testo include un riesame delle priorità di spesa entro sei mesi.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'scienza-oggi', t: ['science', 'environment'], c: ['CN'], g: [39.9, 116.4, 'Pechino'], h: 130, i: 0.4, l: 'it',
    title: 'Pechino: satelliti per misurare le emissioni di metano da fonti diffuse',
    summary: 'Una costellazione di piccoli satelliti individuerà perdite invisibili ai controlli a terra.',
    body: 'Un programma di ricerca ha annunciato una rete di microsatelliti per mappare le emissioni di metano da giacimenti, discariche e allevamenti.\n\nI dati saranno resi pubblici per consentire verifiche indipendenti.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'world-sample', t: ['economy'], c: ['SG'], g: [1.35, 103.82, 'Singapore'], h: 150, i: 0.45, l: 'en',
    title: 'Singapore port reports record container throughput',
    summary: 'Terminal operators credit automation and improved scheduling for the increase.',
    body: 'Singapore’s port handled a record volume of containers last quarter, according to figures released by the operator.\n\nExecutives said further automation will come online next year, though labour groups are asking for retraining schemes.\n\n(Sample article, fictional content.)' },
  { s: 'earth-sample', t: ['environment', 'geopolitics'], c: ['AE'], g: [25.2, 55.27, 'Dubai'], h: 180, i: 0.5, l: 'en',
    title: 'Dubai talks produce new pledges on desert solar projects',
    summary: 'Developers and governments announced several large photovoltaic projects in arid regions.',
    body: 'A conference in Dubai ended with a series of announcements for large-scale solar installations in desert areas.\n\nCritics note that grid connections and water use for panel cleaning remain unresolved issues.\n\n(Sample article, fictional content.)' },
  { s: 'scienza-oggi', t: ['science'], c: ['IT'], g: [46.07, 11.12, 'Trento'], h: 220, i: 0.35, l: 'it',
    title: 'Trento: scoperto un fossile di rettile marino di 240 milioni di anni',
    summary: 'Lo scheletro, quasi completo, getta luce sull’ecosistema delle Alpi del Triassico.',
    body: 'Paleontologi dell’università di Trento hanno recuperato lo scheletro quasi intero di un rettile marino risalente al Triassico medio.\n\nIl reperto sarà esposto al museo regionale dopo i lavori di restauro.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'economia-campione', t: ['economy'], c: ['AR'], g: [-34.6, -58.38, 'Buenos Aires'], h: 260, i: 0.4, l: 'it',
    title: 'Buenos Aires: l’inflazione rallenta per il quinto mese di fila',
    summary: 'I prezzi al consumo salgono meno delle attese, ma il potere d’acquisto resta sotto pressione.',
    body: 'L’istituto di statistica argentino segnala un nuovo rallentamento dei prezzi al consumo, il quinto consecutivo.\n\nGli analisti ricordano che i salari reali non hanno ancora recuperato i livelli precedenti.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'world-sample', t: ['geopolitics'], c: ['IN', 'CN'], g: [28.61, 77.21, 'New Delhi'], h: 310, i: 0.55, l: 'en',
    title: 'New Delhi hosts talks on shared border infrastructure',
    summary: 'Officials discussed roads, trade posts and joint disaster response along a mountain frontier.',
    body: 'Officials from neighbouring countries met in New Delhi to coordinate infrastructure projects and emergency response along a shared mountain border.\n\nThe parties agreed to meet again next quarter to review progress.\n\n(Sample article, fictional content.)' },
  { s: 'earth-sample', t: ['environment'], c: ['CL'], g: [-33.45, -70.67, 'Santiago'], h: 350, i: 0.35, l: 'en',
    title: 'Chile’s drought prompts new water-saving rules for farms',
    summary: 'Regulators introduce quotas and incentives for drip irrigation in central valleys.',
    body: 'Chilean authorities approved water-saving measures for agriculture, including quotas during peak season and subsidies for drip irrigation.\n\nFarm groups welcomed the incentives but questioned the tightness of the quotas.\n\n(Sample article, fictional content.)' },
  { s: 'scienza-oggi', t: ['science'], c: ['IS'], g: [64.0, -22.0, 'Islanda'], h: 400, i: 0.3, l: 'it',
    title: 'Islanda: la CO₂ catturata dall’aria viene trasformata in roccia in due anni',
    summary: 'Un impianto pilota conferma la mineralizzazione stabile del carbonio nel basalto.',
    body: 'Un impianto sperimentale in Islanda ha dimostrato che l’anidride carbonica iniettata nel basalto si trasforma in minerale in tempi molto più brevi del previsto.\n\nIl costo per tonnellata resta il principale ostacolo alla diffusione della tecnica.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'mondo-esempio', t: ['geopolitics'], c: ['IT', 'FR'], g: [45.07, 7.69, 'Torino'], h: 470, i: 0.3, l: 'it',
    title: 'Torino: riunione italo-francese sul nuovo collegamento ferroviario',
    summary: 'I due governi confermano il calendario dei lavori e le quote di finanziamento.',
    body: 'A Torino i ministri dei trasporti di Italia e Francia hanno confermato il calendario dei lavori del collegamento ferroviario transalpino.\n\nÈ previsto un monitoraggio congiunto dei cantieri con rapporti semestrali.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'economia-campione', t: ['economy'], c: ['CH'], g: [47.37, 8.54, 'Zurigo'], h: 540, i: 0.3, l: 'it',
    title: 'Zurigo: le banche rafforzano i capitali, il settore regge',
    summary: 'I test di stress indicano margini adeguati anche in scenari economici avversi.',
    body: 'I principali istituti con sede a Zurigo hanno superato i test di stress annuali, con indici patrimoniali sopra le soglie richieste.\n\nIl regolatore invita comunque a monitorare l’esposizione al settore immobiliare.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'earth-sample', t: ['environment', 'science'], c: ['NO'], g: [78.22, 15.63, 'Svalbard'], h: 600, i: 0.3, l: 'en',
    title: 'Svalbard seed vault adds new varieties from drought-prone regions',
    summary: 'Gene bank partners deposit hundreds of crop varieties selected for resilience.',
    body: 'The Svalbard seed vault received a new batch of deposits including crop varieties adapted to drought and heat.\n\nCurators say diversifying the collection is a key insurance against future climate shocks.\n\n(Sample article, fictional content.)' },
  { s: 'world-sample', t: ['geopolitics'], c: ['NZ'], g: [-41.29, 174.78, 'Wellington'], h: 640, i: 0.25, l: 'en',
    title: 'Pacific leaders meet in Wellington on regional security and climate',
    summary: 'The closing statement stresses cooperation on maritime surveillance and resilience funds.',
    body: 'Leaders of Pacific island nations and partners met in Wellington, issuing a joint statement on maritime surveillance and climate resilience financing.\n\nSmall states called for faster disbursement of promised funds.\n\n(Sample article, fictional content.)' },
  { s: 'excluded-il', t: ['geopolitics'], c: ['IL'], g: [32.08, 34.78, 'Tel Aviv'], h: 20, i: 0.5, l: 'it',
    title: 'Esempio: articolo di una fonte esclusa di default (A)',
    summary: 'Visibile solo se attivi la fonte nelle impostazioni.',
    body: 'Questo articolo di esempio serve a verificare che l’attivazione di una fonte esclusa di default cambi il contenuto del feed.\n\n(Articolo di esempio, contenuto fittizio.)' },
  { s: 'excluded-prop', t: ['geopolitics'], c: ['RU'], g: [55.75, 37.62, 'Mosca'], h: 40, i: 0.5, l: 'it',
    title: 'Esempio: articolo di una fonte esclusa di default (B)',
    summary: 'Visibile solo se attivi la fonte nelle impostazioni.',
    body: 'Questo articolo di esempio serve a verificare che l’attivazione di una fonte esclusa di default cambi il contenuto del feed.\n\n(Articolo di esempio, contenuto fittizio.)' },
];

/** Costruisce gli articoli di esempio con date relative a `now`. */
export function buildSampleArticles(now: number): NormalizedArticle[] {
  return RAW.map((r, idx) => ({
    id: `sample-${String(idx + 1).padStart(2, '0')}`,
    sourceId: r.s,
    title: r.title,
    summary: r.summary,
    body: r.body,
    url: `https://example.org/articolo/${idx + 1}`,
    imageUrl: `img/${r.t[0]}-${(idx % 3) + 1}.svg`,
    imageCredit: CREDIT,
    publishedAt: now - r.h * HOUR,
    topics: r.t,
    countries: r.c,
    geo: r.g ? { lat: r.g[0], lng: r.g[1], label: r.g[2] } : undefined,
    language: r.l,
    importance: r.i,
  }));
}

/** Adapter locale che rispetta lo stesso contratto del server. */
export const sampleApi: NewsApi = {
  async getFeed(req: FeedRequest): Promise<FeedResponse> {
    const now = Date.now();
    const articles = buildSampleArticles(now).filter((a) => req.sources.includes(a.sourceId));
    return { articles, fetchedAt: now };
  },
  async getLatestBulletin() {
    return null; // in modalità esempio i bollettini sono generati localmente
  },
  async getVapidKey() {
    throw new Error('Notifiche non disponibili senza server');
  },
  async subscribePush() {
    return { ok: false };
  },
  async unsubscribePush() {
    return { ok: true };
  },
};
