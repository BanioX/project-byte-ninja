/**
 * Die 8 Wächter ECHOs. Jede Phase beginnt unter `below` Lebensanteil, hat eigene Angriffe, Tempo und Pause.
 * `expose` = Sekunden ohne Panzerung nach dem Angriff (die Lücke, die man nutzen soll).
 * Texte: b.<id>.name, b.<id>.p<phase> (Ansage beim Phasenwechsel) in src/i18n.
 */
import type { BossDef, BossAttack, EnemyDef } from '../core/types';

const A = (kind: BossAttack['kind'], windup: number, dmg: number, o: Partial<BossAttack> = {}): BossAttack => ({ kind, windup, dmg, ...o });

export const BOSSES: BossDef[] = [
  // Akt 1 – Hafen: ein Kran, der Container wirft und mit der Klaue zugreift
  { id: 'b_crane', hp: 2200, r: 22, art: 'boss_crane', arena: 'harbor', credits: 400, frags: 30, music: 'boss', armor: 0.35, range: 0, phases: [
    { below: 1, speed: 0, pause: 1.3, attacks: [A('grab', 1.1, 22, { r: 30, expose: 1.8 }), A('mines', 1.0, 14, { n: 5, r: 24 }), A('grab', 1.0, 22, { r: 30, expose: 1.8 })] },
    { below: 0.6, speed: 0, pause: 1.0, attacks: [A('cars', 1.1, 18, { n: 3, speed: 380 }), A('grab', 0.9, 24, { r: 32, expose: 1.6 }), A('summon', 0.8, 0, { n: 4, summon: 'homebot' }), A('rain', 0.9, 14, { n: 10, r: 22 })] },
    { below: 0.25, speed: 0, pause: 0.8, attacks: [A('grab', 0.8, 26, { r: 34, expose: 1.4 }), A('cars', 0.9, 18, { n: 4, speed: 420 }), A('nova', 1.0, 16, { r: 200, speed: 150 }), A('rain', 0.8, 14, { n: 14, r: 22 })] },
  ] },
  // Akt 2 – Fabrikgürtel: vielköpfig, kopiert Bytes Ausweichrollen
  { id: 'b_hydra', hp: 6000, r: 18, art: 'boss_hydra', arena: 'industry', credits: 500, frags: 40, music: 'boss', armor: 0.3, range: 90, phases: [
    { below: 1, speed: 34, pause: 1.1, attacks: [A('aimed', 0.8, 10, { n: 3, speed: 210 }), A('slam', 1.0, 24, { r: 50, expose: 1.6 }), A('spiral', 0.7, 9, { n: 24, speed: 120 })] },
    { below: 0.66, speed: 44, pause: 0.9, attacks: [A('teleport', 0.6, 18, { r: 34 }), A('aimed', 0.7, 10, { n: 5, speed: 230 }), A('summon', 0.8, 0, { n: 2, summon: 'splitter' }), A('slam', 0.9, 26, { r: 56, expose: 1.5 })] },
    { below: 0.33, speed: 54, pause: 0.7, attacks: [A('spiral', 0.6, 10, { n: 36, speed: 130 }), A('teleport', 0.5, 20, { r: 36 }), A('nova', 0.9, 16, { r: 220, speed: 160 }), A('slam', 0.8, 28, { r: 60, expose: 1.4 })] },
  ] },
  // Akt 2 – Glasviertel: Spiegel-Byte, schnell, macht Bytes Dashes nach
  { id: 'b_mirror', hp: 5600, r: 9, art: 'boss_mirror', arena: 'downtown', credits: 600, frags: 50, music: 'boss', armor: 0.2, range: 70, phases: [
    { below: 1, speed: 70, pause: 0.9, attacks: [A('mirrorDash', 0.6, 14, { n: 2, expose: 1.2 }), A('aimed', 0.6, 8, { n: 3, speed: 260 }), A('teleport', 0.5, 16, { r: 30 })] },
    { below: 0.6, speed: 80, pause: 0.8, attacks: [A('copyBurst', 0.9, 0, { n: 2, summon: 'mirror' }), A('mirrorDash', 0.5, 15, { n: 3, expose: 1.1 }), A('beam', 0.9, 18, { r: 9 })] },
    { below: 0.3, speed: 90, pause: 0.6, attacks: [A('laserGrid', 1.1, 18, { n: 4 }), A('mirrorDash', 0.45, 16, { n: 4, expose: 1.0 }), A('teleport', 0.4, 18, { r: 32 })] },
  ] },
  // Akt 3 – Antennenturm: steht fest, dreht Strahlen, schützt sich mit Relais
  { id: 'b_tower', hp: 36000, r: 24, art: 'boss_tower', arena: 'rooftop', credits: 700, frags: 60, music: 'boss', armor: 0.4, range: 0, phases: [
    { below: 1, speed: 0, pause: 1.2, attacks: [A('sweep', 1.0, 16, { n: 1, speed: 1.3, expose: 1.6 }), A('rain', 0.9, 14, { n: 10, r: 22 }), A('ring', 0.8, 10, { n: 16, speed: 120 })] },
    { below: 0.65, speed: 0, pause: 1.0, attacks: [A('shieldUp', 0.8, 0, { n: 3, summon: 'relay', expose: 3 }), A('laserGrid', 1.1, 18, { n: 3 }), A('sweep', 0.9, 18, { n: 2, speed: 1.6, expose: 1.4 })] },
    { below: 0.3, speed: 0, pause: 0.8, attacks: [A('sweep', 0.8, 18, { n: 2, speed: 2, expose: 1.2 }), A('laserGrid', 0.9, 20, { n: 4 }), A('summon', 0.7, 0, { n: 3, summon: 'sniper' }), A('nova', 0.9, 18, { r: 240, speed: 170 })] },
  ] },
  // Akt 3 – HALVOR-Plaza: Halvorsens Kampfmech
  { id: 'b_exec', hp: 40000, r: 20, art: 'boss_exec', arena: 'corp', credits: 800, frags: 70, music: 'boss', armor: 0.35, range: 110, phases: [
    { below: 1, speed: 40, pause: 1.0, attacks: [A('charge', 0.9, 24, { expose: 2 }), A('aimed', 0.7, 9, { n: 6, speed: 240 }), A('summon', 0.8, 0, { n: 3, summon: 'guard' })] },
    { below: 0.6, speed: 46, pause: 0.85, attacks: [A('mines', 0.9, 16, { n: 7, r: 26 }), A('charge', 0.8, 26, { expose: 1.8 }), A('beam', 1.0, 22, { r: 12 }), A('slam', 0.9, 26, { r: 56, expose: 1.2 })] },
    { below: 0.25, speed: 56, pause: 0.7, attacks: [A('beam', 0.8, 24, { r: 12 }), A('charge', 0.7, 28, { expose: 1.6 }), A('rain', 0.8, 16, { n: 14, r: 24 }), A('shieldUp', 0.7, 0, { n: 2, summon: 'relay', expose: 2.5 })] },
  ] },
  // Akt 4 – Hochbahn: Datenschlange, die wie ein Zug durch die Arena jagt
  { id: 'b_wyrm', hp: 58000, r: 16, art: 'boss_wyrm', arena: 'rail', credits: 900, frags: 80, music: 'boss', armor: 0.3, range: 140, phases: [
    { below: 1, speed: 60, pause: 0.9, attacks: [A('charge', 0.8, 24, { expose: 1.6 }), A('cars', 1.0, 20, { n: 3, speed: 420 }), A('spiral', 0.6, 10, { n: 28, speed: 130 })] },
    { below: 0.6, speed: 70, pause: 0.8, attacks: [A('charge', 0.7, 26, { expose: 1.4 }), A('summon', 0.7, 0, { n: 6, summon: 'swarm' }), A('cars', 0.9, 22, { n: 4, speed: 460 }), A('nova', 0.9, 16, { r: 230, speed: 170 })] },
    { below: 0.3, speed: 80, pause: 0.6, attacks: [A('cars', 0.8, 22, { n: 5, speed: 500 }), A('charge', 0.6, 28, { expose: 1.3 }), A('spiral', 0.5, 12, { n: 40, speed: 140 }), A('laserGrid', 0.9, 20, { n: 4 })] },
  ] },
  // Akt 4 – ECHO-Kern: das Herz, geschützt von Relais, wirft alles, was es hat
  { id: 'b_core', hp: 64000, r: 24, art: 'boss_core', arena: 'core', credits: 1000, frags: 90, music: 'boss', armor: 0.45, range: 0, phases: [
    { below: 1, speed: 0, pause: 1.0, attacks: [A('spiral', 0.8, 10, { n: 32, speed: 120 }), A('shieldUp', 0.8, 0, { n: 3, summon: 'relay', expose: 3 }), A('summon', 0.7, 0, { n: 2, summon: 'copier' })] },
    { below: 0.65, speed: 0, pause: 0.85, attacks: [A('laserGrid', 1.0, 20, { n: 4 }), A('sweep', 0.9, 18, { n: 2, speed: 1.8, expose: 1.4 }), A('copyBurst', 0.9, 0, { n: 4, summon: 'homebot' })] },
    { below: 0.3, speed: 0, pause: 0.7, attacks: [A('nova', 0.8, 18, { r: 260, speed: 180 }), A('spiral', 0.6, 12, { n: 44, speed: 140 }), A('shieldUp', 0.7, 0, { n: 4, summon: 'relay', expose: 2.5 }), A('sweep', 0.8, 20, { n: 3, speed: 2.2, expose: 1.2 })] },
  ] },
  // Finale – ECHO nimmt Bytes Gestalt an
  { id: 'b_avatar', hp: 68000, r: 8, art: 'mirror', humanoid: true, arena: 'core', credits: 1500, frags: 120, music: 'final', armor: 0.25, range: 60, phases: [
    { below: 1, speed: 85, pause: 0.8, attacks: [A('mirrorDash', 0.55, 16, { n: 3, expose: 1.1 }), A('aimed', 0.6, 10, { n: 5, speed: 260 }), A('teleport', 0.45, 18, { r: 32 })] },
    { below: 0.66, speed: 90, pause: 0.7, attacks: [A('copyBurst', 0.8, 0, { n: 3, summon: 'mirror' }), A('beam', 0.8, 20, { r: 10 }), A('mirrorDash', 0.5, 18, { n: 4, expose: 1.0 }), A('nova', 0.8, 16, { r: 220, speed: 170 })] },
    { below: 0.33, speed: 100, pause: 0.55, attacks: [A('laserGrid', 0.9, 20, { n: 5 }), A('mirrorDash', 0.45, 20, { n: 5, expose: 0.9 }), A('spiral', 0.5, 12, { n: 40, speed: 150 }), A('teleport', 0.4, 20, { r: 34 })] },
  ] },
];
export const bossById = (id: string): BossDef | undefined => BOSSES.find((b) => b.id === id);

/** Gegner-Daten, mit denen ein Wächter in der Welt erscheint */
export function bossEnemyDef(b: BossDef): EnemyDef {
  return { id: b.id, ai: 'golem', role: 'boss', hp: b.hp, speed: 1, r: b.r, mass: 99, armor: b.armor, poise: 9999, attacks: [], copy: 0, art: b.art, humanoid: b.humanoid, xp: 200, credits: 0, act: 1, boss: true };
}
