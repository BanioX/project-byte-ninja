/**
 * Eigene Partikel in Weltkoordinaten (feste Pools, keine Speicheranforderung im Spiel):
 * Funken, Glühen, Splitter, Datenschnipsel, Rauch, Ringe. Dazu Trümmer (zerschnittene Sprites).
 */
import Phaser from 'phaser';
import type { View } from './view';
import { ATLAS } from './meta';

export const DEPTH_GLOW = 3e6;

export interface PSpawn {
  x: number; y: number; z?: number;
  vx?: number; vy?: number; vz?: number;
  life: number;
  frame: string;
  color?: number;
  /** Größe am Anfang / Ende */
  s0?: number; s1?: number;
  a0?: number;
  /** Luftwiderstand pro Sekunde (0..1 Restgeschwindigkeit) */
  drag?: number;
  grav?: number;
  /** 1 = an der Geschwindigkeit ausrichten, 2 = drehen */
  orient?: number;
  spin?: number;
  add?: boolean;
  /** Bodenhaft (unter Figuren) */
  ground?: boolean;
  /** Streckung entlang der Bewegung */
  stretch?: number;
}

export class Particles {
  readonly n: number;
  private imgs: Phaser.GameObjects.Image[] = [];
  private x: Float32Array; private y: Float32Array; private z: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private life: Float32Array; private max: Float32Array; private s0: Float32Array; private s1: Float32Array; private a0: Float32Array;
  private drag: Float32Array; private grav: Float32Array; private orient: Uint8Array; private spin: Float32Array; private rot: Float32Array; private stretch: Float32Array;
  private ground: Uint8Array;
  private next = 0;
  alive = 0;
  constructor(scene: Phaser.Scene, n = 1400) {
    this.n = n;
    const f = () => new Float32Array(n);
    this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.vz = f(); this.life = f(); this.max = f(); this.s0 = f(); this.s1 = f(); this.a0 = f();
    this.drag = f(); this.grav = f(); this.spin = f(); this.rot = f(); this.stretch = f();
    this.orient = new Uint8Array(n); this.ground = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const im = scene.add.image(0, 0, ATLAS, 'fx/glowS').setVisible(false); this.imgs.push(im); }
  }
  spawn(o: PSpawn): void {
    // freien Platz suchen (Ring), notfalls den ältesten überschreiben
    let i = this.next;
    for (let k = 0; k < 16; k++) { const j = (this.next + k) % this.n; if (this.life[j] <= 0) { i = j; break; } }
    this.next = (i + 1) % this.n;
    this.x[i] = o.x; this.y[i] = o.y; this.z[i] = o.z ?? 0;
    this.vx[i] = o.vx ?? 0; this.vy[i] = o.vy ?? 0; this.vz[i] = o.vz ?? 0;
    this.life[i] = this.max[i] = o.life;
    this.s0[i] = o.s0 ?? 1; this.s1[i] = o.s1 ?? (o.s0 ?? 1) * 0.3; this.a0[i] = o.a0 ?? 1;
    this.drag[i] = o.drag ?? 0.05; this.grav[i] = o.grav ?? 0; this.orient[i] = o.orient ?? 0; this.spin[i] = o.spin ?? 0; this.rot[i] = 0;
    this.stretch[i] = o.stretch ?? 0; this.ground[i] = o.ground ? 1 : 0;
    const im = this.imgs[i];
    im.setFrame(o.frame).setRotation(0).setTint(o.color ?? 0xffffff).setBlendMode(o.add === false ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setVisible(true);
  }
  update(dt: number, v: View): void {
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const im = this.imgs[i];
      this.life[i] -= dt;
      if (this.life[i] <= 0) { im.setVisible(false); continue; }
      alive++;
      const d = Math.pow(this.drag[i], dt);
      this.vx[i] *= d; this.vy[i] *= d;
      this.vz[i] -= this.grav[i] * dt;
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      if (this.z[i] < 0 && this.grav[i] > 0) { this.z[i] = 0; this.vz[i] *= -0.35; this.vx[i] *= 0.6; this.vy[i] *= 0.6; }
      const t = 1 - this.life[i] / this.max[i];
      const sx = v.vx(this.x[i], this.y[i]), sy = v.vy(this.x[i], this.y[i]);
      const s = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      im.setPosition(sx, sy - this.z[i]);
      im.setAlpha(this.a0[i] * (1 - t * t));
      if (this.orient[i] === 1) {
        const svx = this.vx[i] * v.cos - this.vy[i] * v.sin, svy = this.vx[i] * v.sin + this.vy[i] * v.cos - this.vz[i];
        im.setRotation(Math.atan2(svy, svx));
        const sp = Math.hypot(svx, svy);
        im.setScale(s * (1 + this.stretch[i] * sp / 200), s);
      } else {
        if (this.orient[i] === 2) { this.rot[i] += this.spin[i] * dt; im.setRotation(this.rot[i]); }
        im.setScale(s);
      }
      im.setDepth(this.ground[i] ? -5e5 : DEPTH_GLOW + 1);
    }
    this.alive = alive;
  }
  clear(): void { for (let i = 0; i < this.n; i++) { this.life[i] = 0; this.imgs[i].setVisible(false); } }
}

/** Trümmer: ausgeschnittene Teile eines Sprites, die wegfliegen (zerschnittene Echos, abblätternde Schichten) */
export class Debris {
  private imgs: Phaser.GameObjects.Image[] = [];
  private d: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; rs: number; flick: number }[] = [];
  private next = 0;
  constructor(scene: Phaser.Scene, readonly n = 160) {
    for (let i = 0; i < n; i++) {
      this.imgs.push(scene.add.image(0, 0, ATLAS, 'fx/px').setVisible(false));
      this.d.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, rs: 0, flick: 0 });
    }
  }
  /** Teil eines Bildes (cx,cy,cw,ch im Bild) fliegt weg */
  spawn(frame: string, x: number, y: number, z: number, crop: [number, number, number, number], vx: number, vy: number, vz: number, life: number, rs: number, tint: number, flick = 0): void {
    const i = this.next; this.next = (this.next + 1) % this.n;
    const im = this.imgs[i];
    im.setFrame(frame).setCrop(crop[0], crop[1], crop[2], crop[3]).setVisible(true).setRotation(0).setAlpha(1).setTint(tint).setBlendMode(Phaser.BlendModes.NORMAL);
    Object.assign(this.d[i], { x, y, z, vx, vy, vz, life, max: life, rs, flick });
  }
  update(dt: number, v: View): void {
    for (let i = 0; i < this.n; i++) {
      const q = this.d[i];
      if (q.life <= 0) continue;
      const im = this.imgs[i];
      q.life -= dt;
      if (q.life <= 0) { im.setVisible(false); continue; }
      q.vx *= Math.pow(0.3, dt); q.vy *= Math.pow(0.3, dt);
      q.vz -= 380 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.z < 0) { q.z = 0; q.vz *= -0.3; q.rs *= 0.5; }
      const t = 1 - q.life / q.max;
      const sx = v.vx(q.x, q.y), sy = v.vy(q.x, q.y);
      im.setPosition(sx, sy - q.z).setRotation(im.rotation + q.rs * dt).setDepth(sy);
      im.setAlpha(t > 0.6 ? (1 - t) / 0.4 : 1);
      if (q.flick && Math.random() < 0.3) im.setAlpha(0.2);
    }
  }
  clear(): void { for (let i = 0; i < this.n; i++) { this.d[i].life = 0; this.imgs[i].setVisible(false); } }
}
