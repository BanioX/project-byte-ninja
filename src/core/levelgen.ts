/**
 * Ebenen-Generator: baut aus Bezirks-Thema und Einsatzart eine Karte aus Straßen, Häuserblöcken, Plätzen und Requisiten.
 * Deterministisch über den Seed. Gebäude sind Sprite-Stacks mit Kachel-Fußabdruck (blockieren Laufen und Sicht).
 */
import { Rng } from './rng';
import { Level, TILE, T_WALL, T_LOW, T_VOID, T_FREE, T_THIN, T_DOOR, M, type Prop } from './level';

export type Theme = 'market' | 'downtown' | 'harbor' | 'industry' | 'server' | 'slums' | 'corp' | 'rail' | 'rooftop' | 'core' | 'hub';
export interface GenOpts {
  seed: number;
  theme: Theme;
  /** arena: Platz in der Mitte; street: lange Straße (Verfolgung); stealth: Innenanlage; boss: große Arena; training: Halle */
  layout: 'arena' | 'street' | 'stealth' | 'boss' | 'training' | 'defense';
  size?: number;
}

/** Gebäude-Modelle je Fußabdruck in Kacheln (Breite × Tiefe bei Drehung 0) */
const BLD: { m: string; w: number; d: number; themes: Theme[] }[] = [
  { m: 'bld_s1', w: 2, d: 2, themes: ['market', 'slums', 'downtown', 'rail', 'harbor'] },
  { m: 'bld_s2', w: 2, d: 2, themes: ['market', 'slums', 'rail'] },
  { m: 'bld_m1', w: 3, d: 3, themes: ['market', 'slums', 'downtown', 'rail'] },
  { m: 'bld_m2', w: 3, d: 3, themes: ['downtown', 'corp', 'rail', 'server'] },
  { m: 'bld_m3', w: 3, d: 2, themes: ['market', 'slums', 'downtown', 'harbor'] },
  { m: 'bld_l1', w: 4, d: 4, themes: ['downtown', 'corp', 'slums', 'rail'] },
  { m: 'bld_l2', w: 4, d: 3, themes: ['slums', 'market', 'downtown', 'harbor'] },
  { m: 'bld_corp', w: 4, d: 4, themes: ['corp', 'downtown', 'core'] },
  { m: 'bld_server', w: 4, d: 3, themes: ['server', 'core', 'industry'] },
  { m: 'bld_ware', w: 5, d: 3, themes: ['industry', 'harbor'] },
  { m: 'bld_stall', w: 2, d: 2, themes: ['market'] },
  { m: 'bld_temple', w: 3, d: 3, themes: ['market'] },
];
const PROPS: Record<Theme, string[]> = {
  market: ['stall', 'stall_b', 'crate', 'vending', 'vending_m', 'holo_m', 'barrier', 'lamp_m'],
  downtown: ['car_a', 'car_b', 'car_c', 'lamp_c', 'holo_c', 'vending', 'barrier'],
  harbor: ['container_r', 'container_b', 'container_y', 'crate', 'crate_y', 'tank', 'lamp_c'],
  industry: ['pipes', 'tank', 'crate_y', 'barrier', 'container_y', 'lamp_c'],
  server: ['rack', 'terminal', 'pipes', 'crate', 'lamp_c'],
  slums: ['crate', 'stall', 'car_c', 'barrier', 'vending_m', 'holo_y', 'lamp_m'],
  corp: ['car_a', 'holo_c', 'holo_y', 'lamp_c', 'barrier', 'vending'],
  rail: ['car_a', 'car_b', 'lamp_c', 'barrier', 'holo_m', 'crate'],
  rooftop: ['pipes', 'tank', 'crate', 'holo_c', 'terminal'],
  core: ['rack', 'terminal', 'node', 'pipes'],
  hub: ['rack', 'terminal', 'crate', 'holo_c'],
};
const NEON = [0x3ff0ff, 0xff3cc8, 0xffd23f, 0x9b5cff, 0x4dff9a, 0xff8a2a];

/** Fußabdruck eines Requisits in Kacheln (Breite, Tiefe) und ob es blockiert */
const PROP_FOOT: Record<string, [number, number, number]> = {
  car_a: [2, 1, T_LOW], car_b: [2, 1, T_LOW], car_c: [2, 1, T_LOW], crate: [1, 1, T_LOW], crate_y: [1, 1, T_LOW],
  stall: [1, 1, T_LOW], stall_b: [1, 1, T_LOW], vending: [1, 1, T_LOW], vending_m: [1, 1, T_LOW], barrier: [1, 1, T_LOW],
  container_r: [2, 1, T_WALL], container_b: [2, 1, T_WALL], container_y: [2, 1, T_WALL], tank: [1, 1, T_WALL], pipes: [1, 1, T_LOW],
  rack: [1, 1, T_WALL], terminal: [1, 1, T_LOW], node: [1, 1, T_LOW], pillar: [1, 1, T_WALL],
};

export function generateLevel(o: GenOpts): Level {
  const rng = new Rng(o.seed);
  switch (o.layout) {
    case 'stealth': return genStealth(o, rng);
    case 'training': return genTraining(o, rng);
    default: return genCity(o, rng);
  }
}

function placeBuilding(lv: Level, x0: number, y0: number, w: number, d: number, theme: Theme, rng: Rng, tall = 1): boolean {
  for (let y = y0; y < y0 + d; y++) for (let x = x0; x < x0 + w; x++) if (lv.t(x, y) !== T_FREE || x < 0 || y < 0 || x >= lv.cols || y >= lv.rows) return false;
  // passendes Modell (auch gedreht)
  const fits = BLD.filter((b) => (b.themes.includes(theme) || theme === 'rooftop') && ((b.w === w && b.d === d) || (b.w === d && b.d === w)));
  if (!fits.length) return false;
  let b = fits[rng.int(0, fits.length - 1)];
  if (tall > 1) { const big = fits.filter((f) => f.m === 'bld_l1' || f.m === 'bld_corp' || f.m === 'bld_m2'); if (big.length) b = rng.pick(big); }
  const rot = b.w === w ? (rng.chance(0.5) ? 0 : Math.PI) : (rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2);
  lv.fillT(x0, y0, x0 + w - 1, y0 + d - 1, T_WALL);
  lv.props.push({ model: b.m, x: (x0 + w / 2) * TILE, y: (y0 + d / 2) * TILE, rot, solid: true });
  // Neon-Licht vor der Fassade
  const fx = (x0 + w / 2) * TILE + Math.cos(rot) * (w * TILE / 2 + 6), fy = (y0 + d / 2) * TILE + Math.sin(rot) * (d * TILE / 2 + 6);
  if (rng.chance(0.7)) lv.lights.push({ x: fx, y: fy, r: 40 + rng.range(0, 30), color: rng.pick(NEON), kind: 'neon', a: 0, flicker: rng.chance(0.25) ? rng.range(0.3, 1) : 0, on: true });
  return true;
}

/** Freie Requisite auf einer Kachel */
function placeProp(lv: Level, model: string, cx: number, cy: number, rot: number, rng: Rng): boolean {
  const f = PROP_FOOT[model] ?? [1, 1, 0];
  const horiz = Math.abs(Math.cos(rot)) > 0.5;
  const w = horiz ? f[0] : f[1], d = horiz ? f[1] : f[0];
  for (let y = cy; y < cy + d; y++) for (let x = cx; x < cx + w; x++) if (lv.t(x, y) !== T_FREE) return false;
  if (f[2]) lv.fillT(cx, cy, cx + w - 1, cy + d - 1, f[2]);
  lv.props.push({ model, x: (cx + w / 2) * TILE, y: (cy + d / 2) * TILE, rot, solid: !!f[2], v: rng.int(0, 3) });
  if (model.startsWith('lamp')) lv.lights.push({ x: (cx + 0.5) * TILE + Math.cos(rot) * 9, y: (cy + 0.5) * TILE + Math.sin(rot) * 9, r: 74, color: model === 'lamp_m' ? 0xff3cc8 : 0x9ff6ff, kind: 'lamp', a: 0, flicker: rng.chance(0.15) ? 0.6 : 0, on: true });
  if (model.startsWith('holo')) lv.lights.push({ x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE, r: 44, color: model === 'holo_m' ? 0xff3cc8 : model === 'holo_y' ? 0xffd23f : 0x3ff0ff, kind: 'holo', a: 0, flicker: 0.3, on: true });
  if (model.startsWith('vending') || model.startsWith('stall') || model === 'terminal' || model === 'node') lv.lights.push({ x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE, r: 26, color: model.endsWith('_m') ? 0xff3cc8 : model === 'node' ? 0xff2f6e : 0x3ff0ff, kind: 'sign', a: 0, flicker: 0, on: true });
  return true;
}

/** Stadt: Raster aus Blöcken und Straßen, in der Mitte ein offener Platz (Kampfarena) */
function genCity(o: GenOpts, rng: Rng): Level {
  const street = o.layout === 'street';
  const N = o.size ?? (o.layout === 'boss' ? 56 : street ? 40 : 64);
  const cols = street ? 160 : N, rows = N;
  const lv = new Level(cols, rows);
  lv.theme = o.theme;
  lv.rain = o.theme === 'server' || o.theme === 'core' ? 0 : o.theme === 'harbor' ? 0.9 : 0.7;
  lv.fog = o.theme === 'harbor' || o.theme === 'industry' ? 0.5 : 0.25;
  lv.fillM(0, 0, cols - 1, rows - 1, o.theme === 'rooftop' ? M.roof : o.theme === 'server' || o.theme === 'core' ? M.grate : M.asphalt);
  // Rand: geschlossene Häuserwand
  const ring = 3;
  // Platz in der Mitte
  const cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
  const plazaR = o.layout === 'boss' ? 15 : street ? 0 : 10;
  // Block-Raster
  const blockSize = 9, streetW = 5;
  const isStreetX = (x: number) => ((x - ring) % (blockSize + streetW)) >= blockSize;
  const isStreetY = (y: number) => ((y - ring) % (blockSize + streetW)) >= blockSize;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const edge = x < ring || y < ring || x >= cols - ring || y >= rows - ring;
    const inPlaza = plazaR > 0 && Math.abs(x - cx) <= plazaR && Math.abs(y - cy) <= plazaR;
    if (street) {
      // Lange Straße (Verfolgung): Fahrbahn in der Mitte, Häuser oben und unten
      const road = Math.abs(y - cy) <= 6;
      if (edge || !road) { if (!edge) lv.setM(x, y, M.walk); continue; }
      if (Math.abs(y - cy) >= 5) lv.setM(x, y, M.walk);
      else if (Math.abs(y - cy) === 0 && x % 6 < 3) lv.setM(x, y, M.marking);
      continue;
    }
    if (inPlaza) { lv.setM(x, y, o.theme === 'market' ? M.walk : o.theme === 'server' || o.theme === 'core' ? M.server : M.neonfloor); continue; }
    if (edge) continue;
    const sx = isStreetX(x), sy = isStreetY(y);
    if (sx || sy) {
      // Straßenmarkierung in der Mitte
      const mx = (x - ring) % (blockSize + streetW) === blockSize + 2, my = (y - ring) % (blockSize + streetW) === blockSize + 2;
      if (sx && !sy && my === false && mx && y % 4 < 2) lv.setM(x, y, M.marking);
      if (sy && !sx && mx === false && my && x % 4 < 2) lv.setM(x, y, M.marking);
      if (sx && sy && (x + y) % 2 === 0) lv.setM(x, y, M.marking);
    } else lv.setM(x, y, M.walk);
  }
  // Gebäude füllen: Ring außen, Blöcke innen (mit Gassen)
  const tryFill = (x0: number, y0: number, x1: number, y1: number, tall: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (lv.t(x, y) !== T_FREE) continue;
      const sizes: [number, number][] = rng.chance(0.5) ? [[4, 4], [4, 3], [3, 4], [5, 3], [3, 3], [3, 2], [2, 3], [2, 2]] : [[3, 3], [4, 3], [2, 2], [3, 2], [4, 4], [2, 3]];
      for (const [w, d] of sizes) if (x + w - 1 <= x1 && y + d - 1 <= y1 && placeBuilding(lv, x, y, w, d, o.theme, rng, tall)) break;
    }
  };
  if (street) {
    tryFill(0, 0, cols - 1, cy - 7, 1);
    tryFill(0, cy + 7, cols - 1, rows - 1, 1);
  } else {
    // Außenring
    tryFill(0, 0, cols - 1, ring - 1 + 1, 2); tryFill(0, rows - ring - 1, cols - 1, rows - 1, 2);
    tryFill(0, 0, ring, rows - 1, 2); tryFill(cols - ring - 1, 0, cols - 1, rows - 1, 2);
    // Blöcke: Bürgersteig-Rand 1 frei lassen, Gasse in der Mitte
    for (let by = ring; by < rows - ring; by += blockSize + streetW) for (let bx = ring; bx < cols - ring; bx += blockSize + streetW) {
      const x0 = bx + 1, y0 = by + 1, x1 = Math.min(cols - ring - 1, bx + blockSize - 2), y1 = Math.min(rows - ring - 1, by + blockSize - 2);
      if (x1 - x0 < 1 || y1 - y0 < 1) continue;
      // Block, der den Platz berührt, auslassen
      if (plazaR > 0 && x1 >= cx - plazaR && x0 <= cx + plazaR && y1 >= cy - plazaR && y0 <= cy + plazaR) {
        // nur die Teile außerhalb des Platzes füllen
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (Math.abs(x - cx) <= plazaR + 1 && Math.abs(y - cy) <= plazaR + 1) lv.setT(x, y, 9);
      }
      const alley = rng.chance(0.6);
      const ax = Math.floor((x0 + x1) / 2);
      if (alley) for (let y = y0; y <= y1; y++) if (lv.t(ax, y) === T_FREE) lv.setT(ax, y, 9);
      tryFill(x0, y0, x1, y1, 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lv.t(x, y) === 9) { lv.setT(x, y, T_FREE); lv.setM(x, y, M.walk); }
    }
    for (let i = 0; i < lv.tiles.length; i++) if (lv.tiles[i] === 9) lv.tiles[i] = T_FREE;
  }
  // Requisiten: Laternen am Straßenrand, Autos auf Fahrbahnen, Kisten in Gassen, Platz-Deko
  const props = PROPS[o.theme];
  for (let y = ring; y < rows - ring; y++) for (let x = ring; x < cols - ring; x++) {
    if (lv.t(x, y) !== T_FREE) continue;
    const m = lv.mat[y * cols + x];
    const r = rng.next();
    const nearPlayer = Math.abs(x - cx) < 4 && Math.abs(y - cy) < 4;
    if (nearPlayer) continue;
    if (m === M.walk && r < 0.035) placeProp(lv, rng.chance(0.5) ? props.find((p) => p.startsWith('lamp')) ?? 'lamp_c' : rng.pick(props), x, y, rng.int(0, 3) * Math.PI / 2, rng);
    else if ((m === M.asphalt || m === M.marking) && r < 0.012) placeProp(lv, rng.pick(props.filter((p) => p.startsWith('car')).concat(props.slice(0, 2))), x, y, rng.chance(0.5) ? 0 : Math.PI / 2, rng);
    else if ((m === M.neonfloor || m === M.server) && r < 0.018) placeProp(lv, rng.pick(props), x, y, rng.int(0, 7) * Math.PI / 4, rng);
  }
  // Pfützen
  for (let i = 0; i < (lv.rain > 0 ? cols * rows / 90 : 0); i++) {
    const px = rng.int(ring, cols - ring), py = rng.int(ring, rows - ring), pr = rng.range(0.8, 2.6);
    for (let y = Math.floor(py - pr); y <= py + pr; y++) for (let x = Math.floor(px - pr); x <= px + pr; x++) {
      if ((x - px) ** 2 + (y - py) ** 2 <= pr * pr && lv.t(x, y) === T_FREE && lv.mat[y * cols + x] !== M.marking) lv.setM(x, y, M.puddle);
    }
  }
  // Hafen: Wasserkante an einer Seite
  if (o.theme === 'harbor' && !street) {
    for (let y = ring; y < rows - ring; y++) for (let x = cols - ring - 6; x < cols - ring; x++) { lv.setT(x, y, T_VOID); lv.setM(x, y, M.water); }
    for (let y = ring; y < rows - ring; y++) lv.setM(cols - ring - 7, y, M.dock);
  }
  // Platz-Lichter
  if (plazaR > 0) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    lv.lights.push({ x: (cx + 0.5 + Math.cos(a) * plazaR * 0.8) * TILE, y: (cy + 0.5 + Math.sin(a) * plazaR * 0.8) * TILE, r: 70, color: NEON[i % NEON.length], kind: 'neon', a: 0, flicker: 0, on: true });
  }
  lv.sx = (cx + 0.5) * TILE; lv.sy = (cy + 0.5) * TILE;
  if (street) lv.sx = (ring + 6) * TILE;
  // Spawn-Punkte: Straßen-Enden und Ränder des Platzes
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rr = street ? 0 : plazaR + 6;
    const x = street ? (ring + 10 + i * ((cols - 2 * ring - 20) / 16)) * TILE : (cx + Math.cos(a) * rr) * TILE, y = street ? (cy + (i % 2 ? 3 : -3)) * TILE : (cy + Math.sin(a) * rr) * TILE;
    lv.markers.push({ kind: 'spawn', x, y });
  }
  lv.markers.push({ kind: 'center', x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE });
  return lv;
}

/** Trainingshalle: geschlossener Raum mit Puppen */
function genTraining(o: GenOpts, rng: Rng): Level {
  const N = o.size ?? 34;
  const lv = new Level(N, N);
  lv.theme = 'hub'; lv.indoor = true; lv.rain = 0; lv.fog = 0.1;
  lv.fillM(0, 0, N - 1, N - 1, M.indoor);
  lv.fillT(0, 0, N - 1, 1, T_WALL); lv.fillT(0, N - 2, N - 1, N - 1, T_WALL); lv.fillT(0, 0, 1, N - 1, T_WALL); lv.fillT(N - 2, 0, N - 1, N - 1, T_WALL);
  wallProps(lv);
  lv.fillM(8, 8, N - 9, N - 9, M.neonfloor);
  for (let i = 0; i < 4; i++) placeProp(lv, 'pillar', i % 2 ? 6 : N - 7, i < 2 ? 6 : N - 7, 0, rng);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; lv.lights.push({ x: (N / 2 + Math.cos(a) * 11) * TILE, y: (N / 2 + Math.sin(a) * 11) * TILE, r: 80, color: i % 2 ? 0x3ff0ff : 0xffd23f, kind: 'lamp', a: 0, flicker: 0, on: true }); }
  lv.sx = (N / 2) * TILE; lv.sy = (N / 2 + 6) * TILE;
  lv.markers.push({ kind: 'center', x: (N / 2) * TILE, y: (N / 2) * TILE });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; lv.markers.push({ kind: 'spawn', x: (N / 2 + Math.cos(a) * 9) * TILE, y: (N / 2 + Math.sin(a) * 9) * TILE }); }
  return lv;
}

/** Wände als Stack-Kacheln entlang aller Wand-Kacheln, die an Freiflächen grenzen */
function wallProps(lv: Level): void {
  for (let y = 0; y < lv.rows; y++) for (let x = 0; x < lv.cols; x++) {
    const t = lv.t(x, y);
    if (t !== T_WALL && t !== T_THIN && t !== T_DOOR) continue;
    if (lv.props.some((p) => p.solid && Math.floor(p.x / TILE) === x && Math.floor(p.y / TILE) === y)) continue;
    let open = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = lv.t(x + dx, y + dy); if (n !== T_WALL && n !== T_THIN && n !== T_DOOR) open = true; }
    if (!open && t === T_WALL) continue;
    lv.props.push({ model: t === T_DOOR ? 'door' : t === T_THIN ? 'low' : (x + y) % 7 === 0 ? 'wall_b' : 'wall', x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, rot: 0, solid: true, v: t });
  }
}

/** Schleich-Anlage: Räume mit Türen, Fluren, Kameras, Terminals, Kernen */
function genStealth(o: GenOpts, rng: Rng): Level {
  const N = o.size ?? 56;
  const lv = new Level(N, N);
  lv.theme = o.theme; lv.indoor = true; lv.rain = 0; lv.fog = 0.15;
  lv.fillT(0, 0, N - 1, N - 1, T_WALL);
  lv.fillM(0, 0, N - 1, N - 1, M.indoor);
  // Räume per Teilung (BSP)
  interface R { x: number; y: number; w: number; h: number; }
  const rooms: R[] = [];
  const split = (r: R, depth: number): void => {
    if (depth > 4 || (r.w < 14 && r.h < 14)) { rooms.push(r); return; }
    const hor = r.w < r.h ? true : r.h < r.w ? false : rng.chance(0.5);
    if (hor) { const s = rng.int(6, r.h - 6); split({ x: r.x, y: r.y, w: r.w, h: s }, depth + 1); split({ x: r.x, y: r.y + s, w: r.w, h: r.h - s }, depth + 1); }
    else { const s = rng.int(6, r.w - 6); split({ x: r.x, y: r.y, w: s, h: r.h }, depth + 1); split({ x: r.x + s, y: r.y, w: r.w - s, h: r.h }, depth + 1); }
  };
  split({ x: 2, y: 2, w: N - 4, h: N - 4 }, 0);
  const mats = [M.indoor, M.carpet, M.grate, M.server];
  rooms.forEach((r, i) => {
    lv.fillT(r.x + 1, r.y + 1, r.x + r.w - 2, r.y + r.h - 2, T_FREE);
    lv.fillM(r.x + 1, r.y + 1, r.x + r.w - 2, r.y + r.h - 2, mats[i % mats.length]);
  });
  // Türen zwischen benachbarten Räumen
  const adj: number[][] = rooms.map(() => []);
  const connect = (a: R, b: R): void => {
    const ia = rooms.indexOf(a), ib = rooms.indexOf(b);
    // gemeinsame Kante finden
    if (a.x + a.w === b.x || b.x + b.w === a.x) {
      const x = a.x + a.w === b.x ? b.x : a.x;
      const y0 = Math.max(a.y, b.y) + 2, y1 = Math.min(a.y + a.h, b.y + b.h) - 3;
      if (y1 < y0) return;
      const y = rng.int(y0, y1);
      lv.setT(x - 1, y, T_FREE); lv.setT(x, y, rng.chance(0.4) ? T_DOOR : T_FREE); lv.setM(x - 1, y, M.grate); lv.setM(x, y, M.grate);
      lv.markers.push({ kind: 'doorway', x: x * TILE, y: (y + 0.5) * TILE });
      if (lv.t(x, y) === T_DOOR) lv.markers.push({ kind: 'door', x: x * TILE, y: (y + 0.5) * TILE });
      adj[ia].push(ib); adj[ib].push(ia);
    } else if (a.y + a.h === b.y || b.y + b.h === a.y) {
      const y = a.y + a.h === b.y ? b.y : a.y;
      const x0 = Math.max(a.x, b.x) + 2, x1 = Math.min(a.x + a.w, b.x + b.w) - 3;
      if (x1 < x0) return;
      const x = rng.int(x0, x1);
      lv.setT(x, y - 1, T_FREE); lv.setT(x, y, rng.chance(0.4) ? T_DOOR : T_FREE); lv.setM(x, y - 1, M.grate); lv.setM(x, y, M.grate);
      lv.markers.push({ kind: 'doorway', x: (x + 0.5) * TILE, y: y * TILE });
      if (lv.t(x, y) === T_DOOR) lv.markers.push({ kind: 'door', x: (x + 0.5) * TILE, y: y * TILE });
      adj[ia].push(ib); adj[ib].push(ia);
    }
  };
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const a = rooms[i], b = rooms[j];
    const touchX = (a.x + a.w === b.x || b.x + b.w === a.x) && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 5;
    const touchY = (a.y + a.h === b.y || b.y + b.h === a.y) && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 5;
    if ((touchX || touchY) && (j === i + 1 || rng.chance(0.45))) connect(a, b);
  }
  // Deckung und Einrichtung
  rooms.forEach((r, i) => {
    const n = Math.floor((r.w * r.h) / 40);
    for (let k = 0; k < n; k++) {
      const x = rng.int(r.x + 2, r.x + r.w - 3), y = rng.int(r.y + 2, r.y + r.h - 3);
      placeProp(lv, rng.pick(i % 3 === 0 ? ['rack', 'rack', 'terminal'] : ['crate', 'crate_y', 'pipes', 'terminal', 'vending']), x, y, rng.int(0, 3) * Math.PI / 2, rng);
    }
    // Deckenlicht je Raum (hackbar: aus = dunkel)
    lv.lights.push({ x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE, r: Math.max(r.w, r.h) * TILE * 0.6, color: i % 2 ? 0xbfefff : 0xffe7b0, kind: 'lamp', a: 0, flicker: rng.chance(0.2) ? 0.4 : 0, on: true, id: i });
    lv.markers.push({ kind: 'room', x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE, id: i, data: `${r.x},${r.y},${r.w},${r.h}` });
    lv.markers.push({ kind: 'light', x: (r.x + 2) * TILE, y: (r.y + 2) * TILE, id: i });
  });
  // Erreichbarkeit sichern: nicht verbundene Räume an einen Nachbarn hängen
  const reach = (): number[] => { const d = rooms.map(() => -1); d[0] = 0; const q = [0]; while (q.length) { const c = q.shift()!; for (const n of adj[c]) if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); } } return d; };
  let dist = reach();
  for (let guard = 0; guard < 20 && dist.some((v) => v < 0); guard++) {
    for (let i = 0; i < rooms.length; i++) if (dist[i] < 0) for (let j = 0; j < rooms.length; j++) if (dist[j] >= 0) {
      const a = rooms[i], b = rooms[j];
      const touch = ((a.x + a.w === b.x || b.x + b.w === a.x) && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 4) || ((a.y + a.h === b.y || b.y + b.h === a.y) && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 4);
      if (touch) { connect(a, b); break; }
    }
    dist = reach();
  }
  wallProps(lv);
  // Start im ersten Raum; Ziele nach Abstand (Räume) sortiert
  const first = rooms[0];
  lv.sx = (first.x + 3) * TILE; lv.sy = (first.y + 3) * TILE;
  lv.markers.push({ kind: 'exit', x: (first.x + 2.5) * TILE, y: (first.y + 2.5) * TILE });
  const order = rooms.map((_, i) => i).filter((i) => dist[i] > 0).sort((a, b) => dist[b] - dist[a]);
  const centre = (r: R): [number, number] => [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE];
  const freeIn = (r: R): [number, number] => {
    for (let k = 0; k < 30; k++) { const x = rng.int(r.x + 2, r.x + r.w - 3), y = rng.int(r.y + 2, r.y + r.h - 3); if (lv.t(x, y) === T_FREE && !lv.props.some((p) => Math.abs(p.x - (x + 0.5) * TILE) < 12 && Math.abs(p.y - (y + 0.5) * TILE) < 12)) return [(x + 0.5) * TILE, (y + 0.5) * TILE]; }
    return centre(r);
  };
  // Ziel-Kandidaten: Datenkern (fernster Raum), Terminals, Schaltkästen, Geiseln
  order.forEach((ri, k) => {
    const r = rooms[ri];
    if (k === 0) { const [x, y] = freeIn(r); lv.markers.push({ kind: 'core', x, y, id: ri }); }
    if (k < 4) { const [x, y] = freeIn(r); lv.markers.push({ kind: 'terminal', x, y, id: ri }); }
    if (k >= 1 && k < 5) { const [x, y] = freeIn(r); lv.markers.push({ kind: 'panel', x, y, id: ri }); }
    if (k < 3) { const [x, y] = freeIn(r); lv.markers.push({ kind: 'hostage', x, y, id: ri }); }
  });
  // Wachen mit Rundgängen, Kameras in Ecken
  rooms.forEach((r, i) => {
    if (i === 0) return;
    const pts: number[] = [];
    const n = r.w * r.h > 150 ? 4 : 2;
    for (let k = 0; k < n; k++) { const [x, y] = freeIn(r); pts.push(Math.round(x), Math.round(y)); }
    // manche laufen durch eine Tür in den Nachbarraum
    if (adj[i].length && rng.chance(0.35)) { const [x, y] = freeIn(rooms[rng.pick(adj[i])]); pts.push(Math.round(x), Math.round(y)); }
    lv.markers.push({ kind: 'guard', x: pts[0], y: pts[1], id: i, data: pts.join(',') });
    if (r.w * r.h > 120 && rng.chance(0.6)) {
      const cx = rng.chance(0.5) ? r.x + 1.6 : r.x + r.w - 2.6, cy = rng.chance(0.5) ? r.y + 1.6 : r.y + r.h - 2.6;
      const [mx, my] = centre(r);
      lv.markers.push({ kind: 'camera', x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE, a: Math.atan2(my - (cy + 0.5) * TILE, mx - (cx + 0.5) * TILE), id: i });
    }
  });
  return lv;
}

export const isSolidProp = (p: Prop): boolean => !!p.solid;
