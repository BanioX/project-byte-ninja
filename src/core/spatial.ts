/** Räumliches Gitter für schnelle Nachbarsuche (Gegner, Treffer). Feste Arrays, kein Speicher im Spiel. */
export class Grid {
  readonly cols: number;
  readonly rows: number;
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  constructor(readonly w: number, readonly h: number, readonly cell: number, cap: number) {
    this.cols = Math.max(1, Math.ceil(w / cell));
    this.rows = Math.max(1, Math.ceil(h / cell));
    this.head = new Int32Array(this.cols * this.rows).fill(-1);
    this.next = new Int32Array(cap).fill(-1);
  }
  clear(): void { this.head.fill(-1); }
  insert(i: number, x: number, y: number): void {
    const cx = Math.min(this.cols - 1, Math.max(0, (x / this.cell) | 0));
    const cy = Math.min(this.rows - 1, Math.max(0, (y / this.cell) | 0));
    const c = cy * this.cols + cx;
    this.next[i] = this.head[c];
    this.head[c] = i;
  }
  /** Ruft fn für alle Einträge in Zellen um (x,y) mit Radius r auf; fn gibt true zurück = abbrechen */
  query(x: number, y: number, r: number, fn: (i: number) => boolean | void): void {
    const x0 = Math.max(0, ((x - r) / this.cell) | 0), x1 = Math.min(this.cols - 1, ((x + r) / this.cell) | 0);
    const y0 = Math.max(0, ((y - r) / this.cell) | 0), y1 = Math.min(this.rows - 1, ((y + r) / this.cell) | 0);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      let i = this.head[cy * this.cols + cx];
      while (i >= 0) { if (fn(i) === true) return; i = this.next[i]; }
    }
  }
}
