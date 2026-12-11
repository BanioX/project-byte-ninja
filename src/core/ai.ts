/**
 * Verhalten der ECHO-Kopien: Bewegung (Flussfeld um Gebäude herum), angekündigte Angriffe, Kopier-Logik.
 * Jeder Angriff hat eine sichtbare Ausholphase (Warnanzeige) – darauf beruht das Perfekt-Ausweichen.
 */
import type { World } from './world';
import { GRAVITY } from './world';
import type { Enemy } from './entities';
import type { EnemyAttack } from './types';
import { TILE } from './level';
import { angDiff, dist2, segDist2, turnTo, TAU } from './math';
import { enemyById, COMBAT_ENEMIES } from '../data/enemies';
import { updateBoss } from './boss';

export const COPY_TIME = 1.3;

// ---------------------------------------------------------------- Flussfeld zum Ziel (Breitensuche auf Kacheln)
interface Flow { d: Int16Array; tile: number; t: number; }
const flows = new WeakMap<World, Flow>();
function flowOf(w: World): Flow {
  let f = flows.get(w);
  if (!f) { f = { d: new Int16Array(w.level.cols * w.level.rows), tile: -1, t: 0 }; flows.set(w, f); }
  const L = w.level, p = w.player;
  const tile = Math.floor(p.y / TILE) * L.cols + Math.floor(p.x / TILE);
  if (tile !== f.tile && w.time - f.t > 0.2) {
    f.tile = tile; f.t = w.time;
    const d = f.d; d.fill(32767);
    const q = new Int32Array(L.cols * L.rows);
    let h = 0, t = 0;
    if (tile >= 0 && tile < d.length) { d[tile] = 0; q[t++] = tile; }
    while (h < t) {
      const c = q[h++], cx = c % L.cols, cy = (c / L.cols) | 0, nd = d[c] + 1;
      if (nd > 120) continue;
      for (let k = 0; k < 4; k++) {
        const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= L.cols || ny >= L.rows) continue;
        const n = ny * L.cols + nx;
        if (d[n] <= nd || L.tiles[n] !== 0) continue;
        d[n] = nd; q[t++] = n;
      }
    }
  }
  return f;
}

/** Richtung zum Ziel: direkt, wenn nah und frei, sonst dem Flussfeld folgen */
function steer(w: World, e: Enemy, tx: number, ty: number, out: number[]): void {
  const d2 = dist2(e.x, e.y, tx, ty);
  const toPlayer = Math.abs(tx - w.player.x) < 1 && Math.abs(ty - w.player.y) < 1;
  if (e.def.fly || d2 < 56 * 56 || !toPlayer) { const d = Math.sqrt(d2) || 1; out[0] = (tx - e.x) / d; out[1] = (ty - e.y) / d; return; }
  const f = flowOf(w), L = w.level;
  const cx = Math.floor(e.x / TILE), cy = Math.floor(e.y / TILE);
  let best = f.d[cy * L.cols + cx] ?? 32767, bx = 0, by = 0;
  for (let k = 0; k < 8; k++) {
    const dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dy = [0, 0, 1, -1, 1, -1, 1, -1][k];
    const nx = cx + dx, ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= L.cols || ny >= L.rows) continue;
    if (k >= 4 && (L.tiles[cy * L.cols + nx] !== 0 || L.tiles[ny * L.cols + cx] !== 0)) continue;
    const v = f.d[ny * L.cols + nx];
    if (v < best) { best = v; bx = dx; by = dy; }
  }
  if (bx || by) { const tx2 = (cx + bx + 0.5) * TILE, ty2 = (cy + by + 0.5) * TILE; const d = Math.hypot(tx2 - e.x, ty2 - e.y) || 1; out[0] = (tx2 - e.x) / d; out[1] = (ty2 - e.y) / d; }
  else { const d = Math.sqrt(d2) || 1; out[0] = (tx - e.x) / d; out[1] = (ty - e.y) / d; }
}

const tmp = [0, 0];
function walk(w: World, e: Enemy, tx: number, ty: number, speedF: number, dt: number, keep = 0): void {
  const d = Math.hypot(tx - e.x, ty - e.y);
  if (d <= keep) return;
  steer(w, e, tx, ty, tmp);
  const sp = e.def.speed * e.speed * speedF * (e.slow > 0 ? 0.5 : 1) * relayBuff(w, e);
  e.x += tmp[0] * sp * dt; e.y += tmp[1] * sp * dt;
  e.face = turnTo(e.face, Math.atan2(tmp[1], tmp[0]), dt * 8);
}
function flee(w: World, e: Enemy, fx: number, fy: number, speedF: number, dt: number): void {
  const a = Math.atan2(e.y - fy, e.x - fx) + Math.sin(w.time * 1.3 + e.idx) * 0.6;
  const sp = e.def.speed * e.speed * speedF * (e.slow > 0 ? 0.5 : 1);
  e.x += Math.cos(a) * sp * dt; e.y += Math.sin(a) * sp * dt;
  e.face = turnTo(e.face, a, dt * 6);
}

/** Ziel des Gegners: Byte, ein Trugbild/Köder in der Nähe oder ein gehackter Verbündeter */
function pickTarget(w: World, e: Enemy, out: number[]): number {
  const p = w.player;
  let tx = p.x, ty = p.y, bd = dist2(e.x, e.y, p.x, p.y), who = -1;
  if (p.invisible > 0) { bd = 1e12; tx = e.tx || e.x; ty = e.ty || e.y; }
  for (const g of w.ghosts) {
    if (!g.alive) continue;
    const d = dist2(e.x, e.y, g.x, g.y) * 0.6;
    if (d < bd && d < 160 * 160) { bd = d; tx = g.x; ty = g.y; who = -2; }
  }
  for (const a of w.areas) {
    if (!a.alive || a.kind !== 'decoy') continue;
    const d = dist2(e.x, e.y, a.x, a.y) * 0.3;
    if (d < bd && d < 220 * 220) { bd = d; tx = a.x; ty = a.y; who = -3; }
  }
  if (e.target >= 0) {
    const o = w.enemies[e.target];
    if (o.alive && o.hacked > 0) { tx = o.x; ty = o.y; who = o.idx; } else e.target = -1;
  }
  out[0] = tx; out[1] = ty;
  return who;
}

function relayBuff(w: World, e: Enemy): number {
  if (e.def.ai === 'relay') return 1;
  let f = 1;
  for (const o of w.enemies) if (o.alive && o.def.ai === 'relay' && o.hacked <= 0 && o.reset <= 0 && dist2(o.x, o.y, e.x, e.y) < 130 * 130) { f = 1.3; break; }
  return f;
}
function nearJammer(w: World, e: Enemy): boolean {
  for (const a of w.areas) if (a.alive && a.kind === 'jammer' && dist2(a.x, a.y, e.x, e.y) < a.r * a.r) return true;
  return false;
}

// ---------------------------------------------------------------- Hauptschleife je Gegner
export function updateEnemy(w: World, e: Enemy, dt: number): void {
  e.st += dt;
  if (e.spawnT > 0) { e.spawnT -= dt; return; }
  // Physik: Rückstoß, Luft
  e.x += e.vx * dt; e.y += e.vy * dt;
  const fr = Math.exp(-dt * (e.z > 2 && !e.def.fly ? 2 : 9));
  e.vx *= fr; e.vy *= fr;
  if (!e.def.fly && (e.z > 0 || e.vz !== 0)) {
    e.vz -= GRAVITY * (e.juggle > 0 ? 0.42 : 1) * dt;
    e.z += e.vz * dt;
    if (e.juggle > 0) e.juggle -= dt;
    if (e.z <= 0) {
      e.z = 0;
      if (e.smashed) {
        e.smashed = false;
        w.fx.emit('slam', e.x, e.y, 0, 30);
        w.addShake(3);
        w.hitEnemy(e, { kind: 'skill', mult: 1.2, dir: 0, x: e.x, y: e.y, unblockable: true, move: 'smash', style: 12 });
        w.near(e.x, e.y, 34, (o) => { if (o !== e && w.targetable(o) && o.z < 4) w.hitEnemy(o, { kind: 'skill', mult: 0.6, dir: Math.atan2(o.y - e.y, o.x - e.x), x: e.x, y: e.y, knock: 120, stagger: 0.4, move: 'smash', style: 4 }); });
        e.vz = 90; e.z = 0.1;
      } else { e.vz = 0; if (e.state === 'air') { e.state = 'down'; e.st = 0; } }
    }
  } else if (e.def.fly) {
    const h = e.def.hover ?? 8;
    e.z += (h - e.z) * Math.min(1, dt * 4);
  }
  if (e.boss) { updateBoss(w, e, dt); return; }
  if (e.stagger > 0) { e.stagger -= dt; if (e.state === 'windup') e.state = 'recover'; return; }
  if (e.stun > 0 || e.state === 'air' || (e.z > 3 && !e.def.fly)) return;
  if (e.state === 'down') { if (e.st > 0.45) { e.state = 'idle'; e.st = 0; } return; }
  if (e.phaseOut > 0) e.phaseOut -= dt;

  if (e.hacked > 0) { allyAi(w, e, dt); return; }

  // Schleichen: ahnungslos → Patrouille
  if ((w.mode === 'stealth' || w.level.indoor) && e.alert < 2 && e.def.vision) { patrolAi(w, e, dt); return; }

  // Kopieren
  if (e.state === 'copying') {
    e.copyProg = e.st / COPY_TIME;
    if (e.st >= COPY_TIME) finishCopy(w, e);
    return;
  }
  if (e.def.copy > 0 && e.reset <= 0 && w.mode !== 'training' && (w.mode !== 'stealth' || w.alarm > 0)) {
    const rate = w.copyRate * relayBuff(w, e) * relayBuff(w, e) * (nearJammer(w, e) ? 0.2 : 1);
    e.copyT -= dt * rate;
    if (e.copyT <= 0 && (e.state === 'idle' || e.state === 'chase' || e.state === 'recover') && w.alive < w.maxEnemies) {
      e.state = 'copying'; e.st = 0; e.copyProg = 0;
      w.fx.emit('copyStart', e.x, e.y, 0, COPY_TIME, e.def.id, 0, e.z, 0, 0, e.idx);
      return;
    }
  }
  if (e.atkCd > 0) e.atkCd -= dt * w.diff.aggression;
  pickTarget(w, e, tmp);
  const tx = tmp[0], ty = tmp[1];
  e.tx = tx; e.ty = ty;
  switch (e.def.ai) {
    case 'swarm': case 'melee': case 'shield': case 'splitter': case 'phantom': case 'duelist': case 'mirror': case 'mech': case 'golem': case 'bomber':
      brawler(w, e, tx, ty, dt); break;
    case 'ranged': case 'hacker': case 'copier': case 'ghost': case 'sniper': case 'patrol': case 'dropper': case 'sonic':
      shooter(w, e, tx, ty, dt); break;
    case 'car': case 'charger': carAi(w, e, tx, ty, dt); break;
    case 'turret': turretAi(w, e, tx, ty, dt); break;
    case 'camera': e.face += Math.sin(w.time * 0.6 + e.idx) * dt * 0.8; break;
    case 'relay': break;
    case 'healer': healerAi(w, e, dt); break;
    case 'saboteur': case 'courier': flee(w, e, w.player.x, w.player.y, 1, dt); break;
    case 'dummy': if (w.time - e.hitT > 3) e.hp = e.maxHp; break;
    case 'hostage': hostageAi(w, e, dt); break;
    default: brawler(w, e, tx, ty, dt);
  }
}

// ---------------------------------------------------------------- Angriffe
function startAttack(w: World, e: Enemy, i: number, tx: number, ty: number): void {
  const a = e.def.attacks[i];
  e.state = 'windup'; e.st = 0; e.atk = i;
  e.face = Math.atan2(ty - e.y, tx - e.x);
  e.tx = tx; e.ty = ty;
  const tel = w.area('telegraph', e.x, e.y, a.r ?? a.range, a.windup, 0, 0);
  if (tel) {
    tel.owner = e.idx;
    if (a.kind === 'laser' || a.kind === 'charge' || a.kind === 'dashcut') { tel.shape = 1; tel.a = e.face; tel.b = a.range; }
    else if (a.kind === 'melee') { tel.shape = 2; tel.a = e.face; tel.r = a.range + 6; }
    else if (a.kind === 'bomb') { tel.x = tx; tel.y = ty; tel.r = a.r ?? 26; }
    else if (a.kind === 'shot' || a.kind === 'burst') { tel.shape = 3; tel.a = e.face; tel.r = 12; }
    else tel.r = a.r ?? 30;
  }
}

function canHitPlayerArc(w: World, e: Enemy, range: number, arc: number): boolean {
  const p = w.player;
  const d = Math.sqrt(dist2(e.x, e.y, p.x, p.y));
  if (d > range + e.r + p.r) return false;
  return Math.abs(angDiff(e.face, Math.atan2(p.y - e.y, p.x - e.x))) < arc;
}

/** Ausholen → Ausführen → Erholen (gemeinsam für alle Angriffe) */
function runAttack(w: World, e: Enemy, dt: number): boolean {
  if (e.state === 'recover') { if (e.st > 0.45) { e.state = 'chase'; e.st = 0; } return true; }
  if (e.state === 'active') { activeAttack(w, e, dt); return true; }
  if (e.state !== 'windup') return false;
  const a = e.def.attacks[e.atk];
  const p = w.player;
  // Ziel bis kurz vor dem Schlag nachführen
  if (e.st < a.windup * 0.7 && a.kind !== 'bomb') e.face = turnTo(e.face, Math.atan2(p.y - e.y, p.x - e.x), dt * (a.kind === 'laser' ? 1.5 : 4));
  for (const t of w.areas) if (t.alive && t.kind === 'telegraph' && t.owner === e.idx) { t.x = a.kind === 'bomb' ? t.x : e.x; t.y = a.kind === 'bomb' ? t.y : e.y; if (t.shape) t.a = e.face; }
  const left = a.windup - e.st;
  // Warnung für das Perfekt-Ausweichen
  if (left < 0.2 && (a.kind === 'melee' ? canHitPlayerArc(w, e, a.range + 8, 1.3) : a.kind === 'explode' || a.kind === 'slam' ? dist2(e.x, e.y, p.x, p.y) < ((a.r ?? 30) + 6) ** 2 : true)) w.warn(e, left);
  if (e.st >= a.windup) fire(w, e, a);
  return true;
}

function fire(w: World, e: Enemy, a: EnemyAttack): void {
  const p = w.player;
  e.atkCd = a.cd * w.rng.range(0.85, 1.2);
  e.state = 'recover'; e.st = 0;
  const dmg = a.dmg;
  switch (a.kind) {
    case 'melee': {
      w.fx.emit('slash', e.x, e.y, e.face, a.range, 'enemy', 0xff2f6e, e.z);
      if (hitGhostsArc(w, e, a.range)) break;
      if (canHitPlayerArc(w, e, a.range, 1.2) && Math.abs(p.z - e.z) < 24) w.hitPlayer(dmg, e.x, e.y, e.idx);
      hitHackedArc(w, e, a.range, dmg);
      break;
    }
    case 'shot': case 'burst': {
      const n = a.n ?? 1;
      for (let k = 0; k < n; k++) {
        const ang = e.face + (n > 1 ? (k - (n - 1) / 2) * 0.12 : 0);
        const q = w.proj('bolt', e.x + Math.cos(ang) * e.r, e.y + Math.sin(ang) * e.r, Math.cos(ang) * (a.speed ?? 160), Math.sin(ang) * (a.speed ?? 160), dmg, 0, (a.range / (a.speed ?? 160)) * 1.3, 3, 0xff2f6e);
        if (q) { q.owner = e.idx; q.z = e.z + 6; }
      }
      w.fx.emit('shot', e.x, e.y, e.face, n, e.def.id);
      break;
    }
    case 'laser': {
      const x2 = e.x + Math.cos(e.face) * a.range, y2 = e.y + Math.sin(e.face) * a.range;
      w.fx.emit('beam', e.x, e.y, e.face, a.range, 'laser', 0xff3355, e.z, x2, y2);
      if (segDist2(p.x, p.y, e.x, e.y, x2, y2) < 8 * 8 && w.level.los(e.x, e.y, p.x, p.y)) w.hitPlayer(dmg, e.x, e.y, e.idx, 'laser');
      break;
    }
    case 'charge': case 'dashcut': {
      e.state = 'active'; e.st = 0; e.c = 0;
      e.vx = 0; e.vy = 0;
      break;
    }
    case 'explode': {
      w.fx.emit('explode', e.x, e.y, 0, a.r ?? 30, e.def.id, 0xff8a2a);
      w.addShake(4);
      if (dist2(e.x, e.y, p.x, p.y) < ((a.r ?? 30) + p.r) ** 2) w.hitPlayer(dmg, e.x, e.y, e.idx, 'blast');
      w.near(e.x, e.y, a.r ?? 30, (o) => { if (o !== e && o.hacked > 0) o.hp -= dmg; });
      w.killEnemy(e, 0, 1);
      break;
    }
    case 'slam': {
      w.fx.emit('quake', e.x, e.y, 0, a.r ?? 40, e.def.id);
      w.addShake(4);
      if (dist2(e.x, e.y, p.x, p.y) < ((a.r ?? 40) + p.r) ** 2 && p.z < 16) w.hitPlayer(dmg, e.x, e.y, e.idx, 'slam');
      break;
    }
    case 'ring': {
      if (!a.n) { // Schallwelle als wachsender Ring
        const r = w.area('ring', e.x, e.y, 4, (a.r ?? 160) / (a.speed ?? 120), dmg, 0);
        if (r) { r.a = a.speed ?? 120; r.owner = e.idx; r.b = a.r ?? 160; }
      } else for (let k = 0; k < a.n; k++) {
        const ang = (k / a.n) * TAU + w.time;
        const q = w.proj('orb', e.x, e.y, Math.cos(ang) * (a.speed ?? 110), Math.sin(ang) * (a.speed ?? 110), dmg, 0, 2.4, 3, 0xff7ad9);
        if (q) q.owner = e.idx;
      }
      w.fx.emit('shot', e.x, e.y, 0, a.n ?? 0, e.def.id);
      break;
    }
    case 'bomb': {
      const t = w.areas.find((x) => x.alive && x.kind === 'telegraph' && x.owner === e.idx);
      const bx = t ? t.x : e.tx, by = t ? t.y : e.ty;
      w.fx.emit('explode', bx, by, 0, a.r ?? 26, 'bomb', 0xff8a2a);
      if (dist2(bx, by, p.x, p.y) < ((a.r ?? 26) + p.r) ** 2) w.hitPlayer(dmg, bx, by, e.idx, 'blast');
      break;
    }
  }
}

/** Laufende Angriffe (Rammen, Schnitt-Dash) */
function activeAttack(w: World, e: Enemy, dt: number): void {
  const a = e.def.attacks[e.atk];
  const sp = a.kind === 'charge' ? e.def.speed * 2.2 : 420;
  const step = sp * dt;
  e.x += Math.cos(e.face) * step; e.y += Math.sin(e.face) * step;
  e.c += step;
  const p = w.player;
  if (e.b !== w.frame && dist2(e.x, e.y, p.x, p.y) < (e.r + p.r + 3) ** 2 && e.a !== -7) {
    if (w.hitPlayer(a.dmg, e.x - Math.cos(e.face) * 10, e.y - Math.sin(e.face) * 10, e.idx, 'charge')) e.a = -7;
  }
  for (const g of w.ghosts) if (g.alive && dist2(e.x, e.y, g.x, g.y) < 14 * 14) g.life = Math.min(g.life, 0.05);
  const blocked = w.level.collide(e.x, e.y, e.r, tmp, false, !!e.def.fly);
  if (e.c >= a.range || blocked) {
    if (blocked && a.kind === 'charge') { e.stun = 0.9; w.fx.emit('quake', e.x, e.y, 0, 20); w.addShake(2); }
    e.a = 0; e.state = 'recover'; e.st = 0;
    if (a.kind === 'dashcut') w.fx.emit('slash', e.x, e.y, e.face, 30, 'enemy', 0xff2f6e);
  }
}

function hitGhostsArc(w: World, e: Enemy, range: number): boolean {
  for (const g of w.ghosts) {
    if (!g.alive || g.clone) continue;
    if (dist2(e.x, e.y, g.x, g.y) < (range + e.r + 6) ** 2) { g.life = Math.min(g.life, 0.08); return dist2(e.x, e.y, w.player.x, w.player.y) > dist2(e.x, e.y, g.x, g.y); }
  }
  return false;
}
function hitHackedArc(w: World, e: Enemy, range: number, dmg: number): void {
  w.near(e.x, e.y, range + 6, (o) => { if (o !== e && o.hacked > 0) { o.hp -= dmg; o.flash = 0.1; if (o.hp <= 0) w.killEnemy(o, 0); } });
}

// ---------------------------------------------------------------- Verhaltensmuster
function chooseAttack(w: World, e: Enemy, d: number): number {
  if (e.atkCd > 0 || !e.def.attacks.length) return -1;
  for (let i = 0; i < e.def.attacks.length; i++) {
    const a = e.def.attacks[i];
    const reach = a.kind === 'melee' ? a.range + e.r + 4 : a.kind === 'explode' ? a.range + e.r + 6 : a.kind === 'slam' ? (a.r ?? 30) * 0.8 : a.range;
    if (d <= reach && (a.kind === 'melee' || a.kind === 'explode' || a.kind === 'slam' || w.level.los(e.x, e.y, e.tx, e.ty))) {
      if (i < e.def.attacks.length - 1 && w.rng.chance(0.4)) continue;
      return i;
    }
  }
  return -1;
}

function brawler(w: World, e: Enemy, tx: number, ty: number, dt: number): void {
  if (runAttack(w, e, dt)) return;
  const d = Math.sqrt(dist2(e.x, e.y, tx, ty));
  e.state = 'chase';
  // Spiegel-Ninja und Duellant: weichen Hieben aus und kopieren Dashes
  if ((e.def.ai === 'mirror' || e.def.ai === 'duelist') && w.player.state === 'dash' && w.player.st < 0.02 && d < 140 && e.b <= 0) {
    e.face = Math.atan2(ty - e.y, tx - e.x) + (w.rng.chance(0.5) ? 1.2 : -1.2);
    e.x += Math.cos(e.face) * 30; e.y += Math.sin(e.face) * 30;
    w.fx.emit('dash', e.x, e.y, e.face, 30, 'enemy', 0xff2f6e);
    e.b = 1.2;
  }
  if (e.b > 0) e.b -= dt;
  if (e.def.ai === 'phantom' && d > 60 && e.c <= 0) {
    // Teleport hinter Byte
    const p = w.player;
    const bx = p.x - Math.cos(p.face) * 26, by = p.y - Math.sin(p.face) * 26;
    if (w.level.tileAt(bx, by) === 0) { w.fx.emit('spark', e.x, e.y, 0, 0, 'teleport', 0xff2f6e); e.x = bx; e.y = by; e.face = Math.atan2(p.y - by, p.x - bx); w.fx.emit('spark', e.x, e.y, 0, 0, 'teleport', 0xff2f6e); e.c = w.rng.range(3.5, 5.5); e.atkCd = Math.min(e.atkCd, 0.2); }
  }
  if (e.c > 0) e.c -= dt;
  const i = chooseAttack(w, e, d);
  if (i >= 0) { startAttack(w, e, i, tx, ty); return; }
  // Schwärmer kreisen leicht, statt sich zu stapeln
  const wob = e.def.ai === 'swarm' ? Math.sin(w.time * 3 + e.idx) * 0.6 : 0;
  if (wob) { const a = Math.atan2(ty - e.y, tx - e.x) + wob; tx = e.x + Math.cos(a) * d; ty = e.y + Math.sin(a) * d; }
  const keep = e.def.attacks[0] ? Math.max(0, (e.def.attacks[0].kind === 'melee' ? e.def.attacks[0].range * 0.6 : 0)) : 0;
  if (e.def.ai === 'shield') { e.face = turnTo(e.face, Math.atan2(w.player.y - e.y, w.player.x - e.x), dt * 1.8); walk(w, e, tx, ty, 1, dt, keep); e.face = turnTo(e.face, Math.atan2(w.player.y - e.y, w.player.x - e.x), dt * 1.8); }
  else walk(w, e, tx, ty, 1, dt, keep);
}

function shooter(w: World, e: Enemy, tx: number, ty: number, dt: number): void {
  if (runAttack(w, e, dt)) return;
  const d = Math.sqrt(dist2(e.x, e.y, tx, ty));
  e.state = 'chase';
  const ai = e.def.ai;
  const want = ai === 'sniper' ? 210 : ai === 'copier' ? 150 : ai === 'dropper' ? 80 : ai === 'sonic' ? 90 : 120;
  if (ai === 'ghost') {
    if (e.c <= 0 && w.rng.chance(dt * 0.35)) { e.phaseOut = 1.4; e.c = 4; }
    if (e.c > 0) e.c -= dt;
  }
  const i = chooseAttack(w, e, d);
  if (i >= 0 && (ai !== 'copier' || d < 160)) { startAttack(w, e, i, tx, ty); return; }
  if (d < want * 0.7) flee(w, e, tx, ty, 0.8, dt);
  else if (d > want) walk(w, e, tx, ty, 1, dt);
  else { // seitlich ausweichen
    const a = Math.atan2(ty - e.y, tx - e.x) + Math.PI / 2 * (e.idx % 2 ? 1 : -1);
    e.x += Math.cos(a) * e.def.speed * 0.5 * dt; e.y += Math.sin(a) * e.def.speed * 0.5 * dt;
    e.face = turnTo(e.face, Math.atan2(ty - e.y, tx - e.x), dt * 5);
  }
  if (ai === 'hacker') hackerTurret(w, e, dt);
}

function hackerTurret(w: World, e: Enemy, dt: number): void {
  // Hacker übernehmen Geschütztürme, die Byte gehackt hat
  for (const t of w.enemies) {
    if (!t.alive || t.def.ai !== 'turret' || t.hacked <= 0) continue;
    if (dist2(t.x, t.y, e.x, e.y) > 170 * 170) continue;
    t.hacked -= dt * 2.5;
    if (w.frame % 20 === 0) w.fx.emit('chain', e.x, e.y, 0, 0, 'hack', 0xff2f6e, 10, t.x, t.y);
    break;
  }
}

function carAi(w: World, e: Enemy, tx: number, ty: number, dt: number): void {
  if (runAttack(w, e, dt)) return;
  const d = Math.sqrt(dist2(e.x, e.y, tx, ty));
  e.state = 'chase';
  const i = chooseAttack(w, e, d);
  if (i >= 0 && d > 60) { startAttack(w, e, i, tx, ty); return; }
  if (d < 90) flee(w, e, tx, ty, 0.5, dt); else walk(w, e, tx, ty, 0.45, dt);
}

function turretAi(w: World, e: Enemy, tx: number, ty: number, dt: number): void {
  if (runAttack(w, e, dt)) return;
  const d = Math.sqrt(dist2(e.x, e.y, tx, ty));
  if (d < (e.def.vision?.range ?? 200) && w.level.los(e.x, e.y, tx, ty)) {
    e.face = turnTo(e.face, Math.atan2(ty - e.y, tx - e.x), dt * 3);
    const i = chooseAttack(w, e, d);
    if (i >= 0) startAttack(w, e, i, tx, ty);
  } else e.face += dt * 0.5;
}

function healerAi(w: World, e: Enemy, dt: number): void {
  let best: Enemy | null = null, bv = 0.95;
  for (const o of w.enemies) if (o.alive && o !== e && !o.boss && o.hacked <= 0 && o.hp / o.maxHp < bv && dist2(o.x, o.y, e.x, e.y) < 260 * 260) { bv = o.hp / o.maxHp; best = o; }
  if (best) {
    walk(w, e, best.x, best.y, 1, dt, 30);
    if (dist2(best.x, best.y, e.x, e.y) < 60 * 60) {
      best.hp = Math.min(best.maxHp, best.hp + 9 * dt);
      if (w.frame % 12 === 0) w.fx.emit('heal', best.x, best.y, 0, 1, 'echo', 0x4dff9a, 0, e.x, e.y);
    }
  } else flee(w, e, w.player.x, w.player.y, 0.6, dt);
}

function hostageAi(w: World, e: Enemy, dt: number): void {
  if (e.a > 0) walk(w, e, w.player.x, w.player.y, 1.2, dt, 22); // befreit: folgt Byte
}

/** Gehackte Gegner kämpfen kurz für Byte */
function allyAi(w: World, e: Enemy, dt: number): void {
  if (e.state === 'windup' || e.state === 'recover' || e.state === 'active') {
    if (e.state === 'recover') { if (e.st > 0.4) { e.state = 'idle'; } return; }
    if (e.state === 'active') { e.state = 'idle'; return; }
    if (e.st >= (e.def.attacks[e.atk]?.windup ?? 0.4)) {
      const o = e.target >= 0 ? w.enemies[e.target] : null;
      if (o && o.alive) {
        if (e.def.ai === 'turret' || e.def.attacks[e.atk]?.kind !== 'melee') {
          const q = w.proj('bolt', e.x, e.y, Math.cos(e.face) * 240, Math.sin(e.face) * 240, 0, 1, 1.2, 3, 0x3ff0ff);
          if (q) { q.dmg = 0.6; q.owner = e.idx; }
        } else w.hitEnemy(o, { kind: 'skill', mult: 0.6, dir: e.face, x: e.x, y: e.y, knock: 40, stagger: 0.2, move: 'ally', style: 4 });
      }
      e.state = 'recover'; e.st = 0;
    }
    return;
  }
  const o = w.nearest(e.x, e.y, 220, (x) => x !== e && x.hacked <= 0 && w.hostile(x));
  if (!o) { if (e.def.speed > 0) walk(w, e, w.player.x, w.player.y, 1, dt, 30); return; }
  // Feinde zielen auf den Verräter
  if (o.target < 0 && w.rng.chance(dt)) o.target = e.idx;
  e.target = o.idx;
  const d = Math.sqrt(dist2(e.x, e.y, o.x, o.y));
  const reach = e.def.ai === 'turret' || (e.def.attacks[0] && e.def.attacks[0].kind !== 'melee') ? 180 : e.r + o.r + 14;
  e.face = turnTo(e.face, Math.atan2(o.y - e.y, o.x - e.x), dt * 6);
  if (d <= reach && e.atkCd <= 0) { e.state = 'windup'; e.st = 0; e.atk = 0; e.atkCd = 0.9; }
  else if (e.def.speed > 0) walk(w, e, o.x, o.y, 1, dt, reach * 0.8);
  if (e.atkCd > 0) e.atkCd -= dt;
}

/** Schleichen: Patrouille, Nachsehen, Wachposten */
function patrolAi(w: World, e: Enemy, dt: number): void {
  if (e.alert === 1) {
    // misstrauisch: zur letzten Sichtung gehen und umsehen
    const d = Math.hypot(e.tx - e.x, e.ty - e.y);
    if (d > 10 && e.def.speed > 0) walk(w, e, e.tx, e.ty, 0.7, dt);
    else e.face += Math.sin(w.time * 2 + e.idx) * dt * 2;
    return;
  }
  if (e.def.ai === 'camera' || e.def.ai === 'turret') {
    e.face = e.homeFace + Math.sin(w.time * 0.5 + e.idx * 1.7) * 0.9;
    return;
  }
  if (e.patrol.length >= 4) {
    const px = e.patrol[e.patrolI * 2], py = e.patrol[e.patrolI * 2 + 1];
    const d = Math.hypot(px - e.x, py - e.y);
    if (d < 6) { if (e.st > 1.2) { e.patrolI = (e.patrolI + 1) % (e.patrol.length / 2); e.st = 0; } else e.face += Math.sin(w.time + e.idx) * dt; }
    else { const sp = e.def.speed * 0.45; e.x += ((px - e.x) / d) * sp * dt; e.y += ((py - e.y) / d) * sp * dt; e.face = turnTo(e.face, Math.atan2(py - e.y, px - e.x), dt * 4); e.st = 0; }
  } else e.face = e.homeFace + Math.sin(w.time * 0.4 + e.idx) * 0.6;
}

// ---------------------------------------------------------------- Kopien
function finishCopy(w: World, e: Enemy): void {
  e.state = 'chase'; e.st = 0; e.copyProg = 0;
  e.copyT = e.def.copy * w.rng.range(0.8, 1.25);
  if (w.alive >= w.maxEnemies) return;
  let def = e.def;
  // Kopierer kopieren auch andere Echos in der Nähe
  if (e.def.ai === 'copier') {
    const o = w.nearest(e.x, e.y, 120, (x) => x !== e && !x.boss && x.def.copy > 0 && x.def.ai !== 'copier');
    def = o && w.rng.chance(0.6) ? o.def : w.rng.chance(0.3) ? enemyById(w.rng.pick(['swarm', 'homebot', 'bomber'])) : e.def;
  }
  const a = w.rng.range(0, TAU);
  const c = w.spawnEnemy(def, e.x + Math.cos(a) * (e.r * 2 + 4), e.y + Math.sin(a) * (e.r * 2 + 4), { spawnT: 0.3, copyOf: e.idx, affixes: e.affixes.includes('copying') ? ['copying'] : [] });
  if (c) {
    w.copiesMade++;
    c.alert = 2;
    w.fx.emit('copyDone', e.x, e.y, a, 0, def.id, 0, e.z, c.x, c.y, c.idx);
  }
}

export function onEnemyKilled(w: World, e: Enemy): void {
  // Werte zuerst sichern: neue Gegner können den freien Platz von e sofort wiederverwenden
  const { x, y } = e, def = e.def, exploding = e.affixes.includes('exploding');
  if (def.ai === 'relay') w.fx.emit('text', x, y, 0, 0, 'relayCut');
  if (exploding) {
    const t = w.area('blast', x, y, 34, 0.7, 14, 0);
    if (t) t.a = 0.7;
  }
  const split = def.splitInto;
  if (split && w.alive < w.maxEnemies + 10) {
    for (let k = 0; k < split.n; k++) {
      const a = (k / split.n) * TAU;
      const c = w.spawnEnemy(split.id, x + Math.cos(a) * 8, y + Math.sin(a) * 8, { spawnT: 0.15 });
      if (c) { c.vx = Math.cos(a) * 120; c.vy = Math.sin(a) * 120; c.alert = 2; }
    }
  }
}

/** Zufälliger Gegner für Wellen aus einer Mischung */
export function pickFromMix(w: World, mix: [string, number][], act: number): string {
  const ok = mix.filter(([id]) => { const d = COMBAT_ENEMIES.find((x) => x.id === id); return d && d.act <= Math.max(act, 1); });
  return w.rng.weighted(ok.length ? ok : mix);
}
