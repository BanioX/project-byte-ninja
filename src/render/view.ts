/**
 * Eigene Ansichts-Drehung: Weltpunkt → Ansicht (gedreht um den Kamerapunkt). Phaser-Kamera macht nur Zoom und Wackeln.
 * Flache Dinge drehen mit (rotation = Weltwinkel + R), Figuren und Stacks wählen das Bild zum Winkel.
 */
export class View {
  cx = 0; cy = 0;
  /** Kameradrehung (Bogenmaß) */
  r = 0;
  cos = 1; sin = 0;
  set(cx: number, cy: number, r: number): void { this.cx = cx; this.cy = cy; this.r = r; this.cos = Math.cos(r); this.sin = Math.sin(r); }
  /** Welt → Ansicht (x) */
  vx(x: number, y: number): number { return (x - this.cx) * this.cos - (y - this.cy) * this.sin; }
  /** Welt → Ansicht (y, Boden) */
  vy(x: number, y: number): number { return (x - this.cx) * this.sin + (y - this.cy) * this.cos; }
  /** Ansicht → Welt */
  wx(vx: number, vy: number): number { return vx * this.cos + vy * this.sin + this.cx; }
  wy(vx: number, vy: number): number { return -vx * this.sin + vy * this.cos + this.cy; }
  /** Richtung in Weltwinkel aus Bildschirmwinkel */
  toWorldAngle(a: number): number { return a - this.r; }
}
