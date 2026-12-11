/** Schadensformel (rein, ohne Zustand; Unit-Tests in tests/unit/damage.test.ts). */
export interface DamageInput {
  /** Grundschaden (Katana × Evolution) */
  base: number;
  /** Faktor des Hiebs bzw. der Fähigkeit */
  mult: number;
  /** Spieler-Schadensfaktor aus Talenten, Implantaten, Upgrades */
  power: number;
  crit: boolean;
  critMul: number;
  /** Stil-Rang 0 (D) bis 6 (SSS) */
  rank: number;
  armor: number;
  /** Rüstungsdurchschlag */
  pierce: number;
  /** Getroffen von hinten */
  back: boolean;
  /** Frontschild aktiv und Treffer von vorn */
  blocked: boolean;
  marked: boolean;
  airborne: boolean;
  airBonus: number;
  overclock: boolean;
  /** Schwierigkeit: Faktor auf Spieler-Schaden gegen Gegner */
  diff: number;
}
export const RANK_BONUS = 0.04;

export function calcDamage(d: DamageInput): number {
  let v = d.base * d.mult * d.power;
  if (d.crit) v *= d.critMul;
  v *= 1 + RANK_BONUS * d.rank;
  if (d.back) v *= 1.5;
  if (d.marked) v *= 1.25;
  if (d.airborne) v *= 1 + d.airBonus;
  if (d.overclock) v *= 2;
  v *= 1 - Math.max(0, Math.min(0.9, d.armor - d.pierce));
  if (d.blocked) v *= 0.1;
  v *= d.diff;
  return Math.max(1, Math.round(v));
}

/** Schaden an Byte: Rüstung (Talente/Implantate) und Schwierigkeit */
export function calcPlayerDamage(dmg: number, armor: number, diff: number): number {
  return Math.max(1, Math.round(dmg * diff * (1 - Math.max(0, Math.min(0.75, armor)))));
}

/** Stil-Ränge: D C B A S SS SSS */
export const RANKS = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export const RANK_AT = [0, 40, 100, 180, 280, 400, 560];
export function rankOf(style: number): number { let r = 0; for (let i = 0; i < RANK_AT.length; i++) if (style >= RANK_AT[i]) r = i; return r; }
/** Ult-Ladung pro Treffer: höherer Rang lädt schneller */
export const ultGain = (rank: number, rate: number): number => (1 + rank * 0.25) * rate;
