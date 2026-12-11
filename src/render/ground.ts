/**
 * Boden einer Ebene als ein großes Bild (1 Pixel = 1 Weltpixel), aus den Materialien der Kacheln erzeugt.
 * Reine Pixelrechnung (kein Phaser), damit dasselbe auch für Wiki-Bilder und Tests taugt.
 */
import { Level, TILE, M, T_WALL, T_LOW } from '../core/level';
import { hash3, mix } from '../art/voxel';
import { P } from '../art/palette';
import { lookOf } from './theme';

/** Weiches Wertrauschen (bilinear zwischen Gitterpunkten im Abstand s) */
function smooth(x: number, y: number, s: number, seed: number): number {
  const gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash3(gx, gy, seed), b = hash3(gx + 1, gy, seed), c = hash3(gx, gy + 1, seed), d = hash3(gx + 1, gy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Boden wird unter der Lichtkarte multipliziert: hier leicht aufhellen, damit Lichtpfützen Raum nach oben haben. */
const lift = (v: number): number => Math.min(255, Math.round(v * 1.55 + 10));
const abgr = (rgb: number): number => (0xff000000 | (lift(rgb & 0xff) << 16) | (lift((rgb >> 8) & 0xff) << 8) | lift((rgb >> 16) & 0xff)) >>> 0;

export function groundPixels(lv: Level): { w: number; h: number; px: Uint32Array } {
  const W = lv.w, H = lv.h;
  const px = new Uint32Array(W * H);
  const accent = lookOf(lv.theme).accent;
  const wallNear = (x: number, y: number): number => {
    // Kontaktschatten: Abstand zur nächsten hohen Kachel (0..1)
    let d = 1;
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const t = lv.t(cx + ox, cy + oy);
      if (t !== T_WALL) continue;
      const nx = Math.max((cx + ox) * TILE, Math.min(x, (cx + ox) * TILE + TILE)), ny = Math.max((cy + oy) * TILE, Math.min(y, (cy + oy) * TILE + TILE));
      d = Math.min(d, Math.hypot(x - nx, y - ny) / 10);
    }
    return d;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    const m = lv.mat[cy * lv.cols + cx];
    const lx = x % TILE, ly = y % TILE;
    const n = hash3(x, y, 1), n2 = hash3(x >> 2, y >> 2, 2);
    let c: number;
    switch (m) {
      case M.asphalt: c = mix(P.asphalt, P.graph1, n2 * 0.5 + (n < 0.05 ? 0.5 : 0)); if (hash3(x >> 3, y >> 3, 9) < 0.03 && (x + y) % 3 === 0) c = P.ink; break;
      case M.marking: { const road = mix(P.asphalt, P.graph1, n2 * 0.5); c = lx >= 6 && lx <= 9 ? mix(0xc8c8b0, road, n < 0.3 ? 0.6 : 0.15) : road; break; }
      case M.walk: c = lx === 0 || ly === 0 || lx === 8 || ly === 8 ? P.graph1 : mix(P.concrete, P.graph2, n2 * 0.6 + n * 0.1); break;
      case M.indoor: c = lx === 0 || ly === 0 ? P.ink : mix(P.night1, P.graph1, 0.5 + n2 * 0.3); if (lx === 1 && ly > 3 && ly < 12) c = mix(c, P.night3, 0.4); break;
      case M.grate: c = (lx % 4 === 0 || ly % 4 === 0) ? P.graph3 : P.ink; break;
      case M.roof: c = mix(P.graph1, P.concrete, n2 * 0.8); if (n < 0.04) c = P.graph0; break;
      case M.puddle: { // unregelmäßige Pfützen auf nassem Asphalt, mit Spiegelglanz
        const blob = smooth(x, y, 14, 5) * 0.7 + smooth(x, y, 5, 6) * 0.3;
        if (blob < 0.42) { c = mix(P.asphalt, P.night1, 0.35 + n2 * 0.2); break; }
        c = mix(P.water, P.night2, n2 * 0.4);
        if (blob < 0.46) c = mix(c, P.night3, 0.5);
        else if (hash3(x, y >> 1, 5) < 0.02) c = P.night4;
        break;
      }
      case M.grass: c = mix(0x123020, 0x1f4a2c, n); break;
      case M.carpet: c = ((lx + ly) % 8 < 1) ? mix(P.violetD, P.ink, 0.6) : mix(P.violetD, P.night0, 0.75 + n * 0.1); break;
      case M.server: c = lx === 0 || ly === 0 ? P.graph3 : mix(P.graph0, P.night1, n2 * 0.5); if (lx === 12 && ly % 4 === 2) c = hash3(cx, cy, ly) < 0.5 ? P.greenD : P.cyanD; break;
      case M.dock: c = ly % 4 === 0 ? P.graph0 : mix(P.rust, P.graph2, 0.6 + n * 0.2); break;
      case M.water: c = mix(P.water, P.ink, 0.3 + n2 * 0.3); if (hash3(x >> 3, y, 3) < 0.04) c = P.night3; break;
      case M.rubble: c = mix(P.graph2, P.rust, n2); if (n < 0.2) c = P.graph3; break;
      case M.neonfloor: { const line = (lx === 0 && cx % 2 === 0) || (ly === 0 && cy % 2 === 0); c = line ? ((cx * 7 + cy * 3) % 5 === 0 ? mix(accent, P.night1, 0.35) : mix(accent, P.night1, 0.8)) : mix(P.graph1, P.night1, 0.5 + n2 * 0.3); break; }
      default: c = P.asphalt;
    }
    const t = lv.t(cx, cy);
    if (t === T_WALL) c = mix(c, P.ink, 0.7);
    else if (t === T_LOW) c = mix(c, P.ink, 0.35);
    else {
      // Bordsteinkante zwischen Gehweg und Fahrbahn
      if (m === M.walk) {
        const nb = (dx: number, dy: number) => { const q = lv.mat[Math.max(0, Math.min(lv.rows - 1, cy + dy)) * lv.cols + Math.max(0, Math.min(lv.cols - 1, cx + dx))]; return q === M.asphalt || q === M.marking || q === M.puddle; };
        if ((lx === 15 && nb(1, 0)) || (lx === 0 && nb(-1, 0)) || (ly === 15 && nb(0, 1)) || (ly === 0 && nb(0, -1))) c = mix(P.yellowD, P.graph3, 0.5);
      }
      const ao = wallNear(x, y);
      if (ao < 1) c = mix(c, P.ink, (1 - ao) * 0.55);
    }
    px[y * W + x] = abgr(c);
  }
  return { w: W, h: H, px };
}
