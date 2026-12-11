import { describe, expect, it } from 'vitest';
import { KATANAS, skillAt, EVO_DMG } from '../../src/data/katanas';
import { ENEMIES } from '../../src/data/enemies';
import { GADGETS } from '../../src/data/gadgets';
import { generateLevel } from '../../src/core/levelgen';
import { T_WALL } from '../../src/core/level';

describe('Inhalte', () => {
  it('7 Katanas, je Seltenheit eine, mit 5er-Kette, 2 Fähigkeiten und Ult', () => {
    expect(KATANAS.length).toBe(7);
    expect(new Set(KATANAS.map((k) => k.rarity)).size).toBe(7);
    for (const k of KATANAS) {
      expect(k.chain.length).toBe(5);
      expect(k.skills.length).toBe(2);
      expect(k.ult).toBeTruthy();
    }
  });
  it('Evolution: Stufen erben Werte und sammeln Merkmale', () => {
    const s = KATANAS[0].skills[0];
    const a = skillAt(s, 0), c = skillAt(s, 2);
    expect(Object.keys(c).length).toBeGreaterThanOrEqual(Object.keys(a).length);
    for (const f of s.evo[0].flags ?? []) expect(c.flags ?? []).toContain(f);
    expect(EVO_DMG[2]).toBeGreaterThan(EVO_DMG[0]);
  });
  it('mindestens 24 Gegnertypen, 10 Gadgets', () => {
    expect(ENEMIES.filter((e) => e.id !== 'dummy' && e.id !== 'hostage').length).toBeGreaterThanOrEqual(24);
    expect(GADGETS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(ENEMIES.map((e) => e.id)).size).toBe(ENEMIES.length);
  });
  it('Level-Erzeugung ist deterministisch und der Start ist frei', () => {
    const a = generateLevel({ seed: 9, theme: 'harbor', layout: 'arena' });
    const b = generateLevel({ seed: 9, theme: 'harbor', layout: 'arena' });
    expect(a.tiles).toEqual(b.tiles);
    expect(a.t(Math.floor(a.sx / 16), Math.floor(a.sy / 16))).not.toBe(T_WALL);
  });
});
