/**
 * Schleichen: Sichtkegel von Wachen, Kameras, Drohnen und Geschütztürmen, Entdeckungsanzeige, Alarm,
 * Dunkelheit durch gehackte Lichter, Nebel und Störsender. Dazu Interaktion: Finisher, lautlose Ausschaltung,
 * Hacken (Türen, Lichter, Terminals, Turrets, Kameras), Geiseln befreien, Datenkerne nehmen.
 */
import type { World } from './world';
import { setState } from './world';
import type { Enemy } from './entities';
import { angDiff, dist2 } from './math';
import { TILE, T_DOOR, T_FREE } from './level';

export const ALARM_COOLDOWN = 12;

export function canSee(w: World, e: Enemy): number {
  const v = e.def.vision;
  if (!v || !e.alive || e.hacked > 0 || e.stun > 0 || e.state === 'air' || e.spawnT > 0) return 0;
  const p = w.player;
  if (p.invisible > 0 || p.state === 'dead') return 0;
  for (const a of w.areas) if (a.alive && (a.kind === 'smoke' || (a.kind === 'jammer' && (e.def.ai === 'camera' || e.def.ai === 'turret'))) && dist2(a.x, a.y, e.x, e.y) < a.r * a.r) return 0;
  let range = v.range;
  if (w.level.isDark(p.x, p.y)) range *= 0.5;
  if (w.player.stats.stealth) range *= 1 - w.player.stats.stealth;
  const d2 = dist2(e.x, e.y, p.x, p.y);
  if (d2 > range * range) return d2 < 22 * 22 ? 0.5 : 0; // ganz nah: hört Schritte
  if (Math.abs(angDiff(e.face, Math.atan2(p.y - e.y, p.x - e.x))) > (v.fov * Math.PI) / 360) return 0;
  for (const a of w.areas) if (a.alive && a.kind === 'smoke' && segHitsCircle(e.x, e.y, p.x, p.y, a.x, a.y, a.r)) return 0;
  if (!w.level.los(e.x, e.y, p.x, p.y)) return 0;
  return 1 + (1 - Math.sqrt(d2) / range) * 2;
}
function segHitsCircle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number): boolean {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l));
  return dist2(cx, cy, ax + dx * t, ay + dy * t) < r * r;
}

export function updateStealth(w: World, dt: number): void {
  const p = w.player;
  let seen = false;
  for (const e of w.enemies) {
    if (!e.alive || !e.def.vision) continue;
    const s = canSee(w, e);
    if (s > 0) {
      seen = true;
      e.detect = Math.min(1, e.detect + dt * 0.9 * s * (w.alarm ? 3 : 1));
      e.tx = p.x; e.ty = p.y;
      if (e.alert < 1 && e.detect > 0.15) { e.alert = 1; w.fx.emit('detect', e.x, e.y, 0, 1, '', 0, 0, 0, 0, e.idx); }
      if (e.detect >= 1 && e.alert < 2) raiseAlarm(w, e);
    } else {
      e.detect = Math.max(0, e.detect - dt * 0.35);
      if (e.alert === 1 && e.detect <= 0 && !w.alarm) e.alert = 0;
    }
  }
  if (w.alarm > 0) {
    if (seen) w.alarm = ALARM_COOLDOWN;
    else { w.alarm -= dt; if (w.alarm <= 0) { w.alarm = 0; for (const e of w.enemies) if (e.alive && e.alert === 2 && e.def.vision) { e.alert = 1; e.detect = 0.5; } w.fx.emit('alarm', p.x, p.y, 0, 0, 'off'); } }
  }
}

export function raiseAlarm(w: World, by: Enemy): void {
  by.alert = 2;
  w.detected = true;
  if (!w.alarm) { w.alarms++; w.fx.emit('alarm', by.x, by.y, 0, 1, by.def.id, 0, 0, 0, 0, by.idx); }
  w.alarm = ALARM_COOLDOWN;
  for (const o of w.enemies) if (o.alive && o.hacked <= 0 && dist2(o.x, o.y, by.x, by.y) < 300 * 300) { o.alert = 2; o.tx = w.player.x; o.ty = w.player.y; }
}

/** Kontext-Aktion. viaAttack: über die Hieb-Taste (nur lautlos/Finisher). Liefert true, wenn verbraucht. */
export function tryInteract(w: World, viaAttack = false, viaHeavy = false): boolean {
  const p = w.player;
  // Finisher bei geschwächten Gegnern
  if (!viaAttack || viaHeavy) {
    const f = w.nearest(p.x, p.y, 40, (e) => w.targetable(e) && !e.boss && e.hp > 0 && e.hp / e.maxHp <= p.stats.finisherAt && e.def.mass < 50 && e.z < 20);
    if (f) { startFinisher(w, f); return true; }
  }
  // Lautlose Ausschaltung von hinten
  const t = w.nearest(p.x, p.y, 28, (e) => w.targetable(e) && !e.boss && e.alert < 2 && e.def.mass < 6 && e.def.ai !== 'camera' && e.def.ai !== 'turret' && (Math.abs(angDiff(e.face, Math.atan2(p.y - e.y, p.x - e.x))) > 1.9 || e.stun > 0));
  if (t && (w.mode === 'stealth' || w.level.indoor || t.alert === 0)) {
    setState(p, 'takedown');
    p.targetId = t.idx;
    p.face = Math.atan2(t.y - p.y, t.x - p.x);
    w.fx.emit('takedown', t.x, t.y, p.face, 0, t.def.id);
    return true;
  }
  if (viaAttack) return false;
  // Geiseln befreien
  const h = w.nearest(p.x, p.y, 26, (e) => e.alive && e.def.ai === 'hostage' && e.a <= 0);
  if (h) { h.a = 1; w.fx.emit('objective', h.x, h.y, 0, 0, 'hostage'); return true; }
  // Hacken: Geschütztürme, Kameras
  const hk = w.nearest(p.x, p.y, 32, (e) => e.alive && !!e.def.hackable && e.hacked <= 0);
  if (hk) { setState(p, 'hack'); p.hackId = hk.idx; w.fx.emit('hack', hk.x, hk.y, 0, 0, 'start', 0, 0, 0, 0, hk.idx); return true; }
  // Markierungen: Türen, Lichter, Terminals, Datenkerne
  const L = w.level;
  let best = -1, bd = 30 * 30;
  L.markers.forEach((m, i) => {
    if (!['door', 'light', 'terminal', 'core', 'panel'].includes(m.kind) || m.data === 'hacked' || m.data === 'taken') return;
    const d = dist2(m.x, m.y, p.x, p.y);
    if (d < bd) { bd = d; best = i; }
  });
  if (best >= 0) {
    const m = L.markers[best];
    if (m.kind === 'core') { m.data = 'taken'; w.fx.emit('objective', m.x, m.y, 0, 0, 'core', 0, 0, 0, 0, best); return true; }
    setState(p, 'hack');
    p.hackId = 1000 + best;
    w.fx.emit('hack', m.x, m.y, 0, 0, 'start');
    return true;
  }
  return false;
}

export function startFinisher(w: World, e: Enemy): void {
  const p = w.player;
  setState(p, 'finisher');
  p.targetId = e.idx;
  p.face = Math.atan2(e.y - p.y, e.x - p.x);
  e.stagger = 1;
  w.slow = 0.3; w.slowT = 0.55;
  w.focusT = 0.75; w.focusX = (p.x + e.x) / 2; w.focusY = (p.y + e.y) / 2;
  p.iframes = Math.max(p.iframes, w.real + 0.7);
  w.fx.emit('finisher', e.x, e.y, p.face, 0, e.def.id);
}

/** Folgen eines Hacks an einer Markierung */
export function applyMarkerHack(w: World, i: number): void {
  const m = w.level.markers[i];
  if (!m) return;
  if (m.kind === 'door') {
    const cx = Math.floor(m.x / TILE), cy = Math.floor(m.y / TILE);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (w.level.t(cx + dx, cy + dy) === T_DOOR) w.level.setT(cx + dx, cy + dy, T_FREE);
    w.fx.emit('door', m.x, m.y, 0, 1);
  } else if (m.kind === 'light') {
    const r = 4;
    const cx = Math.floor(m.x / TILE), cy = Math.floor(m.y / TILE);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < w.level.cols && y < w.level.rows) w.level.dark[y * w.level.cols + x] = 1;
    }
    for (const l of w.level.lights) if (dist2(l.x, l.y, m.x, m.y) < 80 * 80) l.on = false;
  }
}
