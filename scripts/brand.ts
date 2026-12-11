/**
 * Logo, App-Icons, Favicon und Splash aus Code: Byte (Voxel-Figur) vor Neonhimmel, elektrische Klinge, Pixel-Schrift.
 * Ausgabe: public/favicon.png, public/icons/*, public/logo.png, media/banner.png, build/icon.png, resources/{icon,splash}.png
 * Aufruf: npm run brand
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { encodePng } from './png';
import { Canvas2, Img, pose, renderStack, unrgba } from '../src/art/voxel';
import { HUMAN_ANIMS, humanRig, BYTE_STYLE } from '../src/art/humanoid';
import { P } from '../src/art/palette';

// ------------------------------------------------------------ Pixel-Schrift 5×7 (eigene Glyphen)
const G: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'], D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'], J: ['00111', '00001', '00001', '00001', '10001', '10001', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'], X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'], ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'], '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};
const textW = (s: string, sc: number): number => s.length * 6 * sc - sc;
function text(c: Canvas2, s: string, x: number, y: number, sc: number, rgb: number, slant = 0): void {
  [...s].forEach((ch, i) => {
    const g = G[ch] ?? G[' '];
    for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) if (g[gy][gx] === '1') {
      const off = Math.round((6 - gy) * slant * sc);
      c.fill(x + (i * 6 + gx) * sc + off, y + gy * sc, sc, sc, rgb);
    }
  });
}

// ------------------------------------------------------------ Bausteine
const lerp = (a: number, b: number, t: number): number => {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
};
function sky(c: Canvas2, seed = 1): void {
  for (let y = 0; y < c.h; y++) { const t = y / c.h; c.fill(0, y, c.w, 1, t < 0.6 ? lerp(P.night0, P.night2, t / 0.6) : lerp(P.night2, 0x3a1450, (t - 0.6) / 0.4)); }
  // Skyline
  let s = seed;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let layer = 0; layer < 2; layer++) {
    let x = 0;
    while (x < c.w) {
      const bw = Math.round(c.w * (0.04 + rnd() * 0.06)), bh = Math.round(c.h * (layer ? 0.18 + rnd() * 0.25 : 0.3 + rnd() * 0.35));
      const col = layer ? P.night1 : lerp(P.night1, P.night2, 0.5);
      c.fill(x, c.h - bh, bw, bh, col);
      const ws = Math.max(2, Math.round(c.w / 200));
      for (let wy = c.h - bh + ws * 2; wy < c.h - ws; wy += ws * 3) for (let wx = x + ws; wx < x + bw - ws; wx += ws * 3) if (rnd() < 0.3) c.fill(wx, wy, ws, ws, rnd() < 0.8 ? (layer ? P.cyanD : P.night4) : P.yellowD, layer ? 220 : 120);
      x += bw + Math.round(rnd() * c.w * 0.01);
    }
  }
}
/** Elektrische Klinge: Zickzack-Blitz mit Glühen */
function bolt(c: Canvas2, x0: number, y0: number, x1: number, y1: number, th: number, seed = 3): void {
  let s = seed;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const n = 14, pts: [number, number][] = [];
  const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny);
  for (let i = 0; i <= n; i++) { const t = i / n, j = i === 0 || i === n ? 0 : rnd() * th * 3; pts.push([x0 + (x1 - x0) * t + (nx / nl) * j, y0 + (y1 - y0) * t + (ny / nl) * j]); }
  for (const [w, col, a] of [[th * 5, P.cyanD, 40], [th * 3, P.cyan, 90], [th * 1.6, P.cyan, 255], [th * 0.7, P.white, 255]] as const) {
    for (let i = 0; i < n; i++) c.lineTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], col, a, Math.max(1, Math.round(w)));
  }
}
/** Byte frontal (leicht seitlich), groß und pixelscharf skaliert */
function byteImg(): Img {
  const rig = humanRig(BYTE_STYLE);
  const keys = HUMAN_ANIMS.idle;
  const { vox } = pose(rig, keys[0]);
  return renderStack(vox, Math.PI * 0.62, { outline: P.ink, ao: 0.3 }).img.trim(0).img;
}
function blit(c: Canvas2, img: Img, cx: number, by: number, sc: number): void {
  const x0 = Math.round(cx - (img.w * sc) / 2), y0 = Math.round(by - img.h * sc);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const [r, g, b, a] = unrgba(img.px[y * img.w + x]);
    if (a) c.fill(x0 + x * sc, y0 + y * sc, sc, sc, (r << 16) | (g << 8) | b, a);
  }
}
function save(path: string, c: Img): void {
  mkdirSync(dirname(path), { recursive: true });
  const u = new Uint8Array(c.px.buffer.slice(0));
  writeFileSync(path, encodePng(c.w, c.h, u));
  console.log('  ' + path, `${c.w}×${c.h}`);
}

const BYTE = byteImg();

function icon(size: number, maskable = false): Canvas2 {
  const c = new Canvas2(size, size);
  sky(c, 7);
  const pad = maskable ? 0.2 : 0.06;
  // Leuchtscheibe hinter Byte
  c.glowDisc(size * 0.5, size * 0.52, size * (0.42 - pad * 0.5), P.cyan, 90, 1.6);
  const sc = Math.max(1, Math.floor((size * (1 - pad * 2) * 0.82) / BYTE.h));
  bolt(c, size * (0.2 + pad * 0.5), size * (0.86 - pad * 0.5), size * (0.84 - pad * 0.5), size * (0.16 + pad * 0.5), Math.max(1, size / 110), 11);
  blit(c, BYTE, size * 0.5, size * (0.94 - pad), sc);
  if (!maskable) { // abgerundete Ecken
    const r = size * 0.18;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = Math.max(0, r - x, x - (size - 1 - r)), dy = Math.max(0, r - y, y - (size - 1 - r));
      if (dx * dx + dy * dy > r * r) c.px[y * size + x] = 0;
    }
  }
  return c;
}

function banner(w: number, h: number, sub: boolean): Canvas2 {
  const c = new Canvas2(w, h);
  sky(c, 21);
  const title = 'BYTE-NINJA';
  const sc = Math.floor(Math.min(h / 9, (w * 0.64) / 60));
  const tw = textW(title, sc);
  const tx = Math.round(w * 0.31), ty = Math.round(h * 0.5 - sc * 3.5);
  text(c, 'PROJECT:', tx + sc, ty - Math.round(sc * 3.2), Math.max(1, Math.round(sc / 2.6)), P.yellow, 0.25);
  text(c, title, tx + Math.ceil(sc / 3), ty + Math.ceil(sc / 3), sc, P.night0, 0.25); // Schatten
  text(c, title, tx, ty, sc, P.cyan, 0.25);
  text(c, title, tx, ty, sc, P.cyanL, 0.25);
  // Untere Hälfte der Schrift in Cyan, obere hell: Neonröhre
  for (let y = ty + Math.round(sc * 3.5); y < ty + sc * 7; y++) for (let x = tx; x < tx + tw + sc * 2; x++) {
    const [r, g, , a] = unrgba(c.px[y * w + x]);
    if (a && r > 150 && g > 230) c.px[y * w + x] = (c.px[y * w + x] & 0xff000000) | (0xff << 16) | (0xf0 << 8) | 0x3f; // ABGR: cyan
  }
  if (sub) text(c, 'NEON-KOWLOON 2099', tx, ty + Math.round(sc * 8.4), Math.max(1, Math.round(sc / 2.6)), P.pink, 0.25);
  const bs = Math.max(1, Math.floor((h * 0.86) / BYTE.h));
  bolt(c, w * 0.05, h * 0.92, w * 0.27, h * 0.1, Math.max(1, h / 90), 5);
  blit(c, BYTE, w * 0.155, h * 0.97, bs);
  return c;
}

console.log('Marke:');
save('public/favicon.png', icon(64));
for (const s of [180, 192, 512]) save(`public/icons/icon-${s}.png`, icon(s));
save('public/icons/maskable-512.png', icon(512, true));
save('build/icon.png', icon(1024));
save('resources/icon.png', icon(1024, true));
save('public/logo.png', banner(1200, 400, true));
save('media/banner.png', banner(1600, 480, true));
const splash = new Canvas2(2732, 2732); sky(splash, 4);
const bn = banner(1600, 480, true);
for (let y = 0; y < bn.h; y++) for (let x = 0; x < bn.w; x++) splash.px[(y + 1126) * 2732 + x + 566] = bn.px[y * bn.w + x];
save('resources/splash.png', splash);
