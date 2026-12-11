/** Kleine Vektor- und Winkelhelfer ohne Speicheranforderungen (alles mit Zahlen statt Objekten). */
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Winkel auf -PI..PI */
export function wrap(a: number): number { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }
/** Kleinster Unterschied zweier Winkel (b - a), -PI..PI */
export const angDiff = (a: number, b: number): number => wrap(b - a);
/** Winkel weich nachführen (max. Schritt) */
export function turnTo(a: number, b: number, maxStep: number): number { const d = angDiff(a, b); return Math.abs(d) <= maxStep ? b : a + Math.sign(d) * maxStep; }
export const dist2 = (ax: number, ay: number, bx: number, by: number): number => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt(dist2(ax, ay, bx, by));
/** Exponentielles Annähern unabhängig von der Bildrate */
export const damp = (a: number, b: number, rate: number, dt: number): number => b + (a - b) * Math.exp(-rate * dt);
/** Abstand Punkt–Strecke im Quadrat */
export function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy;
  let t = l > 0 ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1);
  return dist2(px, py, ax + dx * t, ay + dy * t);
}
