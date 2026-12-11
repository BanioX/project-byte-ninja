/** Gadgets im Einsatz: Enterhaken, EMP, Köder, Hack-Drohne, Minen, Phasen-Dash, Störsender, Schild, Scanner, Daten-Spike, Nebel, Injektor. */
import type { World } from './world';
import { setState } from './world';
import { applyStatus } from './status';
import { dist2 } from './math';

export function useGadget(w: World, slot: number, tx?: number, ty?: number): boolean {
  const p = w.player, g = p.gadgets[slot];
  if (!g || g.charges <= 0 || p.state === 'dead') return false;
  const L = g.level - 1, d = g.def;
  const aimX = tx ?? (w.intent.point ? w.intent.px : p.x + Math.cos(p.aim) * 90);
  const aimY = ty ?? (w.intent.point ? w.intent.py : p.y + Math.sin(p.aim) * 90);
  const clampTo = (r: number): [number, number] => { const dd = Math.hypot(aimX - p.x, aimY - p.y); return dd <= r ? [aimX, aimY] : [p.x + ((aimX - p.x) / dd) * r, p.y + ((aimY - p.y) / dd) * r]; };
  switch (d.id) {
    case 'grapple': {
      const t = w.nearest(aimX, aimY, 60, (e) => w.targetable(e) && dist2(e.x, e.y, p.x, p.y) < d.radius[L] ** 2);
      const anchor = w.level.markers.find((m) => m.kind === 'anchor' && dist2(m.x, m.y, aimX, aimY) < 50 * 50 && dist2(m.x, m.y, p.x, p.y) < d.radius[L] ** 2);
      if (t && t.def.mass < 2 && !t.boss) {
        const a = Math.atan2(p.y - t.y, p.x - t.x), dd = Math.sqrt(dist2(p.x, p.y, t.x, t.y));
        t.vx = Math.cos(a) * dd * 5; t.vy = Math.sin(a) * dd * 5; t.stagger = 0.7;
        w.fx.emit('chain', p.x, p.y, 0, 0, 'grapple', 0xffd23f, 10, t.x, t.y);
        w.hitEnemy(t, { kind: 'gadget', mult: d.power[L], dir: a, x: p.x, y: p.y, stagger: 0.7, move: 'grapple', style: 8 });
      } else if (t || anchor) {
        const x = t ? t.x : anchor!.x, y = t ? t.y : anchor!.y;
        setState(p, 'grapple');
        p.hackId = t ? t.idx : -1;
        p.dashSx = x; p.dashSy = y;
        w.fx.emit('chain', p.x, p.y, 0, 0, 'grapple', 0xffd23f, 10, x, y);
      } else return false;
      break;
    }
    case 'emp': {
      const [x, y] = clampTo(150);
      const q = w.proj('grenade', p.x, p.y, 0, 0, 0, 1, 0.55, 3, 0x7fd8ff);
      if (q) { q.tx = x; q.ty = y; q.data = 1; }
      break;
    }
    case 'decoy': {
      const [x, y] = clampTo(110);
      const a = w.area('decoy', x, y, d.radius[L], d.dur[L], d.power[L], 1);
      if (a) a.flags = d.power[L] > 0 ? 1 : 0;
      break;
    }
    case 'hackdrone': {
      const t = w.nearest(aimX, aimY, 120, (e) => e.alive && !e.boss && e.hacked <= 0 && (g.level >= 3 || !e.elite) && e.def.ai !== 'hostage' && dist2(e.x, e.y, p.x, p.y) < d.radius[L] ** 2)
        ?? w.nearest(p.x, p.y, d.radius[L], (e) => e.alive && !e.boss && e.hacked <= 0 && (g.level >= 3 || !e.elite) && e.def.ai !== 'hostage');
      if (!t) return false;
      applyStatus(w, t, 'hacked', d.dur[L]);
      w.fx.emit('hack', t.x, t.y, 0, 0, t.def.id, 0x3ff0ff, 0, p.x, p.y, t.idx);
      break;
    }
    case 'mines': {
      const a = w.area('mine', p.x, p.y, d.radius[L], d.dur[L], d.power[L], 1);
      if (a) a.b = 0.8 + L * 0.4;
      break;
    }
    case 'phase': p.phase = d.dur[L]; p.invisible = d.dur[L] * 0.7; break;
    case 'jammer': w.area('jammer', p.x, p.y, d.radius[L], d.dur[L], 0, 1); break;
    case 'shield': { w.area('shieldBubble', p.x, p.y, d.radius[L], d.dur[L], 0, 1); p.shieldHp += d.power[L]; break; }
    case 'scanner': {
      w.area('scan', p.x, p.y, d.radius[L], 0.9, 0, 1);
      w.near(p.x, p.y, d.radius[L], (e) => { applyStatus(w, e, 'marked', d.power[L]); if (e.phaseOut > 0) e.phaseOut = 0; });
      w.scanT = d.dur[L];
      break;
    }
    case 'spike': {
      const a = Math.atan2(aimY - p.y, aimX - p.x);
      const q = w.proj('spike', p.x, p.y, Math.cos(a) * 420, Math.sin(a) * 420, d.power[L], 1, 0.6, 4, 0xffd23f);
      if (q) q.data = L;
      break;
    }
    case 'smoke': w.area('smoke', p.x, p.y, d.radius[L], d.dur[L], 0, 1); p.invisible = 0.5; break;
    case 'injector': p.overclock = d.power[L]; p.counter = d.power[L]; p.counterId = -1; w.fx.emit('perfect', p.x, p.y, 0, d.power[L], 'injector'); break;
  }
  g.charges--;
  if (g.cd <= 0) g.cd = d.cd[L];
  p.gadgetUses++;
  w.fx.emit('gadget', p.x, p.y, p.face, slot, d.id);
  return true;
}
