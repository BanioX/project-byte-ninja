/**
 * Die 12 Bezirke von Neon-Kowloon 2099. Lage auf der Stadtkarte (0..1), Nachbarn (für die Ausbreitung von ECHO),
 * Bild-Thema für die Ebenen-Erzeugung, Start-Infektion und Belohnung bei Befreiung.
 * Texte: d.<id>.name / .desc in src/i18n.
 */
import type { DistrictDef } from '../core/types';

export const DISTRICTS: DistrictDef[] = [
  { id: 'markt', x: 0.34, y: 0.6, neighbors: ['hafen', 'gassen', 'glas', 'kanal'], theme: 'market', startInfection: 35, liberate: { credits: 300, frags: 20 }, trader: true },
  { id: 'hafen', x: 0.13, y: 0.7, neighbors: ['markt', 'gassen'], theme: 'harbor', startInfection: 45, liberate: { credits: 300, frags: 25, perk: 'dash' } },
  { id: 'gassen', x: 0.28, y: 0.86, neighbors: ['markt', 'hafen', 'kanal'], theme: 'slums', startInfection: 30, liberate: { credits: 250, frags: 20 }, trader: true },
  { id: 'glas', x: 0.5, y: 0.47, neighbors: ['markt', 'daecher', 'bahn', 'halvor'], theme: 'downtown', startInfection: 40, liberate: { credits: 400, frags: 30 } },
  { id: 'kanal', x: 0.52, y: 0.82, neighbors: ['markt', 'gassen', 'werk', 'bahn'], theme: 'harbor', startInfection: 25, liberate: { credits: 350, frags: 30 } },
  { id: 'bahn', x: 0.69, y: 0.62, neighbors: ['glas', 'kanal', 'werk', 'kuehl'], theme: 'rail', startInfection: 30, liberate: { credits: 450, frags: 35, perk: 'speed' }, trader: true },
  { id: 'werk', x: 0.78, y: 0.85, neighbors: ['kanal', 'bahn'], theme: 'industry', startInfection: 35, liberate: { credits: 450, frags: 40 } },
  { id: 'daecher', x: 0.33, y: 0.3, neighbors: ['glas', 'halvor', 'kern'], theme: 'rooftop', startInfection: 30, liberate: { credits: 500, frags: 40 } },
  { id: 'kuehl', x: 0.88, y: 0.45, neighbors: ['bahn', 'antenne', 'halvor'], theme: 'server', startInfection: 40, liberate: { credits: 550, frags: 50, perk: 'hack' } },
  { id: 'halvor', x: 0.62, y: 0.27, neighbors: ['glas', 'daecher', 'kuehl', 'antenne', 'kern'], theme: 'corp', startInfection: 20, liberate: { credits: 700, frags: 50 }, trader: true },
  { id: 'antenne', x: 0.85, y: 0.16, neighbors: ['kuehl', 'halvor', 'kern'], theme: 'rooftop', startInfection: 50, liberate: { credits: 600, frags: 60 } },
  { id: 'kern', x: 0.5, y: 0.1, neighbors: ['daecher', 'halvor', 'antenne'], theme: 'core', startInfection: 80, liberate: { credits: 1000, frags: 100 } },
];
export const districtById = (id: string): DistrictDef => {
  const d = DISTRICTS.find((x) => x.id === id);
  if (!d) throw new Error('Bezirk fehlt: ' + id);
  return d;
};
/** Ab diesem Akt ist ein Bezirk auf der Karte freigeschaltet */
export const DISTRICT_ACT: Record<string, number> = { markt: 1, hafen: 1, gassen: 1, glas: 1, kanal: 2, bahn: 2, werk: 2, daecher: 2, kuehl: 3, halvor: 3, antenne: 3, kern: 4 };
