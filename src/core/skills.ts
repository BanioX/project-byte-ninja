/**
 * Fähigkeiten und Ultimative der 7 Katanas, dazu Geschosse, Flächen und Trugbilder.
 * Jede Fähigkeit liest ihre Werte über skillAt() je nach Evolutionsstufe; Flags schalten neues Verhalten frei.
 */
import type { World } from './world';
import { setState, aimAssist, moveBy } from './world';
import type { Enemy, Area } from './entities';
import type { SkillDef, SkillParams } from './types';
import { skillAt, EVO_DMG, KATANAS } from '../data/katanas';
import { BLADE_COLORS } from '../art/palette';
import { applyStatus } from './status';
import { TAU, dist2, angDiff, segDist2 } from './math';

const has = (p: SkillParams, f: string): boolean => !!p.flags?.includes(f);

function lockSkill(w: World, anim: string, dur: number): void {
  const p = w.player;
  setState(p, 'skill');
  p.skillAnim = anim;
  p.step = { anim, dur, hits: [], range: 0, arc: 0, dmg: 0, lunge: 0, knock: 0, stagger: 0, stop: 0, shake: 0, chainAt: 0.6 };
}
function color(w: World): number { return BLADE_COLORS[KATANAS.indexOf(w.player.kat.def)] ?? 0x3fc8ff; }

function hitAll(w: World, x: number, y: number, r: number, f: (e: Enemy) => void): number {
  let n = 0;
  w.near(x, y, r, (e) => { if (w.targetable(e)) { f(e); n++; } });
  return n;
}

export function castSkill(w: World, slot: 0 | 1): boolean {
  const p = w.player, k = p.kat;
  if (k.cd[slot] > 0 || p.state === 'dead') return false;
  const def = k.def.skills[slot];
  run(w, def, skillAt(def, k.evo));
  k.cd[slot] = def.cd * (1 - p.stats.cdr);
  p.style += 12;
  w.fx.emit('skill', p.x, p.y, p.face, slot, def.id, color(w), 0, 0, 0, k.evo);
  return true;
}
export function castUlt(w: World): boolean {
  const p = w.player, k = p.kat;
  if (p.ult < 100) return false;
  p.ult = 0;
  p.ults++;
  const def = k.def.ult;
  w.ultKind = def.id; w.ultT = 1.2;
  // Während die Ultimate wirkt, lädt sie sich nicht wieder auf
  w.ultLock = w.real + Math.max(2, (skillAt(def, k.evo).dur ?? 0) + 1);
  w.hitstop = 0.12; w.zoomPunch = 1.6; w.addShake(6);
  run(w, def, skillAt(def, k.evo));
  p.style += 60;
  w.fx.emit('ult', p.x, p.y, p.face, 0, def.id, color(w), 0, 0, 0, k.evo);
  return true;
}

function run(w: World, def: SkillDef, s: SkillParams): void {
  const p = w.player;
  const tgt = aimAssist(w, 200, 0.9);
  if (tgt >= 0) p.face = Math.atan2(w.enemies[tgt].y - p.y, w.enemies[tgt].x - p.x);
  else if (w.intent.point || w.intent.ax || w.intent.ay) p.face = p.aim;
  const f = p.face, cx = p.x + Math.cos(f), cy = p.y + Math.sin(f);
  const ax = w.intent.point ? w.intent.px : p.x + Math.cos(f) * (s.range ?? 100) * 0.8;
  const ay = w.intent.point ? w.intent.py : p.y + Math.sin(f) * (s.range ?? 100) * 0.8;
  const clampAim = (range: number): [number, number] => { const d = Math.hypot(ax - p.x, ay - p.y); return d <= range ? [ax, ay] : [p.x + ((ax - p.x) / d) * range, p.y + ((ay - p.y) / d) * range]; };
  const col = color(w);
  void cx; void cy;
  switch (def.kind) {
    // ---- Kurzschluss
    case 'shockSlash': {
      lockSkill(w, 'heavy', 0.32);
      const hit: Enemy[] = [];
      w.near(p.x, p.y, s.range ?? 56, (e) => {
        if (!w.targetable(e) || Math.abs(angDiff(f, Math.atan2(e.y - p.y, e.x - p.x))) > 1.3) return;
        w.hitEnemy(e, { kind: 'skill', mult: s.dmg, dir: f, x: p.x, y: p.y, knock: 90, stagger: 0.5, status: 'stun', statusT: s.stun ?? 1, unblockable: true, move: def.id, style: 14 });
        if (has(s, 'overload')) applyStatus(w, e, 'overload', 3, 2);
        hit.push(e);
      });
      if (has(s, 'chain')) for (const e of hit) chainFrom(w, e, s.count ?? 2, 70, s.dmg * 0.5, 'stun', 0.6, col);
      w.hitstop = Math.max(w.hitstop, hit.length ? 0.09 : 0);
      w.fx.emit('arc', p.x, p.y, f, s.range ?? 56, 'shock', col, 0, 150, 1, p.active);
      break;
    }
    case 'bladeWave': {
      lockSkill(w, 'atk2', 0.22);
      const n = s.count ?? 1;
      for (let i = 0; i < n; i++) {
        const a = f + (n > 1 ? (i - (n - 1) / 2) * 0.28 : 0);
        const q = w.proj('wave', p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10, Math.cos(a) * (s.speed ?? 280), Math.sin(a) * (s.speed ?? 280), s.dmg, 1, (s.range ?? 170) / (s.speed ?? 280), s.radius ?? 14, col);
        if (q) { q.pierce = has(s, 'pierce') ? 99 : 2; q.data = has(s, 'split') ? 1 : 0; }
      }
      break;
    }
    case 'overvolt': {
      lockSkill(w, 'slam', 0.45);
      pulse(w, p.x, p.y, s.radius ?? 95, s.dmg, s.stun ?? 2, 'shock', s.statusT ?? 3, col);
      if (has(s, 'twice')) { const a = w.area('blast', p.x, p.y, (s.radius ?? 95) * 1.15, 0.7, s.dmg * 0.7, 1); if (a) { a.a = 0.5; a.color = col; a.flags = 4; } }
      break;
    }
    // ---- Wirbelstrom
    case 'tornado': {
      lockSkill(w, 'atk5', 0.28);
      const n = s.count ?? 1;
      for (let i = 0; i < n; i++) {
        const a = f + (n > 1 ? (i === 0 ? -0.5 : 0.5) : 0);
        const t = w.area('tornado', p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16, s.radius ?? 26, s.dur ?? 3, s.dmg, 1);
        if (t) { t.vx = Math.cos(a) * (s.speed ?? 70); t.vy = Math.sin(a) * (s.speed ?? 70); t.pull = s.pull ?? 140; t.flags = (has(s, 'seek') ? 1 : 0) | (has(s, 'merge') ? 2 : 0); t.color = col; t.a = i; }
      }
      break;
    }
    case 'magnet': {
      lockSkill(w, 'hack', 0.4);
      const m = w.area('magnet', p.x, p.y, s.radius ?? 120, 0.65, s.dmg, 1);
      if (m) { m.pull = s.pull ?? 320; m.flags = has(s, 'implode') ? 1 : 0; m.color = col; m.a = s.stun ?? 0.6; m.b = s.statusT ?? 0; m.owner = s.status === 'shock' ? 1 : 0; }
      break;
    }
    case 'maelstrom': {
      lockSkill(w, 'atk5', 0.5);
      const t = w.area('tornado', p.x + Math.cos(f) * 30, p.y + Math.sin(f) * 30, s.radius ?? 70, s.dur ?? 6, s.dmg, 1);
      if (t) { t.pull = s.pull ?? 260; t.flags = 1 | 8 | (has(s, 'shock') ? 16 : 0); t.color = col; }
      break;
    }
    // ---- Donnerkeil
    case 'skyStrike': {
      lockSkill(w, 'launch', 0.42);
      const targets: Enemy[] = [];
      w.near(p.x, p.y, (s.range ?? 40) + 6, (e) => {
        if (!w.targetable(e) || Math.abs(angDiff(f, Math.atan2(e.y - p.y, e.x - p.x))) > 1.2) return;
        w.hitEnemy(e, { kind: 'skill', mult: s.dmg * 0.4, dir: f, x: p.x, y: p.y, launch: 260, stagger: 1, unblockable: true, move: 'launch', style: 12 });
        targets.push(e);
      });
      targets.sort((a, b) => dist2(a.x, a.y, p.x, p.y) - dist2(b.x, b.y, p.x, p.y));
      for (let i = 0; i < Math.max(1, s.count ?? 1); i++) {
        const e = targets[i % Math.max(1, targets.length)];
        const bx = e ? e.x : p.x + Math.cos(f) * 30, by = e ? e.y : p.y + Math.sin(f) * 30;
        const b = w.area('bolt', bx, by, s.radius ?? 26, 0.5, s.dmg, 1);
        if (b) { b.a = 0.22 + i * 0.09; b.color = col; b.flags = has(s, 'chain') ? 2 : 0; b.owner = e ? e.idx : -1; }
      }
      break;
    }
    case 'lightningArea': {
      lockSkill(w, 'hack', 0.25);
      const [tx, ty] = clampAim(s.range ?? 150);
      for (let i = 0; i < (s.count ?? 1); i++) {
        const b = w.area('bolt', tx + (i ? 18 : 0), ty, s.radius ?? 50, (s.dur ?? 0.55) + 0.3 + i * 0.3, s.dmg, 1);
        if (b) { b.a = (s.dur ?? 0.55) + i * 0.3; b.color = col; b.flags = has(s, 'field') ? 1 : 0; b.owner = -1; }
        const t = w.area('telegraph', tx, ty, s.radius ?? 50, (s.dur ?? 0.55) + i * 0.3, 0, 1); if (t) t.color = col;
      }
      break;
    }
    case 'skyfall': {
      lockSkill(w, 'victory', 0.5);
      const st = w.area('storm', p.x, p.y, 230, s.dur ?? 3, s.dmg, 1);
      if (st) { st.a = (s.dur ?? 3) / (s.count ?? 18); st.flags = 4 | (has(s, 'stun') ? 8 : 0); st.color = col; st.pull = s.radius ?? 30; }
      break;
    }
    // ---- Plasmasichel
    case 'plasmaRing': {
      for (let i = 0; i < (s.count ?? 1); i++) {
        const r = w.area('plasmaRing', p.x, p.y, (s.radius ?? 34) + i * 18, s.dur ?? 5, s.dmg, 1);
        if (r) { r.a = i ? -1 : 1; r.flags = has(s, 'burst') ? 1 : 0; r.color = col; }
      }
      break;
    }
    case 'chainJump': {
      lockSkill(w, 'atk4', 0.12 + (s.count ?? 5) * 0.075);
      const a = w.area('field', p.x, p.y, s.range ?? 110, 0.075 * (s.count ?? 5) + 0.05, s.dmg, 1);
      if (a) { a.flags = 32 | (has(s, 'ghosts') ? 64 : 0); a.a = s.count ?? 5; a.b = 0; a.color = col; }
      p.iframes = Math.max(p.iframes, w.real + 0.1 + (s.count ?? 5) * 0.075);
      break;
    }
    case 'supernova': {
      lockSkill(w, 'slam', 0.5);
      pulse(w, p.x, p.y, s.radius ?? 140, s.dmg, 1, s.status ?? 'slow', s.statusT ?? 3, col);
      if (has(s, 'echo')) { const a = w.area('blast', p.x, p.y, (s.radius ?? 140) * 0.8, 0.9, s.dmg * 0.6, 1); if (a) { a.a = 0.6; a.color = col; a.flags = 4; } }
      break;
    }
    // ---- Gewitterkrone
    case 'stormField': {
      const st = w.area('storm', p.x, p.y, s.radius ?? 72, s.dur ?? 6, s.dmg, 1);
      if (st) { st.a = 0.35; st.flags = (has(s, 'follow') ? 1 : 0) | (has(s, 'spread') ? 2 : 0); st.color = col; st.pull = 22; }
      break;
    }
    case 'chainLightning': {
      lockSkill(w, 'hack', 0.22);
      const first = tgt >= 0 ? w.enemies[tgt] : w.nearest(p.x, p.y, s.range ?? 130, (e) => w.targetable(e));
      if (first) {
        w.fx.emit('chain', p.x, p.y, 0, 0, 'skill', col, 12, first.x, first.y);
        w.hitEnemy(first, { kind: 'skill', mult: s.dmg, dir: f, x: p.x, y: p.y, status: s.status, statusT: s.statusT, stagger: 0.3, unblockable: true, move: def.id, style: 12 });
        if (has(s, 'overload')) applyStatus(w, first, 'overload', 3, 1);
        chainFrom(w, first, (s.count ?? 6) - 1, 80, s.dmg * 0.85, s.status, s.statusT ?? 2, col, has(s, 'overload'));
      }
      break;
    }
    case 'stormThrone': {
      const st = w.area('storm', p.x, p.y, s.radius ?? 160, s.dur ?? 6, s.dmg, 1);
      if (st) { st.a = 0.25; st.flags = 1 | 16; st.b = s.count ?? 3; st.color = col; st.pull = 20; }
      break;
    }
    // ---- Chronoklinge
    case 'timeCut': {
      lockSkill(w, 'victory', 0.35);
      const reps = has(s, 'twice') ? 2 : 1;
      for (let i = 0; i < reps; i++) {
        const t = w.area('timeCut', p.x, p.y, s.range ?? 220, (s.dur ?? 0.6) + 0.15 + i * 0.45, s.dmg, 1);
        if (t) { t.a = (s.dur ?? 0.6) + i * 0.45; t.b = s.stun ?? 0; t.color = col; }
      }
      w.slow = 0.25; w.slowT = (s.dur ?? 0.6) * 0.8;
      hitAll(w, p.x, p.y, s.range ?? 220, (e) => applyStatus(w, e, 'marked', (s.dur ?? 0.6) + 0.5));
      break;
    }
    case 'mirrorArmy': {
      for (let i = 0; i < (s.count ?? 3); i++) {
        const a = (i / (s.count ?? 3)) * TAU;
        w.ghost(p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24, a, s.dur ?? 6, 3, true, s.dmg * (has(s, 'mimic') ? 1.6 : 1));
      }
      break;
    }
    case 'standstill': {
      lockSkill(w, 'victory', 0.4);
      w.freezeT = s.dur ?? 4;
      for (const e of w.enemies) if (e.alive) e.frozenDmg = 0;
      const t = w.area('timeCut', p.x, p.y, 400, (s.dur ?? 4) + 0.1, s.dmg, 1);
      if (t) { t.a = s.dur ?? 4; t.flags = 1 | (has(s, 'double') ? 2 : 0); t.color = col; }
      break;
    }
    // ---- Nullpunkt
    case 'reboot': {
      lockSkill(w, 'slam', 0.4);
      hitAll(w, p.x, p.y, s.radius ?? 110, (e) => {
        w.hitEnemy(e, { kind: 'skill', mult: s.dmg, dir: Math.atan2(e.y - p.y, e.x - p.x), x: p.x, y: p.y, knock: 110, stagger: 0.5, unblockable: true, move: def.id, style: 10 });
        applyStatus(w, e, 'reset', s.statusT ?? 30);
        applyStatus(w, e, 'stun', s.stun ?? 2);
        if (has(s, 'hack') && !e.elite && !e.boss && e.alive) applyStatus(w, e, 'hacked', 8);
      });
      w.fx.emit('reboot', p.x, p.y, 0, s.radius ?? 110, '', col);
      break;
    }
    case 'singularity': {
      lockSkill(w, 'hack', 0.3);
      const [tx, ty] = clampAim(s.range ?? 120);
      const a = w.area('singularity', tx, ty, s.radius ?? 70, s.dur ?? 3, s.dmg, 1);
      if (a) { a.pull = s.pull ?? 380; a.flags = has(s, 'nova') ? 1 : 0; a.color = col; }
      break;
    }
    case 'totalReboot': {
      lockSkill(w, 'victory', 0.6);
      w.slow = 0.2; w.slowT = 0.5;
      hitAll(w, p.x, p.y, 300, (e) => {
        w.hitEnemy(e, { kind: 'skill', mult: s.dmg, dir: Math.atan2(e.y - p.y, e.x - p.x), x: p.x, y: p.y, knock: 60, stagger: 1, unblockable: true, move: def.id, style: 6 });
        applyStatus(w, e, 'reset', s.statusT ?? 60);
        applyStatus(w, e, 'stun', s.stun ?? 3);
        if (has(s, 'hack') && !e.boss && e.alive) applyStatus(w, e, 'hacked', 10);
      });
      w.fx.emit('reboot', p.x, p.y, 1, 300, 'total', col);
      break;
    }
  }
}

function pulse(w: World, x: number, y: number, r: number, mult: number, stun: number, status: SkillParams['status'], statusT: number, col: number): void {
  w.fx.emit('explode', x, y, 0, r, 'pulse', col);
  w.addShake(5);
  hitAll(w, x, y, r, (e) => {
    w.hitEnemy(e, { kind: 'skill', mult, dir: Math.atan2(e.y - y, e.x - x), x, y, knock: 160, stagger: 0.7, unblockable: true, status, statusT, move: 'pulse', style: 8 });
    if (stun) applyStatus(w, e, 'stun', stun);
  });
}

/** Kettenblitz von Gegner zu Gegner */
export function chainFrom(w: World, from: Enemy, n: number, range: number, mult: number, status: SkillParams['status'] | undefined, statusT: number, col: number, overload = false): void {
  let cur = from;
  const seen = new Set<number>([from.idx]);
  for (let i = 0; i < n; i++) {
    let best: Enemy | null = null, bd = range * range;
    // markierte Ziele (Daten-Spike) zuerst
    w.near(cur.x, cur.y, range, (e) => {
      if (seen.has(e.idx) || !w.targetable(e)) return;
      const d = dist2(cur.x, cur.y, e.x, e.y) * (e.marked > 0 ? 0.3 : 1);
      if (d < bd) { bd = d; best = e; }
    });
    if (!best) break;
    const b = best as Enemy;
    seen.add(b.idx);
    w.fx.emit('chain', cur.x, cur.y, 0, 0, 'chain', col, 10, b.x, b.y);
    w.hitEnemy(b, { kind: 'skill', mult: mult * Math.pow(0.92, i), dir: Math.atan2(b.y - cur.y, b.x - cur.x), x: cur.x, y: cur.y, status, statusT, stagger: 0.25, unblockable: true, move: 'chain', style: 3 });
    if (overload) applyStatus(w, b, 'overload', 3, 1);
    cur = b;
  }
}

// ======================================================================== Geschosse
export function updateProjs(w: World, edt: number, pdt: number): void {
  const p = w.player, out = [0, 0];
  for (const q of w.projs) {
    if (!q.alive) continue;
    const dt = q.team === 1 ? pdt : edt;
    q.t += dt;
    if (q.kind === 'grenade') {
      // fliegt zum Ziel und zündet dort
      const d = Math.hypot(q.tx - q.x, q.ty - q.y);
      const s = Math.min(d, 260 * dt);
      if (d > 2) { q.x += ((q.tx - q.x) / d) * s; q.y += ((q.ty - q.y) / d) * s; }
      q.z = 6 + Math.sin(Math.min(1, q.t / Math.max(0.1, q.life)) * Math.PI) * 30;
      if (d <= 3 || q.t >= q.life) { q.alive = false; detonate(w, q.data, q.tx, q.ty); }
      continue;
    }
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.t >= q.life) { q.alive = false; if (q.kind === 'wave' && q.data === 1) splitWave(w, q.x, q.y, Math.atan2(q.vy, q.vx), q.dmg, q.color); continue; }
    if (q.kind !== 'wave' && w.level.collide(q.x, q.y, 1, out)) { q.alive = false; w.fx.emit('spark', q.x, q.y, 0, 0, 'wall', q.color); continue; }
    if (q.team === 0) {
      // Schild-Blase schluckt Geschosse
      let eaten = false;
      for (const a of w.areas) if (a.alive && a.kind === 'shieldBubble' && dist2(a.x, a.y, q.x, q.y) < a.r * a.r) { eaten = true; break; }
      if (eaten) { q.alive = false; w.fx.emit('spark', q.x, q.y, 0, 0, 'shield', 0x3fa8ff); continue; }
      for (const g of w.ghosts) if (g.alive && !g.clone && dist2(g.x, g.y, q.x, q.y) < 64) { g.life = Math.min(g.life, 0.05); q.alive = false; break; }
      if (!q.alive) continue;
      if (dist2(p.x, p.y, q.x, q.y) < (p.r + q.r) ** 2 && p.z < 20) {
        if (w.hitPlayer(q.dmg, q.x - q.vx * 0.05, q.y - q.vy * 0.05, q.owner, 'shot') || w.real >= p.iframes) q.alive = false;
        continue;
      }
      // gehackte Verbündete treffen
      w.near(q.x, q.y, q.r, (e) => { if (e.hacked > 0) { e.hp -= q.dmg; e.flash = 0.1; if (e.hp <= 0) w.killEnemy(e, 0); q.alive = false; return true; } });
    } else {
      w.near(q.x, q.y, q.r, (e) => {
        if (!w.targetable(e)) return;
        const bit = 1 << (e.idx % 30);
        if (q.hitMask & bit) return;
        q.hitMask |= bit;
        if (q.kind === 'spike') {
          applyStatus(w, e, 'marked', 8);
          w.hitEnemy(e, { kind: 'gadget', mult: q.dmg, dir: Math.atan2(q.vy, q.vx), x: q.x, y: q.y, stagger: 0.2, move: 'spike', style: 5 });
          if (q.data > 0) chainFrom(w, e, q.data, 90, 0.8, 'shock', 1.5, 0xffd23f);
          q.alive = false;
          return true;
        }
        w.hitEnemy(e, { kind: 'skill', mult: q.dmg, dir: Math.atan2(q.vy, q.vx), x: q.x - q.vx * 0.05, y: q.y - q.vy * 0.05, knock: 70, stagger: 0.3, unblockable: q.kind === 'wave', color: q.color, move: 'wave', style: 6 });
        if (--q.pierce < 0) { q.alive = false; return true; }
      });
    }
  }
}
function splitWave(w: World, x: number, y: number, a: number, dmg: number, col: number): void {
  for (const o of [-0.8, 0.8]) {
    const q = w.proj('wave', x, y, Math.cos(a + o) * 240, Math.sin(a + o) * 240, dmg * 0.6, 1, 0.4, 12, col);
    if (q) q.pierce = 99;
  }
}
function detonate(w: World, kind: number, x: number, y: number): void {
  // kind: 1 = EMP
  if (kind === 1) {
    const p = w.player;
    const g = p.gadgets.find((x) => x.def.id === 'emp');
    const lvl = g ? g.level - 1 : 0, r = g ? g.def.radius[lvl] : 60, t = g ? g.def.dur[lvl] : 3;
    w.fx.emit('emp', x, y, 0, r, '', 0x7fd8ff);
    w.near(x, y, r, (e) => {
      e.a = t; // Schild aus
      if (e.state === 'copying') { e.state = 'idle'; e.copyProg = 0; w.copiesStopped++; w.fx.emit('copyStop', e.x, e.y, 0, 0, e.def.id); }
      e.copyT = Math.max(e.copyT, e.def.copy * 0.8);
      applyStatus(w, e, 'stun', e.def.ai === 'turret' || e.def.ai === 'camera' ? t * 2 : t * 0.6);
      w.hitEnemy(e, { kind: 'gadget', mult: g ? g.def.power[lvl] : 1, dir: 0, x, y, unblockable: true, move: 'emp', style: 6 });
    });
    for (const q of w.projs) if (q.alive && q.team === 0 && dist2(q.x, q.y, x, y) < r * r) q.alive = false;
  }
}

// ======================================================================== Flächen
export function updateAreas(w: World, dt: number): void {
  const p = w.player;
  for (const a of w.areas) {
    if (!a.alive) continue;
    a.t += dt;
    if (a.t >= a.life) { a.alive = false; endArea(w, a); continue; }
    switch (a.kind) {
      case 'tornado': tornado(w, a, dt); break;
      case 'magnet': case 'singularity': {
        w.near(a.x, a.y, a.r * (a.kind === 'magnet' ? 1 : 1.6), (e) => pull(e, a, dt));
        if (a.kind === 'singularity') tick(w, a, dt, 0.18, a.r);
        break;
      }
      case 'bolt': {
        if (!(a.flags & 128) && a.t >= a.a) {
          a.flags |= 128;
          const t = a.owner >= 0 ? w.enemies[a.owner] : null;
          const bx = t && t.alive ? t.x : a.x, by = t && t.alive ? t.y : a.y;
          a.x = bx; a.y = by;
          w.fx.emit('beam', bx, by - 220, Math.PI / 2, 220, 'bolt', a.color, 0, bx, by);
          w.fx.emit('explode', bx, by, 0, a.r, 'bolt', a.color);
          w.addShake(3);
          const hit: Enemy[] = [];
          w.near(bx, by, a.r, (e) => { if (w.targetable(e)) { w.hitEnemy(e, { kind: 'skill', mult: a.dmg, dir: Math.atan2(e.y - by, e.x - bx), x: bx, y: by, knock: 80, stagger: 0.5, status: 'shock', statusT: 2, unblockable: true, move: 'bolt', style: 9 }); hit.push(e); } });
          if (a.flags & 2) for (const e of hit) chainFrom(w, e, 2, 70, a.dmg * 0.4, 'shock', 1.5, a.color);
          if (a.flags & 1) { const s = w.area('storm', bx, by, a.r, 3, a.dmg * 0.4, 1); if (s) { s.a = 0.4; s.color = a.color; s.pull = 18; } }
          a.life = a.t + 0.2;
        }
        break;
      }
      case 'storm': storm(w, a, dt); break;
      case 'plasmaRing': {
        a.x = p.x; a.y = p.y;
        a.tick -= dt;
        if (a.tick <= 0) {
          a.tick = 0.15;
          w.near(a.x, a.y, a.r + 8, (e) => {
            if (!w.targetable(e)) return;
            const d = Math.sqrt(dist2(a.x, a.y, e.x, e.y));
            if (Math.abs(d - a.r) < 10 + e.r) w.hitEnemy(e, { kind: 'skill', mult: a.dmg, dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: 40, stagger: 0.15, unblockable: true, move: 'ring', style: 2 });
          });
        }
        break;
      }
      case 'field': {
        if (a.flags & 32) chainJumpTick(w, a);
        break;
      }
      case 'trail': tick(w, a, dt, 0.25, a.r); break;
      case 'mine': {
        if (a.t < 0.5) break;
        let boom = false;
        w.near(a.x, a.y, a.r, (e) => { if (w.hostile(e) && e.z < 10) { boom = true; return true; } });
        if (boom) { a.alive = false; mineBoom(w, a); }
        break;
      }
      case 'shieldBubble': a.x = p.x; a.y = p.y; break;
      case 'smoke': if (dist2(a.x, a.y, p.x, p.y) < a.r * a.r) p.invisible = Math.max(p.invisible, 0.2); break;
      case 'blast': {
        if (!(a.flags & 128) && a.t >= a.a) {
          a.flags |= 128;
          w.fx.emit('explode', a.x, a.y, 0, a.r, 'blast', a.color || 0xff8a2a);
          w.addShake(3);
          if (a.team === 1) w.near(a.x, a.y, a.r, (e) => { if (w.targetable(e)) w.hitEnemy(e, { kind: 'skill', mult: a.dmg, dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: 140, stagger: 0.5, unblockable: true, move: 'blast', style: 6, status: a.flags & 4 ? 'stun' : undefined, statusT: 1 }); });
          else if (dist2(a.x, a.y, p.x, p.y) < (a.r + p.r) ** 2) w.hitPlayer(a.dmg, a.x, a.y, -1, 'blast');
          a.life = a.t + 0.1;
        }
        break;
      }
      case 'timeCut': {
        if (a.flags & 1) { // Stillstand: am Ende allen gesammelten Schaden freisetzen
          break;
        }
        if (!(a.flags & 128) && a.t >= a.a) {
          a.flags |= 128;
          w.fx.emit('reboot', a.x, a.y, 2, a.r, 'timecut', a.color);
          w.hitstop = Math.max(w.hitstop, 0.1);
          w.addShake(5);
          w.near(a.x, a.y, a.r, (e) => {
            if (!w.targetable(e)) return;
            w.fx.emit('cut', e.x, e.y, w.rng.range(0, TAU), 2);
            w.hitEnemy(e, { kind: 'skill', mult: a.dmg, dir: w.rng.range(0, TAU), x: e.x, y: e.y, stagger: 0.5, unblockable: true, move: 'timecut', style: 6 });
            if (a.b > 0) applyStatus(w, e, 'stun', a.b);
          });
        }
        break;
      }
      case 'ring': {
        // Schallwelle (Gegner): wächst, trifft Byte an der Kante
        a.r = 4 + a.a * a.t;
        const d = Math.sqrt(dist2(a.x, a.y, p.x, p.y));
        if (!(a.flags & 1) && Math.abs(d - a.r) < 7 && p.z < 12) { if (w.hitPlayer(a.dmg, a.x, a.y, a.owner, 'wave')) a.flags |= 1; else if (w.real < p.iframes) a.flags |= 1; }
        if (a.r >= a.b) a.alive = false;
        break;
      }
      default: break;
    }
  }
}

function endArea(w: World, a: Area): void {
  switch (a.kind) {
    case 'magnet': {
      w.fx.emit('explode', a.x, a.y, 0, a.flags & 1 ? 60 : 30, 'magnet', a.color);
      w.near(a.x, a.y, a.flags & 1 ? 60 : 40, (e) => {
        if (!w.targetable(e)) return;
        w.hitEnemy(e, { kind: 'skill', mult: a.dmg * (a.flags & 1 ? 2 : 1), dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: a.flags & 1 ? 160 : 20, stagger: 0.4, unblockable: true, move: 'magnet', style: 8 });
        if (a.a) applyStatus(w, e, 'stun', a.a);
        if (a.owner === 1) applyStatus(w, e, 'shock', a.b || 2);
      });
      w.addShake(3);
      break;
    }
    case 'singularity':
      if (a.flags & 1) { w.fx.emit('explode', a.x, a.y, 0, a.r * 1.3, 'nova', a.color); w.addShake(5); w.near(a.x, a.y, a.r * 1.3, (e) => { if (w.targetable(e)) w.hitEnemy(e, { kind: 'skill', mult: a.dmg * 5, dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: 220, stagger: 0.7, unblockable: true, move: 'nova', style: 10 }); }); }
      break;
    case 'plasmaRing':
      if (a.flags & 1) { w.fx.emit('explode', a.x, a.y, 0, a.r + 20, 'plasma', a.color); w.near(a.x, a.y, a.r + 20, (e) => { if (w.targetable(e)) w.hitEnemy(e, { kind: 'skill', mult: 2, dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: 180, stagger: 0.5, unblockable: true, move: 'plasma', style: 8 }); }); }
      break;
    case 'decoy':
      if (a.flags & 1) { w.fx.emit('explode', a.x, a.y, 0, 50, 'decoy', 0x3ff0ff); w.near(a.x, a.y, 50, (e) => { if (w.targetable(e)) w.hitEnemy(e, { kind: 'gadget', mult: a.dmg, dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: 150, stagger: 0.6, unblockable: true, move: 'decoy', style: 8 }); }); }
      break;
    case 'timeCut':
      if (a.flags & 1) {
        // Stillstand endet: gesammelter Schaden schlägt auf einmal ein
        w.fx.emit('reboot', a.x, a.y, 2, a.r, 'standstill', a.color);
        w.hitstop = 0.15; w.addShake(7);
        for (const e of w.enemies) if (e.alive && e.frozenDmg > 0) {
          const extra = e.frozenDmg * a.dmg * (a.flags & 2 ? 2 : 1);
          w.fx.emit('cut', e.x, e.y, w.rng.range(0, TAU), 3);
          w.hitEnemy(e, { kind: 'skill', mult: 1, base: extra, dir: 0, x: e.x, y: e.y, unblockable: true, stagger: 0.6, move: 'standstill', style: 4 });
        }
      }
      break;
    case 'tornado':
      if (a.flags & 16) { w.near(a.x, a.y, a.r * 1.4, (e) => { if (w.targetable(e)) applyStatus(w, e, 'shock', 3); }); }
      break;
    default: break;
  }
}

function pull(e: Enemy, a: Area, dt: number): void {
  if (!e.alive || e.hacked > 0 || e.def.mass >= 50 || e.boss) return;
  const dx = a.x - e.x, dy = a.y - e.y, d = Math.hypot(dx, dy) || 1;
  const f = (a.pull / Math.max(0.6, e.def.mass)) * dt * (d > 8 ? 1 : 0.2);
  e.x += (dx / d) * Math.min(f, d); e.y += (dy / d) * Math.min(f, d);
}
function tick(w: World, a: Area, dt: number, every: number, r: number): void {
  a.tick -= dt;
  if (a.tick > 0) return;
  a.tick = every;
  w.near(a.x, a.y, r, (e) => { if (w.targetable(e)) w.hitEnemy(e, { kind: 'dot', mult: a.dmg, dir: 0, x: a.x, y: a.y, unblockable: true, color: a.color }); });
}
function tornado(w: World, a: Area, dt: number): void {
  if (a.flags & 1) { // sucht Gegner
    const t = (a.flags & 8) && w.intent.point ? { x: w.intent.px, y: w.intent.py } : w.nearest(a.x, a.y, 160, (e) => w.targetable(e));
    if (t) { const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1; const sp = a.flags & 8 ? 90 : 75; a.vx += ((dx / d) * sp - a.vx) * dt * 3; a.vy += ((dy / d) * sp - a.vy) * dt * 3; }
  }
  a.x += a.vx * dt; a.y += a.vy * dt;
  w.near(a.x, a.y, a.r * 2.4, (e) => pull(e, a, dt));
  tick(w, a, dt, 0.2, a.r);
  // zwei Tornados verschmelzen (Evolution III)
  if (a.flags & 2) for (const o of w.areas) {
    if (o === a || !o.alive || o.kind !== 'tornado' || !(o.flags & 2)) continue;
    if (dist2(a.x, a.y, o.x, o.y) < (a.r + o.r) ** 2 * 0.5) {
      o.alive = false;
      a.r *= 1.6; a.dmg *= 2; a.pull *= 1.5; a.flags = (a.flags & ~2) | 16; a.life = Math.max(a.life, a.t + 2.5);
      w.fx.emit('explode', a.x, a.y, 0, a.r, 'merge', a.color); w.addShake(3);
    }
  }
}
function storm(w: World, a: Area, dt: number): void {
  const p = w.player;
  if (a.flags & 1) { a.x = p.x; a.y = p.y; }
  if (a.flags & 16) p.z = Math.max(p.z, 8); // Sturmthron: Byte schwebt
  a.tick -= dt;
  if (a.tick > 0) return;
  a.tick = a.a;
  const n = a.flags & 16 ? a.b : 1;
  for (let k = 0; k < n; k++) {
    const list: Enemy[] = [];
    w.near(a.x, a.y, a.r, (e) => { if (w.targetable(e)) list.push(e); });
    if (!list.length) return;
    const e = w.rng.pick(list);
    w.fx.emit('beam', e.x, e.y - 200, Math.PI / 2, 200, 'bolt', a.color, 0, e.x, e.y);
    w.fx.emit('explode', e.x, e.y, 0, a.pull || 22, 'bolt', a.color);
    w.near(e.x, e.y, a.pull || 22, (o) => { if (w.targetable(o)) w.hitEnemy(o, { kind: 'skill', mult: a.dmg, dir: 0, x: e.x, y: e.y, stagger: 0.35, unblockable: true, status: a.flags & 2 || a.flags & 8 ? (a.flags & 8 ? 'stun' : 'shock') : undefined, statusT: 1.5, move: 'storm', style: 3 }); });
  }
}
function chainJumpTick(w: World, a: Area): void {
  const p = w.player;
  const due = Math.floor(a.t / 0.075);
  while (a.b < Math.min(a.a, due)) {
    a.b++;
    const t = w.nearest(p.x, p.y, a.r, (e) => w.targetable(e) && e.lastSwing !== -1000 - a.owner);
    if (!t) { a.alive = false; return; }
    a.owner--;
    t.lastSwing = -1000 - a.owner;
    const ox = p.x, oy = p.y;
    const ang = Math.atan2(t.y - p.y, t.x - p.x);
    const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y)) + t.r + 6;
    moveBy(w, Math.cos(ang) * d, Math.sin(ang) * d);
    p.face = ang;
    w.fx.emit('chain', ox, oy, 0, 0, 'jump', a.color, 8, p.x, p.y);
    w.hitEnemy(t, { kind: 'skill', mult: a.dmg, dir: ang, x: ox, y: oy, stagger: 0.4, knock: 40, unblockable: true, move: 'chainJump', style: 5 });
    w.fx.emit('cut', t.x, t.y, ang, 1);
    if (a.flags & 64) w.ghost(ox, oy, ang, 1.2, 1);
    w.hitstop = Math.max(w.hitstop, 0.03);
  }
}
function mineBoom(w: World, a: Area): void {
  w.fx.emit('explode', a.x, a.y, 0, a.r * 1.4, 'mine', 0x3ff0ff);
  w.addShake(3);
  w.near(a.x, a.y, a.r * 1.4, (e) => {
    if (!w.targetable(e)) return;
    w.hitEnemy(e, { kind: 'gadget', mult: a.dmg, dir: Math.atan2(e.y - a.y, e.x - a.x), x: a.x, y: a.y, knock: 120, stagger: 0.5, unblockable: true, move: 'mine', style: 6 });
    applyStatus(w, e, 'stun', a.b || 1);
  });
}

// ======================================================================== Trugbilder
export function updateGhosts(w: World, dt: number): void {
  for (const g of w.ghosts) {
    if (!g.alive) continue;
    g.t += dt;
    g.life -= dt;
    if (g.mode === 3 || g.clone) {
      g.hitCd -= dt;
      const e = w.nearest(g.x, g.y, g.clone ? 140 : 60, (x) => w.targetable(x));
      if (e) {
        const d = Math.sqrt(dist2(g.x, g.y, e.x, e.y));
        g.face = Math.atan2(e.y - g.y, e.x - g.x);
        if (d > e.r + 12) { const sp = 160 * dt; g.x += Math.cos(g.face) * sp; g.y += Math.sin(g.face) * sp; g.anim = 'run'; }
        else if (g.hitCd <= 0) {
          g.hitCd = g.clone ? 0.45 : 0.6;
          g.anim = g.anim === 'atk1' ? 'atk2' : 'atk1';
          w.fx.emit('slash', g.x, g.y, g.face, 30, g.anim, 0, 0, 0, 0, -1);
          w.hitEnemy(e, { kind: 'ghost', mult: g.dmg || 0.4, dir: g.face, x: g.x, y: g.y, knock: 40, stagger: 0.2, move: 'ghost', style: 2 });
        }
      }
    }
    if (g.life <= 0) {
      g.alive = false;
      if (g.mode === 1 || g.mode === 2) {
        w.fx.emit('ghostBoom', g.x, g.y, 0, g.mode === 1 ? 36 : 44, g.mode === 1 ? 'boom' : 'stun', 0x3ff0ff);
        w.near(g.x, g.y, g.mode === 1 ? 36 : 44, (e) => {
          if (!w.targetable(e)) return;
          if (g.mode === 1) w.hitEnemy(e, { kind: 'ghost', mult: 1.3, dir: Math.atan2(e.y - g.y, e.x - g.x), x: g.x, y: g.y, knock: 120, stagger: 0.4, unblockable: true, move: 'ghostBoom', style: 6 });
          else applyStatus(w, e, 'stun', 1.4);
        });
      }
    }
  }
}
// Hilfen für Tests
export const _test = { segDist2, EVO_DMG };
