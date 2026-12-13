/**
 * Statuseffekte: Betäubt, Geschockt (springt auf Nachbarn über), Überladen (explodiert nach Treffern),
 * Gehackt (kämpft kurz für Byte), Verlangsamt, Markiert (Daten-Spike), Zurückgesetzt (kopiert sich nicht mehr).
 */
import type { World } from './world';
import type { Enemy } from './entities';
import type { StatusId } from './types';

export const OVERLOAD_MAX = 5;
export const SHOCK_TICK = 0.5;
export const SHOCK_JUMP = 46;

export function applyStatus(w: World, e: Enemy, id: StatusId, t: number, v = 1): void {
  if (!e.alive) return;
  const pw = w.player.stats.statusPower;
  const boss = !!e.boss;
  switch (id) {
    case 'stun':
      if (boss) { e.stun = Math.max(e.stun, t * 0.25 * pw); break; }
      e.stun = Math.max(e.stun, t * pw);
      if (e.state === 'copying') { e.state = 'idle'; e.copyProg = 0; w.copiesStopped++; w.fx.emit('copyStop', e.x, e.y, 0, 0, e.def.id); }
      break;
    case 'shock': e.shock = Math.max(e.shock, t * pw); e.c = Math.max(e.c, v); break;
    case 'overload':
      e.overload += v;
      if (e.overload >= OVERLOAD_MAX) overloadBlast(w, e);
      break;
    case 'hacked':
      if (boss) break;
      e.hacked = Math.max(e.hacked, t * pw);
      e.alert = 0;
      e.state = 'idle';
      e.copyProg = 0;
      break;
    case 'slow': e.slow = Math.max(e.slow, t * pw); break;
    case 'marked': e.marked = Math.max(e.marked, t); break;
    case 'reset':
      e.reset = Math.max(e.reset, t);
      e.copyProg = 0;
      if (e.state === 'copying') { e.state = 'idle'; w.copiesStopped++; w.fx.emit('copyStop', e.x, e.y, 0, 0, e.def.id); }
      // Neustart entfernt Elite-Affixe
      if (e.affixes.length && !boss) { e.affixes = []; e.elite = false; e.speed = 1; e.armor = e.def.armor; }
      break;
  }
  w.fx.emit('status', e.x, e.y, 0, t, id, 0, e.z, 0, 0, e.idx);
}

function overloadBlast(w: World, e: Enemy): void {
  e.overload = 0;
  w.fx.emit('explode', e.x, e.y, 0, 40, 'overload', 0x9b5cff);
  w.addShake(3);
  w.near(e.x, e.y, 40, (o) => {
    if (!w.targetable(o)) return;
    w.hitEnemy(o, { kind: 'skill', mult: 1.8, dir: Math.atan2(o.y - e.y, o.x - e.x), x: e.x, y: e.y, knock: 120, stagger: 0.4, move: 'overload', style: 10, unblockable: true });
  });
}

/** Statuseffekte eines Gegners pro Schritt */
export function tickStatus(w: World, e: Enemy, dt: number): void {
  if (e.stun > 0) e.stun -= dt;
  if (e.slow > 0) e.slow -= dt;
  if (e.marked > 0) e.marked -= dt;
  if (e.reset > 0) e.reset -= dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.a > 0 && e.def.ai !== 'hostage') e.a -= dt; // Schild aus (EMP); bei Geiseln heißt a > 0 „befreit“
  if (e.hacked > 0) { e.hacked -= dt; if (e.hacked <= 0) e.target = -1; }
  if (e.shock > 0) {
    e.shock -= dt;
    e.shockTick += dt;
    if (e.shockTick >= SHOCK_TICK) {
      e.shockTick = 0;
      const k = w.player.kat;
      w.hitEnemy(e, { kind: 'dot', mult: 0.25 * w.player.stats.statusPower, base: k ? undefined : 5, dir: 0, x: e.x, y: e.y, unblockable: true, color: 0x3fc8ff });
      // springt auf einen Nachbarn über (schwächer)
      if (e.alive && e.c > 0.2) {
        const o = w.nearest(e.x, e.y, SHOCK_JUMP, (x) => x !== e && x.shock <= 0 && w.targetable(x));
        if (o) {
          o.shock = Math.max(o.shock, e.shock * 0.7);
          o.c = e.c * 0.6;
          w.fx.emit('chain', e.x, e.y, 0, 0, '', 0x3fc8ff, 8, o.x, o.y);
        }
      }
    }
  }
}
