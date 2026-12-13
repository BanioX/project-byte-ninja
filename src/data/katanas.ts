/**
 * Die 7 Katanas, eins pro Seltenheit. Jedes hat eigene Hiebkette (Tempo, Reichweite, Winkel), eine Passive,
 * 2 Fähigkeiten, eine Ultimative und 3 Evolutionsstufen (I = Grundform, II und III verwandeln die Fähigkeiten).
 * Texte: k.<id>.name / .desc / .passive, s.<skillId>.name / .desc / .evo1 / .evo2 in src/i18n.
 */
import type { AttackStep, KatanaDef } from '../core/types';

/** Hieb-Baustein: Werte, die nicht angegeben sind, kommen aus dem Standard */
const st = (anim: string, dur: number, hits: number[], range: number, arc: number, dmg: number, o: Partial<AttackStep> = {}): AttackStep => ({
  anim, dur, hits, range, arc, dmg, lunge: 10, knock: 50, stagger: 0.24, stop: 0.045, shake: 1, chainAt: 0.45, ...o,
});

/** Grundkette; jedes Katana verändert sie mit seinem Stil */
function chain(speed: number, reach: number, arcAdd: number, o: { heavy?: Partial<AttackStep>; wide?: boolean; thrust?: number } = {}): Pick<KatanaDef, 'chain' | 'heavy' | 'launcher' | 'slam' | 'air' | 'swap'> {
  const s = speed, r = reach;
  return {
    chain: [
      st('atk1', 0.3 * s, [0.09 * s], 30 * r, 120 + arcAdd, 1.0, { lunge: 11 }),
      st('atk2', 0.3 * s, [0.09 * s], 30 * r, 120 + arcAdd, 1.05, { lunge: 11 }),
      st('atk3', 0.38 * s, [0.14 * s], 33 * r, 90 + arcAdd, 1.4, { lunge: 14, knock: 70, stop: 0.06, shake: 1.5 }),
      st('atk4', 0.34 * s, [0.1 * s], (40 + (o.thrust ?? 0)) * r, 40 + arcAdd / 2, 1.35, { lunge: 24, knock: 60 }),
      st('atk5', 0.52 * s, [0.12 * s, 0.26 * s], 36 * r, 360, 1.25, { lunge: 6, knock: 130, stagger: 0.4, stop: 0.08, shake: 2.2, chainAt: 0.9 }),
    ],
    heavy: st('heavy', 0.46 * s, [0.12 * s], 42 * r, 170 + arcAdd, 3.0, { lunge: 18, knock: 170, stagger: 0.7, stop: 0.11, shake: 3.2, ...o.heavy }),
    launcher: st('launch', 0.42 * s, [0.12 * s], 32 * r, 120 + arcAdd, 1.2, { lunge: 8, knock: 10, stagger: 1.1, stop: 0.07, shake: 1.8, launch: 250 }),
    air: st('air', 0.27 * s, [0.08 * s], 32 * r, 150 + arcAdd, 1.0, { lunge: 4, knock: 15, stagger: 0.5, stop: 0.05, launch: 70, chainAt: 0.4 }),
    slam: st('slam', 0.42 * s, [0.16 * s], 42 * r, 360, 1.9, { lunge: 0, knock: 90, stagger: 0.8, stop: 0.1, shake: 3.4, smash: true }),
    swap: st('atk5', 0.36 * s, [0.1 * s], 46 * r, 360, 1.7, { lunge: 14, knock: 120, stagger: 0.5, stop: 0.07, shake: 2 }),
  };
}

export const KATANAS: KatanaDef[] = [
  {
    id: 'shortcircuit', rarity: 0, dmg: 13, speed: 1, reach: 1, crit: 0.05, blade: 'straight',
    ...chain(1, 1, 20),
    passive: { kind: 'stunEvery', v: [6, 5, 4] },
    skills: [
      { id: 'shockSlash', kind: 'shockSlash', cd: 5, base: { dmg: 2.2, range: 56, stun: 1.0, count: 0, status: 'stun', statusT: 1 }, evo: [{ count: 2, flags: ['chain'] }, { count: 4, dmg: 2.8, flags: ['chain', 'overload'] }] },
      { id: 'bladeWave', kind: 'bladeWave', cd: 4, base: { dmg: 1.8, range: 170, speed: 280, radius: 14, count: 1 }, evo: [{ radius: 20, flags: ['pierce'] }, { count: 3, radius: 20, flags: ['pierce', 'split'] }] },
    ],
    ult: { id: 'overvolt', kind: 'overvolt', cd: 0, base: { dmg: 6, radius: 95, stun: 2, status: 'shock', statusT: 3 }, evo: [{ radius: 115 }, { dmg: 8, radius: 130, flags: ['twice'] }] },
    evoCost: [{ use: 250, frags: 20 }, { use: 700, frags: 60 }],
    source: 'story',
  },
  {
    id: 'eddy', rarity: 1, dmg: 13, speed: 1.06, reach: 1.1, crit: 0.06, blade: 'wide',
    ...chain(1.06, 1.1, 50, { wide: true }),
    passive: { kind: 'pull', v: [18, 28, 40] },
    skills: [
      { id: 'tornado', kind: 'tornado', cd: 7, base: { dmg: 0.45, radius: 26, dur: 3, speed: 70, pull: 140, count: 1 }, evo: [{ dur: 4, flags: ['seek'] }, { count: 2, radius: 30, flags: ['seek', 'merge'] }] },
      { id: 'magnet', kind: 'magnet', cd: 6, base: { dmg: 1.2, radius: 120, pull: 320, stun: 0.6 }, evo: [{ status: 'shock', statusT: 2.5 }, { radius: 150, status: 'shock', statusT: 3, flags: ['implode'] }] },
    ],
    ult: { id: 'maelstrom', kind: 'maelstrom', cd: 0, base: { dmg: 0.8, radius: 70, dur: 6, pull: 260 }, evo: [{ radius: 85 }, { radius: 100, dur: 7, flags: ['shock'] }] },
    evoCost: [{ use: 300, frags: 30 }, { use: 800, frags: 80 }],
    source: 'district',
  },
  {
    id: 'thunderbolt', rarity: 2, dmg: 18, speed: 1.16, reach: 1.08, crit: 0.08, blade: 'jag',
    ...chain(1.16, 1.08, 10, { heavy: { dmg: 3.6, stop: 0.13 } }),
    passive: { kind: 'airDmg', v: [0.3, 0.5, 0.8] },
    skills: [
      { id: 'skyStrike', kind: 'skyStrike', cd: 6, base: { dmg: 3.0, radius: 26, range: 40, count: 1 }, evo: [{ count: 3 }, { count: 3, dmg: 3.6, flags: ['chain'] }] },
      { id: 'lightningArea', kind: 'lightningArea', cd: 8, base: { dmg: 3.2, radius: 50, range: 150, dur: 0.55, count: 1 }, evo: [{ count: 2 }, { count: 2, flags: ['field'] }] },
    ],
    ult: { id: 'skyfall', kind: 'skyfall', cd: 0, base: { dmg: 4, count: 18, radius: 30, dur: 3 }, evo: [{ count: 26 }, { count: 34, dmg: 5, flags: ['stun'] }] },
    evoCost: [{ use: 350, frags: 45 }, { use: 900, frags: 110 }],
    source: 'boss',
  },
  {
    id: 'plasmasickle', rarity: 3, dmg: 22, speed: 0.88, reach: 1.22, crit: 0.1, blade: 'sickle',
    ...chain(0.88, 1.22, 20, { thrust: 10 }),
    passive: { kind: 'dashTrail', v: [1, 1.5, 2.2] },
    skills: [
      { id: 'plasmaRing', kind: 'plasmaRing', cd: 9, base: { dmg: 0.7, radius: 34, dur: 5, count: 1 }, evo: [{ count: 2 }, { count: 2, flags: ['burst'] }] },
      { id: 'chainJump', kind: 'chainJump', cd: 7, base: { dmg: 2.2, count: 5, range: 110 }, evo: [{ count: 8 }, { count: 8, flags: ['ghosts'] }] },
    ],
    ult: { id: 'supernova', kind: 'supernova', cd: 0, base: { dmg: 9, radius: 140, status: 'slow', statusT: 3 }, evo: [{ radius: 165 }, { dmg: 11, radius: 180, flags: ['echo'] }] },
    evoCost: [{ use: 400, frags: 60 }, { use: 1000, frags: 140 }],
    source: 'vault',
  },
  {
    id: 'stormcrown', rarity: 4, dmg: 28, speed: 1.0, reach: 1.15, crit: 0.1, blade: 'crown',
    ...chain(1.0, 1.15, 30),
    passive: { kind: 'stormAura', v: [20, 14, 9] },
    skills: [
      { id: 'stormField', kind: 'stormField', cd: 10, base: { dmg: 1.6, radius: 72, dur: 6, count: 1 }, evo: [{ flags: ['follow'] }, { radius: 90, flags: ['follow', 'spread'] }] },
      { id: 'chainLightning', kind: 'chainLightning', cd: 5, base: { dmg: 2.4, count: 6, range: 130, status: 'shock', statusT: 2 }, evo: [{ count: 10 }, { count: 10, flags: ['overload'] }] },
    ],
    ult: { id: 'stormThrone', kind: 'stormThrone', cd: 0, base: { dmg: 2.6, dur: 6, count: 3, radius: 160 }, evo: [{ count: 4 }, { count: 6, dur: 7 }] },
    evoCost: [{ use: 450, frags: 80 }, { use: 1100, frags: 180 }],
    source: 'boss',
  },
  {
    id: 'chronoblade', rarity: 5, dmg: 34, speed: 0.78, reach: 1.12, crit: 0.16, blade: 'split',
    ...chain(0.78, 1.12, 10),
    passive: { kind: 'chrono', v: [0.05, 0.08, 0.12] },
    skills: [
      { id: 'timeCut', kind: 'timeCut', cd: 12, base: { dmg: 4.0, dur: 0.6, range: 220 }, evo: [{ stun: 1.5 }, { stun: 1.5, count: 2, flags: ['twice'] }] },
      { id: 'mirrorArmy', kind: 'mirrorArmy', cd: 14, base: { dmg: 0.8, count: 3, dur: 6 }, evo: [{ count: 5 }, { count: 5, flags: ['mimic'] }] },
    ],
    ult: { id: 'standstill', kind: 'standstill', cd: 0, base: { dmg: 1.0, dur: 4 }, evo: [{ dur: 5 }, { dur: 6, flags: ['double'] }] },
    evoCost: [{ use: 500, frags: 100 }, { use: 1200, frags: 220 }],
    source: 'vault',
  },
  {
    id: 'zeropoint', rarity: 6, dmg: 42, speed: 0.92, reach: 1.3, crit: 0.14, blade: 'void',
    ...chain(0.92, 1.3, 40, { heavy: { dmg: 3.4, range: 50 } }),
    passive: { kind: 'reset', v: [0.3, 0.55, 1] },
    skills: [
      { id: 'reboot', kind: 'reboot', cd: 10, base: { dmg: 2.5, radius: 110, stun: 2, status: 'reset', statusT: 30 }, evo: [{ radius: 150 }, { radius: 150, flags: ['hack'] }] },
      { id: 'singularity', kind: 'singularity', cd: 12, base: { dmg: 0.9, radius: 70, dur: 3, pull: 380, range: 120 }, evo: [{ radius: 90 }, { radius: 90, flags: ['nova'] }] },
    ],
    ult: { id: 'totalReboot', kind: 'totalReboot', cd: 0, base: { dmg: 12, stun: 3, status: 'reset', statusT: 60 }, evo: [{ dmg: 15 }, { dmg: 18, flags: ['hack'] }] },
    evoCost: [{ use: 600, frags: 130 }, { use: 1400, frags: 260 }],
    source: 'story',
  },
];

export const katanaById = (id: string): KatanaDef => {
  const k = KATANAS.find((x) => x.id === id);
  if (!k) throw new Error('Katana fehlt: ' + id);
  return k;
};
/** Wirksame Werte einer Fähigkeit auf einer Evolutionsstufe (0, 1, 2) */
export function skillAt(s: { base: import('../core/types').SkillParams; evo: [Partial<import('../core/types').SkillParams>, Partial<import('../core/types').SkillParams>] }, evo: number): import('../core/types').SkillParams {
  let p = { ...s.base };
  if (evo >= 1) p = { ...p, ...s.evo[0] };
  if (evo >= 2) p = { ...p, ...s.evo[1], flags: [...new Set([...(s.evo[0].flags ?? []), ...(s.evo[1].flags ?? [])])] };
  return p;
}
/** Schadensfaktor der Evolutionsstufen auf alle Hiebe */
export const EVO_DMG = [1, 1.25, 1.6];
