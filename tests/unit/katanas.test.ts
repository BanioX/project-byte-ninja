import { describe, expect, it } from 'vitest';
import { KATANAS } from '../../src/data/katanas';
import { mkWorld, run } from './helpers';

describe('Katanas: alle Fähigkeiten, Ultimates und Evolutionen wirken', () => {
  for (let k = 0; k < KATANAS.length; k++) for (let evo = 0; evo <= 2; evo++) {
    it(`${KATANAS[k].id} Stufe ${evo + 1}`, () => {
      const w = mkWorld({ katanas: [{ def: KATANAS[k], evo, cd: [0, 0], use: 0 }, { def: KATANAS[(k + 1) % 7], evo, cd: [0, 0], use: 0 }] });
      run(w, 30);
      const p = w.player;
      const ring = Array.from({ length: 8 }, (_, i) => {
        const e = w.spawnEnemy('golem', p.x + Math.cos(i * 0.785) * 30, p.y + Math.sin(i * 0.785) * 30, { spawnT: 0 })!;
        e.alert = 2; e.hp = e.maxHp = 100000;
        return e;
      });
      run(w, 2); // Raster erfassen
      const total = (): number => ring.reduce((s, e) => s + (e.maxHp - e.hp), 0);
      run(w, 1, { skill1: true, ax: 1 }); run(w, 120);
      const a = total();
      expect(a, 'Fähigkeit 1').toBeGreaterThan(0);
      for (const e of ring) e.hacked = 0; // Gehackte kämpfen für Byte und nehmen keinen Schaden
      p.katanas[0].cd = [0, 0];
      run(w, 1, { skill2: true, ax: 1 }); run(w, 120);
      const b = total();
      expect(b, 'Fähigkeit 2').toBeGreaterThan(a);
      for (const e of ring) e.hacked = 0;
      p.ult = 100;
      run(w, 1, { ult: true, ax: 1 }); run(w, 360);
      expect(total(), 'Ultimate').toBeGreaterThan(b);
      expect(p.ult).toBeLessThan(100);
    });
  }
});
