/**
 * Baut den Bild-Atlas aus Code: Figuren (gestellte Voxel, 16/8 Richtungen), Sprite-Stacks (16/32 Winkel),
 * Effekt-Texturen. Ausgabe: public/assets/gen/atlas<N>.png + .json (Phaser JSONHash) und meta.json.
 * Wird übersprungen, wenn sich die Quellen nicht geändert haben.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from './png';
import { Canvas2, Img, lerpPose, pose, projectPoint, renderStack, type Pose, type V3 } from '../src/art/voxel';
import { HUMAN_ANIMS, ENEMY_ANIMS } from '../src/art/humanoid';
import { FIGURES, STACKS, katanaStack } from '../src/art/models';
import { BLADE_COLORS, BLADE_CORE, P } from '../src/art/palette';

const OUT = 'public/assets/gen';
const PAGE = 2048;

// ---------------------------------------------------------------- Cache
const srcFiles = ['scripts/build-art.ts', ...readdirSync('src/art').map((f) => join('src/art', f))];
const hash = createHash('sha1');
for (const f of srcFiles) hash.update(readFileSync(f));
const sig = hash.digest('hex');
if (!process.argv.includes('--force') && existsSync(join(OUT, 'meta.json'))) {
  try { if (JSON.parse(readFileSync(join(OUT, 'meta.json'), 'utf8')).sig === sig) { console.log('Atlas aktuell.'); process.exit(0); } } catch { /* neu bauen */ }
}
mkdirSync(OUT, { recursive: true });
const t0 = Date.now();

interface Entry { name: string; img: Img; ax: number; ay: number; pts?: number[]; page?: number; x?: number; y?: number; }
const entries: Entry[] = [];
/** pts: Punktpaare im ungetrimmten Bild; gespeichert relativ zum Ankerpunkt (Boden-Mitte) */
const add = (name: string, img: Img, ax: number, ay: number, pts?: number[]): void => {
  const t = img.trim(1);
  entries.push({ name, img: t.img, ax: ax - t.ox, ay: ay - t.oy, pts: pts?.map((v, i) => (i >= 10 ? v : i % 2 === 0 ? v - ax : v - ay)) });
};

// ---------------------------------------------------------------- Figuren
const SUB: Record<string, number> = { atk1: 2, atk2: 2, atk3: 2, atk4: 2, atk5: 2, heavy: 2, launch: 1, air: 1, slam: 1, death: 1, takedown: 2, idle: 2, heavyCharge: 1, hack: 1, atk: 1 };
function expand(name: string, keys: Pose[]): Pose[] {
  const sub = SUB[name] ?? 0;
  if (keys.length < 2 || sub === 0) return keys;
  const out: Pose[] = [];
  for (let i = 0; i < keys.length - 1; i++) for (let s = 0; s <= sub; s++) if (s < sub || i === keys.length - 2) out.push(lerpPose(keys[i], keys[i + 1], s / sub));
  if (name === 'idle') return [...out, ...out.slice(1, -1).reverse()];
  return out;
}
const anims: Record<string, Record<string, number>> = {};
const ptsNames = ['hand', 'guard', 'tip', 'visor', 'top'];
for (const [id, fig] of Object.entries(FIGURES)) {
  const rig = fig.rig();
  const dirs = id === 'byte' ? 16 : 8;
  const set = fig.anims === 'hero' ? HUMAN_ANIMS : ENEMY_ANIMS;
  anims[id] = {};
  for (const [an, keys] of Object.entries(set)) {
    const frames = expand(an, keys);
    anims[id][an] = frames.length;
    frames.forEach((p, fi) => {
      const { vox, points } = pose(rig, p);
      for (let d = 0; d < dirs; d++) {
        const ang = (d / dirs) * Math.PI * 2;
        const r = renderStack(vox, ang, { outline: P.ink, ao: 0.3 });
        const pts: number[] = [];
        for (const pn of ptsNames) {
          const pt = (points[pn] ?? [rig.root[0], rig.root[1], rig.root[2]]) as V3;
          const [x, y] = projectPoint(vox, ang, pt, r);
          pts.push(x, y);
        }
        // Klinge hinter dem Körper? Tiefe (gedrehtes y) des Klingenmittelpunkts gegen die Körpermitte
        const g = points.guard ?? rig.root, tp = points.tip ?? rig.root;
        const mx = (g[0] + tp[0]) / 2 - vox.w / 2, my = (g[1] + tp[1]) / 2 - vox.d / 2;
        const depth = mx * Math.sin(ang) + my * Math.cos(ang);
        pts.push(depth < -1.5 ? 1 : 0, 0);
        add(`${id}/${an}/${fi}/${d}`, r.img, r.ax, r.ay, pts);
      }
    });
  }
}

// ---------------------------------------------------------------- Stacks
const stackAngles: Record<string, number> = {};
const stackSize: Record<string, [number, number, number]> = {};
const allStacks = { ...STACKS };
BLADE_COLORS.forEach((c, i) => { allStacks['katana' + i] = katanaStack(i, c, BLADE_CORE[i] ?? P.white); });
for (const [id, m] of Object.entries(allStacks)) {
  const vox = m.build();
  stackAngles[id] = m.angles;
  stackSize[id] = [vox.w, vox.d, vox.h];
  for (let i = 0; i < m.angles; i++) {
    const r = renderStack(vox, (i / m.angles) * Math.PI * 2, { outline: m.outline ? P.ink : 0, ao: 0.4 });
    add(`s/${id}/${i}`, r.img, r.ax, r.ay);
  }
}

// ---------------------------------------------------------------- Effekte
function fx(name: string, w: number, h: number, draw: (c: Canvas2) => void): void {
  const c = new Canvas2(w, h);
  draw(c);
  entries.push({ name: 'fx/' + name, img: c, ax: w / 2, ay: h / 2 });
}
fx('glow', 64, 64, (c) => c.glowDisc(32, 32, 31, 0xffffff, 255, 2.2));
fx('glowS', 16, 16, (c) => c.glowDisc(8, 8, 7.5, 0xffffff, 255, 1.6));
fx('light', 128, 128, (c) => c.glowDisc(64, 64, 63, 0xffffff, 200, 1.4));
fx('dot', 2, 2, (c) => c.fill(0, 0, 2, 2, 0xffffff));
fx('px', 1, 1, (c) => c.fill(0, 0, 1, 1, 0xffffff));
fx('spark', 8, 2, (c) => { c.fill(0, 0, 8, 2, 0xffffff, 120); c.fill(2, 0, 6, 2, 0xffffff); });
fx('ring', 64, 64, (c) => { c.ring(32, 32, 30, 2, 0xffffff); c.ring(32, 32, 28, 2, 0xffffff, 110); });
fx('ringS', 24, 24, (c) => c.ring(12, 12, 11, 1.5, 0xffffff));
fx('disc', 64, 64, (c) => c.circle(32, 32, 31.5, 0xffffff));
fx('shadow', 32, 16, (c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const d = ((x - 15.5) / 16) ** 2 + ((y - 7.5) / 8) ** 2; if (d < 1) c.blend(x, y, 0x000000, Math.round(150 * (1 - d * d))); } });
fx('shard', 4, 4, (c) => { c.fill(0, 0, 3, 3, 0xffffff); c.fill(1, 1, 3, 3, 0xffffff, 160); });
fx('rain', 1, 7, (c) => { for (let y = 0; y < 7; y++) c.fill(0, y, 1, 1, 0xffffff, 40 + y * 30); });
fx('splash', 6, 3, (c) => { c.fill(0, 2, 1, 1, 0xffffff); c.fill(5, 2, 1, 1, 0xffffff); c.fill(1, 1, 1, 1, 0xffffff); c.fill(4, 1, 1, 1, 0xffffff); c.fill(2, 0, 2, 1, 0xffffff, 160); });
fx('cone', 128, 128, (c) => { // Sichtkegel 1 rad, Spitze links Mitte
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const dx = x, dy = y - 64; const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / 127; if (Math.abs(a) < 0.5 && d < 1) c.blend(x, y, 0xffffff, Math.round(140 * (1 - d) * (1 - (Math.abs(a) / 0.5) ** 4))); }
});
fx('beam', 16, 4, (c) => { c.fill(0, 0, 16, 4, 0xffffff, 90); c.fill(0, 1, 16, 2, 0xffffff); });
fx('hex', 12, 12, (c) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, b = ((i + 1) / 6) * Math.PI * 2; c.lineTo(6 + Math.cos(a) * 5, 6 + Math.sin(a) * 5, 6 + Math.cos(b) * 5, 6 + Math.sin(b) * 5, 0xffffff); } });
fx('bit', 3, 5, (c) => { c.fill(1, 0, 1, 5, 0xffffff); c.fill(0, 0, 1, 1, 0xffffff); c.fill(0, 4, 3, 1, 0xffffff); });
fx('zero', 3, 5, (c) => { c.fill(0, 0, 3, 5, 0xffffff); c.fill(1, 1, 1, 3, 0, 0); for (let y = 1; y < 4; y++) c.px[y * 3 + 1] = 0; });
fx('arrow', 8, 8, (c) => { c.lineTo(1, 1, 6, 4, 0xffffff); c.lineTo(6, 4, 1, 7, 0xffffff); });
fx('scan', 4, 64, (c) => { for (let y = 0; y < 64; y++) c.fill(0, y, 4, 1, 0xffffff, Math.round(255 * Math.max(0, 1 - Math.abs(y - 32) / 32) ** 2)); });

// ---------------------------------------------------------------- Packen (Regal-Verfahren)
entries.sort((a, b) => b.img.h - a.img.h || b.img.w - a.img.w);
const pages: Img[] = [];
let page = -1, cx = 0, cy = 0, rowH = 0;
const newPage = (): void => { pages.push(new Img(PAGE, PAGE)); page++; cx = 0; cy = 0; rowH = 0; };
newPage();
for (const e of entries) {
  const w = e.img.w + 1, h = e.img.h + 1;
  if (cx + w > PAGE) { cx = 0; cy += rowH; rowH = 0; }
  if (cy + h > PAGE) newPage();
  e.page = page; e.x = cx; e.y = cy;
  const pg = pages[page];
  for (let y = 0; y < e.img.h; y++) pg.px.set(e.img.px.subarray(y * e.img.w, (y + 1) * e.img.w), (cy + y) * PAGE + cx);
  cx += w; rowH = Math.max(rowH, h);
}
// Seiten auf genutzte Höhe kürzen (Zweierpotenz); ein Multi-Atlas für Phaser (ein Schlüssel, mehrere Bilder)
const metaFrames: Record<string, number[]> = {};
const textures: unknown[] = [];
pages.forEach((pg, pi) => {
  let used = 0;
  for (const e of entries) if (e.page === pi) used = Math.max(used, e.y! + e.img.h + 1);
  let hh = 64; while (hh < used) hh *= 2;
  const out = new Uint8Array(PAGE * hh * 4);
  out.set(new Uint8Array(pg.px.buffer, 0, PAGE * hh * 4));
  writeFileSync(join(OUT, `atlas${pi}.png`), encodePng(PAGE, hh, out));
  const frames: unknown[] = [];
  for (const e of entries) if (e.page === pi) {
    frames.push({ filename: e.name, frame: { x: e.x, y: e.y, w: e.img.w, h: e.img.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: e.img.w, h: e.img.h }, sourceSize: { w: e.img.w, h: e.img.h }, pivot: { x: e.ax / e.img.w, y: e.ay / e.img.h } });
    if (e.pts) metaFrames[e.name] = e.pts.map((v) => Math.round(v * 10) / 10);
  }
  textures.push({ image: `atlas${pi}.png`, format: 'RGBA8888', size: { w: PAGE, h: hh }, scale: 1, frames });
});
writeFileSync(join(OUT, 'atlas.json'), JSON.stringify({ textures, meta: { app: 'byte-ninja build-art' } }));
writeFileSync(join(OUT, 'meta.json'), JSON.stringify({ sig, pages: pages.length, anims, stackAngles, stackSize, pts: metaFrames }));
console.log(`Atlas: ${entries.length} Bilder auf ${pages.length} Seiten in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
