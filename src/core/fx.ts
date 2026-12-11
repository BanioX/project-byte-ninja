/**
 * Ereignisse der Logik für Darstellung und Ton (Treffer, Hieb, Zerfall, Dash …) in einem Ringpuffer.
 * Die Logik schreibt, die Darstellung liest einmal pro Bild. Keine Speicheranforderungen im Spiel.
 */
export type FxType =
  | 'slash' | 'hit' | 'crit' | 'kill' | 'cut' | 'shatter' | 'dash' | 'perfect' | 'afterimage' | 'ghostBoom'
  | 'launch' | 'slam' | 'land' | 'hurt' | 'block' | 'spark' | 'arc' | 'chain' | 'explode' | 'shot' | 'telegraph'
  | 'copyStart' | 'copyDone' | 'copyStop' | 'spawn' | 'status' | 'heal' | 'pickup' | 'swap' | 'skill' | 'ult'
  | 'finisher' | 'takedown' | 'alarm' | 'detect' | 'hack' | 'gadget' | 'boss' | 'phase' | 'text' | 'combo'
  | 'shield' | 'emp' | 'beam' | 'quake' | 'reboot' | 'door' | 'pickupFrag' | 'objective' | 'deathPlayer' | 'step';

export interface FxEvent {
  type: FxType;
  x: number; y: number; z: number;
  /** Winkel (Hiebrichtung, Schnittwinkel) */
  a: number;
  /** Wert (Schaden, Stärke, Radius) */
  v: number;
  /** Zweiter Punkt (Ketten, Strahlen) */
  x2: number; y2: number;
  /** Farbe 0xRRGGBB oder 0 */
  c: number;
  /** Art/Name (Gegner-Id, Fähigkeit, Text-Schlüssel) */
  k: string;
  /** Kennung des Objekts (Gegner-Index) */
  id: number;
}

const N = 1024;
export class FxBuffer {
  readonly ev: FxEvent[] = Array.from({ length: N }, () => ({ type: 'hit' as FxType, x: 0, y: 0, z: 0, a: 0, v: 0, x2: 0, y2: 0, c: 0, k: '', id: -1 }));
  head = 0;
  tail = 0;
  /** Auch ohne Darstellung (Simulation) zählen */
  counts: Partial<Record<FxType, number>> = {};
  emit(type: FxType, x: number, y: number, a = 0, v = 0, k = '', c = 0, z = 0, x2 = 0, y2 = 0, id = -1): void {
    const e = this.ev[this.head % N];
    e.type = type; e.x = x; e.y = y; e.z = z; e.a = a; e.v = v; e.k = k; e.c = c; e.x2 = x2; e.y2 = y2; e.id = id;
    this.head++;
    if (this.head - this.tail > N) this.tail = this.head - N;
    this.counts[type] = (this.counts[type] ?? 0) + 1;
  }
  /** Alle neuen Ereignisse abarbeiten */
  drain(fn: (e: FxEvent) => void): void {
    while (this.tail < this.head) { fn(this.ev[this.tail % N]); this.tail++; }
  }
  clear(): void { this.tail = this.head; }
}
