/** Eingabe-Absicht für einen Logik-Schritt, unabhängig vom Gerät (Tastatur, Maus, Gamepad, Touch, Bot). */
export interface Intent {
  /** Bewegung in Weltkoordinaten, Länge 0..1 */
  mx: number; my: number;
  /** Zielrichtung (Welt), Länge 0 = keine */
  ax: number; ay: number;
  /** Zielpunkt (Maus) vorhanden */
  point: boolean; px: number; py: number;
  /** Hieb-Taste gehalten */
  attack: boolean;
  /** Flanken (einmalig gedrückt) */
  attackP: boolean; attackR: boolean;
  launcher: boolean; slam: boolean; dash: boolean;
  skill1: boolean; skill2: boolean; ult: boolean;
  gadget1: boolean; gadget2: boolean; swap: boolean; interact: boolean; tactic: boolean;
}
export const emptyIntent = (): Intent => ({
  mx: 0, my: 0, ax: 0, ay: 0, point: false, px: 0, py: 0, attack: false, attackP: false, attackR: false,
  launcher: false, slam: false, dash: false, skill1: false, skill2: false, ult: false, gadget1: false, gadget2: false, swap: false, interact: false, tactic: false,
});
export type BufferedAction = 'attack' | 'launcher' | 'slam' | 'dash' | 'skill1' | 'skill2' | 'ult' | 'gadget1' | 'gadget2' | 'swap' | 'interact';
export const BUFFER_TIME = 0.22;

/** Eingabepuffer: gedrückte Aktionen bleiben kurz gültig, bis der Zustand sie erlaubt */
export class InputBuffer {
  private t: Record<BufferedAction, number> = { attack: -9, launcher: -9, slam: -9, dash: -9, skill1: -9, skill2: -9, ult: -9, gadget1: -9, gadget2: -9, swap: -9, interact: -9 };
  push(a: BufferedAction, now: number): void { this.t[a] = now; }
  has(a: BufferedAction, now: number): boolean { return now - this.t[a] <= BUFFER_TIME; }
  take(a: BufferedAction, now: number): boolean { if (now - this.t[a] <= BUFFER_TIME) { this.t[a] = -9; return true; } return false; }
  clear(): void { for (const k in this.t) this.t[k as BufferedAction] = -9; }
  feed(i: Intent, now: number): void {
    if (i.attackP) this.push('attack', now);
    if (i.launcher) this.push('launcher', now);
    if (i.slam) this.push('slam', now);
    if (i.dash) this.push('dash', now);
    if (i.skill1) this.push('skill1', now);
    if (i.skill2) this.push('skill2', now);
    if (i.ult) this.push('ult', now);
    if (i.gadget1) this.push('gadget1', now);
    if (i.gadget2) this.push('gadget2', now);
    if (i.swap) this.push('swap', now);
    if (i.interact) this.push('interact', now);
  }
}
