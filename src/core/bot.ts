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

export class Bot {
  private i: Intent = emptyIntent();
  private holdT = 0;
  private dodgeCd = 0;
  private wander = 0;
  private hitCount = 0;
  constructor(public skill = 0.8, private seed = 1) {}
  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  think(w: World, dt: number): Intent {
    const i = this.i, p = w.player;
    i.attackP = i.attackR = i.launcher = i.slam = i.dash = i.skill1 = i.skill2 = i.ult = i.gadget1 = i.gadget2 = i.swap = i.interact = i.tactic = false;
    i.point = false; i.ax = i.ay = 0;
    this.dodgeCd -= dt;
    // Ziel: nächster bedrohlicher Gegner
    let best: Enemy | null = null, bd = 1e9, threats = 0, near = 0;
    for (const e of w.enemies) {
      if (!e.alive || e.hacked > 0 || e.def.role === 'special' || e.spawnT > 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 60) near++;
      if ((e.state === 'windup' || e.state === 'active') && d < 70 + (e.def.attacks[e.atk]?.range ?? 20)) threats++;
      const score = d - (e.state === 'copying' ? 80 : 0) - (e.def.role === 'copier' ? 40 : 0) - (e.hp < e.maxHp * 0.22 ? 30 : 0);
      if (score < bd) { bd = score; best = e; }
    }
    // Projektile in der Nähe
    for (const q of w.projs) if (q.alive && q.team === 0 && Math.hypot(q.x - p.x, q.y - p.y) < 28) threats++;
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
      i.mx = dx / d; i.my = dy / d;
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
