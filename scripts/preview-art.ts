/** Vorschau einzelner Modelle als PNG (Entwicklung): tsx scripts/preview-art.ts <name> <out.png> */
import { writeFileSync } from 'node:fs';
import { encodePng } from './png';
import { Canvas2, renderStack, pose, outline, type Img } from '../src/art/voxel';
import { humanRig, BYTE_STYLE, HUMAN_ANIMS } from '../src/art/humanoid';
import { P } from '../src/art/palette';

const out = process.argv[2] ?? 'preview.png';
const scale = 4;
const rig = humanRig(BYTE_STYLE);
const anims = ['idle', 'run', 'atk1', 'atk3', 'heavy', 'launch', 'slam', 'dash'];
const cells: Img[][] = [];
for (const a of anims) {
  const row: Img[] = [];
  const poses = HUMAN_ANIMS[a];
  for (let d = 0; d < 8; d++) {
    const p = poses[Math.min(poses.length - 1, d % poses.length)];
    const { vox } = pose(rig, p);
    const r = renderStack(vox, (d * Math.PI) / 4, { outline: P.ink });
    row.push(r.img);
  }
  cells.push(row);
}
const cw = 48, chh = 64;
const c = new Canvas2(cw * 8, chh * anims.length);
c.fill(0, 0, c.w, c.h, 0x1a2030);
cells.forEach((row, y) => row.forEach((img, x) => c.stamp(img, x * cw + (cw - img.w) / 2, y * chh + (chh - img.h) / 2)));
const big = new Uint8Array(c.w * scale * c.h * scale * 4);
for (let y = 0; y < c.h * scale; y++) for (let x = 0; x < c.w * scale; x++) {
  const v = c.px[Math.floor(y / scale) * c.w + Math.floor(x / scale)];
  const o = (y * c.w * scale + x) * 4; big[o] = v & 255; big[o + 1] = (v >>> 8) & 255; big[o + 2] = (v >>> 16) & 255; big[o + 3] = 255;
}
writeFileSync(out, encodePng(c.w * scale, c.h * scale, big));
void outline;
