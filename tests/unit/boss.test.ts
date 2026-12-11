import { describe, expect, it } from 'vitest';
import { World } from '../../src/core/world';
import { generateLevel } from '../../src/core/levelgen';
import { MissionRules } from '../../src/core/objectives';
import { spawnBoss, bossExposed, bossShielded } from '../../src/core/boss';
import { BOSSES, bossById } from '../../src/data/bosses';
import { KATANAS } from '../../src/data/katanas';
import { emptyIntent } from '../../src/core/intent';
import { STEP } from './helpers';

function mk(id: string) {
  const level = generateLevel({ seed: 4, theme: 'core', layout: 'boss' });
  const w = new World(level, { seed: 3, mode: 'boss', katanas: [{ def: KATANAS[0], evo: 0, cd: [0, 0], use: 0 }] });
  const p = w.player;
  p.hp = p.maxHp = 1e9;
  const c = level.markersOf('spawn')[0] ?? { x: p.x, y: p.y - 140 };
  const b = spawnBoss(w, id, c.x, c.y - 140)!;
  const step = (n: number) => { for (let i = 0; i < n; i++) { p.hp = p.maxHp; w.step(STEP, emptyIntent()); } };
  return { w, b, step };
}

describe('Wächter', () => {
  it('8 Wächter, jeder mit 3 Phasen und absteigenden Schwellen', () => {
    expect(BOSSES.length).toBe(8);
    for (const b of BOSSES) {
      expect(b.phases.length, b.id).toBeGreaterThanOrEqual(3);
      expect(b.phases[0].below).toBe(1);
      for (let i = 1; i < b.phases.length; i++) expect(b.phases[i].below).toBeLessThan(b.phases[i - 1].below);
      for (const ph of b.phases) expect(ph.attacks.length).toBeGreaterThan(0);
    }
  });
  for (const def of BOSSES) {
    it(`${def.id}: alle Phasen laufen ohne Fehler und greifen an`, () => {
      const { w, b, step } = mk(def.id);
      expect(b.boss?.id).toBe(def.id);
      let tele = 0;
      for (let ph = 0; ph < def.phases.length; ph++) {
        if (ph > 0) { b.hp = Math.floor(b.maxHp * def.phases[ph].below) - 2; step(2); expect(b.bossPhase).toBe(ph); }
        for (let k = 0; k < 60 * 12; k++) { step(1); tele += w.areas.filter((a) => a.alive && a.kind === 'telegraph').length > 0 ? 1 : 0; }
        expect(b.alive).toBe(true);
      }
      expect(tele).toBeGreaterThan(0);
    });
  }
  it('Phasenwechsel: kurz unverwundbar, Lebenspunkte nicht übersprungen', () => {
    const { b, step } = mk('b_crane');
    step(100); // Auftritt
    b.hp = 1;
    step(1);
    expect(b.bossPhase).toBe(1);
    expect(b.state).toBe('phase');
    expect(b.armor).toBeGreaterThan(0.9);
    expect(b.hp).toBeGreaterThan(b.maxHp * 0.5);
    step(120);
    expect(b.state).not.toBe('phase');
  });
  it('Lücke nach Angriffen mit Öffnung: Rüstung 0', () => {
    const { b, step } = mk('b_crane');
    let seen = false;
    for (let k = 0; k < 60 * 20 && !seen; k++) { step(1); if (bossExposed(b)) { seen = true; step(1); expect(b.armor).toBe(0); } }
    expect(seen).toBe(true);
  });
  it('Relais-Schild: Schild hoch, Relais zerstört → Lücke', () => {
    const { w, b, step } = mk('b_tower');
    b.hp = Math.floor(b.maxHp * 0.6); step(2); step(120);
    let shielded = false;
    for (let k = 0; k < 60 * 30 && !shielded; k++) { step(1); shielded = bossShielded(b); }
    expect(shielded).toBe(true);
    step(2);
    expect(b.armor).toBeGreaterThan(0.9);
    for (const e of w.enemies) if (e.alive && e.def.id === 'relay') w.killEnemy(e, 0);
    step(2);
    expect(bossShielded(b)).toBe(false);
    expect(bossExposed(b)).toBe(true);
  });
  it('Tod nur über die letzte Phase, mit Zeitlupe; Einsatz gewonnen', () => {
    const level = generateLevel({ seed: 4, theme: 'core', layout: 'boss' });
    const w = new World(level, { seed: 3, mode: 'boss', katanas: [{ def: KATANAS[0], evo: 0, cd: [0, 0], use: 0 }] });
    w.player.hp = w.player.maxHp = 1e9;
    const r = new MissionRules(w, { type: 'boss', size: 1, mix: [], par: 120, boss: 'b_exec' });
    r.setup();
    const b = w.enemies[r.bossId];
    expect(b.boss).toBe(bossById('b_exec'));
    const step = (n: number) => { for (let i = 0; i < n; i++) { w.step(STEP, emptyIntent()); r.update(STEP); } };
    step(100); // Auftritt
    b.hp = 1; step(1); // nur Phasenwechsel, kein Tod
    expect(b.alive).toBe(true);
    expect(b.bossPhase).toBe(1);
    step(150);
    b.hp = 1; step(1);
    expect(b.bossPhase).toBe(2);
    step(150);
    b.hp = 1; step(1);
    expect(b.state).toBe('dying');
    expect(w.slow).toBeLessThan(1);
    const kills = w.kills;
    step(200);
    expect(b.alive).toBe(false);
    expect(w.kills).toBe(kills + 1);
    expect(r.win).toBe(true);
  });
});
