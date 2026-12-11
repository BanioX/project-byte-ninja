/**
 * Menü-Steuerung mit Tastatur und Gamepad: Pfeile/WASD/Stick suchen räumlich das nächste Element,
 * Enter/Leertaste/A drücken, Esc/Rücktaste/B zurück, Q/E bzw. LB/RB wechseln Reiter.
 * Maus und Touch klicken direkt. Jeder Bildschirm meldet sich als Bereich (Scope) an.
 */
import { audio } from '../audio/audio';

const SEL = 'button:not([disabled]), [data-nav], input[type=range], select';

export interface NavScope {
  root: HTMLElement;
  onBack?: () => void;
  /** Reiter wechseln (−1 / +1) */
  onTab?: (d: number) => void;
  /** Esc gehört dem Spiel (Pausemenü), nicht dem Menü */
  escByGame?: boolean;
}

class Nav {
  private stack: NavScope[] = [];
  private padPrev: boolean[] = [];
  private padRepeat = 0;
  private padDir = '';
  private started = false;
  lastDevice: 'kb' | 'pad' | 'pointer' = 'pointer';

  init(): void {
    if (this.started) return;
    this.started = true;
    window.addEventListener('keydown', (e) => this.key(e));
    document.addEventListener('pointerover', (ev) => {
      const el = (ev.target as HTMLElement)?.closest?.('button');
      if (el && !(el as HTMLButtonElement).disabled && (ev as PointerEvent).pointerType === 'mouse' && this.current()?.root.contains(el)) audio.sfx('hover', { vol: 0.35 });
    });
    document.addEventListener('pointerdown', () => { this.lastDevice = 'pointer'; document.body.classList.remove('kbnav'); });
    document.addEventListener('click', (ev) => {
      const el = (ev.target as HTMLElement)?.closest?.('button');
      if (el && !el.classList.contains('silent')) audio.sfx(el.classList.contains('back') ? 'back' : el.classList.contains('buy') ? 'confirm' : 'click');
    }, true);
    const loop = () => { this.pollPad(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  push(scope: NavScope, focusFirst = true): void {
    this.stack.push(scope);
    if (focusFirst) requestAnimationFrame(() => this.focusFirst());
  }
  pop(scope?: NavScope): void {
    if (scope) this.stack = this.stack.filter((s) => s !== scope); else this.stack.pop();
    requestAnimationFrame(() => { if (!this.current()?.root.contains(document.activeElement)) this.focusFirst(); });
  }
  replace(scope: NavScope): void { this.stack = [scope]; requestAnimationFrame(() => this.focusFirst()); }
  clear(): void { this.stack = []; }
  current(): NavScope | undefined { return this.stack[this.stack.length - 1]; }
  active(): boolean { return this.stack.length > 0; }

  focusables(): HTMLElement[] {
    const s = this.current();
    if (!s) return [];
    return Array.from(s.root.querySelectorAll<HTMLElement>(SEL)).filter((el) => el.offsetParent !== null && !el.closest('[inert]'));
  }
  focusFirst(): void {
    const s = this.current();
    if (!s) return;
    const pref = s.root.querySelector<HTMLElement>('[data-autofocus]');
    const el = pref && pref.offsetParent !== null ? pref : this.focusables()[0];
    el?.focus({ preventScroll: true });
  }
  /** Räumlich nächstes Element in Richtung (dx, dy) */
  move(dx: number, dy: number): void {
    const list = this.focusables();
    if (!list.length) return;
    const cur = document.activeElement as HTMLElement;
    if (!list.includes(cur)) { list[0].focus(); return; }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best: HTMLElement | null = null, bestD = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const vx = bx - ax, vy = by - ay;
      const along = vx * dx + vy * dy;
      if (along <= 2) continue;
      const side = Math.abs(vx * dy - vy * dx);
      const d = along + side * 2.2;
      if (d < bestD) { bestD = d; best = el; }
    }
    if (best) { best.focus({ preventScroll: false }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); audio.sfx('hover', { vol: 0.3 }); }
  }
  private key(e: KeyboardEvent): void {
    const s = this.current();
    if (!s) return;
    const tag = (document.activeElement as HTMLElement)?.tagName;
    if (tag === 'INPUT' && (document.activeElement as HTMLInputElement).type === 'text') return;
    const k = e.code;
    const dirs: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
    if (dirs[k]) {
      // Schieberegler: links/rechts verstellt den Wert
      if (tag === 'INPUT' && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
      e.preventDefault(); this.lastDevice = 'kb'; document.body.classList.add('kbnav'); this.move(...dirs[k]); return;
    }
    if (k === 'Escape' || k === 'Backspace') {
      if (k === 'Escape' && s.escByGame) return;
      if (s.onBack) { e.preventDefault(); audio.sfx('back'); s.onBack(); }
      return;
    }
    if ((k === 'KeyQ' || k === 'PageUp') && s.onTab) { e.preventDefault(); s.onTab(-1); return; }
    if ((k === 'KeyE' || k === 'PageDown') && s.onTab) { e.preventDefault(); s.onTab(1); return; }
    if (k === 'Enter' || k === 'Space') {
      const el = document.activeElement as HTMLElement;
      if (!s.root.contains(el)) { e.preventDefault(); this.focusFirst(); return; }
      if (el?.dataset.nav !== undefined && el.tagName !== 'BUTTON') { e.preventDefault(); el.click(); }
    }
  }
  private pollPad(): void {
    const pads = navigator.getGamepads?.() ?? [];
    let gp: Gamepad | null = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) return;
    const now = gp.buttons.map((b) => b.pressed || b.value > 0.5);
    const hit = (i: number) => now[i] && !this.padPrev[i];
    this.padPrev = now;
    const s = this.current();
    if (!s) return;
    const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
    let dir = '';
    if (now[12] || ay < -0.55) dir = 'u'; else if (now[13] || ay > 0.55) dir = 'd'; else if (now[14] || ax < -0.55) dir = 'l'; else if (now[15] || ax > 0.55) dir = 'r';
    if (now.some(Boolean) || dir) { this.lastDevice = 'pad'; document.body.classList.add('kbnav'); }
    const t = performance.now();
    if (dir && (dir !== this.padDir || t > this.padRepeat)) {
      this.padRepeat = t + (dir !== this.padDir ? 380 : 130);
      const v = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[dir] as [number, number];
      const el = document.activeElement as HTMLInputElement;
      if (el?.type === 'range' && (dir === 'l' || dir === 'r')) { el.stepUp(dir === 'r' ? 1 : -1); el.dispatchEvent(new Event('input', { bubbles: true })); }
      else this.move(...v);
    }
    this.padDir = dir;
    if (hit(0)) { const el = document.activeElement as HTMLElement; if (s.root.contains(el)) el.click(); else this.focusFirst(); }
    if (hit(1) && s.onBack) { audio.sfx('back'); s.onBack(); }
    if (hit(4) && s.onTab) s.onTab(-1);
    if (hit(5) && s.onTab) s.onTab(1);
  }
}
export const nav = new Nav();
