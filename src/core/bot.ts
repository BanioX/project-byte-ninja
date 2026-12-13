/**
 * Kampf-Bot: spielt Byte für Simulation, Balance-Tests, Trailer und Anziehungsmodus.
 * Geht auf den nächsten Gegner zu, schlägt Ketten, weicht Ausholbewegungen per Dash aus (Perfekt-Ausweichen),
 * setzt Fähigkeiten, Ultimative und Gadgets ein, wechselt Katanas für Wechselhiebe, nutzt Aufwärts-/Abwärtshieb.
 * skill 0..1: wie gut der Bot reagiert (Reaktionszeit, Fehler).
 */
import type { World } from './world';
import type { Intent } from './intent';
import { emptyIntent } from './intent';
import type { Enemy } from './entities';
import { TILE, T_FREE, T_DOOR } from './level';

export class Bot {
  private i: Intent = emptyIntent();
  private holdT = 0;
  private dodgeCd = 0;
  private wander = 0;
  private hitCount = 0;
  /** Einsatzziel (aus MissionRules.target()): ein Gegner wird bevorzugt verfolgt, ein Punkt angelaufen und benutzt */
  goal: { x: number; y: number } | null = null;
  private useT = 0;
  /** Flussfeld vom Ziel aus (Wegsuche um Wände) */
  private field: Int16Array | null = null;
  private fieldTile = -1;
  private fieldT = -9;
  private dir = [0, 0];
  private door = false;
  constructor(public skill = 0.8, private seed = 1) {}
  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  /** Richtung zu (tx, ty) um Wände herum; nah und frei: direkt */
  private steer(w: World, tx: number, ty: number): number[] {
    const p = w.player, L = w.level, out = this.dir;
    const d = Math.hypot(tx - p.x, ty - p.y) || 1;
    out[0] = (tx - p.x) / d; out[1] = (ty - p.y) / d;
    if (d < 40) return out;
    const goal = Math.floor(ty / TILE) * L.cols + Math.floor(tx / TILE);
    if (goal < 0 || goal >= L.tiles.length) return out;
    if (!this.field || this.field.length !== L.tiles.length) this.field = new Int16Array(L.tiles.length);
    if (goal !== this.fieldTile || w.time - this.fieldT > 1.5) {
      this.fieldTile = goal; this.fieldT = w.time;
      const f = this.field; f.fill(32767);
      const q = new Int32Array(L.tiles.length);
      let h = 0, t = 0;
      f[goal] = 0; q[t++] = goal;
      while (h < t) {
        const c = q[h++], cx = c % L.cols, cy = (c / L.cols) | 0, nd = f[c] + 1;
        for (let k = 0; k < 4; k++) {
          const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= L.cols || ny >= L.rows) continue;
          const n = ny * L.cols + nx;
          const v = L.tiles[n];
          if (v !== T_FREE && v !== T_DOOR) continue;
          const nd2 = v === T_DOOR ? nd + 2 : nd;
          if (f[n] <= nd2) continue;
          f[n] = nd2; q[t++] = n;
        }
      }
    }
    const f = this.field, cx = Math.floor(p.x / TILE), cy = Math.floor(p.y / TILE);
    let best = f[cy * L.cols + cx] ?? 32767, bx = 0, by = 0;
    if (best <= 1) return out;
    for (let k = 0; k < 8; k++) {
      const dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dy = [0, 0, 1, -1, 1, -1, 1, -1][k];
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= L.cols || ny >= L.rows) continue;
      if (k >= 4 && (L.tiles[cy * L.cols + nx] !== 0 || L.tiles[ny * L.cols + cx] !== 0)) continue;
      const v = f[ny * L.cols + nx];
      if (v < best) { best = v; bx = dx; by = dy; }
    }
    // Tür im Weg: hacken (Interagieren)
    this.door = !!(bx || by) && L.tiles[(cy + by) * L.cols + cx + bx] === T_DOOR;
    if (bx || by) {
      const x2 = (cx + bx + 0.5) * TILE, y2 = (cy + by + 0.5) * TILE, d2 = Math.hypot(x2 - p.x, y2 - p.y) || 1;
      out[0] = (x2 - p.x) / d2; out[1] = (y2 - p.y) / d2;
    }
    return out;
  }

  think(w: World, dt: number): Intent {
    const i = this.i, p = w.player;
    i.attackP = i.attackR = i.launcher = i.slam = i.dash = i.skill1 = i.skill2 = i.ult = i.gadget1 = i.gadget2 = i.swap = i.interact = i.tactic = false;
    i.point = false; i.ax = i.ay = 0;
    this.dodgeCd -= dt;
    // Hacken nicht durch Bewegung abbrechen
    if (p.state === 'hack') { i.mx = i.my = 0; i.attack = false; return i; }
    // Ziel: nächster bedrohlicher Gegner
    let best: Enemy | null = null, bd = 1e9, threats = 0, near = 0;
    for (const e of w.enemies) {
      if (!e.alive || e.hacked > 0 || e.def.role === 'special' || e.spawnT > 0) continue;
      let d = Math.hypot(e.x - p.x, e.y - p.y);
      // hinter einer Wand: zählt als weit weg (sonst läuft der Bot gegen die Wand statt zum Ziel)
      if (d < 320 && !w.level.los(p.x, p.y, e.x, e.y)) d += 160;
      if (d < 60) near++;
      if ((e.state === 'windup' || e.state === 'active') && d < 70 + (e.def.attacks[e.atk]?.range ?? 20)) threats++;
      const score = d - (e.state === 'copying' ? 80 : 0) - (e.def.role === 'copier' ? 40 : 0) - (e.hp < e.maxHp * 0.22 ? 30 : 0);
      if (score < bd) { bd = score; best = e; }
    }
    // Projektile in der Nähe
    for (const q of w.projs) if (q.alive && q.team === 0 && Math.hypot(q.x - p.x, q.y - p.y) < 28) threats++;
    // Einsatzziel: Gegner (Kurier, Wächter) vor allen anderen; Punkt (Kontrollpunkt, Terminal, Ausgang) anlaufen, solange niemand direkt im Weg steht
    const g = this.goal;
    const ge = g && 'alive' in g ? (g as Enemy) : null;
    // Geisel: hingehen und befreien, nicht angreifen
    if (ge && ge.alive && ge.def.ai !== 'hostage') best = ge;
    else if (g && (!ge || ge.def.ai === 'hostage')) {
      const gd = Math.hypot(g.x - p.x, g.y - p.y) || 1;
      if (!best || bd > 46 || gd < 30) {
        const st = this.steer(w, g.x, g.y);
        i.mx = st[0]; i.my = st[1]; i.attack = false;
        this.useT -= dt;
        if ((gd < 26 || this.door) && this.useT <= 0) { i.interact = true; this.useT = 0.4; }
        else if (gd > 140 && p.dashCharges > 1 && this.rnd() < 0.03) i.dash = true;
        if (threats > 0 && this.dodgeCd <= 0 && p.dashCharges > 0 && this.rnd() < this.skill * 0.3) { i.dash = true; this.dodgeCd = 0.5; }
        return i;
      }
    }
    if (!best) { i.mx = Math.cos(this.wander += dt * 0.5) * 0.3; i.my = Math.sin(this.wander) * 0.3; i.attack = false; return i; }
    const dx = best.x - p.x, dy = best.y - p.y, d = Math.hypot(dx, dy) || 1;
    i.ax = dx / d; i.ay = dy / d;
    // Ausweichen: kurz bevor ein Treffer kommt (Perfekt-Fenster)
    if (threats > 0 && this.dodgeCd <= 0 && p.dashCharges > 0 && this.rnd() < this.skill * 0.35) {
      i.dash = true; this.dodgeCd = 0.5;
      // seitlich am Gegner vorbei
      const side = this.rnd() < 0.5 ? 1 : -1;
      i.mx = -dy / d * side; i.my = dx / d * side;
      return i;
    }
    const reach = 26;
    if (d > reach) {
      if (d > 60) { const st = this.steer(w, best.x, best.y); i.mx = st[0]; i.my = st[1]; } else { i.mx = dx / d; i.my = dy / d; }
      i.attack = false;
      if (d > 110 && p.dashCharges > 1 && this.rnd() < 0.02) i.dash = true;
    } else {
      // im Kampf: leicht seitlich bewegen
      i.mx = (dx / d) * 0.15; i.my = (dy / d) * 0.15;
      i.attackP = true;
      this.hitCount++;
      // schwerer Hieb ab und zu (halten)
      this.holdT = this.hitCount % 11 === 0 ? 0.5 : Math.max(0, this.holdT - dt);
      i.attack = this.holdT > 0;
      if (this.hitCount % 17 === 0) i.launcher = true;
      if (p.state === 'air' && this.hitCount % 5 === 0) i.slam = true;
      if (this.hitCount % 23 === 0 && p.katanas.length > 1) i.swap = true;
    }
    // Fähigkeiten, wenn genug Gegner nah sind
    if (near >= 2 || best.boss || best.def.hp > 150) { if (this.rnd() < 0.08) i.skill1 = true; if (this.rnd() < 0.08) i.skill2 = true; }
    if (p.ult >= 100 && (near >= 5 || best.boss)) i.ult = true;
    if (p.gadgets.length && near >= 4 && this.rnd() < 0.02) i.gadget1 = true;
    if (p.gadgets.length > 1 && p.hp < p.maxHp * 0.4 && this.rnd() < 0.02) i.gadget2 = true;
    // Finisher, wenn möglich
    if (best.hp <= best.maxHp * p.stats.finisherAt && d < 40 && !best.boss) i.interact = true;
    return i;
  }
}
