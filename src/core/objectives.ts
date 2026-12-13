/**
 * Einsatz-Regeln: was in einem Einsatz zu tun ist, wann er gewonnen oder verloren ist und wie er bewertet wird.
 * Ein Regelwerk je Einsatzart (Wellen, Verfolgung, Zeitrennen, Verteidigung, Schleichen, Boss, Training, Endlos).
 * Rein (kein Phaser): dieselben Regeln laufen im Spiel, im Bot-Test und in der Balance-Simulation.
 */
import { spawnBoss } from './boss';
import { bossById } from '../data/bosses';
import type { World } from './world';
import type { MissionType, StealthGoal } from './types';
import type { Marker } from './level';
import { WaveDirector, type WaveSpec } from './waves';
import { dist2 } from './math';
import { raiseAlarm } from './stealth';

export interface RulesSpec {
  type: MissionType;
  goal?: StealthGoal;
  /** Wellen / Ziele / Sekunden je nach Art */
  size: number;
  /** Gegner-Mischung [id, Gewicht] */
  mix: [string, number][];
  boss?: string;
  /** Zielzeit (s) für die Wertung */
  par: number;
  act?: number;
  /** feste Wellen statt aus der Mischung erzeugter */
  waves?: WaveSpec[];
}

/** Anzeige für das HUD: Text-Schlüssel und Werte */
export interface ObjectiveView { key: string; vars: Record<string, string | number>; timer: number; bar: number; }

/** Wellen aus einer Mischung: wachsende Größe, spätere Wellen mit Elite */
export function buildWaves(mix: [string, number][], count: number, act = 1, seed = 1): WaveSpec[] {
  const total = mix.reduce((s, [, w]) => s + w, 0) || 1;
  const out: WaveSpec[] = [];
  let r = seed;
  const rnd = (): number => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let i = 0; i < count; i++) {
    const size = Math.round(7 + i * 3.2 + act * 2.5);
    const groups = new Map<string, number>();
    for (let k = 0; k < size; k++) {
      let x = rnd() * total;
      for (const [id, wgt] of mix) { x -= wgt; if (x <= 0) { groups.set(id, (groups.get(id) ?? 0) + 1); break; } }
    }
    out.push({ groups: [...groups], elite: Math.min(0.3, i * 0.04 + (act - 1) * 0.05), delay: 34 });
  }
  return out;
}

export class MissionRules {
  win = false;
  lose = false;
  /** Grund der Niederlage (Text-Schlüssel) */
  loseWhy = '';
  director: WaveDirector | null = null;
  timer = 0;
  /** verbleibende Zeit (Verfolgung, Rennen), Verteidigung: zu haltende Zeit */
  limit = 0;
  done = 0;
  need = 0;
  /** Verteidigung: Kern-Lebenspunkte 0..1 */
  coreHp = 1;
  coreX = 0; coreY = 0;
  /** Zeitrennen: aktueller Kontrollpunkt */
  checkpoints: Marker[] = [];
  private stage = 0;
  private targetId = -1;
  private reinforceT = 0;
  private reinforcements = 0;
  hostages: number[] = [];
  private lastGoal: Marker | null = null;
  bossId = -1;

  constructor(readonly w: World, readonly spec: RulesSpec) {}

  /** Einmal nach dem Erzeugen der Welt */
  setup(): void {
    const w = this.w, s = this.spec, L = w.level;
    const act = s.act ?? 1;
    const keep = new Set<string>();
    switch (s.type) {
      case 'waves':
        this.director = new WaveDirector(s.waves ?? buildWaves(s.mix, Math.max(1, s.size), act, w.rng.int(1, 1e6)));
        this.need = this.director.total;
        break;
      case 'endless':
        this.director = new WaveDirector(s.waves ?? buildWaves(s.mix, 10, act + 1, w.rng.int(1, 1e6)), true);
        break;
      case 'defense': {
        this.director = new WaveDirector(buildWaves(s.mix, 99, act, w.rng.int(1, 1e6)), true);
        const c = L.markersOf('center')[0] ?? { x: L.sx, y: L.sy };
        this.coreX = c.x; this.coreY = c.y;
        this.limit = s.size;
        L.props.push({ model: 'core', x: c.x, y: c.y, rot: 0 });
        L.lights.push({ x: c.x, y: c.y, r: 90, color: 0x3ff0ff, kind: 'neon', a: 0, flicker: 0, on: true });
        break;
      }
      case 'chase': {
        // Kurier flieht mit dem ECHO-Paket, Begleitschutz hält Byte auf
        const far = this.farMarker('spawn');
        const e = w.spawnEnemy('courier', far.x, far.y, { spawnT: 0 });
        if (e) { this.targetId = e.idx; e.alert = 2; e.hp = e.maxHp = e.maxHp * (1 + act * act * 0.6); } // Byte wird pro Akt deutlich stärker
        this.director = new WaveDirector(buildWaves(s.mix, 99, act, w.rng.int(1, 1e6)).map((v) => ({ ...v, delay: 14 })), true);
        this.limit = s.size;
        this.need = 1;
        break;
      }
      case 'race': {
        const pts = L.markersOf('spawn').slice();
        // Kontrollpunkte reihum, jeweils weit vom vorigen
        let from = { x: L.sx, y: L.sy };
        const n = Math.max(3, Math.min(8, s.size));
        for (let i = 0; i < n && pts.length; i++) {
          pts.sort((a, b) => dist2(b.x, b.y, from.x, from.y) - dist2(a.x, a.y, from.x, from.y));
          const pick = pts.splice(Math.min(pts.length - 1, w.rng.int(0, 2)), 1)[0];
          this.checkpoints.push(pick);
          from = pick;
        }
        this.need = this.checkpoints.length;
        this.limit = s.par * 1.35;
        this.director = new WaveDirector(buildWaves(s.mix, 99, act, w.rng.int(1, 1e6)).map((v) => ({ ...v, delay: 12 })), true);
        break;
      }
      case 'boss': {
        const c = L.markersOf('center')[0] ?? { x: L.sx, y: L.sy - 80 };
        const b = (s.boss && bossById(s.boss) ? spawnBoss(w, s.boss, c.x, c.y - 40) : null) ?? w.spawnEnemy(s.boss ?? 'golem', c.x, c.y - 40, { spawnT: 1.2 });
        if (b) { this.bossId = b.idx; b.alert = 2; }
        this.need = 1;
        break;
      }
      case 'stealth': {
        w.mode = 'stealth';
        const goal = s.goal ?? 'steal';
        // Wachen auf Rundgängen
        const guards = L.markersOf('guard');
        const total = s.mix.reduce((t, [, g]) => t + g, 0) || 1;
        for (const m of guards) {
          let x = w.rng.next() * total, id = 'guard';
          for (const [mid, g] of s.mix) { x -= g; if (x <= 0) { id = mid; break; } }
          const e = w.spawnEnemy(id, m.x, m.y, { spawnT: 0 });
          if (!e) continue;
          e.patrol = (m.data ?? '').split(',').map(Number).filter((v) => Number.isFinite(v));
          e.homeFace = e.face = w.rng.range(0, Math.PI * 2);
        }
        for (const m of L.markersOf('camera')) { const e = w.spawnEnemy('camera', m.x, m.y, { spawnT: 0 }); if (e) e.homeFace = e.face = m.a ?? 0; }
        const n = Math.max(1, Math.min(goal === 'rescue' ? 2 : 3, s.size));
        if (goal === 'steal') { keep.add('core'); this.need = 1; }
        if (goal === 'cut') { keep.add('terminal'); this.need = Math.min(n, L.markersOf('terminal').length); }
        if (goal === 'sabotage') { keep.add('panel'); this.need = Math.min(n, L.markersOf('panel').length); }
        if (goal === 'rescue') {
          for (const m of L.markersOf('hostage').slice(0, n)) { const e = w.spawnEnemy('hostage', m.x, m.y, { spawnT: 0 }); if (e) this.hostages.push(e.idx); }
          this.need = this.hostages.length;
        }
        // nicht gebrauchte Ziel-Kandidaten entfernen (Türen und Lichter bleiben)
        const drop = ['core', 'terminal', 'panel', 'hostage'].filter((k) => !keep.has(k));
        for (let i = L.markers.length - 1; i >= 0; i--) if (drop.includes(L.markers[i].kind)) L.markers.splice(i, 1);
        if (goal === 'cut' || goal === 'sabotage') { const kind = goal === 'cut' ? 'terminal' : 'panel'; const ms = L.markersOf(kind); for (const m of ms.slice(this.need)) L.markers.splice(L.markers.indexOf(m), 1); }
        break;
      }
      case 'training': {
        for (let i = 0; i < 3; i++) { const e = w.spawnEnemy('dummy', L.sx + 60 + i * 30, L.sy - 30 + i * 30, { spawnT: 0 }); if (e) e.alert = 2; }
        break;
      }
    }
  }

  private farMarker(kind: string): Marker {
    const L = this.w.level, p = this.w.player;
    let best: Marker = { kind, x: L.sx, y: L.sy }, bd = -1;
    for (const m of L.markersOf(kind)) { const d = dist2(m.x, m.y, p.x, p.y); if (d > bd) { bd = d; best = m; } }
    return best;
  }

  update(dt: number): void {
    const w = this.w, p = w.player, s = this.spec;
    if (this.win || this.lose) return;
    this.timer += dt;
    this.director?.update(w, dt);
    if (p.state === 'dead') { this.lose = true; this.loseWhy = 'obj.lose.dead'; return; }
    switch (s.type) {
      case 'waves':
        this.done = Math.max(0, this.director!.wave);
        if (this.director!.done && w.alive === 0) this.win = true;
        break;
      case 'endless': this.done = this.director!.count; break;
      case 'defense': {
        // Echos am Kern saugen Daten ab
        let near = 0;
        w.near(this.coreX, this.coreY, 34, (e) => { if (w.hostile(e)) near++; });
        this.coreHp = Math.max(0, this.coreHp - near * dt * 0.012);
        if (this.coreHp <= 0) { this.lose = true; this.loseWhy = 'obj.lose.core'; }
        else if (this.timer >= this.limit) { this.win = true; for (const e of w.enemies) if (e.alive && w.hostile(e)) w.killEnemy(e, 0, 0); }
        break;
      }
      case 'chase': {
        const t = w.enemies[this.targetId];
        if (!t || !t.alive) { this.done = 1; this.win = true; break; }
        if (this.timer >= this.limit) { this.lose = true; this.loseWhy = 'obj.lose.escaped'; }
        break;
      }
      case 'race': {
        const c = this.checkpoints[this.stage];
        if (c && dist2(c.x, c.y, p.x, p.y) < 28 * 28) {
          this.stage++; this.done = this.stage;
          this.limit += 4;
          w.fx.emit('objective', c.x, c.y, 0, this.stage, 'check');
          if (this.stage >= this.checkpoints.length) this.win = true;
        }
        if (!this.win && this.timer >= this.limit) { this.lose = true; this.loseWhy = 'obj.lose.time'; }
        break;
      }
      case 'boss': {
        const b = w.enemies[this.bossId];
        if (this.timer > 2 && (!b || !b.alive)) { this.done = 1; this.win = true; }
        break;
      }
      case 'stealth': this.updateStealth(dt); break;
    }
  }

  private updateStealth(dt: number): void {
    const w = this.w, p = w.player, L = w.level, goal = this.spec.goal ?? 'steal';
    // Alarm: Verstärkung durch die nächste Tür
    if (w.alarm > 0) {
      this.reinforceT -= dt;
      if (this.reinforceT <= 0 && this.reinforcements < 3) {
        this.reinforceT = 18; this.reinforcements++;
        const doors = L.markersOf('doorway').sort((a, b) => dist2(a.x, a.y, p.x, p.y) - dist2(b.x, b.y, p.x, p.y));
        const d = doors[Math.min(doors.length - 1, 2)];
        if (d) for (let i = 0; i < 2 + (this.spec.act ?? 1); i++) { const e = w.spawnEnemy(i % 2 ? 'patrol' : 'guard', d.x + (i - 1) * 8, d.y, { spawnT: 0.4 }); if (e) { e.alert = 2; raiseAlarm(w, e); } }
      }
    } else this.reinforceT = Math.min(this.reinforceT, 4);
    const exit = L.markersOf('exit')[0];
    const atExit = !!exit && dist2(exit.x, exit.y, p.x, p.y) < 26 * 26;
    switch (goal) {
      case 'steal': {
        const core = L.markersOf('core')[0];
        this.done = core && core.data === 'taken' ? 1 : 0;
        this.stage = this.done;
        if (this.done && atExit) this.win = true;
        break;
      }
      case 'cut': case 'sabotage': {
        const kind = goal === 'cut' ? 'terminal' : 'panel';
        this.done = L.markersOf(kind).filter((m) => m.data === 'hacked').length;
        this.stage = this.done >= this.need ? 1 : 0;
        if (this.stage && atExit) this.win = true;
        break;
      }
      case 'rescue': {
        let freed = 0, lost = 0;
        for (const i of this.hostages) { const e = w.enemies[i]; if (!e.alive) lost++; else if (e.a > 0) freed++; }
        this.done = freed;
        if (lost) { this.lose = true; this.loseWhy = 'obj.lose.hostage'; break; }
        this.stage = freed >= this.need ? 1 : 0;
        if (this.stage && atExit && this.hostages.every((i) => dist2(w.enemies[i].x, w.enemies[i].y, p.x, p.y) < 90 * 90)) this.win = true;
        break;
      }
    }
  }

  /** Wo Byte hin muss (für Zielpfeil); null = kein bestimmtes Ziel */
  target(): { x: number; y: number } | null {
    const w = this.w, L = w.level, s = this.spec;
    switch (s.type) {
      case 'race': return this.checkpoints[this.stage] ?? null;
      case 'chase': { const t = w.enemies[this.targetId]; return t?.alive ? t : null; }
      case 'defense': return { x: this.coreX, y: this.coreY };
      case 'boss': { const b = w.enemies[this.bossId]; return b?.alive ? b : null; }
      case 'stealth': {
        if (this.stage >= 1) return L.markersOf('exit')[0] ?? null;
        const goal = s.goal ?? 'steal';
        const kind = goal === 'steal' ? 'core' : goal === 'cut' ? 'terminal' : goal === 'sabotage' ? 'panel' : '';
        const p = w.player;
        if (goal === 'rescue') { let best: { x: number; y: number } | null = null, bd = 1e12; for (const i of this.hostages) { const e = w.enemies[i]; if (e.alive && e.a <= 0) { const d = dist2(e.x, e.y, p.x, p.y); if (d < bd) { bd = d; best = e; } } } return best; }
        // Das gewählte Ziel bleibt, bis es erledigt ist: Luftlinie und Weg um Wände herum weichen stark ab, sonst springt der Zielpfeil hin und her
        const open = (m: Marker | null) => !!m && m.data !== 'hacked' && m.data !== 'taken';
        if (open(this.lastGoal) && this.lastGoal!.kind === kind) return this.lastGoal;
        let best: Marker | null = null, bd = 1e12;
        for (const m of L.markersOf(kind)) if (open(m)) { const d = dist2(m.x, m.y, p.x, p.y); if (d < bd) { bd = d; best = m; } }
        this.lastGoal = best;
        return best;
      }
    }
    return null;
  }

  view(): ObjectiveView {
    const s = this.spec;
    const remain = Math.max(0, this.limit - this.timer);
    switch (s.type) {
      case 'waves': return { key: 'obj.waves', vars: { n: Math.min(this.need, this.done + 1), m: this.need }, timer: -1, bar: -1 };
      case 'endless': return { key: 'obj.endless', vars: { n: this.done }, timer: this.timer, bar: -1 };
      case 'defense': return { key: 'obj.defense', vars: {}, timer: remain, bar: this.coreHp };
      case 'chase': return { key: 'obj.chase', vars: {}, timer: remain, bar: -1 };
      case 'race': return { key: 'obj.race', vars: { n: this.done, m: this.need }, timer: remain, bar: -1 };
      case 'boss': return { key: 'obj.boss', vars: {}, timer: -1, bar: -1 };
      case 'training': return { key: 'obj.training', vars: {}, timer: -1, bar: -1 };
      case 'stealth': {
        const goal = s.goal ?? 'steal';
        if (this.stage >= 1) return { key: 'obj.exit', vars: {}, timer: -1, bar: -1 };
        return { key: 'obj.' + goal, vars: { n: this.done, m: this.need }, timer: -1, bar: -1 };
      }
    }
    return { key: '', vars: {}, timer: -1, bar: -1 };
  }
}

/** Wertung S bis D aus Zeit, Treffern, Stil und (beim Schleichen) Unentdecktheit */
export interface RateInput { type: MissionType; time: number; par: number; dmgTaken: number; maxHp: number; style: number; maxCombo: number; alarms: number; detected: boolean; takedowns: number; kills: number; }
export function rateMission(r: RateInput): { score: number; rank: string } {
  let score = 0;
  const timeF = Math.max(0, Math.min(1.2, r.par / Math.max(1, r.time)));
  score += timeF * 30;
  score += Math.max(0, 25 - (r.dmgTaken / Math.max(1, r.maxHp)) * 25);
  if (r.type === 'stealth') {
    score += r.detected ? 0 : 30;
    score += Math.max(0, 15 - r.alarms * 8);
    score += Math.min(10, r.takedowns * 2);
  } else {
    score += Math.min(30, r.style / 400);
    score += Math.min(15, r.maxCombo / 4);
  }
  const s = Math.round(score);
  const rank = s >= 88 ? 'S' : s >= 72 ? 'A' : s >= 55 ? 'B' : s >= 38 ? 'C' : 'D';
  return { score: s, rank };
}
