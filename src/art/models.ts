/**
 * Alle Sprite-Stack-Modelle (Gebäude, Fahrzeuge, Drohnen, Requisiten, Bosse) und Figuren.
 * Jedes Modell ist eine Funktion, die ein Voxel-Gitter baut. build-art rendert daraus die Drehwinkel.
 */
import { Vox, col, glow, hash3, mix } from './voxel';
import { P } from './palette';
import { humanRig, BYTE_STYLE, type HumanStyle } from './humanoid';
import type { Rig } from './voxel';

const C = col, G = glow;
const NEON = [P.cyan, P.magenta, P.yellow, P.violet, P.green, P.orange, P.pink, P.red];

export interface StackModel {
  build: () => Vox;
  /** Anzahl Drehwinkel im Atlas: 16 für Statisches (Rest dreht die Kamera), 32 für Bewegliches */
  angles: 16 | 32;
  outline?: boolean;
  /** Schatten-Radius am Boden (px) */
  shadow?: number;
}

// ------------------------------------------------------------------------------------- Gebäude
interface BldOpts { w: number; d: number; h: number; seed: number; wall: number; wallD: number; trim: number; roof: number; neon?: number[]; style: 'tower' | 'apt' | 'shop' | 'corp' | 'server' | 'ware' | 'stall' | 'temple' | 'stack'; }
function building(o: BldOpts): Vox {
  const v = new Vox(o.w, o.d, o.h + 10);
  const neon = o.neon ?? NEON;
  const n1 = neon[Math.floor(hash3(o.seed, 1, 1) * neon.length)];
  const n2 = neon[Math.floor(hash3(o.seed, 2, 2) * neon.length)];
  const floorH = o.style === 'ware' ? 9 : o.style === 'server' ? 6 : 5;
  const H = o.h;
  // Grundkörper mit Fenstern auf den Außenseiten
  v.box(0, 0, 0, o.w - 1, o.d - 1, H - 1, (x, y, z) => {
    const edge = x === 0 || y === 0 || x === o.w - 1 || y === o.d - 1;
    if (!edge) return z === H - 1 ? C(o.roof) : C(o.wallD);
    const corner = (x === 0 || x === o.w - 1) && (y === 0 || y === o.d - 1);
    if (corner) return C(o.trim);
    const fz = z % floorH;
    if (fz === 0) return C(o.trim); // Geschossband
    const along = x === 0 || x === o.w - 1 ? y : x;
    const winW = o.style === 'corp' ? 1 : 3;
    const isWin = fz >= 2 && fz <= floorH - 2 && along % (winW + 1) !== 0 && z > 4;
    if (o.style === 'corp' && z > 3) { // Glasfassade
      const lit = hash3(along >> 1, z >> 2, x + y, o.seed) < 0.35;
      return lit ? G(mix(P.cyanD, P.white, 0.25)) : C(mix(o.wall, P.night4, along % 2 ? 0.1 : 0.25));
    }
    if (isWin) {
      const r = hash3(Math.floor(along / (winW + 1)), Math.floor(z / floorH), x * 7 + y, o.seed);
      if (r < 0.28) return G(r < 0.08 ? n1 : r < 0.14 ? P.yellow : mix(P.yellow, P.orange, 0.4));
      if (r < 0.34) return G(mix(P.cyanD, P.night3, 0.5));
      return C(P.night0);
    }
    if (o.style === 'server' && fz === 2 && hash3(along, z, 3, o.seed) < 0.4) return G(hash3(along, z, 5) < 0.5 ? P.green : P.cyan);
    // Rost, Flecken
    return C(hash3(x, y, z, o.seed) < 0.06 ? mix(o.wall, P.rust, 0.5) : o.wall);
  });
  // Erdgeschoss: Laden mit Rolltor / leuchtender Front
  if (o.style === 'shop' || o.style === 'apt' || o.style === 'stall') {
    v.box(1, o.d - 1, 0, o.w - 2, o.d - 1, 3, (x, _y, z) => (z === 3 ? G(n2) : x % 2 ? C(P.graph3) : C(P.graph2)));
    v.box(2, o.d, 4, o.w - 3, o.d, 4, G(n2)); // Vordach-Kante
  }
  // Neon-Schild senkrecht an einer Ecke
  if (o.style !== 'ware' && o.style !== 'server') {
    const sx = Math.floor(hash3(o.seed, 9, 9) * (o.w - 4)) + 2;
    const top = Math.min(H - 3, 8 + Math.floor(hash3(o.seed, 3, 3) * (H - 10)));
    for (let z = Math.max(5, top - 12); z <= top; z++) v.set(sx, o.d, z, G(z % 3 === 0 ? P.white : n1));
  }
  // Dachaufbauten
  const rz = H;
  if (o.style !== 'stall') {
    const ac = 1 + Math.floor(hash3(o.seed, 4, 4) * 3);
    for (let i = 0; i < ac; i++) {
      const ax = 2 + Math.floor(hash3(o.seed, i, 5) * (o.w - 6)), ay = 2 + Math.floor(hash3(o.seed, i, 6) * (o.d - 6));
      v.box(ax, ay, rz, ax + 2, ay + 2, rz + 2, (_x, _y, z) => C(z === rz + 2 ? P.steel : P.graph3));
    }
    if (hash3(o.seed, 7, 7) < 0.6) { const ax = o.w - 3, ay = 2; v.line(ax, ay, rz, ax, ay, rz + 8, C(P.graph4)); v.set(ax, ay, rz + 9, G(P.red)); }
    if (o.style === 'tower' || o.style === 'corp') v.box(1, 1, rz, o.w - 2, o.d - 2, rz, (x, y) => (x === 1 || y === 1 || x === o.w - 2 || y === o.d - 2 ? C(o.trim) : -1));
    if (o.style === 'temple') { v.box(-1, -1, H - 2, o.w, o.d, H - 1, C(P.red)); v.box(2, 2, H, o.w - 3, o.d - 3, H + 3, C(P.redD)); }
  } else {
    v.box(0, 0, H, o.w - 1, o.d - 1, H, (x) => G(x % 4 < 2 ? n1 : P.white));
  }
  // Kabelgewirr an der Front
  for (let i = 0; i < 2; i++) {
    const z0 = 6 + Math.floor(hash3(o.seed, i, 11) * (H - 8));
    for (let x = 0; x < o.w; x++) v.set(x, o.d, Math.max(4, z0 - Math.round(Math.sin((x / o.w) * Math.PI) * 2)), C(P.graph0));
  }
  return v;
}

const B = (w: number, d: number, h: number, seed: number, style: BldOpts['style'], wall: number, trim: number = P.graph3, roof: number = P.graph2): StackModel => ({
  build: () => building({ w, d, h, seed, style, wall, wallD: mix(wall, P.ink, 0.4), trim, roof }), angles: 16, outline: false,
});

// ------------------------------------------------------------------------------------- Requisiten
function car(c: number, light: number = P.cyan): Vox {
  const v = new Vox(26, 13, 11);
  v.box(1, 1, 1, 24, 11, 4, (x, _y, z) => C(z === 4 ? mix(c, P.white, 0.15) : x === 1 || x === 24 ? mix(c, P.ink, 0.3) : c));
  v.box(7, 2, 5, 19, 10, 8, (x, _y, z) => (z === 8 ? C(mix(c, P.white, 0.1)) : x === 7 || x === 19 ? G(mix(P.cyanD, P.night2, 0.3)) : C(P.night0)));
  for (const [x, y] of [[4, 0], [4, 12], [20, 0], [20, 12]]) v.box(x - 1, y, 0, x + 1, y, 2, C(P.graph0));
  v.box(25, 2, 2, 25, 3, 3, G(P.white)); v.box(25, 9, 2, 25, 10, 3, G(P.white));
  v.box(0, 2, 2, 0, 3, 3, G(P.red)); v.box(0, 9, 2, 0, 10, 3, G(P.red));
  v.box(2, 0, 2, 23, 0, 2, G(light)); v.box(2, 12, 2, 23, 12, 2, G(light));
  return v;
}
function crate(c: number): Vox {
  const v = new Vox(12, 12, 10);
  v.box(0, 0, 0, 11, 11, 9, (x, y, z) => C((x === 0 || x === 11 || y === 0 || y === 11) && (z === 0 || z === 9 || x % 11 === 0 && y % 11 === 0) ? mix(c, P.ink, 0.35) : z === 9 ? mix(c, P.white, 0.1) : c));
  v.box(4, 11, 3, 7, 11, 6, G(P.yellow));
  return v;
}
function lamp(c: number): Vox {
  const v = new Vox(14, 5, 34);
  v.box(1, 1, 0, 3, 3, 1, C(P.graph2));
  v.box(2, 2, 0, 2, 2, 31, C(P.graph3));
  v.box(2, 2, 31, 11, 2, 32, C(P.graph3));
  v.box(9, 1, 30, 12, 3, 30, G(c));
  return v;
}
function barrier(): Vox {
  const v = new Vox(16, 5, 7);
  v.box(0, 1, 0, 15, 3, 6, (x, _y, z) => C(z >= 4 ? ((x >> 1) % 2 ? P.yellow : P.graph1) : P.concreteL));
  return v;
}
function vending(c: number): Vox {
  const v = new Vox(9, 7, 18);
  v.box(0, 0, 0, 8, 6, 17, (x, y, z) => (y === 6 && z > 3 && z < 15 && x > 0 && x < 8 ? G(z % 4 === 0 ? P.white : c) : C(P.graph2)));
  return v;
}
function stall(c: number, seed: number): Vox {
  const v = new Vox(22, 14, 20);
  v.box(1, 6, 0, 20, 13, 7, (x, _y, z) => C(z === 7 ? P.steel : x % 3 === 0 ? P.graph3 : P.rust));
  v.box(0, 0, 14, 21, 13, 15, (x) => C(x % 4 < 2 ? c : P.white));
  v.line(1, 1, 0, 1, 1, 14, C(P.graph3)); v.line(20, 1, 0, 20, 1, 14, C(P.graph3));
  for (let x = 2; x < 20; x += 3) v.set(x, 0, 13, G(NEON[(x + seed) % NEON.length])); // Lampions
  v.ell(6, 9, 9, 2, 2, 1.5, C(P.graph1)); v.set(6, 9, 10, G(P.orange)); // Topf
  v.ell(14, 9, 9, 2, 2, 1.5, C(P.graph1));
  return v;
}
function holo(c: number): Vox {
  const v = new Vox(4, 22, 30);
  v.box(1, 10, 0, 2, 11, 8, C(P.graph3));
  v.box(1, 0, 9, 2, 21, 29, (_x, y, z) => (hash3(y, z, 1) < 0.15 ? -1 : (y + z) % 5 === 0 ? G(P.white) : G(c)));
  return v;
}
function pipeStack(): Vox {
  const v = new Vox(20, 10, 16);
  for (let i = 0; i < 3; i++) v.cyl(4 + i * 6, 5, 2.6, 0, 14, C(i % 2 ? P.graph3 : P.rust));
  v.box(0, 0, 14, 19, 9, 15, C(P.graph2));
  return v;
}
function tank(): Vox {
  const v = new Vox(20, 20, 22);
  v.cyl(10, 10, 9, 0, 18, (x, y, z) => C(z % 6 === 0 ? P.graph4 : hash3(x, y, z) < 0.1 ? P.rust : P.graph3));
  v.cyl(10, 10, 6, 19, 21, C(P.steel));
  return v;
}
function container(c: number): Vox {
  const v = new Vox(32, 13, 13);
  v.box(0, 0, 0, 31, 12, 12, (x, _y, z) => C(x % 3 === 0 || z === 12 ? mix(c, P.ink, 0.3) : c));
  return v;
}
function serverRack(): Vox {
  const v = new Vox(10, 16, 20);
  v.box(0, 0, 0, 9, 15, 19, (x, y, z) => (x === 9 && z % 2 === 1 && z < 18 ? (hash3(y, z, 2) < 0.4 ? G(hash3(y, z, 3) < 0.5 ? P.green : P.cyan) : C(P.graph0)) : C(z === 19 ? P.graph3 : P.graph1)));
  return v;
}
function terminal(c: number): Vox {
  const v = new Vox(8, 8, 14);
  v.box(1, 1, 0, 6, 6, 9, C(P.graph2));
  v.box(0, 0, 10, 7, 7, 13, (x, _y, z) => (x === 7 && z > 10 ? G(c) : C(P.graph3)));
  return v;
}
function wallTile(c: number, h: number): Vox {
  const v = new Vox(16, 16, h);
  v.box(0, 0, 0, 15, 15, h - 1, (x, y, z) => (z === h - 1 ? C(mix(c, P.white, 0.15)) : z === 2 && (x === 0 || y === 0 || x === 15 || y === 15) ? G(P.cyanD) : (x + z) % 8 === 0 || (y + z) % 8 === 0 ? C(mix(c, P.ink, 0.2)) : C(c)));
  return v;
}
function doorTile(): Vox {
  const v = new Vox(16, 16, 22);
  v.box(0, 3, 0, 15, 12, 21, (x, _y, z) => (z === 21 ? C(P.graph3) : x === 0 || x === 15 ? C(P.graph3) : z === 10 ? G(P.red) : C(mix(P.graph2, P.night2, (x % 3) / 3))));
  return v;
}
function lowWall(): Vox {
  const v = new Vox(16, 16, 9);
  v.box(1, 1, 0, 14, 14, 8, (x, y, z) => C(z === 8 ? P.steel : (x + y) % 5 === 0 ? P.graph3 : P.concreteL));
  return v;
}
function pillar(): Vox {
  const v = new Vox(12, 12, 44);
  v.box(2, 2, 0, 9, 9, 40, (x, _y, z) => C(z % 10 === 0 ? P.concreteL : x === 2 ? P.concrete : mix(P.concrete, P.concreteL, 0.4)));
  v.box(0, 0, 40, 11, 11, 43, C(P.graph3));
  return v;
}
/** Hochbahn-Trasse (oben, ohne Kollision bis auf Pfeiler) */
function railDeck(): Vox {
  const v = new Vox(48, 20, 52);
  v.box(0, 2, 44, 47, 17, 47, (x, _y, z) => C(z === 47 ? P.graph3 : x % 6 === 0 ? P.concreteL : P.concrete));
  v.box(0, 5, 48, 47, 5, 48, C(P.steel)); v.box(0, 14, 48, 47, 14, 48, C(P.steel));
  for (let x = 0; x < 48; x += 4) v.box(x, 4, 48, x + 1, 15, 48, C(P.rust));
  v.box(0, 1, 44, 47, 1, 46, (x) => (x % 8 < 2 ? G(P.cyan) : C(P.graph2)));
  v.box(0, 18, 44, 47, 18, 46, (x) => (x % 8 < 2 ? G(P.magenta) : C(P.graph2)));
  return v;
}
function trainCar(): Vox {
  const v = new Vox(46, 14, 64);
  v.box(1, 1, 48, 44, 12, 60, (x, y, z) => (z >= 53 && z <= 56 && x % 4 !== 0 && (y === 1 || y === 12) ? G(P.yellow) : z === 60 ? C(P.steel) : C(z === 50 ? P.cyan : P.night3)));
  v.box(1, 1, 57, 44, 1, 57, G(P.cyan)); v.box(1, 12, 57, 44, 12, 57, G(P.cyan));
  return v;
}

// ------------------------------------------------------------------------------------- Gegner (Stacks)
function droneSwarm(): Vox {
  const v = new Vox(9, 9, 4);
  v.box(3, 3, 1, 5, 5, 2, C(P.graph2));
  v.set(5, 4, 2, G(P.echo)); v.set(5, 4, 1, G(P.echo));
  for (const [x, y] of [[1, 1], [7, 1], [1, 7], [7, 7]]) { v.box(x - 1, y, 2, x + 1, y, 2, C(P.graph4)); v.box(x, y - 1, 2, x, y + 1, 2, C(P.graph4)); }
  v.line(2, 2, 1, 6, 6, 1, C(P.graph3)); v.line(6, 2, 1, 2, 6, 1, C(P.graph3));
  return v;
}
function droneSniper(): Vox {
  const v = new Vox(16, 11, 6);
  v.box(4, 3, 1, 10, 7, 4, (_x, _y, z) => C(z === 4 ? P.graph4 : P.graph2));
  v.box(11, 4, 2, 15, 6, 3, C(P.graph1)); v.set(15, 5, 2, G(P.red)); v.set(15, 5, 3, G(P.red));
  for (const [x, y] of [[3, 1], [3, 9], [11, 1], [11, 9]]) v.box(x - 2, y, 4, x + 2, y, 4, C(P.graph4));
  v.set(7, 5, 5, G(P.echo));
  return v;
}
function dronePatrol(c: number): Vox {
  const v = new Vox(13, 13, 6);
  v.ell(6.5, 6.5, 2.5, 4, 4, 2.2, (_x, _y, z) => C(z >= 3 ? P.graph4 : P.graph2));
  v.box(10, 5, 2, 11, 7, 2, G(c));
  for (const a of [0, 1, 2, 3]) { const x = Math.round(6.5 + Math.cos(a * Math.PI / 2 + 0.78) * 5.5), y = Math.round(6.5 + Math.sin(a * Math.PI / 2 + 0.78) * 5.5); v.box(x - 1, y - 1, 4, x + 1, y + 1, 4, C(P.graph3)); }
  return v;
}
function bomber(): Vox {
  const v = new Vox(12, 12, 12);
  v.ell(6, 6, 5.5, 5, 5, 5, (x, y, z) => C((x + y + z) % 4 === 0 ? P.graph4 : P.graph2));
  v.box(4, 5, 9, 7, 6, 10, G(P.orange)); v.line(6, 6, 10, 6, 6, 11, C(P.graph4)); v.set(6, 6, 11, G(P.yellow));
  v.box(10, 4, 4, 11, 7, 6, G(P.echo));
  return v;
}
function mech(): Vox {
  const v = new Vox(30, 28, 30);
  // Beine
  for (const y of [3, 22]) { v.box(10, y, 0, 15, y + 3, 4, C(P.graph1)); v.box(11, y, 5, 14, y + 3, 13, C(P.graph2)); v.box(9, y - 1, 0, 17, y + 4, 1, C(P.graph3)); }
  // Rumpf
  v.box(5, 4, 14, 24, 23, 25, (x, _y, z) => C(z === 25 ? P.graph4 : x === 24 ? P.graph3 : z === 18 ? P.yellow : P.graph2));
  v.box(25, 9, 17, 27, 18, 22, C(P.graph1)); v.box(26, 11, 19, 26, 16, 20, G(P.echo)); // Cockpit-Auge
  // Kanonen
  for (const y of [1, 25]) { v.box(10, y, 18, 29, y + 2, 21, C(P.graph1)); v.box(28, y, 19, 29, y + 2, 20, G(P.orange)); }
  v.box(6, 8, 26, 12, 19, 28, C(P.graph3)); v.set(9, 14, 29, G(P.red));
  return v;
}
function carEcho(): Vox {
  const v = car(P.night3, P.echo);
  v.box(7, 2, 8, 19, 10, 8, G(P.echoD));
  return v;
}
function ghostBoard(): Vox {
  const v = new Vox(4, 20, 18);
  v.box(1, 0, 0, 2, 19, 17, (_x, y, z) => (hash3(y, z, 9) < 0.12 ? -1 : (y === 0 || y === 19 || z === 0 || z === 17) ? G(P.echo) : z > 4 && z < 13 && y > 4 && y < 15 && ((y - 9.5) ** 2 + (z - 8.5) ** 2 < 14) ? G(P.white) : G(mix(P.magenta, P.violetD, (z % 4) / 4))));
  return v;
}
function splitterCube(size: number): Vox {
  const v = new Vox(size, size, size);
  v.box(0, 0, 0, size - 1, size - 1, size - 1, (x, y, z) => ((x + y + z) % 3 === 0 ? G(P.echo) : C(hash3(x, y, z) < 0.5 ? P.echoD : P.graph2)));
  return v;
}
function turret(): Vox {
  const v = new Vox(18, 18, 16);
  v.cyl(9, 9, 7, 0, 5, (_x, _y, z) => C(z === 5 ? P.yellow : P.graph2));
  v.box(5, 5, 6, 12, 12, 11, C(P.graph3));
  v.box(12, 7, 8, 17, 8, 9, C(P.graph1)); v.box(12, 10, 8, 17, 11, 9, C(P.graph1));
  v.box(12, 8, 10, 13, 10, 10, G(P.echo));
  return v;
}
function camera(): Vox {
  const v = new Vox(10, 6, 6);
  v.box(1, 1, 1, 7, 4, 4, C(P.graph3)); v.box(8, 2, 2, 9, 3, 3, G(P.red)); v.box(0, 2, 5, 2, 3, 5, C(P.graph1));
  return v;
}
function relay(): Vox {
  const v = new Vox(14, 14, 40);
  v.box(5, 5, 0, 8, 8, 3, C(P.graph2));
  v.line(6, 6, 3, 6, 6, 36, C(P.graph4)); v.line(7, 7, 3, 7, 7, 36, C(P.graph3));
  for (let z = 8; z < 36; z += 7) { v.box(3, 6, z, 10, 7, z, C(P.graph4)); v.set(3, 6, z, G(P.echo)); v.set(10, 7, z, G(P.echo)); }
  v.ell(7, 7, 37, 2.5, 2.5, 2.5, G(P.echo));
  return v;
}
function healerDrone(): Vox {
  const v = dronePatrol(P.green);
  v.box(5, 5, 5, 7, 7, 5, G(P.green)); v.set(6, 6, 5, G(P.white));
  return v;
}
function golem(): Vox {
  const v = new Vox(30, 26, 36);
  for (const y of [4, 18]) v.box(10, y, 0, 18, y + 4, 12, C(P.graph1));
  v.box(6, 3, 12, 24, 22, 30, (x, y, z) => (x === 24 && z % 3 === 1 && y > 4 && y < 21 ? (hash3(y, z, 4) < 0.5 ? G(P.green) : G(P.echo)) : C(z === 30 ? P.graph3 : P.graph2)));
  for (const y of [0, 23]) v.box(8, y, 14, 22, y + 2, 28, C(P.graph1));
  v.box(12, 9, 31, 20, 16, 35, C(P.graph3)); v.box(20, 10, 32, 20, 15, 33, G(P.echo));
  return v;
}
function sonic(): Vox {
  const v = new Vox(16, 16, 26);
  v.box(3, 3, 0, 12, 12, 22, (x, _y, z) => C(z % 7 === 0 ? P.graph4 : x === 12 ? P.graph3 : P.graph1));
  for (const z of [5, 13]) v.cyl(13, 8, 3, z, z + 5, (_x, _y, zz) => (zz === z + 2 || zz === z + 3 ? G(P.magenta) : C(P.graph0)));
  v.box(5, 5, 23, 10, 10, 25, G(P.echo));
  return v;
}
function dropper(): Vox {
  const v = new Vox(16, 16, 8);
  v.box(4, 4, 2, 11, 11, 5, C(P.yellowD)); v.box(5, 5, 0, 10, 10, 1, C(P.orange));
  for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) v.box(x - 1, y - 1, 6, x + 1, y + 1, 6, C(P.graph3));
  v.line(3, 3, 5, 12, 12, 5, C(P.graph3)); v.line(12, 3, 5, 3, 12, 5, C(P.graph3));
  v.set(11, 8, 4, G(P.echo));
  return v;
}
function dummy(): Vox {
  const v = new Vox(12, 12, 24);
  v.box(5, 5, 0, 6, 6, 12, C(P.rust)); v.box(2, 2, 0, 9, 9, 1, C(P.graph3));
  v.ell(6, 6, 16, 4, 3.5, 5, (_x, _y, z) => C(z % 3 === 0 ? P.yellow : P.graph3)); v.box(9, 5, 18, 10, 6, 19, G(P.cyan));
  return v;
}
function dataCore(): Vox {
  const v = new Vox(10, 10, 16);
  v.box(2, 2, 0, 7, 7, 3, C(P.graph2));
  v.ell(5, 5, 9, 3.5, 3.5, 5, (_x, _y, z) => G(z % 2 ? P.cyan : P.white));
  return v;
}
function echoNode(): Vox {
  const v = new Vox(14, 14, 22);
  v.box(3, 3, 0, 10, 10, 4, C(P.graph2));
  v.ell(7, 7, 12, 4.5, 4.5, 7, (x, y, z) => G(hash3(x, y, z) < 0.3 ? P.white : P.echo));
  return v;
}
function katanaModel(color: number, core: number, shape: string): Vox {
  // Katana zum Drehen in der Werkstatt (liegt entlang x)
  const v = new Vox(44, 9, 6);
  v.box(0, 4, 2, 8, 4, 3, (x) => C(x % 2 ? P.graph1 : P.graph3)); // Griff
  v.box(9, 2, 1, 10, 6, 4, C(P.yellow)); // Stichblatt
  const len = shape === 'wide' ? 30 : shape === 'void' ? 33 : 31;
  for (let x = 11; x < 11 + len; x++) {
    const t = (x - 11) / len;
    const curve = Math.round(Math.sin(t * Math.PI * 0.5) * (shape === 'sickle' ? 3 : 1));
    const wdt = shape === 'wide' ? 2 : shape === 'crown' && x % 5 === 0 ? 2 : 1;
    for (let k = -wdt + 1; k <= wdt - 1 + (shape === 'split' && t > 0.5 ? 1 : 0); k++) v.set(x, 4 + k - curve, 2, G(k === 0 ? core : color));
    v.set(x, 4 - curve, 3, G(color));
    if (shape === 'jag' && x % 4 === 0) v.set(x, 3 - curve, 2, G(color));
    if (shape === 'void' && x % 3 === 0) v.set(x, 5 - curve, 2, C(P.ink));
  }
  return v;
}

// ------------------------------------------------------------------------------------- Bosse (große Stacks)
function bossCrane(): Vox {
  const v = new Vox(56, 40, 48);
  v.box(10, 6, 0, 45, 33, 10, (x, _y, z) => C(z === 10 ? P.yellow : x % 6 === 0 ? P.graph3 : P.graph2));
  for (const [x, y] of [[12, 8], [12, 30], [42, 8], [42, 30]]) v.box(x - 2, y - 2, 0, x + 2, y + 2, 3, C(P.graph1));
  v.box(18, 12, 11, 38, 27, 30, (x, _y, z) => C(z % 5 === 0 ? P.yellowD : x === 38 ? P.graph3 : P.yellow));
  v.box(38, 15, 22, 41, 24, 27, G(P.echo));
  v.box(20, 17, 31, 55, 22, 35, (x) => C(x % 4 === 0 ? P.graph1 : P.yellowD)); // Ausleger
  v.line(54, 19, 34, 54, 19, 20, C(P.steel)); v.box(52, 17, 14, 55, 22, 19, C(P.graph1)); // Haken
  v.box(24, 14, 36, 30, 25, 46, C(P.graph2)); v.set(27, 19, 47, G(P.red));
  return v;
}
function bossTower(): Vox {
  const v = new Vox(44, 44, 72);
  for (const [x, y] of [[8, 8], [8, 34], [34, 8], [34, 34]]) { v.box(x - 4, y - 4, 0, x + 4, y + 4, 4, C(P.graph1)); v.box(x - 2, y - 2, 5, x + 2, y + 2, 18, C(P.graph2)); }
  v.box(6, 6, 18, 37, 37, 60, (x, y, z) => {
    const edge = x === 6 || y === 6 || x === 37 || y === 37;
    if (!edge) return C(P.graph1);
    if (z % 6 === 0) return C(P.graph3);
    return hash3(x + y, z, 5) < 0.3 ? G(hash3(x, y, z) < 0.5 ? P.echo : P.yellow) : C(P.night2);
  });
  v.box(37, 15, 40, 42, 28, 48, C(P.graph1)); v.box(42, 18, 42, 43, 25, 46, G(P.echo));
  v.box(14, 14, 61, 29, 29, 66, C(P.graph3)); v.line(21, 21, 66, 21, 21, 71, C(P.steel)); v.set(21, 21, 71, G(P.red));
  return v;
}
function bossMirror(): Vox { return splitterCube(4); }
function bossHydra(): Vox {
  const v = new Vox(48, 48, 40);
  v.cyl(24, 24, 14, 0, 10, (x, y, z) => C(z === 10 ? P.magenta : hash3(x, y, z) < 0.1 ? P.echo : P.graph2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, x = 24 + Math.cos(a) * 14, y = 24 + Math.sin(a) * 14;
    v.line(Math.round(x), Math.round(y), 10, Math.round(24 + Math.cos(a) * 18), Math.round(24 + Math.sin(a) * 18), 30, C(P.graph3));
    v.box(Math.round(24 + Math.cos(a) * 18) - 4, Math.round(24 + Math.sin(a) * 18) - 1, 30, Math.round(24 + Math.cos(a) * 18) + 4, Math.round(24 + Math.sin(a) * 18) + 1, 38, (_x, _y, z) => G(z % 3 === 0 ? P.white : NEON[i]));
  }
  return v;
}
function bossExec(): Vox {
  const v = new Vox(40, 36, 40);
  for (const y of [6, 26]) { v.box(14, y, 0, 22, y + 4, 14, C(P.graph1)); v.box(12, y - 1, 0, 24, y + 5, 2, C(P.steel)); }
  v.box(8, 6, 15, 30, 29, 32, (x, _y, z) => C(z % 6 === 0 ? P.yellow : x === 30 ? P.white : mix(P.white, P.steel, 0.6)));
  v.box(30, 13, 24, 33, 22, 29, G(P.cyan)); v.box(4, 0, 22, 30, 4, 26, C(P.graph2)); v.box(4, 31, 22, 30, 35, 26, C(P.graph2));
  v.box(34, 0, 23, 39, 3, 25, G(P.yellow)); v.box(34, 32, 23, 39, 35, 25, G(P.yellow));
  v.box(13, 12, 33, 25, 23, 38, C(P.steel)); v.set(19, 17, 39, G(P.yellow));
  return v;
}
function bossWyrm(): Vox {
  const v = new Vox(24, 18, 18);
  v.box(0, 1, 2, 23, 16, 14, (x, y, z) => (z >= 8 && z <= 10 && (y === 1 || y === 16) && x % 3 ? G(P.echo) : C(z === 14 ? P.graph3 : P.night3)));
  v.box(20, 4, 6, 23, 13, 12, G(P.echoD)); v.box(22, 5, 9, 23, 7, 10, G(P.white)); v.box(22, 11, 9, 23, 12, 10, G(P.white));
  return v;
}
function bossCore(): Vox {
  const v = new Vox(52, 52, 56);
  v.cyl(26, 26, 22, 0, 6, (x, y, z) => C(z === 6 ? P.graph3 : hash3(x, y, 1) < 0.1 ? P.echo : P.graph1));
  v.ell(26, 26, 30, 15, 15, 17, (x, y, z) => (hash3(x, y, z, 3) < 0.25 ? G(P.white) : hash3(x, y, z, 4) < 0.6 ? G(P.echo) : G(P.magenta)));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; v.line(Math.round(26 + Math.cos(a) * 22), Math.round(26 + Math.sin(a) * 22), 6, Math.round(26 + Math.cos(a) * 14), Math.round(26 + Math.sin(a) * 14), 28, C(P.graph4)); }
  return v;
}

// ------------------------------------------------------------------------------------- Liste
const BLD_COLORS = [P.night2, P.graph2, P.concrete, mix(P.night2, P.violetD, 0.4), mix(P.graph2, P.rust, 0.3), mix(P.night3, P.graph2, 0.5)];
export const STACKS: Record<string, StackModel> = {
  // Gebäude (Fußabdruck in px = w × d, Kacheln 16 px)
  bld_s1: B(32, 32, 34, 11, 'shop', BLD_COLORS[0]),
  bld_s2: B(32, 32, 44, 12, 'apt', BLD_COLORS[4]),
  bld_m1: B(48, 48, 56, 13, 'apt', BLD_COLORS[1]),
  bld_m2: B(48, 48, 70, 14, 'tower', BLD_COLORS[3]),
  bld_m3: B(48, 32, 40, 15, 'shop', BLD_COLORS[5]),
  bld_l1: B(64, 64, 88, 16, 'tower', BLD_COLORS[0]),
  bld_l2: B(64, 48, 64, 17, 'apt', BLD_COLORS[2]),
  bld_corp: B(64, 64, 110, 18, 'corp', P.night1, P.steel, P.graph3),
  bld_server: B(64, 48, 36, 19, 'server', P.graph1),
  bld_ware: B(80, 48, 30, 20, 'ware', mix(P.graph2, P.rust, 0.35)),
  bld_stall: B(32, 32, 18, 21, 'stall', P.graph2),
  bld_temple: B(48, 48, 30, 22, 'temple', P.redD, P.yellowD, P.red),
  // Requisiten
  car_a: { build: () => car(P.night3), angles: 32, outline: true, shadow: 10 },
  car_b: { build: () => car(mix(P.magenta, P.night1, 0.6), P.magenta), angles: 32, outline: true, shadow: 10 },
  car_c: { build: () => car(P.graph3, P.yellow), angles: 32, outline: true, shadow: 10 },
  crate: { build: () => crate(P.graph3), angles: 16, outline: true, shadow: 6 },
  crate_y: { build: () => crate(P.yellowD), angles: 16, outline: true, shadow: 6 },
  lamp_c: { build: () => lamp(P.cyan), angles: 16, outline: true },
  lamp_m: { build: () => lamp(P.magenta), angles: 16, outline: true },
  barrier: { build: barrier, angles: 16, outline: true },
  vending: { build: () => vending(P.cyan), angles: 16, outline: true },
  vending_m: { build: () => vending(P.magenta), angles: 16, outline: true },
  stall: { build: () => stall(P.red, 1), angles: 16, outline: true, shadow: 10 },
  stall_b: { build: () => stall(P.cyanD, 3), angles: 16, outline: true, shadow: 10 },
  holo_c: { build: () => holo(P.cyan), angles: 16 },
  holo_m: { build: () => holo(P.magenta), angles: 16 },
  holo_y: { build: () => holo(P.yellow), angles: 16 },
  pipes: { build: pipeStack, angles: 16, outline: true },
  tank: { build: tank, angles: 16, outline: true },
  container_r: { build: () => container(P.redD), angles: 16, outline: true },
  container_b: { build: () => container(P.night3), angles: 16, outline: true },
  container_y: { build: () => container(P.yellowD), angles: 16, outline: true },
  rack: { build: serverRack, angles: 16, outline: true },
  terminal: { build: () => terminal(P.cyan), angles: 16, outline: true },
  wall: { build: () => wallTile(P.graph2, 26), angles: 16 },
  wall_b: { build: () => wallTile(P.night2, 26), angles: 16 },
  door: { build: doorTile, angles: 16 },
  low: { build: lowWall, angles: 16, outline: true },
  pillar: { build: pillar, angles: 16, outline: true },
  rail: { build: railDeck, angles: 16 },
  train: { build: trainCar, angles: 16 },
  core: { build: dataCore, angles: 16, outline: true },
  node: { build: echoNode, angles: 16, outline: true },
  // Gegner
  swarm: { build: droneSwarm, angles: 32, outline: true, shadow: 3 },
  sniper: { build: droneSniper, angles: 32, outline: true, shadow: 4 },
  patrol: { build: () => dronePatrol(P.red), angles: 32, outline: true, shadow: 4 },
  bomber: { build: bomber, angles: 32, outline: true, shadow: 5 },
  mech: { build: mech, angles: 32, outline: true, shadow: 13 },
  car: { build: carEcho, angles: 32, outline: true, shadow: 11 },
  ghost: { build: ghostBoard, angles: 32, outline: false },
  splitter: { build: () => splitterCube(14), angles: 32, outline: true, shadow: 8 },
  shard: { build: () => splitterCube(6), angles: 32, outline: true, shadow: 3 },
  turret: { build: turret, angles: 32, outline: true, shadow: 8 },
  camera: { build: camera, angles: 32, outline: true },
  relay: { build: relay, angles: 16, outline: true, shadow: 6 },
  healer: { build: healerDrone, angles: 32, outline: true, shadow: 4 },
  golem: { build: golem, angles: 32, outline: true, shadow: 14 },
  sonic: { build: sonic, angles: 32, outline: true, shadow: 8 },
  dropper: { build: dropper, angles: 32, outline: true, shadow: 6 },
  dummy: { build: dummy, angles: 16, outline: true, shadow: 6 },
  // Bosse
  boss_crane: { build: bossCrane, angles: 32, outline: true, shadow: 26 },
  boss_tower: { build: bossTower, angles: 32, outline: true, shadow: 26 },
  boss_mirror: { build: bossMirror, angles: 16, outline: true },
  boss_hydra: { build: bossHydra, angles: 32, outline: true, shadow: 22 },
  boss_exec: { build: bossExec, angles: 32, outline: true, shadow: 18 },
  boss_wyrm: { build: bossWyrm, angles: 32, outline: true, shadow: 10 },
  boss_core: { build: bossCore, angles: 32, outline: true, shadow: 26 },
};
export const KATANA_SHAPES = ['straight', 'wide', 'jag', 'sickle', 'crown', 'split', 'void'];
export function katanaStack(i: number, color: number, core: number): StackModel {
  return { build: () => katanaModel(color, core, KATANA_SHAPES[i]), angles: 32, outline: true };
}

// ------------------------------------------------------------------------------------- Figuren
const echoStyle = (o: Partial<HumanStyle>): HumanStyle => ({
  body: P.graph2, bodyD: P.graph1, bodyL: P.graph3, dark: P.graph1, darkL: P.graph3, helm: P.graph2, helmL: P.graph4,
  visor: P.echo, seam: P.echo, accent: P.echo, head: 'dome', glitch: 0.03, ...o,
});
export interface FigureModel { rig: () => Rig; anims: 'hero' | 'enemy'; }
export const FIGURES: Record<string, FigureModel> = {
  byte: { rig: () => humanRig(BYTE_STYLE), anims: 'hero' },
  homebot: { rig: () => humanRig(echoStyle({ body: mix(P.white, P.steel, 0.5), bodyD: P.steel, bodyL: P.white, helm: P.white, helmL: P.steel, head: 'dome', bulk: 1 })), anims: 'enemy' },
  guard: { rig: () => humanRig(echoStyle({ body: P.night3, bodyD: P.night2, bodyL: P.night4, helm: P.graph3, head: 'mono', seam: P.yellow, bulk: 1 })), anims: 'enemy' },
  copier: { rig: () => humanRig(echoStyle({ body: P.echoD, bodyD: mix(P.echoD, P.ink, 0.4), bodyL: P.echo, helm: P.graph1, head: 'horn', glitch: 0.12 })), anims: 'enemy' },
  shieldbearer: { rig: () => humanRig(echoStyle({ body: P.graph3, bodyD: P.graph2, bodyL: P.graph4, head: 'mono', bulk: 2, accent: P.cyan })), anims: 'enemy' },
  hacker: { rig: () => humanRig(echoStyle({ body: mix(P.green, P.ink, 0.6), bodyD: mix(P.green, P.ink, 0.75), bodyL: P.greenD, head: 'helm', visor: P.green, hood: true })), anims: 'enemy' },
  mirror: { rig: () => humanRig({ ...BYTE_STYLE, body: mix(P.echoD, P.ink, 0.3), bodyD: mix(P.echoD, P.ink, 0.6), bodyL: P.echoD, visor: P.echo, seam: P.magenta, accent: P.echo, glitch: 0.05 }), anims: 'enemy' },
  phantom: { rig: () => humanRig(echoStyle({ body: P.violetD, bodyD: P.night1, bodyL: P.violet, head: 'horn', glitch: 0.2, visor: P.white })), anims: 'enemy' },
  saboteur: { rig: () => humanRig(echoStyle({ body: P.graph1, bodyD: P.graph0, bodyL: P.graph2, head: 'helm', visor: P.orange, hood: true, glitch: 0.02 })), anims: 'enemy' },
  duelist: { rig: () => humanRig(echoStyle({ body: P.night1, bodyD: P.graph0, bodyL: P.magenta, head: 'horn', visor: P.magenta, seam: P.magenta })), anims: 'enemy' },
  hostage: { rig: () => humanRig({ body: P.orange, bodyD: mix(P.orange, P.ink, 0.4), bodyL: P.yellow, dark: P.graph2, darkL: P.graph3, helm: P.rust, helmL: P.orange, visor: P.white, seam: P.white, accent: P.white, head: 'dome' }), anims: 'enemy' },
  courier: { rig: () => humanRig(echoStyle({ body: P.yellowD, bodyD: P.rust, bodyL: P.yellow, head: 'helm', visor: P.echo, bulk: 0 })), anims: 'enemy' },
};
