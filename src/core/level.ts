/**
 * Ebene: Kachelgitter (16 px) für Kollision und Sicht, dazu Requisiten (Sprite-Stacks), Lichter und Markierungen.
 * Kacheln: 0 frei, 1 Wand/Gebäude (blockiert Sicht), 2 niedrig (blockiert Laufen, nicht Sicht), 3 dünne Wand (Phasen-Dash),
 * 4 Tür (zu; offen = 0), 5 Wasser/Abgrund (blockiert Laufen, nicht Sicht).
 */
export const TILE = 16;
export const T_FREE = 0, T_WALL = 1, T_LOW = 2, T_THIN = 3, T_DOOR = 4, T_VOID = 5;

/** Boden-Material für die Darstellung */
export const M = { asphalt: 0, walk: 1, indoor: 2, grate: 3, rail: 4, roof: 5, puddle: 6, grass: 7, marking: 8, carpet: 9, server: 10, dock: 11, water: 12, rubble: 13, neonfloor: 14 } as const;

export interface Prop {
  /** Modell-Schlüssel (Sprite-Stack im Atlas) */
  model: string;
  x: number; y: number;
  /** Drehung in Bogenmaß */
  rot: number;
  /** Farbvariante / Zusatz */
  v?: number;
  /** Kollision als Kachelrechteck (bereits im Gitter eingetragen) */
  solid?: boolean;
}
export interface Light { x: number; y: number; r: number; color: number; kind: 'lamp' | 'neon' | 'cone' | 'sign' | 'holo'; a: number; flicker: number; on: boolean; id?: number; }
export interface Marker { kind: string; x: number; y: number; a?: number; id?: number; data?: string; }

export class Level {
  readonly tiles: Uint8Array;
  readonly mat: Uint8Array;
  /** Dunkelheit je Kachel (Schleichen: Lichter aus = dunkel) */
  readonly dark: Uint8Array;
  props: Prop[] = [];
  lights: Light[] = [];
  markers: Marker[] = [];
  theme = 'neon';
  /** Startpunkt des Spielers */
  sx = 0; sy = 0;
  /** Regen (0..1) und Nebel */
  rain = 0.7;
  fog = 0.3;
  indoor = false;
  constructor(readonly cols: number, readonly rows: number) {
    this.tiles = new Uint8Array(cols * rows);
    this.mat = new Uint8Array(cols * rows);
    this.dark = new Uint8Array(cols * rows);
  }
  get w(): number { return this.cols * TILE; }
  get h(): number { return this.rows * TILE; }
  t(cx: number, cy: number): number { return cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows ? T_WALL : this.tiles[cy * this.cols + cx]; }
  setT(cx: number, cy: number, v: number): void { if (cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows) this.tiles[cy * this.cols + cx] = v; }
  setM(cx: number, cy: number, v: number): void { if (cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows) this.mat[cy * this.cols + cx] = v; }
  fillT(x0: number, y0: number, x1: number, y1: number, v: number): void { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.setT(x, y, v); }
  fillM(x0: number, y0: number, x1: number, y1: number, v: number): void { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.setM(x, y, v); }
  tileAt(x: number, y: number): number { return this.t(Math.floor(x / TILE), Math.floor(y / TILE)); }
  solidFor(v: number, phase: boolean, flying: boolean): boolean {
    if (v === T_FREE) return false;
    if (phase && v === T_THIN) return false;
    if (flying && (v === T_LOW || v === T_VOID)) return false;
    return true;
  }
  /** Kreis aus Wänden schieben; gibt true zurück, wenn etwas berührt wurde. Ergebnis in out[0], out[1]. */
  collide(x: number, y: number, r: number, out: number[], phase = false, flying = false): boolean {
    let hit = false;
    const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE), y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (!this.solidFor(this.t(cx, cy), phase, flying)) continue;
      const nx = Math.max(cx * TILE, Math.min(x, cx * TILE + TILE)), ny = Math.max(cy * TILE, Math.min(y, cy * TILE + TILE));
      let dx = x - nx, dy = y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 < 1e-6) { // Mittelpunkt in der Kachel: zur nächsten Kante
        const l = x - cx * TILE, rr = cx * TILE + TILE - x, u = y - cy * TILE, dd = cy * TILE + TILE - y;
        const m = Math.min(l, rr, u, dd);
        if (m === l) x = cx * TILE - r; else if (m === rr) x = cx * TILE + TILE + r; else if (m === u) y = cy * TILE - r; else y = cy * TILE + TILE + r;
      } else {
        const d = Math.sqrt(d2); dx /= d; dy /= d; x = nx + dx * r; y = ny + dy * r;
      }
      hit = true;
    }
    out[0] = x; out[1] = y;
    return hit;
  }
  /** Sichtlinie: blockiert von Wänden, dünnen Wänden und geschlossenen Türen */
  los(ax: number, ay: number, bx: number, by: number): boolean {
    let cx = Math.floor(ax / TILE), cy = Math.floor(ay / TILE);
    const ex = Math.floor(bx / TILE), ey = Math.floor(by / TILE);
    const dx = bx - ax, dy = by - ay;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(TILE / dx) : 1e9, tdy = dy !== 0 ? Math.abs(TILE / dy) : 1e9;
    let tx = dx !== 0 ? (dx > 0 ? (cx + 1) * TILE - ax : ax - cx * TILE) / Math.abs(dx) : 1e9;
    let ty = dy !== 0 ? (dy > 0 ? (cy + 1) * TILE - ay : ay - cy * TILE) / Math.abs(dy) : 1e9;
    for (let i = 0; i < 256; i++) {
      if (cx === ex && cy === ey) return true;
      if (tx < ty) { tx += tdx; cx += sx; } else { ty += tdy; cy += sy; }
      const v = this.t(cx, cy);
      if (v === T_WALL || v === T_THIN || v === T_DOOR) return cx === ex && cy === ey ? true : false;
    }
    return true;
  }
  /** Freier Punkt nahe (x,y) suchen (Spawns) */
  freeNear(x: number, y: number, r: number, out: number[], rng: () => number, tries = 24): boolean {
    for (let i = 0; i < tries; i++) {
      const a = rng() * Math.PI * 2, d = i === 0 ? 0 : rng() * r;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (px < TILE || py < TILE || px > this.w - TILE || py > this.h - TILE) continue;
      if (this.tileAt(px, py) === T_FREE && this.tileAt(px + 6, py) === T_FREE && this.tileAt(px - 6, py) === T_FREE && this.tileAt(px, py + 6) === T_FREE && this.tileAt(px, py - 6) === T_FREE) { out[0] = px; out[1] = py; return true; }
    }
    return false;
  }
  isDark(x: number, y: number): boolean {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows && this.dark[cy * this.cols + cx] > 0;
  }
  markersOf(kind: string): Marker[] { return this.markers.filter((m) => m.kind === kind); }
}
