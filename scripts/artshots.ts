/**
 * Bilder für das Wiki aus der echten Grafik-Pipeline (src/art), ohne Browser: dieselben Voxel-Modelle, Posen und
 * dieselbe Sprite-Stacking-Projektion (renderStack) wie scripts/build-art.ts. Vergrößert mit nächstem Nachbarn.
 * Alles deterministisch (keine Zeit, kein Zufall außer hash3 mit festem Startwert).
 */
import { Canvas2, Img, pose, renderStack, type Vox } from '../src/art/voxel';
import { HUMAN_ANIMS, ENEMY_ANIMS } from '../src/art/humanoid';
import { FIGURES, STACKS, katanaStack } from '../src/art/models';
import { BLADE_COLORS, BLADE_CORE, P } from '../src/art/palette';
import { KATANAS } from '../src/data/katanas';
import { ENEMIES } from '../src/data/enemies';
import { BOSSES } from '../src/data/bosses';
import { encodePng } from './png';

/** w, h: Bildgröße in Pixeln; scale: Vergrößerungsfaktor (nächster Nachbar) gegenüber dem Original */
export interface Pic { name: string; w: number; h: number; scale: number; png: Buffer }

/** Blickwinkel der Figuren: leicht seitlich zur Kamera (wie Logo und Icons in scripts/brand.ts) */
const FIG_ANGLE = Math.PI * 0.62;
const STACK_ANGLE = Math.PI * 0.62;
const BG = 0x2a3048;

/** Bild mit Schatten am Bodenpunkt, auf transparentem Grund, zugeschnitten */
function withShadow(img: Img, ax: number, ay: number, shadow: number): Img {
  const pad = Math.ceil(shadow) + 2;
  const c = new Canvas2(img.w + pad * 2, img.h + pad * 2);
  const rx = shadow, ry = Math.max(1, shadow * 0.5);
  if (shadow > 0) for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
    const d = (x / rx) ** 2 + (y / ry) ** 2;
    if (d < 1) c.blend(Math.round(ax) + pad + x, Math.round(ay) + pad + y, P.ink, Math.round(130 * (1 - d)));
  }
  c.stamp(img, pad, pad);
  return c.trim(1).img;
}
/** Auf dunklen Grund setzen, Rand lassen, vergrößern, als PNG kodieren */
function finish(name: string, img: Img, scale: number, pad = 3): Pic {
  const w = (img.w + pad * 2) * scale, h = (img.h + pad * 2) * scale;
  const c = new Canvas2(img.w + pad * 2, img.h + pad * 2);
  c.fill(0, 0, c.w, c.h, BG);
  c.stamp(img, pad, pad);
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = c.px[Math.floor(y / scale) * c.w + Math.floor(x / scale)];
    const o = (y * w + x) * 4;
    out[o] = v & 255; out[o + 1] = (v >>> 8) & 255; out[o + 2] = (v >>> 16) & 255; out[o + 3] = 255;
  }
  return { name, w, h, scale, png: encodePng(w, h, out) };
}
const scaleFor = (img: Img, target: number): number => Math.max(1, Math.min(4, Math.round(target / Math.max(img.w, img.h))));

function figure(id: string, anim = 'idle', frame = 0, angle = FIG_ANGLE): Img {
  const fig = FIGURES[id];
  if (!fig) throw new Error('Figur fehlt: ' + id);
  const set = fig.anims === 'hero' ? HUMAN_ANIMS : ENEMY_ANIMS;
  const keys = set[anim] ?? set.idle;
  const { vox } = pose(fig.rig(), keys[Math.min(frame, keys.length - 1)]);
  const r = renderStack(vox, angle, { outline: P.ink, ao: 0.3 });
  return withShadow(r.img, r.ax, r.ay, 6);
}
function stack(build: () => Vox, outline: boolean, shadow: number, angle = STACK_ANGLE): Img {
  const r = renderStack(build(), angle, { outline: outline ? P.ink : 0, ao: 0.4 });
  return withShadow(r.img, r.ax, r.ay, shadow);
}
/** Mehrere Bilder nebeneinander, unten bündig */
function strip(imgs: Img[], gap = 3): Img {
  const h = Math.max(...imgs.map((i) => i.h));
  const c = new Canvas2(imgs.reduce((s, i) => s + i.w, 0) + gap * (imgs.length - 1), h);
  let x = 0;
  for (const i of imgs) { c.stamp(i, x, h - i.h); x += i.w + gap; }
  return c;
}

/** Bild eines Gegners (Figur oder Stack), wie es im Spiel erscheint */
function enemyImg(art: string, humanoid: boolean | undefined, r: number): Img {
  if (humanoid && FIGURES[art]) return figure(art);
  const m = STACKS[art];
  if (!m) throw new Error('Modell fehlt: ' + art);
  return stack(m.build, !!m.outline, m.shadow ?? Math.max(3, r));
}

/** Alle Wiki-Bilder. Namen ohne Endung; Datei: wiki/img/<name>.png */
export function wikiPictures(): Map<string, Pic> {
  const out = new Map<string, Pic>();
  const add = (p: Pic) => { if (out.has(p.name)) throw new Error('Bild doppelt: ' + p.name); out.set(p.name, p); };
  // Byte
  const byte = figure('byte');
  add(finish('byte', byte, 4));
  add(finish('byte_turn', strip(Array.from({ length: 8 }, (_, d) => figure('byte', 'idle', 0, (d / 8) * Math.PI * 2))), 3));
  const moves: [string, number][] = [['idle', 0], ['run', 2], ['atk1', 1], ['atk3', 1], ['heavy', 1], ['launch', 2], ['air', 1], ['slam', 0], ['dash', 0], ['hack', 0]];
  add(finish('byte_moves', strip(moves.map(([a, f]) => figure('byte', a, f, Math.PI * 0.4))), 3));
  // Katanas
  // wie im Spiel (src/ui/screens/hub.ts: Modell 'katana' + Seltenheit, gebaut in scripts/build-art.ts)
  KATANAS.forEach((k) => {
    const i = k.rarity;
    const m = katanaStack(i, BLADE_COLORS[i], BLADE_CORE[i] ?? P.white);
    const img = stack(m.build, !!m.outline, 0, -Math.PI * 0.2);
    add(finish('k_' + k.id, img, scaleFor(img, 160)));
  });
  // Gegner
  for (const e of ENEMIES) { const img = enemyImg(e.art, e.humanoid, e.r); add(finish('e_' + e.id, img, scaleFor(img, 128))); }
  // Wächter
  for (const b of BOSSES) { const img = enemyImg(b.art, b.humanoid, b.r); add(finish('b_' + b.id, img, scaleFor(img, 256))); }
  return out;
}
