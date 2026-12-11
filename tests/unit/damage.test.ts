import { describe, expect, it } from 'vitest';
import { calcDamage, calcPlayerDamage, rankOf, RANK_AT, ultGain, type DamageInput } from '../../src/core/damage';

const base: DamageInput = { base: 10, mult: 1, power: 1, crit: false, critMul: 2, rank: 0, armor: 0, pierce: 0, back: false, blocked: false, marked: false, airborne: false, airBonus: 0, overclock: false, diff: 1 };

describe('Schaden', () => {
  it('Grundschaden', () => expect(calcDamage(base)).toBe(10));
  it('Krit, Rücken, Markiert, Overclock multiplizieren', () => {
    expect(calcDamage({ ...base, crit: true })).toBe(20);
    expect(calcDamage({ ...base, back: true })).toBe(15);
    expect(calcDamage({ ...base, marked: true })).toBe(13);
    expect(calcDamage({ ...base, overclock: true })).toBe(20);
  });
  it('Stil-Rang gibt +4 % je Stufe', () => expect(calcDamage({ ...base, base: 100, rank: 6 })).toBe(124));
  it('Rüstung wird bei 90 % gedeckelt und vom Durchschlag gemindert', () => {
    expect(calcDamage({ ...base, base: 100, armor: 5 })).toBe(10);
    expect(calcDamage({ ...base, base: 100, armor: 0.5, pierce: 0.3 })).toBe(80);
  });
  it('Frontschild blockt 90 %, mindestens 1 Schaden', () => {
    expect(calcDamage({ ...base, base: 100, blocked: true })).toBe(10);
    expect(calcDamage({ ...base, base: 1, blocked: true })).toBe(1);
  });
  it('Luftbonus', () => expect(calcDamage({ ...base, base: 100, airborne: true, airBonus: 0.3 })).toBe(130));
  it('Schaden an Byte mit Rüstungsdeckel 75 %', () => {
    expect(calcPlayerDamage(20, 0, 1)).toBe(20);
    expect(calcPlayerDamage(20, 2, 1)).toBe(5);
    expect(calcPlayerDamage(20, 0, 1.5)).toBe(30);
  });
  it('Ränge D bis SSS', () => {
    expect(rankOf(0)).toBe(0);
    RANK_AT.forEach((v, i) => expect(rankOf(v)).toBe(i));
    expect(rankOf(99999)).toBe(6);
    expect(ultGain(4, 1)).toBeGreaterThan(ultGain(0, 1));
  });
});
