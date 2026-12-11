/**
 * Story-Einsätze (31 in 4 Akten) und wiederholbare Bezirks-Einsätze.
 * Jeder Einsatz: Bezirk, Art, Größe, Gegner-Mischung, Voraussetzungen, Belohnung, Herausforderungen.
 * Dialoge vor/nach dem Einsatz: Schlüssel in src/data/story.ts. Texte: m.<id>.name in src/i18n.
 */
import type { ChallengeDef, MissionDef, MissionType, StealthGoal } from '../core/types';

const MIX: Record<number, [string, number][]> = {
  1: [['swarm', 4], ['homebot', 4], ['guard', 2], ['copier', 1], ['bomber', 1], ['shieldbearer', 1]],
  2: [['swarm', 3], ['homebot', 2], ['guard', 3], ['copier', 1], ['bomber', 2], ['shieldbearer', 1], ['sniper', 1], ['hacker', 1], ['splitter', 1], ['car', 1], ['dropper', 1], ['duelist', 1]],
  3: [['swarm', 3], ['guard', 2], ['copier', 2], ['bomber', 1], ['shieldbearer', 2], ['sniper', 1], ['hacker', 1], ['mech', 1], ['ghost', 1], ['relay', 1], ['healer', 1], ['mirror', 1], ['phantom', 1]],
  4: [['swarm', 3], ['guard', 2], ['copier', 2], ['bomber', 2], ['shieldbearer', 2], ['sniper', 1], ['mech', 1], ['ghost', 1], ['relay', 1], ['healer', 1], ['mirror', 1], ['phantom', 1], ['golem', 1], ['sonic', 1], ['duelist', 1]],
};
const STEALTH_MIX: Record<number, [string, number][]> = {
  1: [['guard', 5], ['patrol', 2]],
  2: [['guard', 4], ['patrol', 3], ['hacker', 1]],
  3: [['guard', 3], ['patrol', 3], ['hacker', 1], ['phantom', 1], ['sniper', 1]],
  4: [['guard', 3], ['patrol', 3], ['phantom', 2], ['hacker', 1], ['sniper', 1], ['duelist', 1]],
};
const C = (kind: ChallengeDef['kind'], v = 0): ChallengeDef => ({ kind, v });

interface M { id: string; d: string; t: MissionType; goal?: StealthGoal; size: number; boss?: string; after?: string[]; keys?: number; par: number; cr: number; fr: number; key?: number; katana?: string; gadget?: string; implant?: string; ch: ChallengeDef[]; choice?: string; cleanse?: number; mix?: [string, number][] }
const act = (n: 1 | 2 | 3 | 4, list: M[]): MissionDef[] => list.map((m, i) => ({
  id: m.id, act: n, district: m.d, type: m.t, goal: m.goal, size: m.size, boss: m.boss,
  mix: m.mix ?? (m.t === 'stealth' ? STEALTH_MIX[n] : MIX[n]),
  after: m.after ?? (i === 0 ? [] : [list[i - 1].id]), keys: m.keys ?? 0, par: m.par,
  reward: { credits: m.cr, frags: m.fr, keys: m.key, katana: m.katana, gadget: m.gadget, implant: m.implant },
  cleanse: m.cleanse ?? (m.t === 'boss' ? 40 : 20), pre: m.id + '.pre', post: m.id + '.post', challenges: m.ch, choice: m.choice,
  seed: 1000 + n * 100 + i * 7,
}));

export const MISSIONS: MissionDef[] = [
  // ---------------- Akt 1: Erster Schnitt (Nachtmarkt, Hafen, Gassen, Glasviertel)
  ...act(1, [
    { id: 'm1_01', d: 'markt', t: 'waves', size: 3, par: 150, cr: 120, fr: 5, ch: [C('noDamage'), C('combo', 20), C('time', 150)] },
    { id: 'm1_02', d: 'markt', t: 'stealth', goal: 'steal', size: 1, par: 160, cr: 150, fr: 8, gadget: 'decoy', ch: [C('undetected'), C('noAlarm'), C('time', 160)] },
    { id: 'm1_03', d: 'hafen', t: 'chase', size: 75, par: 60, cr: 160, fr: 8, gadget: 'grapple', ch: [C('noDamage'), C('perfect', 3), C('time', 50)] },
    { id: 'm1_04', d: 'gassen', t: 'waves', size: 4, par: 200, cr: 180, fr: 10, katana: 'eddy', ch: [C('swap', 10), C('combo', 30), C('noCopies')] },
    { id: 'm1_05', d: 'hafen', t: 'defense', size: 90, par: 90, cr: 200, fr: 12, gadget: 'mines', ch: [C('noDamage'), C('gadgets', 4), C('finishers', 3)] },
    { id: 'm1_06', d: 'glas', t: 'race', size: 5, par: 75, cr: 200, fr: 12, ch: [C('time', 60), C('noDamage'), C('perfect', 2)] },
    { id: 'm1_07', d: 'hafen', t: 'boss', size: 1, boss: 'b_crane', par: 180, cr: 400, fr: 30, key: 1, katana: 'thunderbolt', ch: [C('noDamage'), C('time', 150), C('perfect', 5)] },
  ]),
  // ---------------- Akt 2: Spiegelungen (Kanal, Hochbahn, Werk, Dächer)
  ...act(2, [
    { id: 'm2_01', d: 'kanal', t: 'waves', size: 5, keys: 1, par: 220, cr: 260, fr: 15, ch: [C('combo', 40), C('rankS'), C('noCopies')] },
    { id: 'm2_02', d: 'bahn', t: 'stealth', goal: 'cut', size: 3, par: 200, cr: 280, fr: 16, gadget: 'hackdrone', ch: [C('undetected'), C('noKill'), C('time', 200)] },
    { id: 'm2_03', d: 'bahn', t: 'chase', size: 80, par: 65, cr: 280, fr: 16, ch: [C('noDamage'), C('time', 55), C('swap', 6)] },
    { id: 'm2_04', d: 'werk', t: 'defense', size: 100, par: 100, cr: 300, fr: 18, gadget: 'scanner', ch: [C('finishers', 5), C('noDamage'), C('gadgets', 5)] },
    { id: 'm2_05', d: 'werk', t: 'boss', size: 1, boss: 'b_hydra', par: 200, cr: 500, fr: 40, key: 1, katana: 'plasmasickle', ch: [C('noDamage'), C('time', 170), C('combo', 50)] },
    { id: 'm2_06', d: 'daecher', t: 'race', size: 6, par: 85, cr: 320, fr: 18, gadget: 'smoke', ch: [C('time', 70), C('perfect', 4), C('noDamage')] },
    { id: 'm2_07', d: 'daecher', t: 'stealth', goal: 'rescue', size: 2, par: 220, cr: 340, fr: 20, ch: [C('undetected'), C('noAlarm'), C('noKill')] },
    { id: 'm2_08', d: 'glas', t: 'boss', size: 1, boss: 'b_mirror', par: 210, cr: 600, fr: 50, key: 1, katana: 'stormcrown', ch: [C('noDamage'), C('perfect', 8), C('time', 180)] },
  ]),
  // ---------------- Akt 3: Rauschen im Kanal (Kühlhallen, HALVOR-Plaza, Antennenturm)
  ...act(3, [
    { id: 'm3_01', d: 'kuehl', t: 'stealth', goal: 'sabotage', size: 3, keys: 2, par: 230, cr: 380, fr: 22, ch: [C('undetected'), C('time', 230), C('noAlarm')] },
    { id: 'm3_02', d: 'kuehl', t: 'waves', size: 6, par: 260, cr: 400, fr: 24, gadget: 'phase', ch: [C('combo', 60), C('rankS'), C('noCopies')] },
    { id: 'm3_03', d: 'halvor', t: 'chase', size: 85, par: 70, cr: 400, fr: 24, ch: [C('time', 60), C('noDamage'), C('finishers', 3)] },
    { id: 'm3_04', d: 'halvor', t: 'stealth', goal: 'steal', size: 1, par: 240, cr: 420, fr: 26, gadget: 'jammer', ch: [C('undetected'), C('noKill'), C('time', 220)] },
    { id: 'm3_05', d: 'antenne', t: 'defense', size: 110, par: 110, cr: 440, fr: 28, gadget: 'shield', ch: [C('noDamage'), C('gadgets', 6), C('finishers', 6)] },
    { id: 'm3_06', d: 'antenne', t: 'boss', size: 1, boss: 'b_tower', par: 220, cr: 700, fr: 60, key: 1, katana: 'chronoblade', ch: [C('noDamage'), C('time', 190), C('perfect', 8)] },
    { id: 'm3_07', d: 'daecher', t: 'race', size: 7, par: 90, cr: 460, fr: 30, gadget: 'spike', ch: [C('time', 80), C('noDamage'), C('swap', 8)] },
    { id: 'm3_08', d: 'halvor', t: 'boss', size: 1, boss: 'b_exec', par: 240, cr: 800, fr: 70, key: 1, ch: [C('noDamage'), C('time', 210), C('combo', 80)] },
  ]),
  // ---------------- Akt 4: Zwei Stimmen (ECHO-Kern und letzte Fronten)
  ...act(4, [
    { id: 'm4_01', d: 'bahn', t: 'waves', size: 7, keys: 3, par: 280, cr: 500, fr: 34, ch: [C('combo', 80), C('rankS'), C('noCopies')] },
    { id: 'm4_02', d: 'werk', t: 'stealth', goal: 'cut', size: 3, par: 240, cr: 520, fr: 36, gadget: 'injector', ch: [C('undetected'), C('noAlarm'), C('noKill')] },
    { id: 'm4_03', d: 'bahn', t: 'boss', size: 1, boss: 'b_wyrm', par: 240, cr: 900, fr: 80, ch: [C('noDamage'), C('time', 210), C('perfect', 10)] },
    { id: 'm4_04', d: 'kern', t: 'defense', size: 120, par: 120, cr: 600, fr: 40, katana: 'zeropoint', ch: [C('noDamage'), C('finishers', 8), C('gadgets', 6)] },
    { id: 'm4_05', d: 'kern', t: 'chase', size: 90, par: 75, cr: 600, fr: 40, ch: [C('time', 65), C('noDamage'), C('swap', 10)] },
    { id: 'm4_06', d: 'kern', t: 'stealth', goal: 'rescue', size: 2, par: 260, cr: 650, fr: 44, ch: [C('undetected'), C('noKill'), C('time', 240)] },
    { id: 'm4_07', d: 'kern', t: 'boss', size: 1, boss: 'b_core', par: 260, cr: 1000, fr: 90, ch: [C('noDamage'), C('time', 230), C('combo', 100)] },
    { id: 'm4_08', d: 'kern', t: 'boss', size: 1, boss: 'b_avatar', par: 300, cr: 1500, fr: 120, choice: 'ending', ch: [C('noDamage'), C('perfect', 12), C('rankS')] },
  ]),
];
export const missionById = (id: string): MissionDef | undefined => MISSIONS.find((m) => m.id === id);

/** Wiederholbare Bezirks-Einsätze: Art reihum, Stärke nach Akt und Infektion. Senken die Infektion. */
/** Endlos-Netz: Gegner aus allen bisher erreichten Akten, Wellen wiederholen sich und werden größer */
export function endlessMission(act: number, seed: number): MissionDef {
  const a = Math.max(1, Math.min(4, act)) as 1 | 2 | 3 | 4;
  return { id: 'endless', act: a, district: '', type: 'endless', size: 99, mix: MIX[a], after: [], keys: 0, par: 600, reward: { credits: 0, frags: 0 }, cleanse: 0, pre: '', post: '', challenges: [], seed };
}

export function districtOp(district: string, act: number, n: number, infection: number): MissionDef {
  const types: MissionType[] = ['waves', 'defense', 'stealth', 'chase', 'race', 'waves'];
  const goals: StealthGoal[] = ['steal', 'cut', 'sabotage', 'rescue'];
  const type = types[n % types.length];
  const a = Math.max(1, Math.min(4, act)) as 1 | 2 | 3 | 4;
  const hard = 1 + infection / 100;
  return {
    id: `op_${district}_${n}`, act: a, district, type, goal: type === 'stealth' ? goals[(n >> 1) % goals.length] : undefined,
    size: type === 'waves' ? 3 + a : type === 'defense' ? 60 + a * 10 : type === 'chase' ? 70 : type === 'race' ? 4 + a : 2,
    mix: type === 'stealth' ? STEALTH_MIX[a] : MIX[a], after: [], keys: 0,
    par: type === 'waves' ? 120 + a * 30 : type === 'defense' ? 60 + a * 10 : type === 'race' ? 60 + a * 6 : type === 'chase' ? 55 : 180,
    reward: { credits: Math.round((80 + a * 60) * hard), frags: Math.round((4 + a * 3) * hard), keys: n % 4 === 3 ? 1 : 0 },
    cleanse: 15, challenges: [C('noDamage'), C('rankS'), C('time', 0)], seed: 5000 + n * 31 + district.length * 7,
  };
}
