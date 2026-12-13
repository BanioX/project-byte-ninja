/**
 * Die Welt eines Einsatzes: Byte, Echos, Geschosse, Flächen, Trugbilder und Beute in festen Pools.
 * Feste Schrittweite (1/60 s). Hitstop friert alles kurz ein, Overclock verlangsamt nur die Gegner.
 * Kein Phaser, kein DOM: dieselbe Logik läuft in Tests, Simulation und im Spiel.
 */
import { Rng } from './rng';
import { FxBuffer } from './fx';
import { Grid } from './spatial';
import { Level } from './level';
import { Player, Enemy, Proj, Area, Ghost, Pickup, type PlayerStats, type KatanaRun, type GadgetRun, BASE_STATS, type PState, type AreaKind, type ProjKind, type PickupKind } from './entities';
import type { AttackStep, EnemyDef, AffixId, StatusId, MissionType } from './types';
import { InputBuffer, emptyIntent, type Intent } from './intent';
import { calcDamage, calcPlayerDamage, rankOf, ultGain } from './damage';
import { TAU, angDiff, clamp, dist2, segDist2, wrap } from './math';
import { EVO_DMG } from '../data/katanas';
import { enemyById, AFFIXES } from '../data/enemies';
import { updateEnemy, onEnemyKilled } from './ai';
import { castSkill, castUlt, updateAreas, updateProjs, updateGhosts } from './skills';
import { useGadget } from './gadgets';
import { applyStatus, tickStatus } from './status';
import { updateStealth, tryInteract, applyMarkerHack } from './stealth';

export const MAX_ENEMIES = 320;
export const MAX_PROJ = 700;
export const MAX_AREAS = 200;
export const MAX_GHOSTS = 24;
export const MAX_PICKUPS = 240;
/** Beute: Sperrzeit nach dem Fallen, Magnet-Radius, Mindesttempo im Flug (Byte läuft 112), Einsammel-Radius, Lebensdauer (s) */
/** Anteil der Gegner-Credits, der als Münzen fällt */
export const LOOT_CREDITS = 0.4;
export const PICKUP_DELAY = 0.3, PICKUP_MAGNET = 120, PICKUP_PULL = 240, PICKUP_REACH = 16, PICKUP_LIFE = 30;
export const GRAVITY = 720;
const DASH_TIME = 0.16;

export interface Difficulty { id: string; enemyHp: number; enemyDmg: number; playerDmg: number; copy: number; aggression: number; }
export const DIFFICULTIES: Difficulty[] = [
  { id: 'story', enemyHp: 0.6, enemyDmg: 0.45, playerDmg: 1.25, copy: 0.6, aggression: 0.7 },
  { id: 'normal', enemyHp: 1, enemyDmg: 1, playerDmg: 1, copy: 1, aggression: 1 },
  { id: 'hard', enemyHp: 1.35, enemyDmg: 1.4, playerDmg: 0.95, copy: 1.3, aggression: 1.2 },
  { id: 'nightmare', enemyHp: 1.8, enemyDmg: 2, playerDmg: 0.9, copy: 1.6, aggression: 1.4 },
];

export interface WorldOpts {
  seed: number;
  diff?: Difficulty;
  stats?: PlayerStats;
  katanas: KatanaRun[];
  gadgets?: GadgetRun[];
  mode?: MissionType;
  /** Infektion des Bezirks 0..1: schnellere Kopien, mehr Elite */
  infection?: number;
  /** Neues Spiel+ Stufe */
  ng?: number;
  maxEnemies?: number;
  /** Trefferstopp-Stärke 0..1 (Einstellung) */
  hitstopScale?: number;
  /** Zielhilfe 0..1 (Einstellung) */
  assist?: number;
}

export class World {
  time = 0;
  /** Echtzeit (läuft auch im Hitstop) */
  real = 0;
  frame = 0;
  readonly rng: Rng;
  readonly fx = new FxBuffer();
  readonly player = new Player();
  readonly enemies: Enemy[] = [];
  readonly projs: Proj[] = [];
  readonly areas: Area[] = [];
  readonly ghosts: Ghost[] = [];
  readonly pickups: Pickup[] = [];
  readonly grid: Grid;
  readonly buffer = new InputBuffer();
  intent: Intent = emptyIntent();
  hitstop = 0;
  /** Einstellungen: Trefferstopp-Stärke, Zielhilfe */
  hitstopK = 1;
  assistK = 1;
  /** Globale Zeitlupe (Finisher, Zeitschnitt) 0..1 */
  slow = 1;
  slowT = 0;
  /** Gegner eingefroren (Stillstand) */
  freezeT = 0;
  tactic = false;
  tacticEnergy = 1;
  alarm = 0;
  alarms = 0;
  detected = false;
  copyRate = 1;
  maxEnemies: number;
  alive = 0;
  diff: Difficulty;
  mode: MissionType;
  infection: number;
  ng: number;
  /** Kamera-Wünsche an die Darstellung */
  shake = 0;
  zoomPunch = 0;
  focusT = 0; focusX = 0; focusY = 0;
  /** Statistik */
  kills = 0; copiesMade = 0; copiesStopped = 0; creditsGot = 0; fragsGot = 0; xpGot = 0; keysGot = 0;
  /** Beim Kill (für Mission, Erfolge) */
  onKill: ((e: Enemy) => void) | null = null;
  /** Gegner, die vom Bot/Test gezielt werden können */
  emptyStep = false;
  /** Laufende Ultimative (für Darstellung/Musik) */
  ultT = 0; ultKind = '';
  /** Echtzeit, bis zu der Treffer die Ultimate nicht laden (während sie wirkt) */
  ultLock = 0;
  /** Scanner aktiv (zeigt Schwachstellen und Sichtkegel) */
  scanT = 0;
  /** Neustart-Welle (Kopieren gestoppt) */
  private tmp = [0, 0];
  constructor(readonly level: Level, opts: WorldOpts) {
    this.rng = new Rng(opts.seed);
    this.diff = opts.diff ?? DIFFICULTIES[1];
    this.mode = opts.mode ?? 'waves';
    this.infection = opts.infection ?? 0;
    this.ng = opts.ng ?? 0;
    this.maxEnemies = opts.maxEnemies ?? 170;
    this.hitstopK = opts.hitstopScale ?? 1; this.assistK = opts.assist ?? 1;
    this.copyRate = this.diff.copy * (1 + this.infection * 0.8) * (1 + this.ng * 0.25);
    for (let i = 0; i < MAX_ENEMIES; i++) { const e = new Enemy(); e.idx = i; this.enemies.push(e); }
    for (let i = 0; i < MAX_PROJ; i++) this.projs.push(new Proj());
    for (let i = 0; i < MAX_AREAS; i++) this.areas.push(new Area());
    for (let i = 0; i < MAX_GHOSTS; i++) this.ghosts.push(new Ghost());
    for (let i = 0; i < MAX_PICKUPS; i++) this.pickups.push(new Pickup());
    this.grid = new Grid(level.w, level.h, 32, MAX_ENEMIES);
    const p = this.player;
    p.stats = opts.stats ?? { ...BASE_STATS };
    p.maxHp = p.hp = p.stats.maxHp;
    p.shieldHp = p.stats.shield;
    p.dashCharges = p.stats.dashMax;
    p.katanas = opts.katanas;
    p.gadgets = opts.gadgets ?? [];
    p.x = level.sx; p.y = level.sy;
  }

  // ------------------------------------------------------------------ Schritt
  step(dt: number, intent: Intent): void {
    this.real += dt;
    this.intent = intent;
    this.buffer.feed(intent, this.real);
    this.shake = Math.max(0, this.shake - dt * 14);
    this.zoomPunch = Math.max(0, this.zoomPunch - dt * 3);
    if (this.focusT > 0) this.focusT -= dt;
    if (intent.tactic) this.toggleTactic();
    if (this.hitstop > 0) { if (this.hitstopK <= 0.01) this.hitstop = 0; else { this.hitstop -= dt / this.hitstopK; return; } }
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 1; }
    let sdt = dt * this.slow;
    if (this.tactic) {
      sdt *= 0.06;
      this.tacticEnergy -= dt / 9;
      if (this.tacticEnergy <= 0) this.toggleTactic();
    } else this.tacticEnergy = Math.min(1, this.tacticEnergy + dt / 7);
    this.time += sdt;
    this.frame++;
    const p = this.player;
    updatePlayer(this, this.tactic && p.planIdx < 0 ? sdt : dt * this.slow);
    const edt = sdt * (p.overclock > 0 ? 0.3 : 1) * (this.freezeT > 0 ? 0 : 1);
    if (this.freezeT > 0) this.freezeT -= dt;
    if (this.scanT > 0) this.scanT -= dt;
    if (this.ultT > 0) this.ultT -= dt;
    this.grid.clear();
    let n = 0;
    for (const e of this.enemies) if (e.alive) { this.grid.insert(e.idx, e.x, e.y); n++; }
    this.alive = n;
    for (const e of this.enemies) if (e.alive) {
      tickStatus(this, e, edt);
      if (e.alive) updateEnemy(this, e, edt);
    }
    this.separate();
    updateProjs(this, edt, sdt);
    updateAreas(this, sdt);
    updateGhosts(this, sdt);
    this.updatePickups(sdt);
    if (this.mode === 'stealth' || this.level.indoor) updateStealth(this, edt);
  }

  toggleTactic(): void {
    const p = this.player;
    if (this.tactic) {
      this.tactic = false;
      if (p.plan.length) { p.planIdx = 0; startPlanAction(this); }
      this.fx.emit('text', p.x, p.y, 0, 0, 'tacticOff');
    } else if (this.tacticEnergy > 0.25 && p.state !== 'dead') {
      this.tactic = true;
      p.plan = [];
      p.planIdx = -1;
      this.fx.emit('text', p.x, p.y, 0, 0, 'tacticOn');
    }
  }

  // ------------------------------------------------------------------ Pools
  spawnEnemy(id: string | EnemyDef, x: number, y: number, o: { affixes?: AffixId[]; spawnT?: number; copyOf?: number; elite?: boolean } = {}): Enemy | null {
    const def = typeof id === 'string' ? enemyById(id) : id;
    let e: Enemy | null = null;
    for (const c of this.enemies) if (!c.alive) { e = c; break; }
    if (!e) return null;
    e.reset_();
    e.alive = true;
    e.def = def;
    e.x = x; e.y = y; e.r = def.r;
    e.homeX = x; e.homeY = y;
    e.face = this.rng.range(-Math.PI, Math.PI);
    e.homeFace = e.face;
    let hp = def.hp * this.diff.enemyHp * (1 + this.ng * 0.5), speed = 1, armor = def.armor, copyF = 1;
    e.affixes = o.affixes ?? [];
    for (const a of e.affixes) { const f = AFFIXES[a]; hp *= f.hp; speed *= f.speed; armor += f.armor; copyF *= f.copy; }
    e.elite = e.affixes.length > 0 || !!o.elite;
    if (e.elite) hp *= 1.6;
    e.maxHp = e.hp = Math.round(hp);
    e.speed = speed;
    e.armor = armor;
    e.copyT = def.copy > 0 ? def.copy * copyF * this.rng.range(0.8, 1.25) : 0;
    e.spawnT = o.spawnT ?? 0.45;
    e.copyOf = o.copyOf ?? -1;
    e.z = def.hover ?? 0;
    e.atkCd = this.rng.range(0.4, 1.4) / this.diff.aggression;
    this.fx.emit('spawn', x, y, 0, e.spawnT, def.id, 0, 0, 0, 0, e.idx);
    return e;
  }

  proj(kind: ProjKind, x: number, y: number, vx: number, vy: number, dmg: number, team: number, life: number, r = 3, color = 0): Proj | null {
    for (const q of this.projs) if (!q.alive) {
      q.alive = true; q.kind = kind; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.dmg = dmg; q.team = team; q.life = life; q.t = 0; q.r = r;
      q.color = color; q.pierce = 0; q.hitMask = 0; q.data = 0; q.owner = -1; q.z = 6;
      return q;
    }
    return null;
  }
  area(kind: AreaKind, x: number, y: number, r: number, life: number, dmg = 0, team = 1): Area | null {
    for (const a of this.areas) if (!a.alive) {
      a.alive = true; a.kind = kind; a.x = x; a.y = y; a.r = r; a.life = life; a.t = 0; a.dmg = dmg; a.team = team;
      a.vx = a.vy = 0; a.tick = 0; a.pull = 0; a.a = a.b = 0; a.flags = 0; a.color = 0; a.owner = -1; a.shape = 0;
      return a;
    }
    return null;
  }
  ghost(x: number, y: number, face: number, life: number, mode: number, clone = false, dmg = 0): Ghost | null {
    let g: Ghost | null = null;
    for (const c of this.ghosts) if (!c.alive) { g = c; break; }
    if (!g) { // ältestes ersetzen
      g = this.ghosts.reduce((a, b) => (a.life < b.life ? a : b));
    }
    g.alive = true; g.x = x; g.y = y; g.face = face; g.life = g.max = life; g.mode = mode; g.t = 0; g.hitCd = 0.3; g.clone = clone; g.dmg = dmg;
    return g;
  }
  drop(kind: PickupKind, x: number, y: number, v: number): void {
    for (const q of this.pickups) if (!q.alive) {
      q.alive = true; q.pull = false; q.kind = kind; q.x = x; q.y = y; q.v = v; q.t = 0; q.z = 4; q.vz = this.rng.range(90, 150);
      const a = this.rng.range(0, TAU), s = this.rng.range(20, 60);
      q.vx = Math.cos(a) * s; q.vy = Math.sin(a) * s;
      return;
    }
  }

  // ------------------------------------------------------------------ Abfragen
  /** Gegner im Umkreis: fn pro Treffer, true = abbrechen */
  near(x: number, y: number, r: number, fn: (e: Enemy) => boolean | void): void {
    this.grid.query(x, y, r + 16, (i) => {
      const e = this.enemies[i];
      if (!e.alive) return;
      const rr = r + e.r;
      if (dist2(x, y, e.x, e.y) <= rr * rr) return fn(e);
    });
  }
  nearest(x: number, y: number, r: number, filter?: (e: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null, bd = r * r;
    this.near(x, y, r, (e) => {
      if (filter && !filter(e)) return;
      const d = dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    });
    return best;
  }
  hostile(e: Enemy): boolean { return e.alive && e.hacked <= 0 && e.def.ai !== 'hostage' && e.def.ai !== 'camera' && e.spawnT <= 0.2; }
  targetable(e: Enemy): boolean { return e.alive && e.hacked <= 0 && e.def.ai !== 'hostage' && e.phaseOut <= 0; }

  private separate(): void {
    const lvl = this.level, out = this.tmp;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.def.speed > 0 && e.def.mass < 50) {
        this.grid.query(e.x, e.y, e.r * 2 + 4, (j) => {
          if (j <= e.idx) return;
          const o = this.enemies[j];
          if (!o.alive || o.def.mass >= 50) return;
          const dx = o.x - e.x, dy = o.y - e.y, rr = e.r + o.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 < 1e-4) return;
          const d = Math.sqrt(d2), push = (rr - d) * 0.5;
          const wa = o.def.mass / (e.def.mass + o.def.mass), wb = 1 - wa;
          e.x -= (dx / d) * push * wa * 1.6; e.y -= (dy / d) * push * wa * 1.6;
          o.x += (dx / d) * push * wb * 1.6; o.y += (dy / d) * push * wb * 1.6;
        });
        if (lvl.collide(e.x, e.y, e.r, out, false, !!e.def.fly && e.z > 4)) { e.x = out[0]; e.y = out[1]; }
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (const q of this.pickups) {
      if (!q.alive) continue;
      q.t += dt;
      const d2 = dist2(q.x, q.y, p.x, p.y);
      if (!q.pull && q.t > PICKUP_DELAY && d2 < PICKUP_MAGNET * PICKUP_MAGNET && p.state !== 'dead') q.pull = true;
      if (q.pull) {
        // Magnet: immer schneller als Byte, beschleunigt mit der Zeit, bleibt dran bis zum Einsammeln
        const d = Math.sqrt(d2) || 1, s = Math.max(PICKUP_PULL, Math.hypot(p.vx, p.vy) * 1.5) + q.t * 60;
        const k = Math.min(1, (s * dt) / d);
        q.x += (p.x - q.x) * k; q.y += (p.y - q.y) * k;
        q.z += (6 - q.z) * Math.min(1, dt * 8);
      } else {
        q.vz -= GRAVITY * 0.8 * dt; q.z += q.vz * dt;
        if (q.z <= 0) { q.z = 0; q.vz = Math.abs(q.vz) > 40 ? -q.vz * 0.35 : 0; q.vx *= 0.6; q.vy *= 0.6; }
        q.x += q.vx * dt; q.y += q.vy * dt;
      }
      if (dist2(q.x, q.y, p.x, p.y) < PICKUP_REACH * PICKUP_REACH && p.state !== 'dead') this.collect(q);
      else if (!q.pull && q.t > PICKUP_LIFE) q.alive = false;
    }
  }

  /** Beute gutschreiben (Credits mit Byte-Bonus) */
  collect(q: Pickup): void {
    const p = this.player;
    q.alive = false;
    if (q.kind === 'credits') this.creditsGot += Math.round(q.v * p.stats.credits);
    else if (q.kind === 'frag') this.fragsGot += q.v;
    else if (q.kind === 'key') this.keysGot += q.v;
    else if (q.kind === 'hp') { p.hp = Math.min(p.maxHp, p.hp + q.v); this.fx.emit('heal', p.x, p.y, 0, q.v); }
    this.fx.emit(q.kind === 'frag' ? 'pickupFrag' : 'pickup', q.x, q.y, 0, q.v, q.kind);
  }

  /** Einsatz gewonnen: alle liegende Beute fliegt zu Byte */
  pullAll(): void { for (const q of this.pickups) if (q.alive && q.kind !== 'hp') { q.pull = true; q.t = Math.max(q.t, PICKUP_DELAY); } }
  /** Eingesammelte Beute; bei Sieg zählt auch alles, was noch liegt (fliegt danach sichtbar zu Byte) */
  loot(win: boolean): { credits: number; frags: number; keys: number } {
    const o = { credits: this.creditsGot, frags: this.fragsGot, keys: this.keysGot };
    if (win) for (const q of this.pickups) if (q.alive) {
      if (q.kind === 'credits') o.credits += Math.round(q.v * this.player.stats.credits);
      else if (q.kind === 'frag') o.frags += q.v;
      else if (q.kind === 'key') o.keys += q.v;
    }
    return o;
  }


  // ------------------------------------------------------------------ Treffer
  /** Byte (oder Fähigkeit/Trugbild) trifft einen Gegner. Liefert den Schaden. */
  hitEnemy(e: Enemy, h: HitInfo): number {
    if (!e.alive || e.spawnT > 0.25 || e.phaseOut > 0) return 0;
    if (e.def.ai === 'hostage') return 0;
    const p = this.player;
    const kat = p.kat;
    const from = Math.atan2(e.y - h.y, e.x - h.x);
    const back = Math.abs(angDiff(e.face, from)) < 0.9;
    const blocked = !!e.def.shield && e.stun <= 0 && e.a <= 0 && !back && !h.unblockable && e.state !== 'down' && !e.boss;
    const crit = h.crit ?? this.rng.chance(p.stats.crit + kat.def.crit + (e.marked > 0 ? 0.1 : 0));
    const airborne = e.z > 6 && !e.def.fly;
    const passiveAir = kat.def.passive.kind === 'airDmg' ? kat.def.passive.v[kat.evo] : 0;
    let dmg = calcDamage({
      base: h.base ?? kat.def.dmg * EVO_DMG[kat.evo], mult: h.mult, power: p.stats.dmg * (h.kind === 'skill' ? p.stats.elementDmg : 1),
      crit, critMul: p.stats.critMul, rank: p.rank, armor: e.armor, pierce: h.pierce ?? 0, back: back && h.kind === 'slash',
      blocked, marked: e.marked > 0, airborne, airBonus: (p.stats.airDmg - 1) + passiveAir, overclock: !!h.counter, diff: this.diff.playerDmg,
    });
    if (e.boss && e.bossPhase < 0) dmg = Math.round(dmg * 0.2);
    e.hp -= dmg;
    e.flash = 0.09;
    e.hitT = this.time;
    e.dmgDealtBy += dmg;
    if (this.freezeT > 0) e.frozenDmg += dmg;
    if (blocked) {
      this.fx.emit('block', e.x, e.y, from, dmg, '', 0x3fa8ff, 8);
      if (h.kind === 'slash') { p.vx -= Math.cos(from) * 80; p.vy -= Math.sin(from) * 80; }
    } else {
      // Rückstoß, Taumeln, Hochschleudern
      const poiseOk = (h.stagger ?? 0) * 40 + (h.knock ?? 0) * 0.08 >= e.def.poise || h.counter;
      if (e.def.mass < 50) {
        const k = (h.knock ?? 0) / Math.max(0.5, e.def.mass);
        e.vx += Math.cos(h.dir) * k; e.vy += Math.sin(h.dir) * k;
      }
      if (poiseOk && h.stagger) { e.stagger = Math.max(e.stagger, h.stagger); if (e.state === 'windup' && !e.boss) { e.state = 'recover'; e.st = 0; } }
      if (h.launch && !e.def.fly && e.def.mass < 6 && !e.boss) { e.vz = Math.max(e.vz, h.launch); e.juggle = 0.6; e.state = 'air'; p.launches++; this.fx.emit('launch', e.x, e.y, 0, h.launch); }
      if (h.smash && e.z > 2) { e.vz = -420; e.smashed = true; }
      if (e.z > 4 && !e.def.fly) e.juggle = 0.5;
      // Kopiervorgang wird durch Treffer mit Taumeln abgebrochen
      if (e.state === 'copying' && (h.stagger ?? 0) > 0.15) { e.state = 'idle'; e.copyProg = 0; e.copyT = Math.max(e.copyT, e.def.copy * 0.6); this.copiesStopped++; this.fx.emit('copyStop', e.x, e.y, 0, 0, e.def.id); }
    }
    if (h.status && !blocked) applyStatus(this, e, h.status, h.statusT ?? 2, h.statusV ?? 1);
    // Passive der Katanas
    if (h.kind === 'slash' && !blocked) {
      const pk = kat.def.passive.kind, pv = kat.def.passive.v[kat.evo];
      if (pk === 'stunEvery' && p.combo > 0 && (p.combo + 1) % pv === 0) applyStatus(this, e, 'stun', 0.9);
      if (pk === 'pull' && e.def.mass < 6) { const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y)) || 1; e.vx += ((p.x - e.x) / d) * pv; e.vy += ((p.y - e.y) / d) * pv; }
      if (pk === 'reset' && this.rng.chance(pv)) applyStatus(this, e, 'reset', 30);
      if (pk === 'stormAura' && p.combo >= pv && this.rng.chance(0.3)) { const o = this.nearest(e.x, e.y, 70, (x) => x !== e && this.targetable(x)); if (o) { this.fx.emit('chain', e.x, e.y, 0, 0, '', 0xffd84a, 10, o.x, o.y); this.hitEnemy(o, { kind: 'skill', mult: 0.6, dir: 0, x: e.x, y: e.y, status: 'shock', statusT: 1.5 }); } }
    }
    const fxType = crit ? 'crit' : 'hit';
    // angezeigt wird höchstens das restliche Leben (Ausschaltungen und Ult zeigen sonst Zahlen wie 19602)
    this.fx.emit(fxType, e.x, e.y, h.dir, e.hp < 0 ? Math.max(1, dmg + e.hp) : dmg, h.kind, h.color ?? 0, e.z + 8, 0, 0, e.idx);
    // Stil, Combo, Ult
    if (h.kind !== 'dot') {
      p.combo++; p.comboT = p.stats.comboKeep; p.maxCombo = Math.max(p.maxCombo, p.combo);
      const move = h.move ?? h.kind;
      const repeats = p.lastMoves.filter((m) => m === move).length;
      const gain = (h.style ?? 6) * (repeats >= 3 ? 0.35 : repeats === 2 ? 0.7 : 1.15);
      p.style += gain; p.styleTotal += gain;
      p.lastMoves.push(move); if (p.lastMoves.length > 4) p.lastMoves.shift();
      p.rank = rankOf(p.style);
      if (this.real >= this.ultLock) p.ult = Math.min(100, p.ult + ultGain(p.rank, p.stats.ultRate) * (h.kind === 'skill' ? 0.5 : 1));
      kat.use += 1;
      if (p.stats.lifesteal > 0) p.hp = Math.min(p.maxHp, p.hp + dmg * p.stats.lifesteal);
    }
    if (e.hp <= 0) this.killEnemy(e, h.dir, h.kind === 'finisher' ? 2 : crit ? 1 : 0);
    return dmg;
  }

  killEnemy(e: Enemy, dir: number, how = 0): void {
    if (!e.alive) return;
    if (e.boss) { e.hp = 1; return; } // Bosse sterben über ihre Phasenlogik
    e.alive = false;
    this.kills++;
    this.player.kills++;
    const p = this.player;
    if (this.real >= this.ultLock) p.ult = Math.min(100, p.ult + 2.5 * p.stats.ultRate);
    p.style += 8; p.rank = rankOf(p.style);
    this.fx.emit('kill', e.x, e.y, dir, how, e.def.id, e.affixes.length ? AFFIXES[e.affixes[0]].color : 0, e.z, 0, 0, e.idx);
    if (e.state === 'copying') { this.copiesStopped++; }
    const xp = e.def.xp * (e.elite ? 3 : 1);
    this.xpGot += xp * p.stats.xpMul;
    if (e.def.credits > 0) {
      // Beute ersetzt den früheren Kill-Bonus: im Schnitt etwa 1–2 Credits je Gegner, in bis zu 4 Münzen
      const total = Math.max(1, Math.round(e.def.credits * (e.elite ? 3 : 1) * LOOT_CREDITS));
      const n = Math.min(4, total);
      for (let i = 0; i < n; i++) this.drop('credits', e.x, e.y, Math.floor(total / n) + (i < total % n ? 1 : 0));
    }
    if (this.rng.chance(e.elite ? 0.4 : e.def.xp >= 20 ? 0.15 : 0.02)) this.drop('frag', e.x, e.y, e.elite ? 2 : 1);
    if (this.rng.chance(0.035)) this.drop('hp', e.x, e.y, 14);
    this.onKill?.(e);
    onEnemyKilled(this, e); // zuletzt: kann den Platz von e neu vergeben
  }

  /** Gegner trifft Byte (oder Trugbild schluckt den Angriff). Liefert true, wenn getroffen. */
  hitPlayer(dmg: number, sx: number, sy: number, attacker: number, kind = 'melee'): boolean {
    const p = this.player;
    if (p.state === 'dead' || p.state === 'victory') return false;
    if (this.real < p.iframes || p.state === 'finisher' || p.state === 'takedown') {
      if (p.state === 'dash' && p.dashT < p.stats.perfectWindow + chronoBonus(p)) perfectDodge(this, attacker);
      return false;
    }
    if (p.shieldHp > 0) {
      const a = Math.min(p.shieldHp, dmg);
      p.shieldHp -= a; dmg -= a;
      this.fx.emit('shield', p.x, p.y, 0, a);
      if (dmg <= 0) return false;
    }
    const d = calcPlayerDamage(dmg, p.stats.armor, this.diff.enemyDmg * (1 + this.ng * 0.3));
    p.hp -= d;
    p.dmgTaken += d; p.hitsTaken++;
    p.style *= 0.45; p.rank = rankOf(p.style);
    const dir = Math.atan2(p.y - sy, p.x - sx);
    this.fx.emit('hurt', p.x, p.y, dir, d, kind, 0, 10);
    this.shake = Math.max(this.shake, 3);
    this.hitstop = Math.max(this.hitstop, 0.05);
    p.iframes = this.real + 0.45;
    if (p.hp <= 0) {
      p.hp = 0; p.state = 'dead'; p.st = 0;
      this.fx.emit('deathPlayer', p.x, p.y);
      return true;
    }
    const armored = p.state === 'heavy' || p.state === 'skill' || p.state === 'slam';
    if (!armored) {
      setState(p, 'hurt');
      p.vx = Math.cos(dir) * 140; p.vy = Math.sin(dir) * 140;
      if (p.z > 0) p.vz = Math.min(p.vz, 0);
    }
    return true;
  }

  /** Byte wurde gewarnt: ein Angriff kommt gleich (für Perfekt-Ausweichen beim Dash-Start) */
  warn(e: Enemy, t: number): void {
    const p = this.player;
    if (t <= 0.2 && dist2(p.x, p.y, e.x, e.y) < 120 * 120) { p.threat = Math.max(p.threat, 0.2); p.threatId = e.idx; }
  }

  addShake(v: number): void { this.shake = Math.min(12, Math.max(this.shake, v)); }
}

export interface HitInfo {
  kind: 'slash' | 'skill' | 'dash' | 'dot' | 'ghost' | 'finisher' | 'takedown' | 'gadget';
  mult: number;
  dir: number;
  x: number; y: number;
  base?: number;
  knock?: number;
  stagger?: number;
  launch?: number;
  smash?: boolean;
  crit?: boolean;
  counter?: boolean;
  pierce?: number;
  status?: StatusId;
  statusT?: number;
  statusV?: number;
  unblockable?: boolean;
  color?: number;
  move?: string;
  style?: number;
}

const chronoBonus = (p: Player): number => (p.kat?.def.passive.kind === 'chrono' ? p.kat.def.passive.v[p.kat.evo] : 0);

export function setState(p: Player, s: PState): void { p.state = s; p.st = 0; p.hitIdx = 0; }

function perfectDodge(w: World, attacker: number): void {
  const p = w.player;
  if (p.overclock > 0.5) return;
  p.overclock = p.stats.overclockDur + chronoBonus(p) * 10;
  p.counter = 1.8;
  p.counterId = attacker;
  p.perfects++;
  p.ult = Math.min(100, p.ult + 10 * p.stats.ultRate);
  p.style += 35; p.rank = rankOf(p.style);
  p.dashCharges = Math.min(p.stats.dashMax, p.dashCharges + 1);
  w.hitstop = Math.max(w.hitstop, 0.06);
  w.zoomPunch = 1;
  w.fx.emit('perfect', p.x, p.y, 0, p.overclock);
}

// ====================================================================================== Byte
function updatePlayer(w: World, dt: number): void {
  const p = w.player, i = w.intent, b = w.buffer, now = w.real;
  if (!p.katanas.length) return;
  p.st += dt;
  // Zeiten
  if (p.dashCharges < p.stats.dashMax) { p.dashRecharge += dt; if (p.dashRecharge >= p.stats.dashCd) { p.dashRecharge = 0; p.dashCharges++; } }
  for (const k of p.katanas) { k.cd[0] = Math.max(0, k.cd[0] - dt); k.cd[1] = Math.max(0, k.cd[1] - dt); }
  for (const g of p.gadgets) if (g.charges < g.def.charges[g.level - 1]) { g.cd -= dt * (1 + p.stats.gadgetCdr); if (g.cd <= 0) { g.charges++; g.cd = g.def.cd[g.level - 1]; } }
  if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) p.combo = 0; }
  p.style = Math.max(0, p.style - dt * (5 + p.style * 0.07));
  p.rank = rankOf(p.style);
  if (p.overclock > 0) p.overclock -= dt;
  if (p.counter > 0) p.counter -= dt;
  if (p.threat > 0) p.threat -= dt;
  if (p.invisible > 0) p.invisible -= dt;
  if (p.phase > 0) p.phase -= dt;
  if (p.stats.regen > 0 && p.state !== 'dead') p.hp = Math.min(p.maxHp, p.hp + p.stats.regen * dt);
  if (i.attack) p.heavyHold += dt; else p.heavyHold = 0;
  // Zielrichtung
  if (i.point) p.aim = Math.atan2(i.py - p.y, i.px - p.x);
  else if (i.ax || i.ay) p.aim = Math.atan2(i.ay, i.ax);
  else if (i.mx || i.my) p.aim = Math.atan2(i.my, i.mx);
  if (p.state === 'dead' || p.state === 'victory') { p.vx *= 0.8; p.vy *= 0.8; return; }
  if (w.tactic) { planInput(w); move(w, dt, 0); return; }
  if (p.planIdx >= 0) { runPlan(w, dt); return; }

  const s = p.state;
  const inAttack = s === 'attack' || s === 'heavy' || s === 'launcher' || s === 'slam' || s === 'swap' || s === 'airAttack' || s === 'skill' || s === 'heavyCharge';
  // ---- Abbrüche: Dash und Fähigkeiten gehen (fast) immer
  const canCancel = s === 'move' || s === 'air' || (inAttack && p.st > 0.04) || (s === 'hurt' && p.st > 0.12) || s === 'hack';
  if (canCancel) {
    if (b.has('dash', now) && p.dashCharges > 0 && !(s === 'slam' && p.z > 0)) { b.take('dash', now); startDash(w); return; }
    if (b.take('skill1', now)) { if (castSkill(w, 0)) return; }
    if (b.take('skill2', now)) { if (castSkill(w, 1)) return; }
    if (b.take('ult', now)) { if (p.ult >= 100 && castUlt(w)) return; }
    if (b.take('gadget1', now) && p.gadgets[0]) { if (useGadget(w, 0)) return; }
    if (b.take('gadget2', now) && p.gadgets[1]) { if (useGadget(w, 1)) return; }
    if (b.take('swap', now) && p.katanas.length > 1) { swapKatana(w); return; }
  }
  switch (s) {
    case 'move': {
      move(w, dt, 1);
      if (p.chainGrace > 0) p.chainGrace -= dt; else p.chainIdx = -1;
      if (b.take('interact', now)) { if (tryInteract(w)) return; }
      if (b.take('launcher', now)) { startStep(w, 'launcher', p.kat.def.launcher); return; }
      if (b.take('slam', now)) { startStep(w, 'slam', p.kat.def.slam); return; }
      if (b.has('attack', now)) {
        b.take('attack', now);
        if (tryInteract(w, true)) return;
        const next = p.chainIdx + 1 >= p.kat.def.chain.length ? 0 : p.chainIdx + 1;
        p.chainIdx = next;
        startStep(w, 'attack', p.kat.def.chain[next]);
        return;
      }
      break;
    }
    case 'attack': case 'heavy': case 'launcher': case 'swap': case 'skill': {
      stepAttack(w, dt);
      const st = p.step!;
      const ready = p.st >= st.dur * (st.chainAt ?? 0.5) && p.hitIdx >= st.hits.length;
      if (s === 'attack' && p.heavyHold > 0.24 && p.chainIdx < 4 && p.st > 0.1) { setState(p, 'heavyCharge'); return; }
      if (ready && s !== 'skill') {
        if (b.take('launcher', now)) { startStep(w, 'launcher', p.kat.def.launcher); return; }
        if (b.take('slam', now)) { startStep(w, 'slam', p.kat.def.slam); return; }
        if (s === 'launcher' && b.has('attack', now)) { b.take('attack', now); jump(w); return; }
        if (b.has('attack', now) && s !== 'launcher') {
          b.take('attack', now);
          const next = s === 'attack' ? (p.chainIdx + 1) % p.kat.def.chain.length : 0;
          p.chainIdx = next;
          startStep(w, 'attack', p.kat.def.chain[next]);
          return;
        }
      }
      if (p.st >= st.dur) { p.chainGrace = s === 'attack' && p.chainIdx < 4 ? 0.32 : 0; if (p.chainIdx >= 4) p.chainIdx = -1; setState(p, 'move'); }
      break;
    }
    case 'heavyCharge': {
      move(w, dt, 0.3);
      p.face = p.aim;
      if (!w.intent.attack || p.st > 1.6) {
        const charge = clamp(p.st / 0.8, 0, 1);
        const base = p.kat.def.heavy;
        if (tryInteract(w, true, true)) return;
        startStep(w, 'heavy', base);
        p.heavyHold = 0;
        (p as Player & { charge?: number }).charge = charge;
      }
      break;
    }
    case 'air': {
      p.vz -= GRAVITY * 0.75 * dt; p.z += p.vz * dt;
      move(w, dt, 0.6);
      if (b.take('slam', now) || (b.has('attack', now) && p.airHits >= 4)) { b.take('attack', now); startStep(w, 'slam', p.kat.def.slam); p.vz = -460; return; }
      if (b.take('attack', now) && p.airHits < 4) { p.airHits++; startStep(w, 'airAttack', p.kat.def.air); p.vz = Math.max(p.vz, 40); return; }
      if (p.z <= 0) { p.z = 0; p.vz = 0; setState(p, 'move'); w.fx.emit('land', p.x, p.y); }
      break;
    }
    case 'airAttack': {
      p.vz -= GRAVITY * 0.25 * dt; p.z = Math.max(0, p.z + p.vz * dt);
      stepAttack(w, dt);
      const st = p.step!;
      if (p.st >= st.dur * (st.chainAt ?? 0.4) && p.hitIdx >= st.hits.length) {
        if (b.take('slam', now)) { startStep(w, 'slam', p.kat.def.slam); p.vz = -460; return; }
        if (b.has('attack', now) && p.airHits < 4) { b.take('attack', now); p.airHits++; startStep(w, 'airAttack', p.kat.def.air); p.vz = Math.max(p.vz, 40); return; }
      }
      if (p.st >= st.dur) setState(p, p.z > 0 ? 'air' : 'move');
      break;
    }
    case 'slam': {
      if (p.z > 0) {
        p.vz -= GRAVITY * 2 * dt; p.z += p.vz * dt;
        // gefangene Gegner mitreißen
        w.near(p.x, p.y, 40, (e) => { if (e.z > 4 && !e.def.fly) { e.vz = Math.min(e.vz, -380); e.smashed = true; } });
        p.st = Math.min(p.st, p.step!.hits[0] - 0.001);
        if (p.z <= 0) { p.z = 0; p.vz = 0; w.addShake(4); w.fx.emit('quake', p.x, p.y, 0, 48); }
      } else stepAttack(w, dt);
      if (p.st >= p.step!.dur) setState(p, 'move');
      break;
    }
    case 'dash': updateDash(w, dt); break;
    case 'hurt': {
      p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
      moveBy(w, p.vx * dt, p.vy * dt);
      if (p.z > 0) { p.vz -= GRAVITY * dt; p.z = Math.max(0, p.z + p.vz * dt); }
      if (p.st > 0.28) setState(p, 'move');
      break;
    }
    case 'takedown': case 'finisher': {
      const t = w.enemies[p.targetId];
      const hitAt = s === 'finisher' ? 0.32 : 0.22;
      if (t && t.alive && p.st >= hitAt && p.hitIdx === 0) {
        p.hitIdx = 1;
        const dir = Math.atan2(t.y - p.y, t.x - p.x);
        w.hitEnemy(t, { kind: s, mult: 99, base: Math.max(t.hp, 1) * 2, dir, x: p.x, y: p.y, crit: true, unblockable: true, knock: 60, move: s, style: s === 'finisher' ? 40 : 20 });
        if (t.alive && t.boss) { /* Bosse überleben */ } else if (t.alive) w.killEnemy(t, dir, 2);
        w.hitstop = Math.max(w.hitstop, s === 'finisher' ? 0.16 : 0.08);
        w.addShake(s === 'finisher' ? 6 : 2);
        if (s === 'finisher') p.finishers++; else p.takedowns++;
      }
      if (p.st >= (s === 'finisher' ? 0.62 : 0.42)) { setState(p, 'move'); w.slow = 1; w.slowT = 0; }
      break;
    }
    case 'hack': {
      const need = 0.75 / p.stats.hackSpeed;
      if (Math.hypot(w.intent.mx, w.intent.my) > 0.5 && p.st > 0.1) { setState(p, 'move'); break; }
      if (p.st >= need) { finishHack(w); setState(p, 'move'); }
      break;
    }
    case 'grapple': {
      const t = p.hackId >= 0 ? w.enemies[p.hackId] : null;
      const tx = t && t.alive ? t.x : p.dashSx, ty = t && t.alive ? t.y : p.dashSy;
      const d = Math.hypot(tx - p.x, ty - p.y);
      if (d < 18 || p.st > 0.5) { setState(p, 'move'); if (t && t.alive) { p.chainIdx = 3; startStep(w, 'attack', p.kat.def.chain[3]); } break; }
      const sp = 520 * dt;
      moveBy(w, ((tx - p.x) / d) * Math.min(sp, d - 16), ((ty - p.y) / d) * Math.min(sp, d - 16));
      p.face = Math.atan2(ty - p.y, tx - p.x);
      p.iframes = Math.max(p.iframes, w.real + 0.05);
      break;
    }
    default: break;
  }
}

/** Laufen mit sanfter Beschleunigung */
function move(w: World, dt: number, f: number): void {
  const p = w.player, i = w.intent;
  const sp = p.stats.speed * f * (w.mode === 'stealth' && !w.alarm ? 0.92 : 1);
  const tx = i.mx * sp, ty = i.my * sp;
  const acc = 1 - Math.exp(-dt * (Math.hypot(i.mx, i.my) > 0.1 ? 18 : 14));
  p.vx += (tx - p.vx) * acc; p.vy += (ty - p.vy) * acc;
  moveBy(w, p.vx * dt, p.vy * dt);
  if (Math.hypot(i.mx, i.my) > 0.15) p.face = Math.atan2(i.my, i.mx);
  if ((i.point || i.ax || i.ay) && w.mode !== 'stealth') p.face = Math.hypot(i.mx, i.my) > 0.15 && !i.point ? p.face : p.face;
}
export function moveBy(w: World, dx: number, dy: number): void {
  const p = w.player, out = [0, 0];
  // in Teilschritten, damit schnelle Dashes nicht durch Wände tunneln
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
  for (let k = 0; k < n; k++) {
    p.x += dx / n; p.y += dy / n;
    if (w.level.collide(p.x, p.y, p.r, out, p.phase > 0)) { p.x = out[0]; p.y = out[1]; }
  }
}

/** Zielhilfe: nächster Gegner in Blickrichtung (großzügig) */
export function aimAssist(w: World, range: number, cone: number): number {
  const p = w.player;
  if (w.assistK <= 0) return -1;
  cone *= 0.35 + 0.65 * w.assistK; range *= 0.75 + 0.25 * w.assistK;
  const base = (w.intent.point || w.intent.ax || w.intent.ay || w.intent.mx || w.intent.my) ? p.aim : p.face;
  let best = -1, bs = 1e9;
  w.near(p.x, p.y, range, (e) => {
    if (!w.targetable(e) || e.def.ai === 'camera') return;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    const d = Math.abs(angDiff(base, a));
    if (d > cone) return;
    const sc = Math.sqrt(dist2(p.x, p.y, e.x, e.y)) + d * 45 - (e.marked > 0 ? 20 : 0);
    if (sc < bs) { bs = sc; best = e.idx; }
  });
  return best;
}

function startStep(w: World, s: PState, step: AttackStep): void {
  const p = w.player;
  setState(p, s);
  p.step = step;
  p.swing++;
  // Zielhilfe und Konter nach Perfekt-Ausweichen
  let tgt = aimAssist(w, Math.max(80, step.range * 2.4), 1.15);
  if (p.counter > 0 && p.counterId >= 0 && w.enemies[p.counterId].alive) tgt = p.counterId;
  if (tgt >= 0) {
    const e = w.enemies[tgt];
    p.face = Math.atan2(e.y - p.y, e.x - p.x);
    p.targetId = tgt;
    if (p.counter > 0 && tgt === p.counterId) {
      // Konter: blitzschnell an den Angreifer heran
      const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y));
      const go = Math.max(0, d - e.r - p.r - 8);
      moveBy(w, Math.cos(p.face) * go, Math.sin(p.face) * go);
      w.fx.emit('dash', p.x, p.y, p.face, go, 'counter');
    }
  } else {
    p.targetId = -1;
    if (w.intent.point || w.intent.ax || w.intent.ay) p.face = p.aim;
  }
  w.fx.emit('slash', p.x, p.y, p.face, step.range, step.anim, 0, p.z, 0, 0, p.active);
}

function stepAttack(w: World, dt: number): void {
  const p = w.player, st = p.step!;
  // sanfte Vorwärtsbewegung, stoppt vor dem Ziel
  const lungeT = st.dur * 0.4;
  if (p.st < lungeT && st.lunge > 0) {
    let sp = (st.lunge / lungeT) * dt * (p.counter > 0 ? 1.5 : 1);
    if (p.targetId >= 0) { const e = w.enemies[p.targetId]; if (e.alive) { const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y)) - e.r - p.r - 6; sp = Math.max(0, Math.min(sp, d)); } }
    moveBy(w, Math.cos(p.face) * sp, Math.sin(p.face) * sp);
  }
  p.vx *= 0.8; p.vy *= 0.8;
  // leichte Lenkung während des Ausholens
  if (p.st < st.hits[0] && (w.intent.mx || w.intent.my) && p.targetId < 0) p.face = wrap(p.face + angDiff(p.face, Math.atan2(w.intent.my, w.intent.mx)) * Math.min(1, dt * 8));
  while (p.hitIdx < st.hits.length && p.st >= st.hits[p.hitIdx]) { doHit(w, st); p.hitIdx++; }
}

/** Trefferprüfung eines Hiebs (Sektor um Byte) */
function doHit(w: World, st: AttackStep): void {
  const p = w.player, kat = p.kat;
  const range = st.range;
  const half = (st.arc / 2) * (Math.PI / 180);
  let any = false, stop = 0, kills = 0;
  const charge = p.state === 'heavy' ? ((p as Player & { charge?: number }).charge ?? 0) : 0;
  const counter = p.counter > 0;
  const air = p.state === 'airAttack';
  const smash = !!st.smash;
  const mult = st.dmg * (p.state === 'heavy' ? p.stats.heavyDmg * (1 + charge * 0.6) : p.state === 'launcher' ? p.stats.launcherDmg : 1);
  w.near(p.x, p.y, range + 4, (e) => {
    if (!w.targetable(e) || e.lastSwing === p.swing) return;
    if (e.def.ai === 'camera' && p.z < 8) { /* Kameras hängen hoch, aber treffbar */ }
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    if (st.arc < 360 && Math.abs(angDiff(p.face, a)) > half + 0.15) return;
    const dz = e.z - p.z;
    if (air ? Math.abs(dz) > 30 : (dz > 36 && !smash)) return;
    e.lastSwing = p.swing;
    const before = e.alive;
    w.hitEnemy(e, {
      kind: 'slash', mult, dir: a, x: p.x, y: p.y, knock: st.knock * (1 + charge), stagger: st.stagger, launch: st.launch, smash, counter,
      status: st.status && w.rng.chance(st.status.chance) ? st.status.id : undefined, statusT: st.status?.t,
      color: 0, move: st.anim, style: p.state === 'heavy' ? 14 : p.state === 'launcher' ? 12 : air ? 11 : 6,
    });
    if (before && !e.alive) kills++;
    any = true;
    stop = Math.max(stop, st.stop * (1 + charge * 0.6) * (counter ? 2 : 1));
  });
  if (any) {
    w.hitstop = Math.max(w.hitstop, stop + (kills > 1 ? 0.02 : 0));
    w.addShake(st.shake * (1 + charge));
    if (counter) { p.counter = 0; w.zoomPunch = 1.2; }
    if (air) p.airHitsTotal++;
  }
  w.fx.emit('arc', p.x, p.y, p.face, range, st.anim, 0, p.z, st.arc, any ? 1 : 0, p.active);
  void kat;
}

function jump(w: World): void {
  const p = w.player;
  setState(p, 'air');
  p.vz = 300;
  p.airHits = 0;
  // zum hochgeschleuderten Ziel hin
  const t = p.targetId >= 0 ? w.enemies[p.targetId] : null;
  if (t && t.alive) { const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y)); if (d > 14) moveBy(w, ((t.x - p.x) / d) * (d - 12), ((t.y - p.y) / d) * (d - 12)); }
  w.fx.emit('dash', p.x, p.y, -Math.PI / 2, 20, 'jump');
}

// ---------------------------------------------------------------------- Dash
function startDash(w: World): void {
  const p = w.player, i = w.intent;
  p.dashCharges--;
  p.dashes++;
  const perfect = p.threat > 0;
  const dir = i.mx || i.my ? Math.atan2(i.my, i.mx) : p.aim;
  if (p.z > 0) { p.z = Math.max(0, p.z); }
  p.dashDx = Math.cos(dir); p.dashDy = Math.sin(dir);
  p.dashSx = p.x; p.dashSy = p.y;
  p.face = dir;
  setState(p, 'dash');
  p.dashT = 0;
  p.swing++;
  p.iframes = w.real + DASH_TIME + 0.06;
  p.vz = 0;
  // Trugbild am Startpunkt
  w.ghost(p.x, p.y, p.face, 1.7, p.stats.afterimage);
  w.fx.emit('dash', p.x, p.y, dir, p.stats.dashDist, '', 0, 0);
  if (perfect) perfectDodge(w, p.threatId);
  p.threat = 0;
}
function updateDash(w: World, dt: number): void {
  const p = w.player;
  p.dashT += dt;
  const sp = p.stats.dashDist / DASH_TIME;
  const x0 = p.x, y0 = p.y;
  moveBy(w, p.dashDx * sp * dt, p.dashDy * sp * dt);
  if (p.z > 0) { p.z = Math.max(0, p.z - 200 * dt); }
  // Dash durch Gegner schneidet sie an
  w.near((x0 + p.x) / 2, (y0 + p.y) / 2, 30, (e) => {
    if (!w.targetable(e) || e.lastSwing === p.swing) return;
    if (segDist2(e.x, e.y, x0, y0, p.x, p.y) > (e.r + 7) * (e.r + 7)) return;
    e.lastSwing = p.swing;
    w.hitEnemy(e, { kind: 'dash', mult: 0.55, dir: Math.atan2(p.dashDy, p.dashDx) + Math.PI / 2, x: p.x - p.dashDx * 20, y: p.y - p.dashDy * 20, knock: 30, stagger: 0.25, status: 'shock', statusT: 1.2, move: 'dash', style: 7 });
    w.fx.emit('cut', e.x, e.y, Math.atan2(p.dashDy, p.dashDx), 1);
  });
  // Passive der Plasmasichel: Plasmaspur
  if (p.kat.def.passive.kind === 'dashTrail' && w.frame % 3 === 0) {
    const a = w.area('trail', p.x, p.y, 10, 1.2, 0.25 * p.kat.def.passive.v[p.kat.evo]);
    if (a) a.color = 0xa46bff;
  }
  if (p.dashT >= DASH_TIME) {
    setState(p, 'move');
    p.vx = p.dashDx * p.stats.speed * 1.1; p.vy = p.dashDy * p.stats.speed * 1.1;
  }
}

// ---------------------------------------------------------------------- Wechsel
function swapKatana(w: World): void {
  const p = w.player;
  const mid = (p.state === 'attack' || p.state === 'move') && (p.chainIdx >= 0 || p.chainGrace > 0) && p.combo > 0;
  p.active = 1 - p.active;
  p.swaps++;
  w.fx.emit('swap', p.x, p.y, p.face, p.active, p.kat.def.id);
  if (mid) {
    // Wechselhieb: neuer Katana-Stil mitten in der Combo
    p.chainIdx = -1;
    startStep(w, 'swap', p.kat.def.swap);
    p.style += 20;
  }
}

// ---------------------------------------------------------------------- Interaktion, Hacken
function finishHack(w: World): void {
  const p = w.player;
  p.hacks++;
  if (p.hackId >= 1000) {
    const m = w.level.markers[p.hackId - 1000];
    if (m) { m.data = 'hacked'; applyMarkerHack(w, p.hackId - 1000); w.fx.emit('hack', m.x, m.y, 0, 1, m.kind, 0, 0, 0, 0, p.hackId - 1000); }
  } else if (p.hackId >= 0) {
    const e = w.enemies[p.hackId];
    if (e.alive) { applyStatus(w, e, 'hacked', 20); w.fx.emit('hack', e.x, e.y, 0, 0, e.def.id, 0, 0, 0, 0, e.idx); }
  }
  p.hackId = -1;
}

// ---------------------------------------------------------------------- Taktik-Modus
function planInput(w: World): void {
  const p = w.player, b = w.buffer, now = w.real, i = w.intent;
  if (p.plan.length >= p.stats.tacticSlots) return;
  const tx = i.point ? i.px : p.x + Math.cos(p.aim) * 60, ty = i.point ? i.py : p.y + Math.sin(p.aim) * 60;
  const last = p.plan.length ? p.plan[p.plan.length - 1] : { x: p.x, y: p.y };
  if (b.take('attack', now)) {
    const e = w.nearest(tx, ty, 26, (x) => w.targetable(x));
    if (e) p.plan.push({ kind: 'strike', x: e.x, y: e.y, id: e.idx, g: 0 });
    else p.plan.push({ kind: 'dash', x: tx, y: ty, id: -1, g: 0 });
  } else if (b.take('dash', now)) {
    p.plan.push({ kind: 'dash', x: tx, y: ty, id: -1, g: 0 });
  } else if (b.take('gadget1', now) && p.gadgets[0]) p.plan.push({ kind: 'gadget', x: tx, y: ty, id: -1, g: 0 });
  else if (b.take('gadget2', now) && p.gadgets[1]) p.plan.push({ kind: 'gadget', x: tx, y: ty, id: -1, g: 1 });
  else if (b.take('interact', now)) {
    const e = w.nearest(tx, ty, 30, (x) => !!x.def.hackable);
    if (e) p.plan.push({ kind: 'hack', x: e.x, y: e.y, id: e.idx, g: 0 });
  }
  void last;
}
function startPlanAction(w: World): void {
  const p = w.player;
  const a = p.plan[p.planIdx];
  if (!a) { p.planIdx = -1; p.plan = []; return; }
  p.st = 0;
  w.fx.emit('text', a.x, a.y, 0, p.planIdx, 'plan');
}
/** Plan als fließende Kette ausführen: Dash-Wege, Hiebe (lautlos von hinten), Gadgets, Hacks */
function runPlan(w: World, dt: number): void {
  const p = w.player;
  const a = p.plan[p.planIdx];
  if (!a) { p.planIdx = -1; p.plan = []; setState(p, 'move'); return; }
  const next = () => { p.planIdx++; if (p.planIdx >= p.plan.length) { p.planIdx = -1; p.plan = []; setState(p, 'move'); } else startPlanAction(w); };
  p.st += dt;
  p.iframes = Math.max(p.iframes, w.real + 0.05);
  if (a.kind === 'gadget') { useGadget(w, a.g, a.x, a.y); next(); return; }
  const t = a.id >= 0 ? w.enemies[a.id] : null;
  const tx = t && t.alive ? t.x : a.x, ty = t && t.alive ? t.y : a.y;
  const d = Math.hypot(tx - p.x, ty - p.y);
  const stopAt = a.kind === 'dash' ? 2 : (t?.r ?? 6) + p.r + 4;
  if (d > stopAt && p.st < 0.7) {
    const sp = 460 * dt;
    p.face = Math.atan2(ty - p.y, tx - p.x);
    moveBy(w, ((tx - p.x) / d) * Math.min(sp, d - stopAt), ((ty - p.y) / d) * Math.min(sp, d - stopAt));
    if (w.frame % 4 === 0) w.ghost(p.x, p.y, p.face, 0.5, 0);
    p.state = 'dash';
    return;
  }
  if (a.kind === 'strike' && t && t.alive) {
    const unaware = t.alert < 2;
    const dir = Math.atan2(t.y - p.y, t.x - p.x);
    if (unaware || t.hp <= t.maxHp * 0.5) { w.hitEnemy(t, { kind: 'takedown', mult: 99, base: t.hp * 2, dir, x: p.x, y: p.y, crit: true, unblockable: true, move: 'plan', style: 25 }); if (t.alive && !t.boss) w.killEnemy(t, dir, 2); p.takedowns++; }
    else w.hitEnemy(t, { kind: 'slash', mult: 2.4, dir, x: p.x, y: p.y, knock: 80, stagger: 0.6, unblockable: true, move: 'plan', style: 18 });
    w.hitstop = Math.max(w.hitstop, 0.07);
    w.fx.emit('slash', p.x, p.y, dir, 34, 'atk3', 0, 0, 0, 0, p.active);
  } else if (a.kind === 'hack' && t && t.alive) {
    applyStatus(w, t, 'hacked', 20);
    w.fx.emit('hack', t.x, t.y, 0, 0, t.def.id, 0, 0, 0, 0, t.idx);
  }
  next();
}
export { updatePlayer };
