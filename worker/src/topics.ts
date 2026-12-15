import type { NormalizedArticle } from '../../src/sources/types';

const KEYWORDS: Record<string, string[]> = {
  geopolitics: ['guerra', 'war', 'guerre', 'vertice', 'summit', 'sommet', 'diplomaz', 'diplomac', 'diplomat', 'sanzion', 'sanction', 'elezion', 'election', 'élection', 'governo', 'government', 'gouvernement', 'parlamento', 'parliament', 'trattato', 'treaty', 'traité', 'nato', 'onu', 'un security', 'conflitto', 'conflict', 'conflit', 'presidente', 'president', 'président', 'ministro', 'minister', 'ministre', 'accordo', 'agreement', 'accord', 'tregua', 'ceasefire', 'cessez-le-feu'],
  science: ['scienz', 'science', 'ricerc', 'research', 'recherche', 'scoperta', 'discovery', 'découverte', 'studio', 'study', 'étude', 'astronom', 'telescop', 'nasa', 'esa ', 'vaccin', 'genom', 'fisica', 'physics', 'physique', 'quantum', 'quantist', 'fossil', 'cern', 'spaziale', 'space', 'espace', 'cancer', 'virus', 'medicin', 'medicine', 'médecine', 'intelligenza artificiale', 'artificial intelligence', 'intelligence artificielle'],
  economy: ['econom', 'économ', 'inflazion', 'inflation', 'mercati', 'markets', 'marchés', 'borsa', 'stock', 'bourse', 'pil ', 'gdp', 'pib', 'tassi', 'interest rate', 'taux', 'bce', 'ecb', 'fed ', 'banca', 'bank', 'banque', 'commercio', 'trade', 'commerce', 'dazi', 'tariff', 'droits de douane', 'disoccupazione', 'unemployment', 'chômage', 'imprese', 'azienda', 'company', 'entreprise', 'bilancio', 'budget', 'debito', 'debt', 'dette', 'prezzi', 'prices', 'prix', 'petrolio', 'oil', 'pétrole', 'energia', 'energy', 'énergie'],
  environment: ['clima', 'climate', 'climat', 'ambient', 'environment', 'environnement', 'emission', 'émission', 'co2', 'riscaldamento globale', 'global warming', 'réchauffement', 'ghiacciai', 'glacier', 'siccità', 'drought', 'sécheresse', 'alluvion', 'flood', 'inondation', 'incendi', 'wildfire', 'incendie', 'rinnovabil', 'renewable', 'renouvelable', 'solare', 'solar', 'biodiversit', 'foresta', 'forest', 'forêt', 'inquinamento', 'pollution', 'oceani', 'ocean', 'océan', 'cop2'],
};

export function classifyTopics(a: NormalizedArticle): string[] {
  const hay = ` ${a.title} ${a.summary} `.toLowerCase();
  const found = Object.entries(KEYWORDS)
    .map(([id, words]) => [id, words.filter((w) => hay.includes(w)).length] as const)
    .filter(([, n]) => n > 0)
    .sort((x, y) => y[1] - x[1])
    .map(([id]) => id)
    .slice(0, 2);
  return [...new Set([...a.topics, ...found])].slice(0, 3);
}
