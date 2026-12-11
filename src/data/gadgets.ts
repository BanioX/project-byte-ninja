/**
 * Gadgets: 12 Tech-Werkzeuge, je 3 Stufen. Zwei sind gleichzeitig ausgerüstet.
 * Werte je Stufe: Abklingzeit, Ladungen, Stärke (Schaden/Dauer), Radius, Dauer. Texte: g.<id>.name / .desc.
 */
import type { GadgetDef } from '../core/types';

export const GADGETS: GadgetDef[] = [
  { id: 'grapple', cd: [6, 5, 4], charges: [1, 1, 2], power: [0.8, 1.1, 1.4], radius: [160, 190, 220], dur: [0, 0, 0], price: 0, upCost: [20, 50] },
  { id: 'emp', cd: [12, 10, 8], charges: [1, 1, 2], power: [0.6, 0.9, 1.2], radius: [60, 75, 95], dur: [3, 4, 5], price: 150, upCost: [25, 60] },
  { id: 'decoy', cd: [10, 9, 8], charges: [1, 2, 2], power: [0, 0, 2.5], radius: [220, 240, 260], dur: [4, 5, 6], price: 120, upCost: [20, 50], stealth: true },
  { id: 'hackdrone', cd: [16, 13, 11], charges: [1, 1, 2], power: [8, 11, 14], radius: [200, 220, 260], dur: [8, 11, 14], price: 260, upCost: [35, 80], stealth: true },
  { id: 'mines', cd: [9, 8, 7], charges: [2, 3, 4], power: [1.6, 2.2, 3], radius: [26, 30, 34], dur: [30, 30, 30], price: 140, upCost: [25, 55] },
  { id: 'phase', cd: [14, 12, 10], charges: [1, 1, 1], power: [0, 0, 0], radius: [0, 0, 0], dur: [2.5, 3.5, 4.5], price: 200, upCost: [30, 70], stealth: true },
  { id: 'jammer', cd: [18, 15, 12], charges: [1, 1, 1], power: [0, 0, 0], radius: [90, 115, 140], dur: [8, 10, 13], price: 180, upCost: [30, 70], stealth: true },
  { id: 'shield', cd: [16, 14, 12], charges: [1, 1, 1], power: [30, 45, 65], radius: [26, 28, 30], dur: [5, 6, 7], price: 170, upCost: [30, 65] },
  { id: 'scanner', cd: [10, 8, 6], charges: [1, 1, 1], power: [6, 8, 10], radius: [240, 280, 320], dur: [6, 8, 10], price: 100, upCost: [20, 45], stealth: true },
  { id: 'spike', cd: [5, 4, 3], charges: [2, 3, 3], power: [1.2, 1.5, 1.9], radius: [0, 0, 0], dur: [8, 8, 10], price: 90, upCost: [20, 45] },
  { id: 'smoke', cd: [14, 12, 10], charges: [1, 1, 2], power: [0, 0, 0], radius: [50, 62, 75], dur: [5, 6, 7], price: 130, upCost: [25, 55], stealth: true },
  { id: 'injector', cd: [30, 25, 20], charges: [1, 1, 1], power: [2.5, 3.2, 4], radius: [0, 0, 0], dur: [0, 0, 0], price: 300, upCost: [40, 90] },
];
export const gadgetById = (id: string): GadgetDef => {
  const g = GADGETS.find((x) => x.id === id);
  if (!g) throw new Error('Gadget fehlt: ' + id);
  return g;
};
