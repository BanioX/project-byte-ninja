/**
 * Wächter: Phasen nach Lebensanteil, angekündigte Angriffe (Warnflächen), Lücken nach bestimmten Angriffen,
 * Schild über Relais, Phasenwechsel mit Ansage, Tod mit Zeitlupe. Rein (kein Phaser/DOM).
 *
 * Zustände: idle (bewegen, warten) → windup (Warnung) → active (mehrteilige Angriffe) → recover → idle;
 * exposed (verwundbar), phase (Wechsel, unverwundbar), dying.
 */
import type { World } from './world';
import type { Enemy } from './entities';
import type { BossAttack, BossDef } from './types';
import { TAU, dist2, segDist2, turnTo, clamp } from './math';
import { bossById, bossEnemyDef } from '../data/bosses';

interface BossState {
  relays: number[];
  expose: number;
  next: number;
  tick: number;
  shots: number;
  sx: number; sy: number;
  lanes: number[];
  /** Lücke nach zerstörten Relais */
  shieldOpen: number;
}
const states = new Map<Enemy, BossState>();
const tmp = [0, 0];
const BEAM_LEN = 460;

export function spawnBoss(w: World, id: string, x: number, y: number): Enemy | null {
  const def = bossById(id);
  if (!def) return null;
  const e = w.spawnEnemy(bossEnemyDef(def), x, y, { spawnT: 1.4 });
  if (!e) return null;
  e.boss = def; e.bossPhase = 0; e.alert = 2; e.armor = def.armor;
  e.atkCd = 2; e.state = 'idle'; e.st = 0;
  e.face = Math.atan2(w.player.y - y, w.player.x - x);
  states.set(e, { relays: [], expose: 0, next: 0, tick: 0, shots: 0, sx: 0, sy: 0, lanes: [], shieldOpen: 0 });
  w.fx.emit('boss', x, y, 0, 0, id);
  return e;
}
const stateOf = (e: Enemy): BossState => {
  let s = states.get(e);
  if (!s) { s = { relays: [], expose: 0, next: 0, tick: 0, shots: 0, sx: 0, sy: 0, lanes: [], shieldOpen: 0 }; states.set(e, s); }
  return s;
};

export function updateBoss(w: World, e: Enemy, dt: number): void {
  const def = e.boss!;
  const s = stateOf(e);
  const p = w.player;
  pendingBlasts(w, e);
  // ---- Tod
  if (e.state === 'dying') {
    if (e.st > 1.5) die(w, e, def);
    return;
  }
  const phases = def.phases;
  const frac = e.hp / e.maxHp;
  if (e.hp <= 1 && e.bossPhase >= phases.length - 1) { startDying(w, e); return; }
  // ---- Phasenwechsel
  const nxt = phases[e.bossPhase + 1];
  if (nxt && frac < nxt.below && e.state !== 'phase') {
    e.bossPhase++;
    e.hp = Math.max(e.hp, Math.round(e.maxHp * nxt.below) - 1);
    clearTelegraphs(w, e);
    e.state = 'phase'; e.st = 0; e.armor = 0.97; s.expose = 0;
    w.fx.emit('phase', e.x, e.y, 0, e.bossPhase, def.id);
    w.fx.emit('text', e.x, e.y, 0, e.bossPhase, 'bossPhase');
    w.fx.emit('quake', e.x, e.y, 0, 70);
    w.addShake(6);
    // Byte zurückstoßen
    const d = Math.max(1, Math.sqrt(dist2(e.x, e.y, p.x, p.y)));
    if (d < 90) { p.vx += ((p.x - e.x) / d) * 260; p.vy += ((p.y - e.y) / d) * 260; }
    return;
  }
  if (e.state === 'phase') { if (e.st > 1.6) { e.state = 'idle'; e.st = 0; e.armor = def.armor; e.atkCd = 0.6; } return; }
  const ph = phases[e.bossPhase];
  // ---- Schild über Relais
  if (s.relays.length) {
    s.relays = s.relays.filter((i) => w.enemies[i].alive && w.enemies[i].def.id === 'relay');
    if (!s.relays.length) { s.expose = Math.max(s.expose, s.shieldOpen || 3); e.state = 'exposed'; e.st = 0; clearTelegraphs(w, e); w.fx.emit('text', e.x, e.y, 0, 0, 'bossShieldDown'); w.fx.emit('emp', e.x, e.y, 0, 60); }
  }
  // ---- Lücke (verwundbar)
  if (s.expose > 0) {
    s.expose -= dt;
    e.armor = 0; e.flash = Math.max(e.flash, (Math.floor(w.time * 6) % 2) * 0.02);
    if (s.expose <= 0) e.armor = s.relays.length ? 0.95 : def.armor;
    if (e.state === 'exposed') { if (s.expose <= 0) { e.state = 'idle'; e.st = 0; } return; }
  } else e.armor = s.relays.length ? 0.95 : def.armor;
  if (e.stun > 0 && e.state === 'idle') return;
  switch (e.state) {
    case 'windup': {
      const a = ph.attacks[e.bossAtk];
      windup(w, e, a, s, dt);
      if (e.st >= a.windup) { e.state = 'active'; e.st = 0; e.a = 0; s.tick = 0; s.shots = 0; fire(w, e, a, s); }
      return;
    }
    case 'active': {
      const a = ph.attacks[e.bossAtk];
      if (active(w, e, a, s, dt)) {
        e.state = 'recover'; e.st = 0;
        if (a.expose && a.kind !== 'shieldUp') { s.expose = a.expose; e.state = 'exposed'; w.fx.emit('text', e.x, e.y, 0, 0, 'bossOpen'); }
      }
      return;
    }
    case 'recover': if (e.st > 0.35) { e.state = 'idle'; e.st = 0; } return;
  }
  // ---- Bewegen und nächsten Angriff wählen
  e.face = turnTo(e.face, Math.atan2(p.y - e.y, p.x - e.x), dt * 3);
  if (ph.speed > 0) {
    const d = Math.sqrt(dist2(e.x, e.y, p.x, p.y));
    const want = def.range;
    const dir = d > want + 20 ? 1 : d < want - 20 ? -1 : 0;
    const ang = Math.atan2(p.y - e.y, p.x - e.x) + (dir === 0 ? Math.PI / 2 * Math.sign(Math.sin(w.time * 0.7 + e.idx)) : 0);
    const sp = ph.speed * (dir === 0 ? 0.6 : dir) * (e.slow > 0 ? 0.6 : 1);
    move(w, e, Math.cos(ang) * sp * dt, Math.sin(ang) * sp * dt);
  }
  e.atkCd -= dt * w.diff.aggression;
  if (e.atkCd <= 0 && e.spawnT <= 0) {
    // reihum mit etwas Zufall, nie zweimal derselbe direkt hintereinander
    let i = s.next % ph.attacks.length;
    if (ph.attacks.length > 2 && w.rng.chance(0.3)) i = (i + 1) % ph.attacks.length;
    if (i === e.bossAtk && ph.attacks.length > 1 && e.st > 0) i = (i + 1) % ph.attacks.length;
    s.next = i + 1;
    e.bossAtk = i;
    e.state = 'windup'; e.st = 0;
    e.atkCd = ph.pause * w.rng.range(0.85, 1.2);
    startAttack(w, e, ph.attacks[i], s);
  }
}

function move(w: World, e: Enemy, dx: number, dy: number): void {
  const blocked = w.level.collide(e.x + dx, e.y + dy, e.r, tmp, false, false);
  e.x = tmp[0]; e.y = tmp[1];
  void blocked;
}

function tele(w: World, e: Enemy, x: number, y: number, r: number, life: number, shape = 0, a = 0, len = 0, blast = 0, dmg = 0): void {
  const t = w.area('telegraph', x, y, r, life, dmg, 0);
  if (!t) return;
  t.owner = e.idx; t.shape = shape; t.a = a; t.b = len; t.flags = blast;
}
function clearTelegraphs(w: World, e: Enemy): void { for (const a of w.areas) if (a.alive && a.kind === 'telegraph' && a.owner === e.idx) a.alive = false; }

/** Verzögerte Explosionen (Minen, Regen, Klaue, Teleport-Schlag): Warnfläche mit flags=1 explodiert am Ende */
function pendingBlasts(w: World, e: Enemy): void {
  const p = w.player;
  for (const a of w.areas) {
    if (!a.alive || a.kind !== 'telegraph' || a.owner !== e.idx || !(a.flags & 1)) continue;
    const left = a.life - a.t;
    if (left < 0.2 && dist2(a.x, a.y, p.x, p.y) < (a.r + p.r + 4) ** 2) w.warn(e, left);
    if (left <= 1 / 60 + 1e-6) {
      a.flags = 0; a.alive = false;
      w.fx.emit('explode', a.x, a.y, 0, a.r, 'boss', 0xff2f6e);
      w.addShake(a.r > 28 ? 4 : 2);
      if (dist2(a.x, a.y, p.x, p.y) < (a.r + p.r) ** 2 && p.z < 18) w.hitPlayer(a.dmg, a.x, a.y, e.idx, 'blast');
    }
  }
}

// ---------------------------------------------------------------- Angriffe
function startAttack(w: World, e: Enemy, a: BossAttack, s: BossState): void {
  const p = w.player;
  const toP = Math.atan2(p.y - e.y, p.x - e.x);
  e.face = toP;
  e.tx = p.x; e.ty = p.y;
  w.fx.emit('telegraph', e.x, e.y, toP, a.windup, a.kind, 0, 0, 0, 0, e.idx);
  switch (a.kind) {
    case 'grab': case 'slam':
      tele(w, e, p.x, p.y, a.r ?? 30, a.windup, 0, 0, 0, a.kind === 'grab' ? 1 : 0, a.dmg);
      break;
    case 'mines':
      for (let i = 0; i < (a.n ?? 5); i++) {
        const ang = w.rng.range(0, TAU), d = i === 0 ? 0 : w.rng.range(20, 80);
        tele(w, e, p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d, a.r ?? 24, a.windup + i * 0.18, 0, 0, 0, 1, a.dmg);
      }
      break;
    case 'rain':
      for (let i = 0; i < (a.n ?? 10); i++) {
        const ang = w.rng.range(0, TAU), d = i < 2 ? w.rng.range(0, 20) : w.rng.range(30, 170);
        tele(w, e, p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d, a.r ?? 22, a.windup + w.rng.range(0, 1.4), 0, 0, 0, 1, a.dmg);
      }
      break;
    case 'cars': {
      // Fahrspuren quer durch die Arena, eine davon durch Byte
      s.lanes = [];
      const horiz = w.rng.chance(0.5);
      for (let i = 0; i < (a.n ?? 3); i++) {
        const off = (i - ((a.n ?? 3) - 1) / 2) * 56 + w.rng.range(-8, 8);
        const dirA = horiz ? (i % 2 ? Math.PI : 0) : (i % 2 ? -Math.PI / 2 : Math.PI / 2);
        const cx = horiz ? p.x : p.x + off, cy = horiz ? p.y + off : p.y;
        const sx = cx - Math.cos(dirA) * 320, sy = cy - Math.sin(dirA) * 320;
        s.lanes.push(sx, sy, dirA);
        tele(w, e, sx, sy, 12, a.windup, 1, dirA, 640);
      }
      break;
    }
    case 'charge':
      tele(w, e, e.x, e.y, e.r, a.windup, 1, toP, 300);
      break;
    case 'beam':
      tele(w, e, e.x, e.y, a.r ?? 10, a.windup, 1, toP, BEAM_LEN);
      break;
    case 'sweep':
      tele(w, e, e.x, e.y, e.r + 120, a.windup, 0);
      break;
    case 'laserGrid': {
      s.lanes = [];
      const horiz = w.rng.chance(0.5);
      const n = a.n ?? 3;
      const gap = w.rng.int(0, n); // eine Lücke direkt bei Byte oder daneben
      for (let i = 0; i <= n; i++) {
        if (i === gap) continue;
        const off = (i - n / 2) * 40;
        const dirA = horiz ? 0 : Math.PI / 2;
        const sx = horiz ? p.x - 260 : p.x + off, sy = horiz ? p.y + off : p.y - 260;
        s.lanes.push(sx, sy, dirA);
        tele(w, e, sx, sy, 8, a.windup, 1, dirA, 520);
      }
      break;
    }
    case 'nova': case 'ring': case 'spiral': case 'aimed': case 'summon': case 'copyBurst': case 'shieldUp':
      tele(w, e, e.x, e.y, e.r + 14, a.windup, 0);
      break;
    case 'teleport':
      e.phaseOut = a.windup;
      break;
    case 'mirrorDash':
      tele(w, e, e.x, e.y, 8, a.windup, 1, toP, 240);
      break;
  }
}

function windup(w: World, e: Enemy, a: BossAttack, _s: BossState, dt: number): void {
  const p = w.player;
  const left = a.windup - e.st;
  const lock = e.st > a.windup * 0.65;
  // Ziel nachführen (bis kurz vor dem Schlag)
  if (!lock && (a.kind === 'beam' || a.kind === 'charge' || a.kind === 'mirrorDash')) {
    e.face = turnTo(e.face, Math.atan2(p.y - e.y, p.x - e.x), dt * (a.kind === 'beam' ? 1.6 : 3.5));
    for (const t of w.areas) if (t.alive && t.kind === 'telegraph' && t.owner === e.idx && t.shape === 1) { t.a = e.face; t.x = e.x; t.y = e.y; }
  }
  if (!lock && (a.kind === 'grab' || a.kind === 'slam')) {
    e.tx += (p.x - e.tx) * Math.min(1, dt * 2.5); e.ty += (p.y - e.ty) * Math.min(1, dt * 2.5);
    for (const t of w.areas) if (t.alive && t.kind === 'telegraph' && t.owner === e.idx && t.shape === 0 && t.r === (a.r ?? 30)) { t.x = e.tx; t.y = e.ty; }
  }
  if (a.kind === 'slam' && def(e).range > 0 && e.st > a.windup * 0.5) {
    // Sprung: in der zweiten Hälfte zum Ziel
    const k = clamp((e.st - a.windup * 0.5) / (a.windup * 0.5), 0, 1);
    e.z = Math.sin(k * Math.PI) * 40;
    move(w, e, (e.tx - e.x) * Math.min(1, dt * 6), (e.ty - e.y) * Math.min(1, dt * 6));
  }
  if (left < 0.2) w.warn(e, left);
}
const def = (e: Enemy): BossDef => e.boss!;

function fire(w: World, e: Enemy, a: BossAttack, s: BossState): void {
  const p = w.player;
  switch (a.kind) {
    case 'slam': {
      e.z = 0;
      w.fx.emit('quake', e.tx, e.ty, 0, a.r ?? 50, 'boss');
      w.addShake(6);
      if (dist2(e.tx, e.ty, p.x, p.y) < ((a.r ?? 50) + p.r) ** 2 && p.z < 16) w.hitPlayer(a.dmg, e.tx, e.ty, e.idx, 'slam');
      break;
    }
    case 'aimed': {
      const n = a.n ?? 3;
      const base = Math.atan2(p.y - e.y, p.x - e.x);
      for (let k = 0; k < n; k++) {
        const ang = base + (k - (n - 1) / 2) * 0.16;
        const q = w.proj('bolt', e.x + Math.cos(ang) * e.r, e.y + Math.sin(ang) * e.r, Math.cos(ang) * (a.speed ?? 220), Math.sin(ang) * (a.speed ?? 220), a.dmg, 0, 3, 4, 0xff2f6e);
        if (q) { q.owner = e.idx; q.z = 10; }
      }
      w.fx.emit('shot', e.x, e.y, base, n, 'boss');
      break;
    }
    case 'ring': {
      for (let wave = 0; wave < 2; wave++) for (let k = 0; k < (a.n ?? 16); k++) {
        const ang = (k / (a.n ?? 16)) * TAU + wave * (Math.PI / (a.n ?? 16));
        const sp = (a.speed ?? 120) * (wave ? 0.75 : 1);
        const q = w.proj('orb', e.x, e.y, Math.cos(ang) * sp, Math.sin(ang) * sp, a.dmg, 0, 3.2, 4, 0xff7ad9);
        if (q) q.owner = e.idx;
      }
      w.fx.emit('shot', e.x, e.y, 0, a.n ?? 16, 'boss');
      break;
    }
    case 'nova': {
      const r = w.area('ring', e.x, e.y, 4, (a.r ?? 220) / (a.speed ?? 160), a.dmg, 0);
      if (r) { r.a = a.speed ?? 160; r.owner = e.idx; r.b = a.r ?? 220; }
      w.fx.emit('explode', e.x, e.y, 0, 70, 'nova', 0xff2f6e);
      w.addShake(5);
      break;
    }
    case 'summon': case 'copyBurst': {
      const n = a.n ?? 3;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * TAU + w.rng.range(-0.3, 0.3);
        const d = a.kind === 'copyBurst' ? w.rng.range(60, 140) : e.r + 30;
        const x = e.x + Math.cos(ang) * d, y = e.y + Math.sin(ang) * d;
        if (w.level.collide(x, y, 6, tmp)) continue;
        const m = w.spawnEnemy(a.summon ?? 'swarm', x, y, { spawnT: 0.8 });
        if (m) { m.alert = 2; if (a.kind === 'copyBurst') w.fx.emit('copyDone', x, y, 0, 0, m.def.id, 0, 0, e.x, e.y, m.idx); }
      }
      break;
    }
    case 'shieldUp': {
      s.relays = []; s.shieldOpen = a.expose ?? 3;
      const n = a.n ?? 3;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * TAU + w.rng.range(-0.4, 0.4);
        let x = e.x + Math.cos(ang) * 130, y = e.y + Math.sin(ang) * 130;
        w.level.collide(x, y, 10, tmp); x = tmp[0]; y = tmp[1];
        const m = w.spawnEnemy(a.summon ?? 'relay', x, y, { spawnT: 0.6 });
        if (m) s.relays.push(m.idx);
      }
      w.fx.emit('shield', e.x, e.y, 0, 50);
      w.fx.emit('text', e.x, e.y, 0, 0, 'bossShield');
      break;
    }
    case 'teleport': {
      // hinter Byte auftauchen, dann kurzer Schlag (angekündigt)
      const back = p.face + Math.PI + w.rng.range(-0.6, 0.6);
      let x = p.x + Math.cos(back) * 34, y = p.y + Math.sin(back) * 34;
      w.level.collide(x, y, e.r, tmp); x = tmp[0]; y = tmp[1];
      w.fx.emit('dash', e.x, e.y, Math.atan2(y - e.y, x - e.x), Math.sqrt(dist2(e.x, e.y, x, y)), 'enemy');
      e.x = x; e.y = y; e.phaseOut = 0;
      e.face = Math.atan2(p.y - y, p.x - x);
      tele(w, e, x, y, a.r ?? 32, 0.42, 0, 0, 0, 1, a.dmg);
      break;
    }
    case 'charge': case 'mirrorDash': case 'beam': case 'sweep': case 'spiral': case 'cars': case 'laserGrid': case 'grab': case 'mines': case 'rain':
      s.sx = e.x; s.sy = e.y;
      break;
  }
  if (a.kind === 'mirrorDash') e.a = a.n ?? 2;
}

/** Mehrteilige Angriffe; true = fertig */
function active(w: World, e: Enemy, a: BossAttack, s: BossState, dt: number): boolean {
  const p = w.player;
  s.tick -= dt;
  switch (a.kind) {
    case 'grab': case 'mines': case 'rain': {
      // fertig, wenn alle verzögerten Explosionen durch sind
      return !w.areas.some((t) => t.alive && t.kind === 'telegraph' && t.owner === e.idx && (t.flags & 1)) || e.st > 3;
    }
    case 'teleport': return e.st > 0.5;
    case 'charge': {
      const step = 430 * dt;
      const dx = Math.cos(e.face) * step, dy = Math.sin(e.face) * step;
      const blocked = w.level.collide(e.x + dx, e.y + dy, e.r, tmp, false, false);
      e.x = tmp[0]; e.y = tmp[1];
      if (s.shots === 0 && dist2(e.x, e.y, p.x, p.y) < (e.r + p.r + 4) ** 2 && w.hitPlayer(a.dmg, e.x, e.y, e.idx, 'charge')) s.shots = 1;
      if (blocked || dist2(e.x, e.y, s.sx, s.sy) > 320 * 320) {
        if (blocked) { w.fx.emit('quake', e.x, e.y, 0, 40, 'boss'); w.addShake(6); s.expose = (a.expose ?? 1.5) * 1.6; e.state = 'exposed'; }
        return true;
      }
      return false;
    }
    case 'mirrorDash': {
      // Folge von Schnitt-Dashes, jeder kurz angekündigt
      if (e.st < 0.32 && e.a < (a.n ?? 2)) {
        if (e.st < dt * 1.5) { e.face = Math.atan2(p.y - e.y, p.x - e.x); tele(w, e, e.x, e.y, 8, 0.3, 1, e.face, 240); }
        return false;
      }
      if (e.st < 0.32) e.st = 0.32;
      const step = 620 * dt;
      const x0 = e.x, y0 = e.y;
      const blocked = w.level.collide(e.x + Math.cos(e.face) * step, e.y + Math.sin(e.face) * step, e.r, tmp, false, false);
      e.x = tmp[0]; e.y = tmp[1];
      if (s.tick <= 0 && segDist2(p.x, p.y, x0, y0, e.x, e.y) < (p.r + 8) ** 2) { if (w.hitPlayer(a.dmg, x0, y0, e.idx, 'dash')) s.tick = 0.3; }
      s.shots += step;
      if (blocked || s.shots > 240) {
        w.fx.emit('slash', e.x, e.y, e.face, 30, 'enemy', 0xff2f6e, 0);
        e.a--; s.shots = 0; e.st = 0;
        return e.a <= 0;
      }
      return false;
    }
    case 'beam': {
      const x2 = e.x + Math.cos(e.face) * BEAM_LEN, y2 = e.y + Math.sin(e.face) * BEAM_LEN;
      if (s.tick <= 0) {
        s.tick = 0.07;
        w.fx.emit('beam', e.x, e.y, e.face, BEAM_LEN, 'boss', 0xff2f6e, 10, x2, y2);
        if (segDist2(p.x, p.y, e.x, e.y, x2, y2) < ((a.r ?? 10) + p.r) ** 2) w.hitPlayer(a.dmg, e.x, e.y, e.idx, 'laser');
      }
      return e.st > 0.7;
    }
    case 'sweep': {
      const total = (a.n ?? 1) * Math.PI, sp = a.speed ?? 1.4;
      e.face += sp * dt * (e.bossPhase % 2 ? -1 : 1);
      const x2 = e.x + Math.cos(e.face) * BEAM_LEN, y2 = e.y + Math.sin(e.face) * BEAM_LEN;
      if (s.tick <= 0) {
        s.tick = 0.05;
        w.fx.emit('beam', e.x, e.y, e.face, BEAM_LEN, 'boss', 0xff2f6e, 10, x2, y2);
        if (segDist2(p.x, p.y, e.x, e.y, x2, y2) < (10 + p.r) ** 2 && p.z < 14) w.hitPlayer(a.dmg, e.x, e.y, e.idx, 'laser');
      }
      return e.st * sp >= total;
    }
    case 'spiral': {
      const n = a.n ?? 24;
      while (s.tick <= 0 && s.shots < n) {
        s.tick += 1.6 / n;
        const ang = e.c + s.shots * 0.42;
        for (const off of [0, Math.PI]) {
          const q = w.proj('orb', e.x, e.y, Math.cos(ang + off) * (a.speed ?? 120), Math.sin(ang + off) * (a.speed ?? 120), a.dmg, 0, 3.4, 4, 0xff7ad9);
          if (q) q.owner = e.idx;
        }
        s.shots++;
      }
      if (s.shots >= n) { e.c += 0.9; return true; }
      return false;
    }
    case 'cars': case 'laserGrid': {
      if (e.st < dt * 1.5) {
        for (let i = 0; i < s.lanes.length; i += 3) {
          const sx = s.lanes[i], sy = s.lanes[i + 1], ang = s.lanes[i + 2];
          if (a.kind === 'cars') {
            const sp = a.speed ?? 400;
            const q = w.proj('wave', sx, sy, Math.cos(ang) * sp, Math.sin(ang) * sp, a.dmg, 0, 640 / sp, 12, 0xff2f6e);
            if (q) { q.owner = e.idx; q.z = 6; }
          } else {
            const x2 = sx + Math.cos(ang) * 520, y2 = sy + Math.sin(ang) * 520;
            w.fx.emit('beam', sx, sy, ang, 520, 'boss', 0xff2f6e, 6, x2, y2);
            if (segDist2(p.x, p.y, sx, sy, x2, y2) < (8 + p.r) ** 2 && p.z < 14) w.hitPlayer(a.dmg, sx, sy, e.idx, 'laser');
          }
        }
        if (a.kind === 'cars') w.fx.emit('shot', e.x, e.y, 0, 0, 'cars');
      }
      return e.st > (a.kind === 'cars' ? 1.2 : 0.3);
    }
    default: return true;
  }
}

function startDying(w: World, e: Enemy): void {
  e.state = 'dying'; e.st = 0; e.hp = 1; e.armor = 1;
  clearTelegraphs(w, e);
  for (const q of w.projs) if (q.alive && q.team === 0) q.alive = false;
  w.slow = 0.25; w.slowT = 1.2;
  w.fx.emit('boss', e.x, e.y, 0, 1, e.boss!.id);
  w.addShake(8);
}
function die(w: World, e: Enemy, def: BossDef): void {
  const p = w.player;
  e.alive = false;
  states.delete(e);
  w.kills++; p.kills++;
  p.style += 60; p.ult = Math.min(100, p.ult + 30);
  w.fx.emit('kill', e.x, e.y, 0, 2, e.def.id, 0, 0, 0, 0, e.idx);
  w.fx.emit('explode', e.x, e.y, 0, 90, 'nova', 0x3ff0ff);
  w.addShake(10);
  for (let i = 0; i < 6; i++) w.drop('frag', e.x, e.y, Math.ceil(def.frags / 12));
  for (let i = 0; i < 6; i++) w.drop('credits', e.x, e.y, Math.ceil(def.credits / 12));
  // ECHOs Echos fallen mit ihrem Wächter
  for (const o of w.enemies) if (o.alive && o !== e && o.hacked <= 0 && o.def.role !== 'special') w.killEnemy(o, 0, 1);
}

/** Für Tests und Anzeige: Wächter verwundbar? */
export const bossExposed = (e: Enemy): boolean => (states.get(e)?.expose ?? 0) > 0;
export const bossShielded = (e: Enemy): boolean => (states.get(e)?.relays.length ?? 0) > 0;
