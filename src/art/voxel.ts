/**
 * Voxel-Grundlage der gesamten Grafik. Modelle sind Gitter aus farbigen Würfeln (1 Voxel = 1 Pixel).
 * Daraus entstehen zwei Arten von Bildern, beide in der Sprite-Stacking-Projektion
 * (Draufsicht, jede Höhenschicht 1 Pixel nach oben versetzt):
 *  - renderStack: Schichten (Scheiben) eines Modells gedreht übereinandergelegt → Gebäude, Autos, Drohnen, Bosse
 *  - pose + renderStack: Figuren aus Körperteilen, mit Gelenken gestellt → Animationen in 8 Richtungen
 * Alles ohne DOM und ohne Phaser, damit es im Build-Skript (Node) läuft.
 */

/** Voxel-Farbe: 0 = leer, sonst 0x01RRGGBB; Bit 0x02000000 = leuchtet (wird nicht abgedunkelt) */
export const EMPTY = 0;
const SOLID = 0x01000000;
const GLOW = 0x02000000;
export const col = (rgb: number): number => (rgb & 0xffffff) | SOLID;
export const glow = (rgb: number): number => (rgb & 0xffffff) | SOLID | GLOW;
export const isGlow = (v: number): boolean => (v & GLOW) !== 0;

export class Vox {
  readonly data: Uint32Array;
  constructor(readonly w: number, readonly d: number, readonly h: number) { this.data = new Uint32Array(w * d * h); }
  idx(x: number, y: number, z: number): number { return x + y * this.w + z * this.w * this.d; }
  inside(x: number, y: number, z: number): boolean { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.d && z < this.h; }
  get(x: number, y: number, z: number): number { return this.inside(x, y, z) ? this.data[this.idx(x, y, z)] : 0; }
  set(x: number, y: number, z: number, c: number): this { if (this.inside(x, y, z)) this.data[this.idx(x, y, z)] = c; return this; }
  /** Quader von (x0,y0,z0) bis einschließlich (x1,y1,z1); c darf eine Funktion sein (Muster) */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number | ((x: number, y: number, z: number) => number)): this {
    for (let z = Math.max(0, z0); z <= Math.min(this.h - 1, z1); z++)
      for (let y = Math.max(0, y0); y <= Math.min(this.d - 1, y1); y++)
        for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++) {
          const v = typeof c === 'number' ? c : c(x, y, z);
          if (v >= 0) this.data[this.idx(x, y, z)] = v;
        }
    return this;
  }
  /** Nur die Hülle eines Quaders (Wände), innen leer */
  shell(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number | ((x: number, y: number, z: number) => number)): this {
    return this.box(x0, y0, z0, x1, y1, z1, (x, y, z) => (x === x0 || x === x1 || y === y0 || y === y1 || z === z1 ? (typeof c === 'number' ? c : c(x, y, z)) : -1));
  }
  /** Zylinder entlang z, Mittelpunkt (cx,cy), Radius r */
  cyl(cx: number, cy: number, r: number, z0: number, z1: number, c: number | ((x: number, y: number, z: number) => number)): this {
    for (let z = z0; z <= z1; z++) for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) { const v = typeof c === 'number' ? c : c(x, y, z); if (v >= 0) this.set(x, y, z, v); }
    }
    return this;
  }
  /** Kugel / Ellipsoid */
  ell(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, c: number | ((x: number, y: number, z: number) => number)): this {
    for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
      if (dx * dx + dy * dy + dz * dz <= 1) { const v = typeof c === 'number' ? c : c(x, y, z); if (v >= 0) this.set(x, y, z, v); }
    }
    return this;
  }
  /** Linie (Kabel, Antenne) */
  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number): this {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), Math.round(z0 + ((z1 - z0) * i) / n), c);
    return this;
  }
  /** Spiegelt die linke Hälfte (y < d/2) nach rechts */
  mirrorY(): this {
    for (let z = 0; z < this.h; z++) for (let y = 0; y < this.d >> 1; y++) for (let x = 0; x < this.w; x++) {
      const v = this.get(x, y, z); if (v) this.set(x, this.d - 1 - y, z, v);
    }
    return this;
  }
  count(): number { let n = 0; for (const v of this.data) if (v) n++; return n; }
}

/** RGBA-Bild (Uint32 0xAABBGGRR, wie ImageData auf Little-Endian) */
export class Img {
  readonly px: Uint32Array;
  constructor(readonly w: number, readonly h: number) { this.px = new Uint32Array(w * h); }
  get(x: number, y: number): number { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : 0; }
  set(x: number, y: number, c: number): void { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  /** Zusammengeschnitten auf den belegten Bereich; liefert Bild und Versatz */
  trim(pad = 1): { img: Img; ox: number; oy: number } {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.px[y * this.w + x] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { const e = new Img(1, 1); return { img: e, ox: 0, oy: 0 }; }
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(this.w - 1, x1 + pad); y1 = Math.min(this.h - 1, y1 + pad);
    const out = new Img(x1 - x0 + 1, y1 - y0 + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.px[(y - y0) * out.w + (x - x0)] = this.px[y * this.w + x];
    return { img: out, ox: x0, oy: y0 };
  }
}

export const rgba = (rgb: number, a = 255): number => ((a & 255) << 24 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
export const unrgba = (c: number): [number, number, number, number] => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24];

function shade(rgb: number, f: number): number {
  const r = Math.min(255, Math.round(((rgb >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((rgb >> 8) & 255) * f));
  const b = Math.min(255, Math.round((rgb & 255) * f));
  return (r << 16) | (g << 8) | b;
}
/** Farbe mischen (t = 0 → a, 1 → b) */
export function mix(a: number, b: number, t: number): number {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
}

export interface StackOpts {
  /** Umriss-Farbe (0 = keiner) */
  outline?: number;
  /** Licht von oben links: Wände auf dieser Seite heller */
  light?: number;
  /** Untere Schichten dunkler (0..1) */
  ao?: number;
  /** Pixel pro Schicht (Standard 1) */
  layerStep?: number;
}

export interface StackResult {
  img: Img;
  /** Lage des Modell-Mittelpunkts am Boden (z = 0) im Bild */
  ax: number;
  ay: number;
}

/**
 * Sprite-Stacking: Schicht für Schicht von unten nach oben, jede um `angle` gedreht und um 1 Pixel nach oben versetzt.
 * Abtastung rückwärts (Bildpixel → Modellpunkt), daher ohne Löcher bei jedem Winkel.
 * angle in Bogenmaß, im Uhrzeigersinn auf dem Bildschirm (y nach unten). Modell-Vorderseite = +x.
 */
export function renderStack(m: Vox, angle: number, o: StackOpts = {}): StackResult {
  const step = o.layerStep ?? 1;
  const diag = Math.ceil(Math.hypot(m.w, m.d)) + 4;
  const H = diag + Math.ceil(m.h * step) + 4;
  const img = new Img(diag, H);
  const depth = new Int16Array(diag * H).fill(-1);
  const cx = diag / 2, cy = diag / 2 + Math.ceil(m.h * step) + 2;
  const mcx = m.w / 2, mcy = m.d / 2;
  const c = Math.cos(-angle), s = Math.sin(-angle);
  const ao = o.ao ?? 0.45;
  const lightA = o.light ?? -2.3; // Richtung, aus der das Licht kommt (Bildschirm)
  const lx = Math.cos(lightA), ly = Math.sin(lightA);
  for (let z = 0; z < m.h; z++) {
    const off = Math.round(z * step);
    const zf = 1 - ao + ao * (m.h > 1 ? z / (m.h - 1) : 1);
    for (let py = 0; py < diag; py++) for (let px = 0; px < diag; px++) {
      const dx = px + 0.5 - diag / 2, dy = py + 0.5 - diag / 2;
      const mx = Math.floor(dx * c - dy * s + mcx), my = Math.floor(dx * s + dy * c + mcy);
      if (mx < 0 || my < 0 || mx >= m.w || my >= m.d) continue;
      const v = m.data[mx + my * m.w + z * m.w * m.d];
      if (!v) continue;
      const sy = Math.round(cy - diag / 2 + py - off);
      const sx = px;
      const i = sy * diag + sx;
      if (sy < 0 || sy >= H) continue;
      if (depth[i] > z) continue;
      depth[i] = z;
      const rgb = v & 0xffffff;
      if (v & GLOW) { img.px[i] = rgba(rgb); continue; }
      // Oberseite (darüber leer) hell, Wände je nach Ausrichtung zum Licht
      const top = z === m.h - 1 || !m.data[mx + my * m.w + (z + 1) * m.w * m.d];
      let f = zf;
      if (top) f *= 1.08;
      else {
        // Wand: Nachbarn in Bildschirm-Richtungen prüfen → grobe Normale
        let nx = 0, ny = 0;
        const probe = (sxo: number, syo: number) => {
          const ddx = dx + sxo, ddy = dy + syo;
          const qx = Math.floor(ddx * c - ddy * s + mcx), qy = Math.floor(ddx * s + ddy * c + mcy);
          return qx < 0 || qy < 0 || qx >= m.w || qy >= m.d || !m.data[qx + qy * m.w + z * m.w * m.d];
        };
        if (probe(1, 0)) nx += 1; if (probe(-1, 0)) nx -= 1; if (probe(0, 1)) ny += 1; if (probe(0, -1)) ny -= 1;
        const dot = nx * lx + ny * ly;
        f *= 0.74 + 0.16 * dot;
      }
      img.px[i] = rgba(shade(rgb, f));
    }
  }
  if (o.outline) outline(img, o.outline);
  return { img, ax: cx, ay: cy };
}

/** 1-Pixel-Umriss um alle belegten Pixel (Lesbarkeit auf dunklem Boden) */
export function outline(img: Img, rgb: number): void {
  const src = img.px.slice();
  const oc = rgba(rgb);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (src[y * img.w + x] >>> 24) continue;
    const n = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < img.w && yy < img.h && (src[yy * img.w + xx] >>> 24) > 0;
    if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) img.px[y * img.w + x] = oc;
  }
}

// ---------------------------------------------------------------------------------------------
// Figuren: Körperteile mit Gelenken, gestellt in ein Ziel-Gitter
// ---------------------------------------------------------------------------------------------

export type V3 = [number, number, number];
/** Drehung als Matrix (3×3, zeilenweise) */
export type M3 = [number, number, number, number, number, number, number, number, number];

export const I3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function mul3(a: M3, b: M3): M3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}
export const apply3 = (m: M3, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** Euler: yaw um z, pitch um y (vorne hoch/runter), roll um x (seitlich), in Grad */
export function rot(yaw = 0, pitch = 0, roll = 0): M3 {
  const d = Math.PI / 180;
  const cz = Math.cos(yaw * d), sz = Math.sin(yaw * d), cy = Math.cos(pitch * d), sy = Math.sin(pitch * d), cx = Math.cos(roll * d), sx = Math.sin(roll * d);
  const Rz: M3 = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  const Ry: M3 = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const Rx: M3 = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  return mul3(Rz, mul3(Ry, Rx));
}

/** Körperteil: Voxel-Modell mit Drehpunkt (in Modell-Koordinaten) und Anhängepunkt am Elternteil */
export interface Part {
  name: string;
  vox: Vox;
  /** Drehpunkt im eigenen Modell */
  pivot: V3;
  /** Lage des Drehpunkts im Elternteil (Modell-Koordinaten des Elternteils) */
  at: V3;
  parent?: string;
  /** Zusätzliche benannte Punkte (Hand, Klingenspitze …) im eigenen Modell */
  points?: Record<string, V3>;
}

export interface Rig { parts: Part[]; size: V3; root: V3; }
/** Gelenkwinkel je Teil: [yaw, pitch, roll] in Grad; dazu Verschiebung der Wurzel */
export interface Pose { j: Record<string, V3>; lift?: number; lean?: V3; }

/**
 * Stellt eine Figur in ein Gitter (Blick nach +x). Jeder Voxel wird 2×2×2-fach abgetastet, damit gedrehte Teile keine Löcher bekommen.
 * Liefert das Gitter und die Weltlage aller benannten Punkte.
 */
export function pose(rig: Rig, p: Pose): { vox: Vox; points: Record<string, V3> } {
  const [W, D, H] = rig.size;
  const out = new Vox(W, D, H);
  const zbuf = new Float32Array(W * D * H).fill(-1e9);
  const world = new Map<string, { R: M3; T: V3 }>();
  const pts: Record<string, V3> = {};
  const byName = new Map(rig.parts.map((q) => [q.name, q]));
  const solve = (q: Part): { R: M3; T: V3 } => {
    const done = world.get(q.name);
    if (done) return done;
    const j = p.j[q.name] ?? [0, 0, 0];
    const local = rot(j[0], j[1], j[2]);
    let R: M3, T: V3;
    if (q.parent) {
      const par = byName.get(q.parent)!;
      const pw = solve(par);
      const atRel: V3 = [q.at[0] - par.pivot[0], q.at[1] - par.pivot[1], q.at[2] - par.pivot[2]];
      const a = apply3(pw.R, atRel);
      T = [pw.T[0] + a[0], pw.T[1] + a[1], pw.T[2] + a[2]];
      R = mul3(pw.R, local);
    } else {
      const lean = p.lean ?? [0, 0, 0];
      R = mul3(rot(lean[0], lean[1], lean[2]), local);
      T = [rig.root[0], rig.root[1], rig.root[2] + (p.lift ?? 0)];
    }
    const r = { R, T };
    world.set(q.name, r);
    return r;
  };
  const sub = [0.25, 0.75];
  for (const q of rig.parts) {
    const { R, T } = solve(q);
    const v = q.vox;
    for (let z = 0; z < v.h; z++) for (let y = 0; y < v.d; y++) for (let x = 0; x < v.w; x++) {
      const c = v.data[x + y * v.w + z * v.w * v.d];
      if (!c) continue;
      for (const ox of sub) for (const oy of sub) for (const oz of sub) {
        const l: V3 = [x + ox - q.pivot[0], y + oy - q.pivot[1], z + oz - q.pivot[2]];
        const g = apply3(R, l);
        const gx = Math.floor(T[0] + g[0]), gy = Math.floor(T[1] + g[1]), gz = Math.floor(T[2] + g[2]);
        if (!out.inside(gx, gy, gz)) continue;
        const i = out.idx(gx, gy, gz);
        // bei Überlappung gewinnt der Teil, der weiter "außen" liegt (Leuchtfarben bevorzugt)
        const pri = c & GLOW ? 1 : 0;
        if (pri >= zbuf[i]) { out.data[i] = c; zbuf[i] = pri; }
      }
    }
    for (const [n, pt] of Object.entries(q.points ?? {})) {
      const g = apply3(R, [pt[0] - q.pivot[0], pt[1] - q.pivot[1], pt[2] - q.pivot[2]]);
      pts[n] = [T[0] + g[0], T[1] + g[1], T[2] + g[2]];
    }
  }
  return { vox: out, points: pts };
}

/** Punkt im Figuren-Gitter → Pixel im gestackten Bild (gleiche Projektion wie renderStack) */
export function projectPoint(m: { w: number; d: number; h: number }, angle: number, p: V3, res: StackResult, step = 1): [number, number] {
  const dx = p[0] - m.w / 2, dy = p[1] - m.d / 2;
  const c = Math.cos(angle), s = Math.sin(angle);
  const rx = dx * c - dy * s, ry = dx * s + dy * c;
  return [res.ax + rx, res.ay + ry - p[2] * step];
}

/** Pose-Interpolation (für Zwischenbilder) */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const j: Record<string, V3> = {};
  const keys = new Set([...Object.keys(a.j), ...Object.keys(b.j)]);
  for (const k of keys) {
    const x = a.j[k] ?? [0, 0, 0], y = b.j[k] ?? [0, 0, 0];
    j[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
  }
  const la = a.lean ?? [0, 0, 0], lb = b.lean ?? [0, 0, 0];
  return { j, lift: (a.lift ?? 0) + ((b.lift ?? 0) - (a.lift ?? 0)) * t, lean: [la[0] + (lb[0] - la[0]) * t, la[1] + (lb[1] - la[1]) * t, la[2] + (lb[2] - la[2]) * t] };
}

/** Einfaches 2D-Zeichnen für Icons, Porträts, Kacheln */
export class Canvas2 extends Img {
  fill(x: number, y: number, w: number, h: number, rgb: number, a = 255): this {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.blend(xx, yy, rgb, a);
    return this;
  }
  blend(x: number, y: number, rgb: number, a = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    x |= 0; y |= 0;
    if (a >= 255) { this.px[y * this.w + x] = rgba(rgb); return; }
    const [r0, g0, b0, a0] = unrgba(this.px[y * this.w + x]);
    // Überblenden mit geradem Alpha (nicht vormultipliziert): Farbe nach Deckkraft gewichtet
    const sa = a / 255, da = (a0 / 255) * (1 - sa), oa = sa + da;
    if (oa <= 0) return;
    const r = Math.round((((rgb >> 16) & 255) * sa + r0 * da) / oa), g = Math.round((((rgb >> 8) & 255) * sa + g0 * da) / oa), b = Math.round(((rgb & 255) * sa + b0 * da) / oa);
    this.px[y * this.w + x] = rgba((r << 16) | (g << 8) | b, Math.min(255, Math.round(oa * 255)));
  }
  circle(cx: number, cy: number, r: number, rgb: number, a = 255): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r) this.blend(x, y, rgb, a);
    }
    return this;
  }
  ring(cx: number, cy: number, r: number, th: number, rgb: number, a = 255): this {
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d <= r && d >= r - th) this.blend(x, y, rgb, a);
    }
    return this;
  }
  lineTo(x0: number, y0: number, x1: number, y1: number, rgb: number, a = 255, th = 1): this {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (th <= 1) this.blend(Math.round(x), Math.round(y), rgb, a);
      else this.circle(x, y, th / 2, rgb, a);
    }
    return this;
  }
  /** Weiches Leuchten (radial), für Lichtkegel und Glühen */
  glowDisc(cx: number, cy: number, r: number, rgb: number, amax = 255, pow = 2): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d < 1) this.blend(x, y, rgb, Math.round(amax * Math.pow(1 - d, pow)));
    }
    return this;
  }
  stamp(src: Img, x: number, y: number): this {
    for (let yy = 0; yy < src.h; yy++) for (let xx = 0; xx < src.w; xx++) {
      const c = src.px[yy * src.w + xx]; const a = c >>> 24; if (!a) continue;
      const [r, g, b] = unrgba(c); this.blend(x + xx, y + yy, (r << 16) | (g << 8) | b, a);
    }
    return this;
  }
}

/** Kleiner deterministischer Zufall für Muster (Fenster, Rost, Kabel) */
export function hash3(x: number, y: number, z: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 974634281) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
