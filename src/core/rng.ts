/** Schneller, deterministischer Zufall (mulberry32). Gleicher Seed = gleicher Lauf (Tests, Simulation). */
export class Rng {
  private s: number;
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  /** int(n): 0..n-1; int(a, b): a..b (beide eingeschlossen) */
  int(a: number, b?: number): number { return b === undefined ? Math.floor(this.next() * a) : a + Math.floor(this.next() * (b - a + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
  /** Gewichtete Wahl über [wert, gewicht]-Paare */
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    let sum = 0;
    for (const it of items) sum += it[1];
    let r = this.next() * sum;
    for (const it of items) { r -= it[1]; if (r <= 0) return it[0]; }
    return items[items.length - 1][0];
  }
}
