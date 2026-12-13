/**
 * Touch-Steuerung als DOM-Schicht: linker Stick (schwebend), rechts Hieb (Tippen, Halten = schwer,
 * Wischen hoch = Aufwärtshieb, runter = Abwärtshieb), Dash, Fähigkeiten, Gadget, Katana-Wechsel, Taktik, Ultimative.
 * Größe, Lage, Deckkraft und Linkshänder-Modus einstellbar.
 */
import type { Action } from './input';

export interface TouchLayout { size: number; opacity: number; left: boolean; offX: number; offY: number; }

class TouchState {
  active = false;
  mx = 0; my = 0;
  ax = 0; ay = 0;
  swipe: '' | 'up' | 'down' = '';
  private heldSet = new Set<Action>();
  private hitSet = new Set<Action>();
  private relSet = new Set<Action>();
  private root: HTMLElement | null = null;
  private stick: { id: number; x: number; y: number; el: HTMLElement; knob: HTMLElement } | null = null;
  layout: TouchLayout = { size: 1, opacity: 0.75, left: false, offX: 0, offY: 0 };
  held(a: Action): boolean { return this.heldSet.has(a); }
  hit(a: Action): boolean { return this.hitSet.has(a); }
  rel(a: Action): boolean { return this.relSet.has(a); }
  endFrame(): void { this.hitSet.clear(); this.relSet.clear(); this.swipe = ''; }
  press(a: Action): void { this.heldSet.add(a); this.hitSet.add(a); }
  release(a: Action): void { this.heldSet.delete(a); this.relSet.add(a); }

  /** Steuerung einblenden (nur auf Touch-Geräten oder auf Wunsch) */
  mount(parent: HTMLElement): void {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'touch';
    this.root = root;
    parent.appendChild(root);
    // Stick-Zone (linke Hälfte)
    const zone = document.createElement('div');
    zone.className = 'tzone';
    root.appendChild(zone);
    const base = document.createElement('div'); base.className = 'tstick';
    const knob = document.createElement('div'); knob.className = 'tknob';
    base.appendChild(knob); root.appendChild(base);
    base.style.display = 'none';
    zone.addEventListener('pointerdown', (e) => {
      if (this.stick) return;
      this.active = true;
      zone.setPointerCapture(e.pointerId);
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, el: base, knob };
      base.style.display = 'block'; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px';
      knob.style.transform = 'translate(-50%,-50%)';
    });
    zone.addEventListener('pointermove', (e) => {
      const s = this.stick; if (!s || s.id !== e.pointerId) return;
      const R = 52 * this.layout.size;
      let dx = e.clientX - s.x, dy = e.clientY - s.y;
      const l = Math.hypot(dx, dy);
      if (l > R) { s.x += (dx / l) * (l - R); s.y += (dy / l) * (l - R); dx = e.clientX - s.x; dy = e.clientY - s.y; base.style.left = s.x + 'px'; base.style.top = s.y + 'px'; }
      const m = Math.min(1, Math.hypot(dx, dy) / R);
      const a = Math.atan2(dy, dx);
      this.mx = m > 0.12 ? Math.cos(a) * m : 0; this.my = m > 0.12 ? Math.sin(a) * m : 0;
      if (m > 0.12) { this.ax = Math.cos(a); this.ay = Math.sin(a); }
      knob.style.transform = `translate(calc(-50% + ${Math.cos(a) * m * R}px), calc(-50% + ${Math.sin(a) * m * R}px))`;
    });
    const end = (e: PointerEvent) => { if (this.stick && this.stick.id === e.pointerId) { this.stick = null; this.mx = this.my = 0; base.style.display = 'none'; } };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    // Knöpfe
    const pad = document.createElement('div'); pad.className = 'tpad'; root.appendChild(pad);
    const btn = (a: Action, label: string, cls: string): HTMLElement => {
      const b = document.createElement('div');
      b.className = 'tbtn ' + cls; b.dataset.a = a; b.textContent = label;
      let sy = 0, id = -1;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); this.active = true; id = e.pointerId; sy = e.clientY; b.setPointerCapture(e.pointerId); b.classList.add('on');
        this.press(a);
      });
      const up = (e: PointerEvent) => {
        if (e.pointerId !== id) return;
        id = -1; b.classList.remove('on');
        if (a === 'attack') { const d = e.clientY - sy; if (d < -36) this.swipe = 'up'; else if (d > 36) this.swipe = 'down'; }
        this.release(a);
      };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      pad.appendChild(b);
      return b;
    };
    btn('attack', '⚡', 'big atk');
    btn('dash', '»', 'dash');
    btn('skill1', '1', 'sk1');
    btn('skill2', '2', 'sk2');
    btn('gadget1', '◈', 'gad');
    btn('swap', '⇄', 'swp');
    btn('ult', '★', 'ult');
    btn('tactic', '⏸', 'tac');
    btn('interact', '◎', 'int');
    btn('pause', 'II', 'pau');
    this.apply();
  }
  apply(): void {
    if (!this.root) return;
    const l = this.layout;
    this.root.style.setProperty('--ts', String(l.size));
    this.root.style.setProperty('--to', String(l.opacity));
    this.root.style.setProperty('--tx', l.offX + 'px');
    this.root.style.setProperty('--ty', l.offY + 'px');
    this.root.classList.toggle('lefty', l.left);
  }
  show(on: boolean): void { if (this.root) this.root.style.display = on ? '' : 'none'; }
  /** Ultimative-Knopf hervorheben */
  setUltReady(r: boolean): void { this.root?.querySelector('.ult')?.classList.toggle('ready', r); }
  unmount(): void { this.root?.remove(); this.root = null; this.stick = null; this.heldSet.clear(); this.mx = this.my = 0; }
}
export const touch = new TouchState();
export const isTouchDevice = (): boolean => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0) && matchMedia('(pointer: coarse)').matches;
