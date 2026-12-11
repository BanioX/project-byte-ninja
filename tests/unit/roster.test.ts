import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { GADGETS } from '../../src/data/gadgets';
import { mkWorld, run } from './helpers';

const finite = (...v: number[]): boolean => v.every((x) => Number.isFinite(x));

describe('Gegner: jeder Typ lebt 15 Sekunden neben Byte ohne Fehler', () => {
  for (const def of ENEMIES) {
    it(def.id, () => {
      const w = mkWorld();
      run(w, 2);
      const p = w.player;
      p.hp = p.maxHp = 1e9;
      const e = w.spawnEnemy(def.id, p.x + 50, p.y + 10, { spawnT: 0 })!;
      expect(e).toBeTruthy();
      e.alert = 2;
      for (let k = 0; k < 15 * 60; k++) {
        run(w, 1);
        for (const o of w.enemies) if (o.alive) expect(finite(o.x, o.y, o.z, o.hp), `${o.def.id} Position/HP`).toBe(true);
        expect(finite(p.x, p.y, p.hp)).toBe(true);
      }
      // Angreifer greifen an (außer harmlosen Typen)
      if (def.attacks.length && !['hostage', 'healer', 'relay', 'camera', 'courier'].includes(def.ai)) expect(p.dmgTaken, `${def.id} greift an`).toBeGreaterThan(0);
    });
  }
});

describe('Gadgets: jedes wirkt auf jeder Stufe', () => {
  for (const g of GADGETS) for (let level = 1; level <= g.charges.length; level++) {
    it(`${g.id} Stufe ${level}`, () => {
      const w = mkWorld({ gadgets: [{ def: g, level, charges: g.charges[level - 1], cd: g.cd[level - 1] }] });
      run(w, 2);
      const p = w.player;
      const e = w.spawnEnemy('homebot', p.x + 60, p.y, { spawnT: 0 })!;
      e.alert = 2;
      p.aim = 0;
      run(w, 2, { ax: 1 });
      const before = p.gadgets[0].charges;
      run(w, 1, { gadget1: true, ax: 1, point: true, px: e.x, py: e.y });
      expect(p.gadgets[0].charges).toBe(before - 1);
      expect(p.gadgetUses).toBe(1);
      run(w, 240);
      expect(finite(p.x, p.y, e.x, e.y)).toBe(true);
      // Ladung kommt zurück
      run(w, Math.ceil((g.cd[level - 1] + 1) * 60));
      expect(p.gadgets[0].charges).toBe(before);
    });
  }
});

describe('Zerfallen', () => {
  it('Splitter zerfällt in Scherben, auch wenn sein Platz sofort neu vergeben wird', async () => {
    const { mkWorld } = await import('./helpers');
    const w = mkWorld();
    const e = w.spawnEnemy('splitter', w.player.x + 60, w.player.y, { spawnT: 0 })!;
    w.killEnemy(e, 0);
    const shards = w.enemies.filter((x) => x.alive && x.def.id === 'shard').length;
    expect(shards).toBe(3);
  });
});
