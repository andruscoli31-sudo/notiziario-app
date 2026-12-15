import type { NormalizedArticle } from '../../src/sources/types';

/** [iso2, lat, lng, nome inglese (etichetta), ...alias minuscoli in it/en/fr] */
type Row = [string, number, number, string, ...string[]];
const ROWS: Row[] = [
  ['IT', 41.9, 12.5, 'Italy', 'italia', 'italy', 'italie', 'roma', 'rome'],
  ['FR', 48.85, 2.35, 'France', 'francia', 'france', 'parigi', 'paris'],
  ['DE', 52.52, 13.4, 'Germany', 'germania', 'germany', 'allemagne', 'berlino', 'berlin'],
  ['ES', 40.42, -3.7, 'Spain', 'spagna', 'spain', 'espagne', 'madrid'],
  ['PT', 38.72, -9.14, 'Portugal', 'portogallo', 'portugal', 'lisbona', 'lisbon'],
  ['GB', 51.5, -0.12, 'United Kingdom', 'regno unito', 'united kingdom', 'royaume-uni', 'gran bretagna', 'britain', 'londra', 'london', 'uk'],
  ['IE', 53.35, -6.26, 'Ireland', 'irlanda', 'ireland', 'irlande', 'dublino', 'dublin'],
  ['BE', 50.85, 4.35, 'Belgium', 'belgio', 'belgium', 'belgique', 'bruxelles', 'brussels'],
  ['NL', 52.37, 4.9, 'Netherlands', 'paesi bassi', 'olanda', 'netherlands', 'pays-bas', 'amsterdam'],
  ['CH', 46.95, 7.45, 'Switzerland', 'svizzera', 'switzerland', 'suisse', 'berna', 'ginevra', 'geneva', 'genève'],
  ['AT', 48.21, 16.37, 'Austria', 'austria', 'autriche', 'vienna'],
  ['PL', 52.23, 21.01, 'Poland', 'polonia', 'poland', 'pologne', 'varsavia', 'warsaw'],
  ['GR', 37.98, 23.73, 'Greece', 'grecia', 'greece', 'grèce', 'atene', 'athens'],
  ['SE', 59.33, 18.07, 'Sweden', 'svezia', 'sweden', 'suède', 'stoccolma', 'stockholm'],
  ['NO', 59.91, 10.75, 'Norway', 'norvegia', 'norway', 'norvège', 'oslo'],
  ['FI', 60.17, 24.94, 'Finland', 'finlandia', 'finland', 'finlande', 'helsinki'],
  ['DK', 55.68, 12.57, 'Denmark', 'danimarca', 'denmark', 'danemark', 'copenaghen', 'copenhagen'],
  ['IS', 64.15, -21.94, 'Iceland', 'islanda', 'iceland', 'islande', 'reykjavik'],
  ['UA', 50.45, 30.52, 'Ukraine', 'ucraina', 'ukraine', 'kiev', 'kyiv', 'kiyv'],
  ['RU', 55.75, 37.62, 'Russia', 'russia', 'russie', 'mosca', 'moscow', 'moscou', 'cremlino', 'kremlin'],
  ['TR', 39.93, 32.86, 'Turkey', 'turchia', 'turkey', 'turquie', 'ankara', 'türkiye'],
  ['US', 38.9, -77.04, 'United States', 'stati uniti', 'united states', 'états-unis', 'usa', 'u.s.', 'washington', 'casa bianca', 'white house'],
  ['CA', 45.42, -75.7, 'Canada', 'canada', 'ottawa'],
  ['MX', 19.43, -99.13, 'Mexico', 'messico', 'mexico', 'mexique'],
  ['BR', -15.79, -47.88, 'Brazil', 'brasile', 'brazil', 'brésil', 'brasilia'],
  ['AR', -34.6, -58.38, 'Argentina', 'argentina', 'argentine', 'buenos aires'],
  ['CL', -33.45, -70.67, 'Chile', 'cile', 'chile', 'santiago'],
  ['CO', 4.71, -74.07, 'Colombia', 'colombia', 'colombie', 'bogotá', 'bogota'],
  ['VE', 10.48, -66.9, 'Venezuela', 'venezuela', 'caracas'],
  ['PE', -12.05, -77.04, 'Peru', 'perù', 'peru', 'pérou', 'lima'],
  ['CU', 23.11, -82.37, 'Cuba', 'cuba', "l'avana", 'havana'],
  ['CN', 39.9, 116.4, 'China', 'cina', 'china', 'chine', 'pechino', 'beijing', 'pékin', 'taiwan', 'hong kong'],
  ['JP', 35.68, 139.69, 'Japan', 'giappone', 'japan', 'japon', 'tokyo'],
  ['KR', 37.57, 126.98, 'South Korea', 'corea del sud', 'south korea', 'corée du sud', 'seul', 'seoul'],
  ['KP', 39.04, 125.76, 'North Korea', 'corea del nord', 'north korea', 'corée du nord', 'pyongyang'],
  ['IN', 28.61, 77.21, 'India', 'india', 'inde', 'nuova delhi', 'new delhi', 'delhi'],
  ['PK', 33.69, 73.05, 'Pakistan', 'pakistan', 'islamabad'],
  ['BD', 23.81, 90.41, 'Bangladesh', 'bangladesh', 'dacca', 'dhaka'],
  ['AF', 34.53, 69.17, 'Afghanistan', 'afghanistan', 'kabul'],
  ['IR', 35.69, 51.39, 'Iran', 'iran', 'teheran', 'tehran', 'téhéran'],
  ['IQ', 33.31, 44.36, 'Iraq', 'iraq', 'irak', 'baghdad', 'bagdad'],
  ['SY', 33.51, 36.29, 'Syria', 'siria', 'syria', 'syrie', 'damasco', 'damascus', 'damas'],
  ['LB', 33.89, 35.5, 'Lebanon', 'libano', 'lebanon', 'liban', 'beirut', 'beyrouth'],
  ['SA', 24.71, 46.68, 'Saudi Arabia', 'arabia saudita', 'saudi arabia', 'arabie saoudite', 'riad', 'riyadh'],
  ['AE', 25.2, 55.27, 'United Arab Emirates', 'emirati arabi', 'emirati', 'united arab emirates', 'dubai', 'abu dhabi'],
  ['QA', 25.29, 51.53, 'Qatar', 'qatar', 'doha'],
  ['YE', 15.37, 44.19, 'Yemen', 'yemen', 'yémen', 'sanaa'],
  ['ID', -6.2, 106.85, 'Indonesia', 'indonesia', 'indonésie', 'giacarta', 'jakarta'],
  ['SG', 1.35, 103.82, 'Singapore', 'singapore', 'singapour'],
  ['TH', 13.76, 100.5, 'Thailand', 'thailandia', 'thailand', 'thaïlande', 'bangkok'],
  ['VN', 21.03, 105.85, 'Vietnam', 'vietnam', 'hanoi'],
  ['PH', 14.6, 120.98, 'Philippines', 'filippine', 'philippines', 'manila', 'manille'],
  ['MM', 19.76, 96.08, 'Myanmar', 'myanmar', 'birmania', 'birmanie'],
  ['AU', -35.28, 149.13, 'Australia', 'australia', 'australie', 'canberra', 'sydney'],
  ['NZ', -41.29, 174.78, 'New Zealand', 'nuova zelanda', 'new zealand', 'nouvelle-zélande', 'wellington'],
  ['EG', 30.04, 31.24, 'Egypt', 'egitto', 'egypt', 'égypte', 'cairo', 'le caire'],
  ['LY', 32.89, 13.19, 'Libya', 'libia', 'libya', 'libye', 'tripoli'],
  ['TN', 36.81, 10.18, 'Tunisia', 'tunisia', 'tunisie', 'tunisi', 'tunis'],
  ['DZ', 36.75, 3.06, 'Algeria', 'algeria', 'algérie', 'algeri', 'algiers', 'alger'],
  ['MA', 34.02, -6.83, 'Morocco', 'marocco', 'morocco', 'maroc', 'rabat'],
  ['NG', 9.08, 7.4, 'Nigeria', 'nigeria', 'abuja', 'lagos'],
  ['ET', 9.03, 38.74, 'Ethiopia', 'etiopia', 'ethiopia', 'éthiopie', 'addis abeba', 'addis ababa'],
  ['KE', -1.29, 36.82, 'Kenya', 'kenya', 'nairobi'],
  ['SD', 15.5, 32.56, 'Sudan', 'sudan', 'soudan', 'khartoum'],
  ['ZA', -25.75, 28.19, 'South Africa', 'sudafrica', 'south africa', 'afrique du sud', 'pretoria', 'johannesburg', 'città del capo', 'cape town'],
  ['CD', -4.32, 15.31, 'DR Congo', 'congo', 'kinshasa'],
  ['SO', 2.05, 45.32, 'Somalia', 'somalia', 'somalie', 'mogadiscio', 'mogadishu'],
  ['IL', 31.77, 35.21, 'Israel', 'israele', 'israel', 'israël', 'gerusalemme', 'jerusalem', 'tel aviv'],
  ['PS', 31.9, 35.2, 'Palestine', 'palestina', 'palestine', 'gaza', 'cisgiordania', 'west bank'],
];

const INDEX: { iso: string; lat: number; lng: number; label: string; re: RegExp }[] = ROWS.map(([iso, lat, lng, label, ...aliases]) => ({
  iso,
  lat,
  lng,
  label,
  re: new RegExp(`(?<![\\p{L}\\p{N}])(${aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'iu'),
}));

export function detectPlaces(title: string, summary: string) {
  const find = (s: string) => INDEX.map((c) => ({ c, pos: s.search(c.re) })).filter((x) => x.pos >= 0).sort((a, b) => a.pos - b.pos).map((x) => x.c);
  const inTitle = find(title);
  const inSummary = find(summary).filter((c) => !inTitle.includes(c));
  const all = [...inTitle, ...inSummary].slice(0, 3);
  return { all, main: all[0] };
}

export function annotateGeo(a: NormalizedArticle): NormalizedArticle {
  const { all, main } = detectPlaces(a.title, a.summary);
  if (!main) return a;
  return { ...a, countries: all.map((c) => c.iso), geo: { lat: main.lat, lng: main.lng, label: main.label } };
}
