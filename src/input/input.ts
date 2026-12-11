/**
 * Eingabe: Tastatur + Maus, Gamepad und Touch → Intent (Weltkoordinaten).
 * Bildschirm-Richtungen werden über die Ansichts-Drehung in Weltrichtungen umgerechnet.
 * Belegung umstellbar (Einstellungen), erkennt das zuletzt benutzte Gerät.
 */
import type { Intent } from '../core/intent';
import { emptyIntent } from '../core/intent';
import type { View } from '../render/view';
import { touch } from './touch';

import { ACTIONS, DEFAULT_KEYS, PAD, type Action } from './keys';
export type { Action } from './keys';
export type Device = 'kb' | 'pad' | 'touch';

export class Input {
  keys: Record<Action, string[]> = structuredClone(DEFAULT_KEYS);
  device: Device = 'kb';
  private down = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  private mouseX = 0; private mouseY = 0; mouseIn = false;
  private padPrev: boolean[] = [];
  private padNow: boolean[] = [];
  private padAx = [0, 0, 0, 0];
  private wheel = 0;
  /** Bildschirm → Kamerakoordinaten (vom Spiel gesetzt) */
  toCam: (x: number, y: number) => [number, number] = (x, y) => [x, y];
  enabled = true;
  private onKey = (e: KeyboardEvent, d: boolean) => {
    if (e.repeat) { if (this.isBound(e.code)) e.preventDefault(); return; }
    if (d) { this.down.add(e.code); this.pressed.add(e.code); } else { this.down.delete(e.code); this.released.add(e.code); }
    this.device = 'kb';
    if (this.isBound(e.code) && e.code !== 'F12') e.preventDefault();
  };
  private kd = (e: KeyboardEvent) => this.onKey(e, true);
  private ku = (e: KeyboardEvent) => this.onKey(e, false);
  private md = (e: PointerEvent) => { if (e.pointerType === 'touch') return; const c = 'Mouse' + e.button; this.down.add(c); this.pressed.add(c); this.device = 'kb'; };
  private mu = (e: PointerEvent) => { if (e.pointerType === 'touch') return; const c = 'Mouse' + e.button; this.down.delete(c); this.released.add(c); };
  private mm = (e: PointerEvent) => { if (e.pointerType === 'touch') return; this.mouseX = e.clientX; this.mouseY = e.clientY; this.mouseIn = true; this.device = 'kb'; };
  private wh = (e: WheelEvent) => { this.wheel += Math.sign(e.deltaY); };
  private blur = () => { this.down.clear(); };
  private ctx = (e: Event) => e.preventDefault();
  constructor(private canvas: HTMLElement) {
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    canvas.addEventListener('pointerdown', this.md);
    window.addEventListener('pointerup', this.mu);
    window.addEventListener('pointermove', this.mm);
    canvas.addEventListener('wheel', this.wh, { passive: true });
    canvas.addEventListener('contextmenu', this.ctx);
    window.addEventListener('blur', this.blur);
  }
  destroy(): void {
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    this.canvas.removeEventListener('pointerdown', this.md); window.removeEventListener('pointerup', this.mu); window.removeEventListener('pointermove', this.mm);
    this.canvas.removeEventListener('wheel', this.wh); this.canvas.removeEventListener('contextmenu', this.ctx); window.removeEventListener('blur', this.blur);
  }
  private isBound(code: string): boolean { for (const a of ACTIONS) if (this.keys[a].includes(code)) return true; return false; }
  private held(a: Action): boolean { for (const k of this.keys[a]) if (this.down.has(k)) return true; return this.padHeld(a) || touch.held(a); }
  private hit(a: Action): boolean { for (const k of this.keys[a]) if (this.pressed.has(k)) return true; return this.padHit(a) || touch.hit(a); }
  private rel(a: Action): boolean { for (const k of this.keys[a]) if (this.released.has(k)) return true; return this.padRel(a) || touch.rel(a); }
  private padHeld(a: Action): boolean { const b = PAD[a]; if (!b) return false; for (const i of b) if (this.padNow[i]) return true; return false; }
  private padHit(a: Action): boolean { const b = PAD[a]; if (!b) return false; for (const i of b) if (this.padNow[i] && !this.padPrev[i]) return true; return false; }
  private padRel(a: Action): boolean { const b = PAD[a]; if (!b) return false; for (const i of b) if (!this.padNow[i] && this.padPrev[i]) return true; return false; }

  private pollPad(): void {
    this.padPrev = this.padNow.slice();
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let gp: Gamepad | null = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) { this.padNow = []; this.padAx = [0, 0, 0, 0]; return; }
    this.padNow = gp.buttons.map((b) => b.pressed || b.value > 0.5);
    this.padAx = [gp.axes[0] ?? 0, gp.axes[1] ?? 0, gp.axes[2] ?? 0, gp.axes[3] ?? 0];
    if (this.padNow.some((b, i) => b && !this.padPrev[i]) || Math.hypot(this.padAx[0], this.padAx[1]) > 0.4) this.device = 'pad';
  }

  /** Menü-Abfragen (alle Geräte) */
  menuHit(a: Action): boolean { return this.hit(a); }

  /** Eine Absicht für diesen Bildschirm-Takt bauen; out wird wiederverwendet */
  poll(view: View, px: number, py: number, out: Intent = emptyIntent()): Intent {
    this.pollPad();
    if (touch.active) this.device = 'touch';
    const i = out;
    // Bewegung (Bildschirm) → Welt
    let sx = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    let sy = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
    const dz = 0.22;
    if (Math.hypot(this.padAx[0], this.padAx[1]) > dz) { sx = this.padAx[0]; sy = this.padAx[1]; }
    if (touch.mx || touch.my) { sx = touch.mx; sy = touch.my; }
    let l = Math.hypot(sx, sy);
    if (l > 1) { sx /= l; sy /= l; l = 1; }
    i.mx = sx * view.cos + sy * view.sin; i.my = -sx * view.sin + sy * view.cos;
    // Zielen
    i.point = false; i.ax = 0; i.ay = 0;
    if (Math.hypot(this.padAx[2], this.padAx[3]) > 0.3) {
      const ax = this.padAx[2], ay = this.padAx[3];
      i.ax = ax * view.cos + ay * view.sin; i.ay = -ax * view.sin + ay * view.cos;
    } else if (this.device === 'kb' && this.mouseIn) {
      const r = this.canvas.getBoundingClientRect();
      const [cx, cy] = this.toCam(this.mouseX - r.left, this.mouseY - r.top);
      i.point = true; i.px = view.wx(cx, cy); i.py = view.wy(cx, cy);
      void px; void py;
    } else if (touch.ax || touch.ay) {
      i.ax = touch.ax * view.cos + touch.ay * view.sin; i.ay = -touch.ax * view.sin + touch.ay * view.cos;
    }
    i.attack = this.held('attack');
    i.attackP = this.hit('attack');
    i.attackR = this.rel('attack');
    i.launcher = this.hit('launcher') || touch.swipe === 'up';
    i.slam = this.hit('slam') || touch.swipe === 'down';
    i.dash = this.hit('dash');
    i.skill1 = this.hit('skill1');
    i.skill2 = this.hit('skill2');
    i.ult = this.hit('ult') || (this.padHeld('skill1') && this.padHeld('skill2') && (this.padHit('skill1') || this.padHit('skill2')));
    i.gadget1 = this.hit('gadget1');
    i.gadget2 = this.hit('gadget2');
    i.swap = this.hit('swap');
    i.interact = this.hit('interact');
    i.tactic = this.hit('tactic');
    return i;
  }
  /** Sonder-Tasten (Kamera, Pause, Debug); einmal pro Bild abfragen, vor endFrame */
  rotate(): number { let r = 0; if (this.hit('rotL')) r -= 1; if (this.hit('rotR')) r += 1; if (this.wheel) { r += this.wheel > 0 ? 1 : -1; this.wheel = 0; } return r; }
  pause(): boolean { return this.hit('pause'); }
  debug(): boolean { return this.hit('debug'); }
  /** Flanken zurücksetzen (nach dem Bild) */
  endFrame(): void { this.pressed.clear(); this.released.clear(); touch.endFrame(); }
  clear(): void { this.down.clear(); this.pressed.clear(); this.released.clear(); }
}
