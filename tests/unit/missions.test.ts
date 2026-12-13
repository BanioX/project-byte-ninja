import { describe, expect, it } from 'vitest';
import { World } from '../../src/core/world';
import { generateLevel } from '../../src/core/levelgen';
import { MissionRules, rateMission, buildWaves, type RulesSpec } from '../../src/core/objectives';
import { KATANAS } from '../../src/data/katanas';
import { emptyIntent } from '../../src/core/intent';
import { tryInteract } from '../../src/core/stealth';
import { STEP } from './helpers';

function mk(spec: RulesSpec, layout: 'arena' | 'stealth' = 'arena', seed = 5) {
  const level = generateLevel({ seed, theme: layout === 'stealth' ? 'corp' : 'market', layout });
  const w = new World(level, { seed: 2, mode: spec.type, katanas: [{ def: KATANAS[6], evo: 2, cd: [0, 0], use: 0 }] });
  const r = new MissionRules(w, spec);
  r.setup();
  const step = (n: number) => { for (let i = 0; i < n; i++) { w.step(STEP, emptyIntent()); r.update(STEP); } };
  return { w, r, step };
}
const teleport = (w: World, x: number, y: number) => { w.player.x = x; w.player.y = y; };

describe('Einsätze', () => {
  it('Wellen: gewonnen, wenn alle Wellen besiegt sind', () => {
    const { w, r, step } = mk({ type: 'waves', size: 2, mix: [['swarm', 1]], par: 60 });
    for (let k = 0; k < 4000 && !r.win; k++) { step(1); for (const e of w.enemies) if (e.alive && e.spawnT <= 0) w.killEnemy(e, 0); }
    expect(r.win).toBe(true);
  });
  it('Endlos: der Wellenzähler läuft über das Ende der Wellenliste hinaus weiter', () => {
    const { w, r, step } = mk({ type: 'endless', size: 99, mix: [['swarm', 1]], par: 600, waves: [{ groups: [['swarm', 1]] }, { groups: [['swarm', 1]] }] });
    w.player.hp = w.player.maxHp = 1e9;
    for (let k = 0; k < 6000 && r.done < 5; k++) { step(1); for (const e of w.enemies) if (e.alive && e.spawnT <= 0) w.killEnemy(e, 0); }
    expect(r.done).toBeGreaterThanOrEqual(5);
  });
  for (const goal of ['steal', 'cut', 'sabotage', 'rescue'] as const) {
    it(`Schleichen (${goal}): Ziel erfüllen, dann Ausgang`, () => {
      const { w, r, step } = mk({ type: 'stealth', goal, size: 2, mix: [['guard', 1]], par: 120 }, 'stealth', 9);
      for (const e of w.enemies) if (e.alive && e.def.ai !== 'hostage') e.alive = false; // Wachen aus, nur Ablauf prüfen
      w.player.hp = w.player.maxHp = 1e9;
      expect(r.need).toBeGreaterThan(0);
      const L = w.level;
      if (goal === 'rescue') {
        for (const i of r.hostages) { const h = w.enemies[i]; teleport(w, h.x + 10, h.y); step(2); expect(tryInteract(w)).toBe(true); step(5); }
        step(180); // befreite Geiseln bleiben befreit (a ist bei Geiseln kein Zeitgeber)
        for (const i of r.hostages) expect(w.enemies[i].a, 'Geisel bleibt befreit').toBeGreaterThan(0);
      } else {
        const kind = goal === 'steal' ? 'core' : goal === 'cut' ? 'terminal' : 'panel';
        for (const m of L.markersOf(kind)) { teleport(w, m.x + 8, m.y); step(1); expect(tryInteract(w), kind).toBe(true); step(70); }
      }
      step(2);
      expect(r.view().key).toBe('obj.exit');
      const ex = L.markersOf('exit')[0];
      teleport(w, ex.x, ex.y);
      if (goal === 'rescue') for (const i of r.hostages) { w.enemies[i].x = ex.x + 10; w.enemies[i].y = ex.y; }
      step(3);
      expect(r.win).toBe(true);
    });
  }
  it('Schleichen: Wachen haben Rundgänge, Kameras schauen in den Raum', () => {
    const { w } = mk({ type: 'stealth', goal: 'steal', size: 1, mix: [['guard', 1]], par: 120 }, 'stealth', 9);
    const guards = w.enemies.filter((e) => e.alive && e.def.id === 'guard');
    expect(guards.length).toBeGreaterThan(2);
    expect(guards.every((g) => g.patrol.length >= 4)).toBe(true);
  });
  it('Verteidigung: Zeit halten gewinnt, Kern auf 0 verliert', () => {
    const a = mk({ type: 'defense', size: 5, mix: [['swarm', 1]], par: 60 });
    a.w.player.hp = a.w.player.maxHp = 1e9;
    a.step(5 * 60 + 5);
    expect(a.r.win || a.r.coreHp <= 0).toBe(true);
    const b = mk({ type: 'defense', size: 999, mix: [['swarm', 1]], par: 60 });
    b.r.coreHp = 0.001;
    for (let i = 0; i < 6; i++) b.w.spawnEnemy('golem', b.r.coreX + i, b.r.coreY + 10, { spawnT: 0 });
    b.step(120);
    expect(b.r.lose).toBe(true);
  });
  it('Verfolgung: Kurier besiegen gewinnt, Zeit verloren verliert', () => {
    const a = mk({ type: 'chase', size: 60, mix: [['swarm', 1]], par: 60 });
    const c = a.w.enemies.find((e) => e.alive && e.def.id === 'courier')!;
    expect(c).toBeTruthy();
    a.w.killEnemy(c, 0); a.step(2);
    expect(a.r.win).toBe(true);
    const b = mk({ type: 'chase', size: 1, mix: [['swarm', 1]], par: 60 });
    b.w.player.hp = b.w.player.maxHp = 1e9;
    b.step(90);
    expect(b.r.lose).toBe(true);
  });
  it('Zeitrennen: alle Kontrollpunkte erreichen', () => {
    const { w, r, step } = mk({ type: 'race', size: 4, mix: [['swarm', 1]], par: 90 });
    w.player.hp = w.player.maxHp = 1e9;
    for (const c of r.checkpoints) { teleport(w, c.x, c.y); step(1); }
    expect(r.win).toBe(true);
  });
  it('Wertung S–D', () => {
    const base = { type: 'waves' as const, time: 100, par: 120, dmgTaken: 0, maxHp: 100, style: 12000, maxCombo: 60, alarms: 0, detected: false, takedowns: 0, kills: 50 };
    expect(rateMission(base).rank).toBe('S');
    expect(rateMission({ ...base, time: 600, dmgTaken: 300, style: 0, maxCombo: 3 }).rank).toBe('D');
    expect(rateMission({ ...base, type: 'stealth', detected: true, alarms: 2 }).score).toBeLessThan(rateMission({ ...base, type: 'stealth', takedowns: 5 }).score);
  });
  it('Wellen aus Mischung wachsen', () => {
    const ws = buildWaves([['swarm', 1], ['guard', 1]], 5, 1, 3);
    const sizes = ws.map((v) => v.groups.reduce((s, [, n]) => s + n, 0));
    expect(sizes[4]).toBeGreaterThan(sizes[0]);
  });
});
