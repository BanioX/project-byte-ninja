/**
 * ECHO-Kopien: 25 kämpfende Arten plus Sonderfiguren (Trainingspuppe, Geisel, Kurier).
 * copy = Sekunden, bis sich ein Echo kopiert (0 = nie). Wer zu langsam ist, wird überrannt.
 * Texte: e.<id>.name / .desc in src/i18n.
 */
import type { EnemyDef, AffixId } from '../core/types';

const E = (d: Omit<EnemyDef, 'poise' | 'armor' | 'mass'> & Partial<Pick<EnemyDef, 'poise' | 'armor' | 'mass'>>): EnemyDef => ({ poise: 0, armor: 0, mass: 1, ...d });

export const ENEMIES: EnemyDef[] = [
  E({ id: 'swarm', ai: 'swarm', role: 'swarm', hp: 12, speed: 88, r: 4, mass: 0.4, fly: true, hover: 7, attacks: [{ kind: 'melee', windup: 0.32, range: 12, cd: 1.1, dmg: 4 }], copy: 9, art: 'swarm', xp: 2, credits: 1, act: 1 }),
  E({ id: 'homebot', ai: 'melee', role: 'grunt', hp: 30, speed: 46, r: 6, attacks: [{ kind: 'melee', windup: 0.5, range: 18, cd: 1.6, dmg: 8 }], copy: 12, art: 'homebot', humanoid: true, xp: 4, credits: 2, act: 1 }),
  E({ id: 'guard', ai: 'melee', role: 'grunt', hp: 55, speed: 52, r: 7, mass: 1.3, attacks: [{ kind: 'melee', windup: 0.55, range: 20, cd: 1.7, dmg: 12 }], copy: 14, vision: { range: 130, fov: 70 }, art: 'guard', humanoid: true, xp: 6, credits: 3, act: 1 }),
  E({ id: 'copier', ai: 'copier', role: 'copier', hp: 40, speed: 42, r: 6, attacks: [{ kind: 'shot', windup: 0.6, range: 150, cd: 2.4, dmg: 6, speed: 150 }], copy: 3.6, art: 'copier', humanoid: true, xp: 9, credits: 4, act: 1 }),
  E({ id: 'bomber', ai: 'bomber', role: 'bomber', hp: 18, speed: 96, r: 6, mass: 0.7, attacks: [{ kind: 'explode', windup: 0.6, range: 16, cd: 1, dmg: 24, r: 36 }], copy: 10, art: 'bomber', xp: 4, credits: 2, act: 1 }),
  E({ id: 'shieldbearer', ai: 'shield', role: 'shield', hp: 70, speed: 38, r: 8, mass: 1.8, poise: 12, shield: true, attacks: [{ kind: 'melee', windup: 0.7, range: 22, cd: 2, dmg: 14 }], copy: 16, art: 'shieldbearer', humanoid: true, xp: 10, credits: 5, act: 1 }),
  E({ id: 'sniper', ai: 'sniper', role: 'sniper', hp: 26, speed: 34, r: 6, fly: true, hover: 12, attacks: [{ kind: 'laser', windup: 1.25, range: 280, cd: 3.6, dmg: 22 }], copy: 14, art: 'sniper', xp: 8, credits: 4, act: 1 }),
  E({ id: 'hacker', ai: 'hacker', role: 'hacker', hp: 32, speed: 40, r: 6, attacks: [{ kind: 'shot', windup: 0.5, range: 160, cd: 2, dmg: 7, speed: 170 }], copy: 13, art: 'hacker', humanoid: true, xp: 9, credits: 5, act: 2 }),
  E({ id: 'mech', ai: 'mech', role: 'heavy', hp: 260, speed: 30, r: 13, mass: 6, armor: 0.35, poise: 30, attacks: [{ kind: 'burst', windup: 0.8, range: 200, cd: 3, dmg: 8, n: 5, speed: 190 }, { kind: 'slam', windup: 0.9, range: 36, cd: 4, dmg: 20, r: 42 }], copy: 0, art: 'mech', xp: 30, credits: 18, act: 2 }),
  E({ id: 'mirror', ai: 'mirror', role: 'elite', hp: 90, speed: 96, r: 6, mass: 1, poise: 8, attacks: [{ kind: 'dashcut', windup: 0.45, range: 90, cd: 2.2, dmg: 14 }, { kind: 'melee', windup: 0.3, range: 20, cd: 1, dmg: 10 }], copy: 0, art: 'mirror', humanoid: true, xp: 20, credits: 10, act: 3 }),
  E({ id: 'car', ai: 'car', role: 'charger', hp: 120, speed: 150, r: 12, mass: 5, armor: 0.2, poise: 25, attacks: [{ kind: 'charge', windup: 0.9, range: 220, cd: 3.2, dmg: 26 }], copy: 20, art: 'car', xp: 15, credits: 8, act: 2 }),
  E({ id: 'ghost', ai: 'ghost', role: 'caster', hp: 45, speed: 40, r: 8, fly: true, hover: 10, attacks: [{ kind: 'ring', windup: 0.8, range: 140, cd: 3, dmg: 6, n: 10, speed: 110 }], copy: 12, art: 'ghost', xp: 9, credits: 5, act: 2 }),
  E({ id: 'splitter', ai: 'splitter', role: 'splitter', hp: 80, speed: 40, r: 10, mass: 2, attacks: [{ kind: 'melee', windup: 0.6, range: 22, cd: 1.8, dmg: 12 }], copy: 18, splitInto: { id: 'shard', n: 3 }, art: 'splitter', xp: 10, credits: 5, act: 2 }),
  E({ id: 'shard', ai: 'swarm', role: 'swarm', hp: 16, speed: 78, r: 4, mass: 0.4, attacks: [{ kind: 'melee', windup: 0.3, range: 12, cd: 1.1, dmg: 5 }], copy: 0, art: 'shard', xp: 1, credits: 1, act: 2 }),
  E({ id: 'turret', ai: 'turret', role: 'turret', hp: 90, speed: 0, r: 9, mass: 99, armor: 0.3, poise: 99, hackable: true, attacks: [{ kind: 'burst', windup: 0.5, range: 210, cd: 2.2, dmg: 6, n: 3, speed: 230 }], copy: 0, vision: { range: 200, fov: 80 }, art: 'turret', xp: 8, credits: 4, act: 1 }),
  E({ id: 'camera', ai: 'camera', role: 'stealth', hp: 20, speed: 0, r: 5, mass: 99, poise: 99, hackable: true, fly: true, hover: 18, attacks: [], copy: 0, vision: { range: 150, fov: 50 }, art: 'camera', xp: 2, credits: 1, act: 1 }),
  E({ id: 'patrol', ai: 'patrol', role: 'stealth', hp: 35, speed: 48, r: 6, fly: true, hover: 12, attacks: [{ kind: 'shot', windup: 0.5, range: 150, cd: 1.6, dmg: 6, speed: 180 }], copy: 0, vision: { range: 120, fov: 60 }, art: 'patrol', xp: 5, credits: 3, act: 1 }),
  E({ id: 'relay', ai: 'relay', role: 'support', hp: 60, speed: 0, r: 8, mass: 99, poise: 99, attacks: [], copy: 0, art: 'relay', xp: 10, credits: 6, act: 2 }),
  E({ id: 'healer', ai: 'healer', role: 'support', hp: 30, speed: 56, r: 6, fly: true, hover: 10, attacks: [], copy: 15, art: 'healer', xp: 7, credits: 4, act: 2 }),
  E({ id: 'phantom', ai: 'phantom', role: 'assassin', hp: 40, speed: 60, r: 6, attacks: [{ kind: 'melee', windup: 0.35, range: 18, cd: 1.6, dmg: 11 }], copy: 13, art: 'phantom', humanoid: true, xp: 9, credits: 5, act: 3 }),
  E({ id: 'golem', ai: 'golem', role: 'heavy', hp: 380, speed: 26, r: 15, mass: 8, armor: 0.4, poise: 45, attacks: [{ kind: 'slam', windup: 1.0, range: 40, cd: 3.4, dmg: 28, r: 52 }, { kind: 'ring', windup: 1.1, range: 160, cd: 5, dmg: 10, n: 14, speed: 100 }], copy: 0, art: 'golem', xp: 40, credits: 24, act: 3 }),
  E({ id: 'saboteur', ai: 'saboteur', role: 'target', hp: 50, speed: 66, r: 6, attacks: [], copy: 0, art: 'saboteur', humanoid: true, xp: 12, credits: 8, act: 1 }),
  E({ id: 'duelist', ai: 'duelist', role: 'elite', hp: 70, speed: 82, r: 6, poise: 6, attacks: [{ kind: 'dashcut', windup: 0.5, range: 80, cd: 2.6, dmg: 12 }, { kind: 'melee', windup: 0.28, range: 20, cd: 0.9, dmg: 9 }], copy: 14, art: 'duelist', humanoid: true, xp: 14, credits: 7, act: 2 }),
  E({ id: 'sonic', ai: 'sonic', role: 'caster', hp: 70, speed: 20, r: 9, mass: 3, poise: 15, attacks: [{ kind: 'ring', windup: 1.0, range: 180, cd: 3.4, dmg: 12, n: 0, speed: 120, r: 160 }], copy: 16, art: 'sonic', xp: 11, credits: 6, act: 3 }),
  E({ id: 'dropper', ai: 'dropper', role: 'bomber', hp: 30, speed: 60, r: 7, fly: true, hover: 22, attacks: [{ kind: 'bomb', windup: 0.9, range: 120, cd: 2.8, dmg: 16, r: 28 }], copy: 12, art: 'dropper', xp: 7, credits: 4, act: 2 }),
  // Sonderfiguren
  E({ id: 'dummy', ai: 'dummy', role: 'special', hp: 999999, speed: 0, r: 8, mass: 3, attacks: [], copy: 0, art: 'dummy', xp: 0, credits: 0, act: 1 }),
  E({ id: 'hostage', ai: 'hostage', role: 'special', hp: 1, speed: 50, r: 6, attacks: [], copy: 0, art: 'hostage', humanoid: true, xp: 0, credits: 0, act: 1 }),
  E({ id: 'courier', ai: 'courier', role: 'target', hp: 160, speed: 104, r: 7, mass: 2, poise: 20, attacks: [], copy: 0, art: 'courier', humanoid: true, xp: 25, credits: 20, act: 1 }),
];

export const enemyById = (id: string): EnemyDef => {
  const e = ENEMIES.find((x) => x.id === id);
  if (!e) throw new Error('Gegner fehlt: ' + id);
  return e;
};
export const COMBAT_ENEMIES = ENEMIES.filter((e) => e.role !== 'special');

/** Elite-Affixe: Werte, die auf den Gegner wirken */
export const AFFIXES: Record<AffixId, { hp: number; speed: number; armor: number; copy: number; color: number }> = {
  fast: { hp: 1.2, speed: 1.5, armor: 0, copy: 1, color: 0x4dff9a },
  armored: { hp: 1.6, speed: 0.9, armor: 0.3, copy: 1, color: 0x8b93a8 },
  copying: { hp: 1.3, speed: 1, armor: 0, copy: 0.4, color: 0xff2f6e },
  exploding: { hp: 1.3, speed: 1.1, armor: 0, copy: 1, color: 0xff8a2a },
  shielded: { hp: 1.4, speed: 1, armor: 0.1, copy: 1, color: 0x3fa8ff },
  vampiric: { hp: 1.5, speed: 1, armor: 0, copy: 1, color: 0x9b5cff },
};
export const AFFIX_IDS = Object.keys(AFFIXES) as AffixId[];
