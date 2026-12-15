import type { Area } from '../../data/queries';

/** Rettangoli approssimati [sud, ovest, nord, est]. */
export const CONTINENTS: { id: string; bounds: Area['bounds'] }[] = [
  { id: 'europe', bounds: [35, -25, 72, 45] },
  { id: 'africa', bounds: [-35, -20, 38, 52] },
  { id: 'asia', bounds: [-10, 45, 78, 180] },
  { id: 'northAmerica', bounds: [7, -170, 84, -50] },
  { id: 'southAmerica', bounds: [-56, -82, 13, -34] },
  { id: 'oceania', bounds: [-50, 110, 0, 180] },
];
