/**
 * Humanoide Figuren (Byte, Spiegel-Ninja, Wachroboter …) als Voxel-Teile mit Gelenken, dazu alle Animationen als Posen.
 * Blick nach +x. Rechte Hand hält das Katana; die Klinge selbst ist Strom und wird zur Laufzeit gezeichnet,
 * deshalb liefert jede Pose die Lage von Hand und Klingenspitze.
 */
import { Vox, col, glow, type Rig, type Pose, type V3, hash3 } from './voxel';
import { P } from './palette';

export interface HumanStyle {
  /** Jacke / Körper */
  body: number; bodyD: number; bodyL: number;
  /** Hose, Handschuhe */
  dark: number; darkL: number;
  /** Helm */
  helm: number; helmL: number;
  /** Visier, Nähte (leuchtend) */
  visor: number; seam: number; accent: number;
  /** Byte-spezifisch: Headset, Kapuze, Kabel */
  headset?: boolean; hood?: boolean; cables?: boolean;
  /** Breite/Größe */
  bulk?: number;
  /** Kopfform: helm (Byte), dome (Bot), mono (Kamera-Kopf), horn (Elite) */
  head?: 'helm' | 'dome' | 'mono' | 'horn';
  /** Glitch-Pixel (Echo-Kopien) */
  glitch?: number;
}

export const BYTE_STYLE: HumanStyle = {
  body: P.night2, bodyD: P.night1, bodyL: P.night3, dark: P.graph1, darkL: P.graph3, helm: P.graph1, helmL: P.night3,
  visor: P.cyan, seam: P.yellow, accent: P.cyan, headset: true, hood: true, cables: true, head: 'helm',
};

export function humanRig(s: HumanStyle): Rig {
  const b = s.bulk ?? 0;
  const g = (c: number) => glow(c);
  const C = (c: number) => col(c);
  const gl = s.glitch ?? 0;
  const glitchy = (x: number, y: number, z: number, c: number) => (gl && hash3(x, y, z, 7) < gl ? g(P.echo) : c);

  // Becken
  const pelvis = new Vox(5, 7 + b, 3).box(0, 0, 0, 4, 6 + b, 2, (x, y, z) => glitchy(x, y, z, C(z === 2 ? s.darkL : s.dark)));
  pelvis.box(4, 2, 2, 4, 4 + b, 2, C(s.seam & 0xffffff)); // Gürtelschnalle
  // Beine mit Stiefeln und Dash-Düsen hinten
  const leg = () => {
    const v = new Vox(3, 3, 11);
    v.box(0, 0, 3, 2, 2, 10, (x, y, z) => glitchy(x, y, z, C(z === 7 && x === 2 ? s.darkL : s.dark)));
    v.box(0, 0, 0, 2, 2, 2, C(s.darkL));
    v.box(2, 0, 0, 2, 2, 0, C(P.graph0));
    v.set(0, 1, 1, g(s.accent)); // Düse
    v.set(2, 1, 2, C(s.seam));
    return v;
  };
  // Oberkörper: Kapuzenjacke mit Blitz-Naht
  const tw = 8 + b;
  const torso = new Vox(5, tw, 8);
  torso.box(0, 0, 0, 4, tw - 1, 7, (x, y, z) => glitchy(x, y, z, C(z >= 6 ? s.bodyL : x === 0 ? s.bodyD : s.body)));
  // Reißverschluss und Blitz-Naht vorne
  const mid = Math.floor(tw / 2);
  for (let z = 0; z < 8; z++) torso.set(4, mid, z, C(P.steel));
  // Blitz-Naht: gelber Zickzack neben dem Reißverschluss
  const zig = [2, 2, 1, 1, 2, 3, 3, 2];
  for (let z = 0; z < 8; z++) torso.set(4, Math.min(tw - 1, mid + zig[z]), z, g(s.seam));
  torso.box(3, 0, 5, 4, 0, 6, C(s.bodyL)); torso.box(3, tw - 1, 5, 4, tw - 1, 6, C(s.bodyL)); // Schulterpolster
  if (s.hood) { torso.box(0, 0, 5, 1, tw - 1, 7, C(s.bodyD)); torso.box(0, 1, 7, 2, tw - 2, 7, C(s.body)); torso.box(4, 1, 7, 4, tw - 2, 7, C(s.bodyD)); }
  if (s.cables) { torso.line(1, 0, 7, 0, 0, 1, g(s.accent)); }
  // Arme mit Handschuhen
  const arm = (right: boolean) => {
    const v = new Vox(2, 2, 8);
    v.box(0, 0, 2, 1, 1, 7, (x, y, z) => glitchy(x, y, z, C(z === 6 ? s.bodyL : s.body)));
    v.box(0, 0, 5, 1, 1, 5, C(s.bodyD)); // Ärmelstreifen
    v.box(0, 0, 0, 1, 1, 1, C(s.dark));
    v.set(1, right ? 1 : 0, 1, g(s.accent));
    return v;
  };
  // Kopf
  const head = new Vox(7, 9, 10);
  const hx0 = 0, hy0 = 1;
  const kind = s.head ?? 'helm';
  if (kind === 'helm') {
    head.ell(3.5, 4.5, 3, 3.4, 3.4, 3.4, (_x, _y, z) => C(z >= 5 ? s.helmL : s.helm));
    head.box(hx0 + 1, hy0 + 1, 0, 5, 6, 0, C(s.helm));
    // Glanzpunkt
    head.set(3, 3, 6, C(P.steel));
    // Visier vorn: LED-Streifen
    head.box(6, 2, 2, 6, 6, 3, g(s.visor));
    head.box(5, 1, 2, 5, 7, 3, g(s.visor)); head.box(4, 1, 2, 4, 1, 3, C(P.graph0)); head.box(4, 7, 2, 4, 7, 3, C(P.graph0));
  } else if (kind === 'dome') {
    head.ell(3.5, 4.5, 2.6, 3, 3, 2.8, (x, y, z) => glitchy(x, y, z, C(z >= 4 ? s.helmL : s.helm)));
    head.box(6, 3, 2, 6, 5, 2, g(s.visor));
  } else if (kind === 'mono') {
    head.box(1, 2, 0, 5, 6, 4, (x, y, z) => glitchy(x, y, z, C(z === 4 ? s.helmL : s.helm)));
    head.box(6, 3, 1, 6, 5, 3, C(P.graph0));
    head.set(6, 4, 2, g(s.visor));
  } else {
    head.ell(3.5, 4.5, 3, 3.2, 3.2, 3.2, (x, y, z) => glitchy(x, y, z, C(z >= 5 ? s.helmL : s.helm)));
    head.box(6, 2, 2, 6, 6, 2, g(s.visor));
    head.line(2, 1, 5, 0, 0, 8, C(s.accent)); head.line(2, 7, 5, 0, 8, 8, C(s.accent));
  }
  if (s.headset) {
    head.box(2, 0, 1, 4, 1, 4, C(P.graph3));
    head.set(3, 0, 2, g(s.accent));
    head.set(3, 0, 3, C(P.steel));
    head.line(2, 0, 5, 1, 0, 9, C(P.graph4));
    head.set(1, 0, 9, g(s.seam));
  }
  // Griff des Katanas (Klinge = Strom, zur Laufzeit)
  const grip = new Vox(5, 1, 1);
  grip.box(0, 0, 0, 2, 0, 0, C(P.graph2));
  grip.set(3, 0, 0, C(s.seam));
  grip.set(4, 0, 0, g(P.cyanL));

  const W = 34, D = 34, H = 36;
  const parts: import('./voxel').Part[] = [
    { name: 'pelvis', vox: pelvis, pivot: [2.5, (7 + b) / 2, 1] as V3, at: [0, 0, 0] as V3 },
    { name: 'legL', vox: leg(), pivot: [1.5, 1.5, 11] as V3, at: [2.5, 1.5, 0.5] as V3, parent: 'pelvis' },
    { name: 'legR', vox: leg(), pivot: [1.5, 1.5, 11] as V3, at: [2.5, 5.5 + b, 0.5] as V3, parent: 'pelvis' },
    { name: 'torso', vox: torso, pivot: [2.5, tw / 2, 0] as V3, at: [2.5, (7 + b) / 2, 3] as V3, parent: 'pelvis' },
    { name: 'head', vox: head, pivot: [3.5, 4.5, 0] as V3, at: [2.5, tw / 2, 8] as V3, parent: 'torso', points: { visor: [7, 4.5, 2.5] as V3, top: [3.5, 4.5, 8] as V3 } },
    { name: 'armL', vox: arm(false), pivot: [1, 1, 7.5] as V3, at: [2.5, -0.8, 7.2] as V3, parent: 'torso', points: { handL: [1, 1, 0.5] as V3 } },
    { name: 'armR', vox: arm(true), pivot: [1, 1, 7.5] as V3, at: [2.5, tw - 0.2 + 1, 7.2] as V3, parent: 'torso', points: { hand: [1, 1, 0.5] as V3 } },
    { name: 'grip', vox: grip, pivot: [3, 0.5, 0.5] as V3, at: [1, 1, 0.6] as V3, parent: 'armR', points: { tip: [3 + 17, 0.5, 0.5] as V3, guard: [3.5, 0.5, 0.5] as V3 } },
  ];
  return { parts, size: [W, D, H], root: [W / 2, D / 2, 11] };
}

// ---------------------------------------------------------------------------------------------
// Animationen: Liste von Posen je Animation. Winkel [yaw, pitch, roll] in Grad.
// Arme: pitch < 0 schwingt nach vorn, roll > 0 nach rechts außen (rechter Arm).
// Griff: yaw dreht die Klinge in der Waagerechten, pitch hebt/senkt die Spitze.
// ---------------------------------------------------------------------------------------------
type J = Record<string, V3>;
const pose = (j: J, lift = 0, lean: V3 = [0, 0, 0]): Pose => ({ j, lift, lean });

const STANCE: J = {
  torso: [0, 6, 0], head: [0, -4, 0],
  armL: [0, -20, -12], armR: [0, -30, 18], grip: [-20, 70, 0],
  legL: [0, -6, -4], legR: [0, 8, 4],
};
const idle = [
  pose({ ...STANCE }),
  pose({ ...STANCE, torso: [0, 8, 0], armR: [0, -26, 18], head: [0, -2, 0] }, -0.5),
];
const run: Pose[] = [];
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const sw = Math.sin(a);
  run.push(pose({
    torso: [0, 18, 0], head: [0, -14, 0],
    legL: [0, -40 * sw, -3], legR: [0, 40 * sw, 3],
    // Ninja-Lauf: Arme nach hinten gestreckt, Klinge hinten
    armL: [0, 55 + 8 * sw, -10], armR: [0, 55 - 8 * sw, 12], grip: [0, -55, 0],
  }, Math.abs(Math.cos(a)) * 1.2, [0, 4, 0]));
}
/** Hieb: Ausholen, Treffer, Nachschwung. side: +1 rechts→links, −1 links→rechts */
function slash(side: number, height = 0, twist = 50): Pose[] {
  return [
    pose({ torso: [twist * side, 10, 0], head: [-20 * side, -6, 0], armR: [0, -70 + height, 60 * side + 10], armL: [0, -10, -30], grip: [70 * side, 10 - height / 2, 0], legL: [0, -15, -6], legR: [0, 12, 6] }, 0, [10 * side, 0, 0]),
    pose({ torso: [-10 * side, 16, 0], head: [0, -8, 0], armR: [0, -90 + height, 10], armL: [0, 20, -30], grip: [-10 * side, 0, 0], legL: [0, -28, -6], legR: [0, 24, 6] }, 0, [-5 * side, 6, 0]),
    pose({ torso: [-twist * side, 14, 0], head: [10 * side, -6, 0], armR: [0, -70 + height, -40 * side + 10], armL: [0, 30, -30], grip: [-70 * side, 6, 0], legL: [0, -24, -6], legR: [0, 20, 6] }, 0, [-12 * side, 4, 0]),
  ];
}
const overhead: Pose[] = [
  pose({ torso: [0, -12, 0], head: [0, 6, 0], armR: [0, -170, 10], armL: [0, -150, -12], grip: [0, -60, 0], legL: [0, -12, -4], legR: [0, 10, 4] }, 0.5),
  pose({ torso: [0, 26, 0], head: [0, -16, 0], armR: [0, -70, 8], armL: [0, -60, -10], grip: [0, 30, 0], legL: [0, -30, -4], legR: [0, 26, 4] }, -1),
  pose({ torso: [0, 30, 0], head: [0, -18, 0], armR: [0, -30, 10], armL: [0, -20, -10], grip: [0, 70, 0], legL: [0, -28, -4], legR: [0, 26, 4] }, -1.2),
];
const thrust: Pose[] = [
  pose({ torso: [30, 4, 0], armR: [0, 20, 30], armL: [0, -40, -20], grip: [0, -10, 0], legL: [0, -20, -4], legR: [0, 20, 4] }),
  pose({ torso: [-15, 22, 0], head: [0, -12, 0], armR: [0, -92, 6], armL: [0, 40, -20], grip: [0, 0, 0], legL: [0, -40, -4], legR: [0, 34, 4] }, -0.5, [0, 8, 0]),
  pose({ torso: [-10, 18, 0], armR: [0, -86, 6], armL: [0, 30, -20], grip: [0, 0, 0], legL: [0, -34, -4], legR: [0, 30, 4] }, -0.5),
];
const spin: Pose[] = [
  pose({ torso: [90, 10, 0], armR: [0, -80, 70], armL: [0, -20, -60], grip: [60, 0, 0] }, 0.5),
  pose({ torso: [-90, 10, 0], armR: [0, -80, 70], armL: [0, -20, -60], grip: [60, 0, 0] }, 1),
  pose({ torso: [-170, 10, 0], armR: [0, -80, 70], armL: [0, -20, -60], grip: [40, 0, 0] }, 0.5),
];
const heavyCharge: Pose[] = [
  pose({ torso: [60, 20, 0], head: [-40, -10, 0], armR: [0, 40, 50], armL: [0, -50, -10], grip: [0, -40, 0], legL: [0, -38, -10], legR: [0, 30, 10] }, -1.5),
  pose({ torso: [64, 22, 0], head: [-44, -10, 0], armR: [0, 44, 54], armL: [0, -54, -10], grip: [0, -44, 0], legL: [0, -40, -10], legR: [0, 32, 10] }, -1.8),
];
const heavy: Pose[] = [
  pose({ torso: [20, 22, 0], armR: [0, -80, 50], armL: [0, 20, -40], grip: [50, 0, 0], legL: [0, -40, -10], legR: [0, 30, 10] }, -1.5, [0, 10, 0]),
  pose({ torso: [-60, 24, 0], head: [30, -10, 0], armR: [0, -90, -20], armL: [0, 40, -40], grip: [-60, 0, 0], legL: [0, -46, -10], legR: [0, 36, 10] }, -1.8, [0, 12, 0]),
  pose({ torso: [-80, 20, 0], head: [40, -8, 0], armR: [0, -70, -50], armL: [0, 40, -40], grip: [-80, 10, 0], legL: [0, -40, -10], legR: [0, 32, 10] }, -1.5),
];
const launch: Pose[] = [
  pose({ torso: [10, 30, 0], head: [0, -18, 0], armR: [0, -10, 20], armL: [0, 20, -20], grip: [0, 70, 0], legL: [0, -40, -6], legR: [0, 30, 6] }, -2),
  pose({ torso: [0, -10, 0], head: [0, 10, 0], armR: [0, -150, 10], armL: [0, -30, -30], grip: [0, -70, 0], legL: [0, -10, -6], legR: [0, 20, 6] }, 1.5),
  pose({ torso: [0, -16, 0], head: [0, 12, 0], armR: [0, -175, 10], armL: [0, -40, -30], grip: [0, -85, 0], legL: [0, -30, -6], legR: [0, 10, 6] }, 3),
];
const air: Pose[] = [
  pose({ torso: [40, 0, 0], armR: [0, -80, 60], armL: [0, -30, -40], grip: [60, 0, 0], legL: [0, -60, -10], legR: [0, -20, 10] }, 2),
  pose({ torso: [-40, 10, 0], armR: [0, -90, -30], armL: [0, 20, -40], grip: [-60, 0, 0], legL: [0, -50, -10], legR: [0, -30, 10] }, 2),
  pose({ torso: [0, 30, 0], armR: [0, -40, 10], armL: [0, 20, -30], grip: [0, 60, 0], legL: [0, -70, -10], legR: [0, -60, 10] }, 2.5),
];
const slam: Pose[] = [
  pose({ torso: [0, -20, 0], armR: [0, -175, 10], armL: [0, -160, -10], grip: [0, -80, 0], legL: [0, -60, -6], legR: [0, -40, 6] }, 3),
  pose({ torso: [0, 40, 0], head: [0, -20, 0], armR: [0, -50, 10], armL: [0, -40, -10], grip: [0, 80, 0], legL: [0, -60, -10], legR: [0, 40, 10] }, -2.5),
  pose({ torso: [0, 44, 0], head: [0, -22, 0], armR: [0, -30, 14], armL: [0, -20, -14], grip: [0, 88, 0], legL: [0, -70, -14], legR: [0, 50, 14] }, -3),
];
const dash = [pose({ torso: [0, 40, 0], head: [0, -30, 0], armL: [0, 80, -14], armR: [0, 80, 16], grip: [0, -80, 0], legL: [0, -50, -4], legR: [0, 50, 4] }, 1, [0, 10, 0])];
const hurt = [pose({ torso: [0, -24, 0], head: [0, 20, 0], armR: [0, -40, 40], armL: [0, -40, -40], grip: [0, 40, 0], legL: [0, -20, -4], legR: [0, 10, 4] }, 0, [0, -10, 0])];
const death = [
  pose({ torso: [0, -30, 0], head: [0, 20, 0], armR: [0, -60, 50], armL: [0, -60, -50], grip: [0, 40, 0], legL: [0, -10, -4], legR: [0, 10, 4] }, -1, [0, -20, 0]),
  pose({ torso: [0, -10, 0], head: [0, 10, 0], armR: [0, -90, 70], armL: [0, -90, -70], grip: [0, 40, 0], legL: [0, -60, -4], legR: [0, -60, 4] }, -6, [0, -50, 0]),
  pose({ torso: [0, 0, 0], head: [0, 0, 0], armR: [0, -170, 80], armL: [0, -170, -80], grip: [0, 40, 0], legL: [0, -80, -4], legR: [0, -80, 4] }, -9, [0, -85, 0]),
];
const takedown = [
  pose({ torso: [20, 10, 0], armR: [0, -60, 40], armL: [0, -70, -10], grip: [0, 60, 0], legL: [0, -30, -4], legR: [0, 20, 4] }, 0.5),
  pose({ torso: [-10, 30, 0], head: [0, -18, 0], armR: [0, -100, 0], armL: [0, -80, -10], grip: [0, 70, 0], legL: [0, -40, -4], legR: [0, 30, 4] }, -1),
];
const hack = [
  pose({ ...STANCE, armL: [0, -90, -6], head: [0, 8, 0], armR: [0, 20, 20], grip: [0, -60, 0] }),
  pose({ ...STANCE, armL: [0, -96, -10], head: [0, 10, 0], armR: [0, 22, 20], grip: [0, -60, 0] }),
];
const victory = [pose({ torso: [0, -6, 0], head: [0, 10, 0], armR: [0, -175, 8], armL: [0, 10, -20], grip: [0, -88, 0], legL: [0, -10, -8], legR: [0, 10, 8] })];

export const HUMAN_ANIMS: Record<string, Pose[]> = {
  idle, run,
  atk1: slash(1, 0), atk2: slash(-1, 10), atk3: overhead, atk4: thrust, atk5: spin,
  heavyCharge, heavy, launch, air, slam, dash, hurt, death, takedown, hack, victory,
};
/** Kleinere Animations-Auswahl für Gegner */
export const ENEMY_ANIMS: Record<string, Pose[]> = {
  idle, run: [run[0], run[2], run[4], run[6]], windup: [heavyCharge[0]], atk: [slash(1, 0)[1], slash(1, 0)[2]], hurt, death: [death[0], death[2]],
};
