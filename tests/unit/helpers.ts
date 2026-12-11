import { World, type WorldOpts } from '../../src/core/world';
import { generateLevel } from '../../src/core/levelgen';
import { emptyIntent, type Intent } from '../../src/core/intent';
import { KATANAS } from '../../src/data/katanas';
import { gadgetById } from '../../src/data/gadgets';

export const STEP = 1 / 60;
export function mkWorld(o: Partial<WorldOpts> = {}): World {
  const level = generateLevel({ seed: 3, theme: 'market', layout: 'arena' });
  return new World(level, {
    seed: 1,
    katanas: [0, 2].map((i) => ({ def: KATANAS[i], evo: 0, cd: [0, 0] as [number, number], use: 0 })),
    gadgets: ['emp', 'decoy'].map((id) => ({ def: gadgetById(id), level: 1, charges: gadgetById(id).charges[0], cd: gadgetById(id).cd[0] })),
    ...o,
  });
}
/** n Schritte mit derselben Absicht; Flanken nur im ersten Schritt */
export function run(w: World, n: number, mod: Partial<Intent> = {}): void {
  for (let k = 0; k < n; k++) {
    const i = { ...emptyIntent(), ...mod };
    if (k > 0) { i.attackP = false; i.dash = false; i.launcher = false; i.slam = false; i.swap = false; i.skill1 = false; i.skill2 = false; i.ult = false; i.gadget1 = false; i.gadget2 = false; i.interact = false; i.tactic = false; }
    w.step(STEP, i);
  }
}
/** Gegner direkt vor Byte */
export function dummyAhead(w: World, id = 'dummy', dist = 18) {
  const p = w.player;
  p.aim = 0;
  const e = w.spawnEnemy(id, p.x + dist, p.y, { spawnT: 0 })!;
  e.alert = 2; // wach: keine Schleich-Ausschaltung
  return e;
}
