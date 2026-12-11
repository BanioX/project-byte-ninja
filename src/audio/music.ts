/**
 * Prozeduraler Synthwave/Darksynth-Sequencer für Neon-Kowloon 2099.
 *
 * Jeder Track ist als Daten beschrieben (Tonart, Akkordfolge, Bass-, Drum- und Arp-Muster);
 * die Melodie wird einmal deterministisch aus einem Seed komponiert (Motiv mit Wiederholung,
 * Akkordtöne auf schweren Zählzeiten, Kadenz am Ende). Ein Lookahead-Scheduler plant
 * Sechzehntel über ctx.currentTime voraus. Spuren liegen auf eigenen Bussen und werden je Takt
 * weich ein- und ausgeblendet (Intensität, Stil-Rang, Alarmstufe). Pads und Arpeggio pumpen
 * wie mit Sidechain, Overclock senkt Filter, Tempo und Tonhöhe.
 */
import type { Track } from './api';
import { mtof, whenPast, type Synth, type Wave } from './synth';

// ---------------------------------------------------------------- Hilfen

type Rng = () => number;

function rngOf(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mod = (a: number, n: number): number => ((a % n) + n) % n;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- Tonleitern und Akkorde

const AEOL = [0, 2, 3, 5, 7, 8, 10];
const DOR = [0, 2, 3, 5, 7, 9, 10];
const HARM = [0, 2, 3, 5, 7, 8, 11];
const ION = [0, 2, 4, 5, 7, 9, 11];

/** Akkorde als Halbtöne relativ zum Grundton der Tonart */
const m = (r: number): number[] => [r, r + 3, r + 7];
const M = (r: number): number[] => [r, r + 4, r + 7];
const m7 = (r: number): number[] => [r, r + 3, r + 7, r + 10];
const M7 = (r: number): number[] => [r, r + 4, r + 7, r + 11];
const D7 = (r: number): number[] => [r, r + 4, r + 7, r + 10];
const S4 = (r: number): number[] => [r, r + 5, r + 7];

/** Ton in die Oktave [lo, lo+12) falten */
const fold = (n: number, lo: number): number => lo + mod(n - lo, 12);

// ---------------------------------------------------------------- Spuren

interface Layers {
  kick: number; snare: number; hat: number; bass: number; pad: number; arp: number;
  lead: number; perc: number; tens: number; choir: number; amb: number;
  /** keine Spur: dichte Hihats ab > 0.5 */
  dense: number;
}
type Bus = Exclude<keyof Layers, 'dense'>;
const BUSES: readonly Bus[] = ['kick', 'snare', 'hat', 'bass', 'pad', 'arp', 'lead', 'perc', 'tens', 'choir', 'amb'];
const L0: Layers = { kick: 0, snare: 0, hat: 0, bass: 0, pad: 0, arp: 0, lead: 0, perc: 0, tens: 0, choir: 0, amb: 0, dense: 0 };
const lay = (p: Partial<Layers>): Layers => ({ ...L0, ...p });

/** Spielzustand, den die Tracks lesen */
export interface MState { i: number; rank: number; alarm: number }

/**
 * Muster je 16 Schritte. Bass: r Grundton, o Oktave, f Quinte, - halten, . Pause.
 * Kick: x. Snare: x voll, g Geisternote. Hihat: x zu, X betont, o offen.
 * Perc: t Tom, T tiefe Tom, c Clap, k Tick (Uhr), s Shaker.
 */
interface Part {
  prog: readonly (readonly number[])[];
  bass: string;
  k: string;
  s: string;
  h: string;
  p: string;
  arp: readonly number[];
  arpRate: 1 | 2;
  /** Lead als Sirene (Schleich-Alarm) */
  siren?: boolean;
}

interface IntroBar {
  chord: readonly number[];
  /** [Schritt, Länge, Halbton über dem Lead-Grundton] */
  notes: readonly (readonly [number, number, number])[];
}

interface Def {
  seed: number;
  bpm: number;
  /** MIDI-Grundton der Tonart in Pad-Lage; Lead eine Oktave höher, Bass eine tiefer */
  root: number;
  scale: readonly number[];
  a: Part;
  /** zweite Variante (Alarm) */
  b?: Part;
  bassWave: Wave; bassCut: number; bassVol: number; dist?: number;
  pad: Wave; padCut: number; padVol: number;
  /** Sidechain-Pumpen: Tiefpunkt der Pad-/Arp-Lautstärke auf jedem Schlag (0 = aus) */
  pump: number;
  arpWave: Wave; arpVol: number; arpCut: number;
  lead: Wave; leadVol: number; leadCut: number; density: number; leadOct?: number;
  snare: 'gate' | 'rim';
  echo: number; fb: number;
  swing?: number;
  vol: number;
  lay(st: MState): Layers;
  variant?(st: MState): 0 | 1;
  /** Tempo-Faktor je Zustand */
  tempo?(st: MState): number;
  intro?: readonly IntroBar[];
  introLay?: Layers;
  /** Muster während des Intros (sonst die von a) */
  ip?: Part;
  /** nach dem Intro verstummen statt zu schleifen */
  stop?: boolean;
}

const NOP = '................';

const DEFS: Record<Exclude<Track, 'none'>, Def> = {
  // Titel: Regen, langsame Pads, Arpeggio in der Ferne
  title: {
    seed: 0xb17e, bpm: 90, root: 57, scale: AEOL,
    a: {
      prog: [m7(0), M7(-4), M(3), M(-2)],
      bass: 'r-------r---f---', k: NOP, s: NOP, h: '..x...x...x...x.', p: NOP,
      arp: [0, 1, 2, 3, 4, 3, 2, 1], arpRate: 2,
    },
    bassWave: 'triangle', bassCut: 900, bassVol: 0.2,
    pad: 'sawtooth', padCut: 950, padVol: 0.028, pump: 0.6,
    arpWave: 'p125', arpVol: 0.032, arpCut: 2600,
    lead: 'triangle', leadVol: 0.1, leadCut: 3000, density: 0.15,
    snare: 'gate', echo: 0.4, fb: 0.5, vol: 0.85,
    lay: () => lay({ hat: 0.35, bass: 0.7, pad: 1, arp: 0.8, lead: 0.7, amb: 1 }),
  },
  // Unterschlupf: ruhiger Lofi-Synth mit Swing, draußen Regen
  hub: {
    seed: 0x40b, bpm: 84, root: 50, scale: DOR, swing: 0.16,
    a: {
      prog: [m7(0), D7(5), M7(-2), m7(7)],
      bass: 'r-----rr--f---r-', k: 'x......x..x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo', p: NOP,
      arp: [0, 2, 1, 3], arpRate: 2,
    },
    bassWave: 'sine', bassCut: 700, bassVol: 0.26,
    pad: 'triangle', padCut: 1800, padVol: 0.05, pump: 0.75,
    arpWave: 'sine', arpVol: 0.045, arpCut: 4000,
    lead: 'sine', leadVol: 0.07, leadCut: 4000, density: 0.35,
    snare: 'rim', echo: 0.3, fb: 0.35, vol: 0.8,
    lay: () => lay({ kick: 0.6, snare: 0.6, hat: 0.55, bass: 0.85, pad: 1, arp: 0.35, lead: 0.5, amb: 0.6 }),
  },
  // Stadtkarte: angespannter strategischer Puls, Uhrticken
  map: {
    seed: 0x3a9, bpm: 108, root: 52, scale: AEOL,
    a: {
      prog: [m(0), M(1), m(0), M(-2)],
      bass: 'r.r.r.r.r.r.r.o.', k: 'x.......x.......', s: '....g.......x...', h: '..x...x...x...x.', p: 'k.k.k.k.k.k.k.k.',
      arp: [0, 1, 2, 1], arpRate: 2,
    },
    bassWave: 'sawtooth', bassCut: 600, bassVol: 0.13,
    pad: 'sawtooth', padCut: 1000, padVol: 0.026, pump: 0.4,
    arpWave: 'p125', arpVol: 0.03, arpCut: 3000,
    lead: 'triangle', leadVol: 0.08, leadCut: 3000, density: 0.3,
    snare: 'rim', echo: 0.25, fb: 0.35, vol: 0.8,
    lay: () => lay({ kick: 0.75, snare: 0.5, hat: 0.6, bass: 1, pad: 0.8, arp: 0.55, lead: 0.35, perc: 0.55, amb: 0.4 }),
  },
  // Schleichen: minimaler Bass, tickende Hihats; Alarm 1 = Spannung, Alarm 2 = treibende Variante mit Sirene
  stealth: {
    seed: 0x57e1, bpm: 96, root: 49, scale: AEOL,
    a: {
      prog: [m(0), M(1), m(0), M(-4)],
      bass: 'r-----r-....f---', k: NOP, s: NOP, h: 'X.x.x.x.X.x.x.x.', p: 'k.......k.......',
      arp: [0, 1, 2, 3], arpRate: 2,
    },
    b: {
      prog: [m(0), M(1), m(0), M(-4)],
      bass: '.rrr.rrr.rrr.rro', k: 'x...x...x...x...', s: '....x.......x...', h: 'x.X.x.X.x.X.x.Xo', p: '..k...k...k...k.',
      arp: [0, 1, 2, 3, 2, 1, 0, 1], arpRate: 1, siren: true,
    },
    bassWave: 'sawtooth', bassCut: 500, bassVol: 0.14, dist: 2,
    pad: 'sawtooth', padCut: 650, padVol: 0.026, pump: 0.5,
    arpWave: 'p125', arpVol: 0.028, arpCut: 2800,
    lead: 'sawtooth', leadVol: 0.05, leadCut: 2600, density: 0.3,
    snare: 'gate', echo: 0.25, fb: 0.35, vol: 0.8,
    variant: (st) => (st.alarm >= 2 ? 1 : 0),
    tempo: (st) => (st.alarm >= 2 ? 128 / 96 : st.alarm >= 1 ? 102 / 96 : 1),
    lay: (st) => st.alarm >= 2
      ? lay({ kick: 1, snare: 0.9, hat: 1, bass: 1, pad: 0.5, arp: 0.6, lead: 0.9, perc: 0.6, amb: 0.3 })
      : st.alarm >= 1
        ? lay({ hat: 0.8, bass: 0.95, pad: 0.8, arp: 0.35, perc: 0.8, tens: 1, amb: 0.7 })
        : lay({ hat: 0.6, bass: 0.8, pad: 0.55, perc: 0.6, amb: 0.9 }),
  },
  // Kampf: treibender Darksynth; Intensität und Stil-Rang schalten Spuren zu
  action: {
    seed: 0xac7, bpm: 128, root: 48, scale: AEOL,
    a: {
      prog: [m(0), M(-4), M(3), M(-2), m(0), M(-4), m(5), M(7)],
      bass: '.rrr.rrr.rrr.rro', k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', p: '......t.c.....tt',
      arp: [0, 1, 2, 3, 4, 3, 2, 1], arpRate: 1,
    },
    bassWave: 'sawtooth', bassCut: 700, bassVol: 0.13, dist: 3,
    pad: 'sawtooth', padCut: 1300, padVol: 0.026, pump: 0.3,
    arpWave: 'sawtooth', arpVol: 0.026, arpCut: 2400,
    lead: 'sawtooth', leadVol: 0.055, leadCut: 3400, density: 0.5,
    snare: 'gate', echo: 0.22, fb: 0.32, vol: 0.8,
    lay: (st) => ({
      kick: 1,
      bass: 1,
      pad: 0.85 - 0.25 * smooth(0.6, 1, st.i),
      snare: smooth(0.15, 0.3, st.i),
      hat: Math.max(smooth(0.3, 0.45, st.i), st.rank >= 3 ? 1 : 0),
      arp: Math.max(smooth(0.5, 0.65, st.i), st.rank >= 3 ? 1 : 0),
      lead: Math.max(smooth(0.75, 0.88, st.i), st.rank >= 5 ? 1 : 0),
      perc: st.rank >= 5 ? 1 : 0,
      dense: Math.max(smooth(0.9, 1, st.i), st.rank >= 6 ? 1 : 0),
      tens: 0, choir: 0, amb: 0,
    }),
  },
  // Boss: schwer, harmonisch Moll, schneller
  boss: {
    seed: 0xb055, bpm: 140, root: 46, scale: HARM,
    a: {
      prog: [m(0), M(1), m(0), M(7), m(5), M(1), M(-4), M(7)],
      bass: 'rrrorrrfrrrorrfo', k: 'x...x...x...x.x.', s: '....x.......x...', h: 'x.X.x.X.x.X.x.Xo', p: 'T.....t.....tt.T',
      arp: [0, 2, 1, 3, 2, 4, 3, 5], arpRate: 1,
    },
    bassWave: 'sawtooth', bassCut: 650, bassVol: 0.12, dist: 5,
    pad: 'sawtooth', padCut: 1100, padVol: 0.026, pump: 0.3,
    arpWave: 'square', arpVol: 0.022, arpCut: 2600,
    lead: 'square', leadVol: 0.045, leadCut: 3600, density: 0.7,
    snare: 'gate', echo: 0.15, fb: 0.3, vol: 0.8,
    lay: () => lay({ kick: 1, snare: 1, hat: 1, bass: 1, pad: 0.7, arp: 0.85, lead: 1, perc: 1 }),
  },
  // Finale: episch, emotional, Chor-Pads
  finale: {
    seed: 0xf1a1e, bpm: 120, root: 50, scale: AEOL,
    a: {
      prog: [m(0), M(-4), M(3), M(-2), m(5), M(-4), M(-2), M(7)],
      bass: 'r-r-r-r-r-r-o-f-', k: 'x.......x.x.....', s: '........x.......', h: '..x...x...x...x.', p: 'T.......t.....tt',
      arp: [0, 1, 2, 3, 4, 3, 2, 1], arpRate: 2,
    },
    bassWave: 'sawtooth', bassCut: 800, bassVol: 0.13,
    pad: 'sawtooth', padCut: 1400, padVol: 0.024, pump: 0.45,
    arpWave: 'p25', arpVol: 0.026, arpCut: 3200,
    lead: 'sawtooth', leadVol: 0.055, leadCut: 3800, density: 0.45,
    snare: 'gate', echo: 0.32, fb: 0.4, vol: 0.82,
    lay: () => lay({ kick: 1, snare: 1, hat: 0.8, bass: 1, pad: 0.75, arp: 0.65, lead: 1, perc: 0.5, choir: 1 }),
  },
  // Sieg: kurze Fanfare, dann ruhige Ausklang-Schleife
  victory: {
    seed: 0x71c, bpm: 116, root: 51, scale: ION,
    a: {
      prog: [M7(5), M7(0)],
      bass: 'r-------f-------', k: NOP, s: NOP, h: NOP, p: NOP,
      arp: [0, 1, 2, 3, 2, 1], arpRate: 2,
    },
    bassWave: 'triangle', bassCut: 900, bassVol: 0.18,
    pad: 'sawtooth', padCut: 1500, padVol: 0.026, pump: 0,
    arpWave: 'sine', arpVol: 0.05, arpCut: 5000,
    lead: 'sawtooth', leadVol: 0.05, leadCut: 3500, density: 0.2,
    snare: 'gate', echo: 0.3, fb: 0.4, vol: 0.8,
    intro: [
      { chord: M(0), notes: [[0, 3, 0], [3, 1, 0], [4, 2, 4], [6, 2, 7], [8, 8, 12]] },
      { chord: M(5), notes: [[0, 3, 12], [3, 1, 12], [4, 2, 9], [6, 2, 12], [8, 8, 17]] },
      { chord: M(7), notes: [[0, 2, 14], [2, 2, 12], [4, 2, 11], [6, 2, 14], [8, 8, 19]] },
      { chord: M7(0), notes: [[0, 16, 12]] },
    ],
    ip: {
      prog: [], bass: '', k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', p: 'T.......t...t.tt',
      arp: [0], arpRate: 2,
    },
    introLay: lay({ kick: 1, snare: 1, hat: 0.6, bass: 1, pad: 1, lead: 1, perc: 0.7, choir: 0.6 }),
    lay: () => lay({ bass: 0.5, pad: 0.8, arp: 0.45, amb: 0.35 }),
  },
  // Niederlage: kurze, traurige Linie, dann Stille
  gameover: {
    seed: 0x6a3e, bpm: 70, root: 57, scale: AEOL,
    a: { prog: [m(0)], bass: 'r---------------', k: NOP, s: NOP, h: NOP, p: NOP, arp: [0], arpRate: 2 },
    bassWave: 'triangle', bassCut: 800, bassVol: 0.18,
    pad: 'sawtooth', padCut: 800, padVol: 0.028, pump: 0,
    arpWave: 'sine', arpVol: 0.04, arpCut: 4000,
    lead: 'triangle', leadVol: 0.11, leadCut: 3000, density: 0.2,
    snare: 'gate', echo: 0.4, fb: 0.45, vol: 0.78,
    intro: [
      { chord: m(0), notes: [[0, 6, 7], [6, 2, 5], [8, 8, 3]] },
      { chord: M(-4), notes: [[0, 6, 5], [6, 2, 3], [8, 8, 0]] },
      { chord: m(5), notes: [[0, 4, 5], [4, 4, 3], [8, 8, -4]] },
      { chord: M(7), notes: [[0, 8, -1], [8, 8, 2]] },
      { chord: m(0), notes: [[0, 16, 0]] },
    ],
    introLay: lay({ bass: 0.6, pad: 1, lead: 1, choir: 0.4, amb: 0.4 }),
    stop: true,
    lay: () => lay({ pad: 0.5 }),
  },
  // Abspann: melodisch, nostalgisch
  credits: {
    seed: 0xc4ed, bpm: 100, root: 53, scale: ION,
    a: {
      prog: [M7(5), m7(4), m7(-3), M(0), M7(5), M(7), m7(-3), S4(7)],
      bass: 'r..r..r.r..r..f.', k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', p: '..........k...k.',
      arp: [0, 1, 2, 3, 2, 1], arpRate: 2,
    },
    bassWave: 'triangle', bassCut: 1000, bassVol: 0.22,
    pad: 'sawtooth', padCut: 1500, padVol: 0.024, pump: 0.5,
    arpWave: 'triangle', arpVol: 0.045, arpCut: 4000,
    lead: 'p25', leadVol: 0.05, leadCut: 4000, density: 0.55,
    snare: 'gate', echo: 0.3, fb: 0.38, vol: 0.8,
    lay: () => lay({ kick: 0.8, snare: 0.8, hat: 0.65, bass: 1, pad: 0.85, arp: 0.65, lead: 1, perc: 0.5, choir: 0.35, amb: 0.3 }),
  },
};

// ---------------------------------------------------------------- Komposition

interface Ev { m: number; len: number }
type Line = (Ev | undefined)[];

interface Bar {
  pad: number[];
  arp: number[];
  bass: Line;
  lead: Line;
  /** Grundton (MIDI, Lead-Lage) für die Sirene */
  top: number;
  lay?: Layers;
}

interface Song { intro: Bar[]; a: Bar[]; b: Bar[] | null }

/** Rhythmus-Vorlagen je Takt: [Schritt, Länge], von ruhig bis dicht */
const RHY: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 8], [8, 8]],
  [[0, 6], [6, 2], [8, 8]],
  [[0, 12], [12, 4]],
  [[0, 4], [4, 4], [8, 8]],
  [[0, 3], [3, 3], [6, 2], [8, 4], [12, 4]],
  [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
  [[0, 4], [4, 2], [6, 2], [8, 6], [14, 2]],
  [[2, 2], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]],
  [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 1], [9, 1], [10, 2], [12, 2], [14, 2]],
  [[0, 2], [2, 1], [3, 1], [4, 2], [6, 2], [8, 2], [10, 1], [11, 1], [12, 4]],
];

function pickRhythm(r: Rng, d: number): readonly (readonly [number, number])[] {
  const x = clamp01(d + (r() - 0.5) * 0.35);
  const band = x < 0.33 ? 0 : x < 0.66 ? 4 : 8;
  const size = band === 8 ? 2 : 4;
  return RHY[band + Math.floor(r() * size)];
}

/** Töne des Takts: Tonleiter, an Akkordfremde Stufen angepasst (z. B. Dur-Dominante in Moll) */
function barPcs(scale: readonly number[], chord: readonly number[]): number[] {
  const cp = chord.map((c) => mod(c, 12));
  let pcs = [...scale];
  for (const c of cp) {
    if (pcs.includes(c)) continue;
    pcs = pcs.filter((p) => p === 0 || cp.includes(p) || (mod(p - c, 12) !== 1 && mod(c - p, 12) !== 1));
    pcs.push(c);
  }
  return pcs;
}

function poolOf(root: number, pcs: readonly number[], lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let n = lo; n <= hi; n++) if (pcs.includes(mod(n - root, 12))) out.push(n);
  return out;
}

function nearestIdx(pool: readonly number[], target: number, ok?: (n: number) => boolean): number {
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < pool.length; i++) {
    if (ok && !ok(pool[i])) continue;
    const d = Math.abs(pool[i] - target);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** Schrittfolge für ein Motiv (in Tonleiterstufen) */
function walk(r: Rng, n: number): number[] {
  const out = [0];
  const steps = [1, -1, 1, -1, 2, -2, 0, 3, -3];
  for (let i = 1; i < n; i++) out.push(steps[Math.floor(r() * steps.length)]);
  return out;
}

function melody(def: Def, part: Part, r: Rng): Line[] {
  const n = part.prog.length;
  const lr = def.root + 12 + (def.leadOct ?? 0);
  const rA = pickRhythm(r, def.density);
  const rB = pickRhythm(r, def.density);
  const wA = walk(r, rA.length);
  const wB = walk(r, rB.length);
  const lines: Line[] = [];
  let cur = lr + 7;
  for (let i = 0; i < n; i++) {
    const chord = part.prog[i];
    const cp = chord.map((c) => mod(c, 12));
    const isChord = (x: number): boolean => cp.includes(mod(x - def.root, 12));
    const pool = poolOf(def.root, barPcs(def.scale, chord), lr - 3, lr + 19);
    const cad = i === n - 1;
    let rh = i % 2 === 0 ? rA : rB;
    let w = i % 2 === 0 ? wA : wB;
    // zweite Hälfte der Folge: Motiv gespiegelt (Variation)
    const inv = n >= 4 && i >= n / 2 && i % 2 === 1;
    if (cad) {
      const keep = rh.filter(([s]) => s < 8);
      w = w.slice(0, keep.length);
      rh = keep;
    }
    const line: Line = new Array(16).fill(undefined);
    let idx = nearestIdx(pool, cur, isChord);
    rh.forEach(([s, len], j) => {
      if (j > 0) idx = Math.max(0, Math.min(pool.length - 1, idx + (inv ? -w[j] : w[j])));
      if (s % 8 === 0) idx = nearestIdx(pool, pool[idx], isChord);
      const l = cad ? Math.min(len, 8 - s) : len;
      line[s] = { m: pool[idx], len: l };
    });
    if (cad) {
      // Kadenz: lang auf dem Grundton des Akkords
      const rp = mod(chord[0], 12);
      const ci = nearestIdx(pool, pool[idx], (x) => mod(x - def.root, 12) === rp);
      line[8] = { m: pool[ci], len: 8 };
      idx = ci;
    }
    cur = pool[idx];
    lines.push(line);
  }
  return lines;
}

function bassLine(pat: string, rootM: number): Line {
  const line: Line = new Array(16).fill(undefined);
  for (let s = 0; s < 16; s++) {
    const ch = pat[s];
    if (ch !== 'r' && ch !== 'o' && ch !== 'f') continue;
    let len = 1;
    while (s + len < 16 && pat[s + len] === '-') len++;
    line[s] = { m: ch === 'o' ? rootM + 12 : ch === 'f' ? rootM + 7 : rootM, len };
  }
  return line;
}

function barOf(def: Def, chord: readonly number[], bassPat: string, lead: Line, lay?: Layers): Bar {
  const r = def.root;
  const pad = chord.map((c) => fold(r + c, r - 3)).sort((x, y) => x - y);
  const top = r + 12;
  const arp0 = chord.map((c) => fold(top + c, top - 3)).sort((x, y) => x - y);
  const arp = [...arp0, arp0[0] + 12, arp0[1] + 12];
  const bassRoot = fold(r - 12 + chord[0], r - 17);
  return { pad, arp, bass: bassLine(bassPat, bassRoot), lead, top: fold(top + chord[0], top - 5), lay };
}

function compose(def: Def): Song {
  const r = rngOf(def.seed);
  const part = (p: Part): Bar[] => {
    const mel = melody(def, p, r);
    return p.prog.map((c, i) => barOf(def, c, p.bass, mel[i]));
  };
  const a = part(def.a);
  const b = def.b ? part(def.b) : null;
  const intro: Bar[] = [];
  if (def.intro) {
    const lr = def.root + 12;
    for (const ib of def.intro) {
      const line: Line = new Array(16).fill(undefined);
      for (const [s, len, n] of ib.notes) line[s] = { m: lr + n, len };
      intro.push(barOf(def, ib.chord, 'r-------f-------', line, def.introLay));
    }
  }
  return { intro, a, b };
}

// ---------------------------------------------------------------- Abspielen

function distCurve(k: number): Float32Array {
  const n = 1024;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return c;
}

/** Overclock: Tempo-Faktor, Filter-Grenzfrequenz, Verstimmung in Cent */
const OC_TEMPO = 0.85;
const OC_CUT = 600;
const OC_DET = -100;
const OPEN_CUT = 18000;

class Player {
  readonly out: GainNode;
  private readonly bus = {} as Record<Bus, GainNode>;
  private readonly nodes: AudioNode[] = [];
  private readonly pump: GainNode | null = null;
  private readonly oc: BiquadFilterNode;
  private lay: Layers = { ...L0 };
  private prev: Layers = { ...L0 };
  private barNo = 0;
  private loopNo = 0;
  private step = 16;
  private sd: number;
  private bar!: Bar;
  private part!: Part;
  /** Tempo-Faktor (Alarm) und Overclock-Faktor, beide weich nachgeführt */
  private tm = 1;
  private tf = 1;
  private det = 0;
  private ocOn = false;
  private sirenUp = false;
  nextT: number;
  done = false;

  constructor(
    private readonly s: Synth,
    private readonly def: Def,
    private readonly song: Song,
    dest: AudioNode,
    private readonly state: () => MState,
    t0: number,
    fadeIn: number,
    overclock: boolean,
  ) {
    const c = s.ctx;
    this.nextT = t0;
    this.sd = 15 / def.bpm;
    this.out = c.createGain();
    this.out.gain.setValueAtTime(0.0001, Math.max(0, t0 - 0.02));
    this.out.gain.linearRampToValueAtTime(def.vol, t0 + fadeIn);
    this.out.connect(dest);
    this.nodes.push(this.out);
    // Overclock-Filter vor dem Ausgang
    this.oc = c.createBiquadFilter();
    this.oc.type = 'lowpass';
    this.oc.Q.value = 1.2;
    this.oc.frequency.value = OPEN_CUT;
    this.oc.connect(this.out);
    this.nodes.push(this.oc);
    if (overclock) this.setOverclock(true, t0);
    const mix = this.oc;
    for (const b of BUSES) {
      const g = c.createGain();
      g.gain.value = 0;
      this.bus[b] = g;
      this.nodes.push(g);
    }
    const filt = (type: BiquadFilterType, f: number, q?: number): BiquadFilterNode => {
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      if (q !== undefined) fl.Q.value = q;
      this.nodes.push(fl);
      return fl;
    };
    const chain = (from: AudioNode, ...rest: AudioNode[]): AudioNode => {
      let n = from;
      for (const x of rest) { n.connect(x); n = x; }
      return n;
    };
    // Pumpen (Sidechain-Gefühl) für Pads, Arpeggio und Chor
    let pumpIn: AudioNode = mix;
    if (def.pump > 0) {
      const pg = c.createGain();
      pg.connect(mix);
      this.nodes.push(pg);
      this.pump = pg;
      pumpIn = pg;
    }
    // Bass: optional verzerrt
    if (def.dist) {
      const ws = c.createWaveShaper();
      ws.curve = distCurve(def.dist);
      ws.oversample = '2x';
      this.nodes.push(ws);
      chain(this.bus.bass, ws, filt('lowpass', def.bassCut * 2.2, 0.9)).connect(mix);
    } else {
      chain(this.bus.bass, filt('lowpass', def.bassCut * 2.2, 0.7)).connect(mix);
    }
    this.bus.kick.connect(mix);
    this.bus.snare.connect(mix);
    this.bus.perc.connect(mix);
    this.bus.tens.connect(mix);
    chain(this.bus.hat, filt('highpass', 7000)).connect(mix);
    chain(this.bus.amb, filt('highpass', 400)).connect(mix);
    chain(this.bus.pad, filt('lowpass', def.padCut, 0.8)).connect(pumpIn);
    const arpOut = chain(this.bus.arp, filt('lowpass', def.arpCut, 1.5));
    arpOut.connect(pumpIn);
    const leadOut = chain(this.bus.lead, filt('lowpass', def.leadCut, 0.7));
    leadOut.connect(mix);
    // Chor: zwei Formant-Bandpässe ("aah") parallel
    const f1 = filt('bandpass', 720, 1.4);
    const f2 = filt('bandpass', 1150, 1.8);
    this.bus.choir.connect(f1);
    this.bus.choir.connect(f2);
    f1.connect(pumpIn);
    f2.connect(pumpIn);
    // Echo (punktierte Achtel) mit gedämpfter Rückkopplung für Lead und Arpeggio
    if (def.echo > 0) {
      const send = c.createGain();
      send.gain.value = def.echo;
      const dl = c.createDelay(2);
      dl.delayTime.value = (3 * 60) / def.bpm / 4;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      const fb = c.createGain();
      fb.gain.value = def.fb;
      leadOut.connect(send);
      arpOut.connect(send);
      send.connect(dl);
      dl.connect(lp);
      lp.connect(fb);
      fb.connect(dl);
      lp.connect(mix);
      this.nodes.push(send, dl, lp, fb);
    }
  }

  setOverclock(on: boolean, now: number): void {
    this.ocOn = on;
    const f = this.oc.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(f.value, now);
    f.setTargetAtTime(on ? OC_CUT : OPEN_CUT, now, on ? 0.12 : 0.3);
  }

  private startBar(t: number): void {
    const def = this.def;
    const st = this.state();
    const n = this.barNo++;
    let bar: Bar;
    if (n < this.song.intro.length) {
      bar = this.song.intro[n];
      this.part = def.ip ?? def.a;
    } else if (def.stop) {
      this.done = true;
      this.fadeOut(t + this.sd * 2, 3);
      return;
    } else {
      const v = this.song.b && def.variant ? def.variant(st) : 0;
      const bars = v === 1 && this.song.b ? this.song.b : this.song.a;
      this.part = v === 1 && def.b ? def.b : def.a;
      bar = bars[this.loopNo++ % bars.length];
    }
    this.bar = bar;
    const lay = bar.lay ?? def.lay(st);
    this.prev = this.lay;
    this.lay = lay;
    this.tmTarget = def.tempo ? def.tempo(st) : 1;
    const beat = this.sd * 4;
    for (const b of BUSES) {
      if (this.prev[b] !== lay[b]) {
        const g = this.bus[b].gain;
        g.setValueAtTime(this.prev[b], t);
        g.linearRampToValueAtTime(lay[b], t + beat);
      }
    }
    const barDur = this.sd * 16;
    const s = this.s;
    // Pads: je Akkordton zwei verstimmte Sägezähne
    if (this.on('pad')) {
      for (let i = 0; i < bar.pad.length; i++) {
        const f = mtof(bar.pad[i]);
        for (const d of [-9, 9]) {
          s.tone(this.bus.pad, t, { type: def.pad, f, dur: barDur + 0.25, vol: def.padVol, a: 0.3, sus: 0.85, rel: 0.3, det: d + this.det });
        }
      }
    }
    // Chor: Akkord eine Oktave höher, langsam ein, mit Vibrato
    if (this.on('choir')) {
      for (let i = 0; i < bar.pad.length; i++) {
        s.tone(this.bus.choir, t, { type: 'sawtooth', f: mtof(bar.pad[i] + 12), dur: barDur + 0.4, vol: 0.05, a: 0.45, sus: 0.9, rel: 0.4, det: (i % 2 ? 6 : -6) + this.det, vib: 16 });
      }
    }
    // Regen (Neon-Kowloon): flaches Rauschen, überlappend
    if (this.on('amb')) {
      s.noise(this.bus.amb, t, { dur: barDur + 0.5, vol: 0.03, a: 0.4, sus: 1, rel: 0.45, fl: 'bandpass', fq: 2600, Q: 0.4, rate: 0.9 });
    }
  }

  private tmTarget = 1;

  private on(b: Bus): boolean {
    return this.lay[b] > 0.001 || this.prev[b] > 0.001;
  }

  private doStep(k: number, t: number): void {
    const s = this.s;
    const def = this.def;
    const part = this.part;
    const bar = this.bar;
    const sd = this.sd;
    const lay = this.lay;
    const det = this.det;
    const dense = lay.dense > 0.5;
    // Pumpen auf jedem Schlag
    if (this.pump && k % 4 === 0) {
      const g = this.pump.gain;
      g.setValueAtTime(def.pump, t);
      g.setTargetAtTime(1, t + 0.01, sd * 0.9);
    }
    // Kick
    if (part.k[k] === 'x' && this.on('kick')) {
      s.tone(this.bus.kick, t, { type: 'sine', f: 155, f2: 44, glide: 0.09, dur: 0.3, vol: 0.5 });
      s.tone(this.bus.kick, t, { type: 'triangle', f: 700, f2: 120, dur: 0.02, vol: 0.08, a: 0.0005 });
    }
    // Snare: Gated-Reverb-Rauschen oder Rimshot
    const sn = part.s[k];
    if ((sn === 'x' || sn === 'g') && this.on('snare')) {
      const ghost = sn === 'g';
      if (def.snare === 'rim') {
        s.noise(this.bus.snare, t, { dur: 0.045, vol: ghost ? 0.05 : 0.11, fl: 'bandpass', fq: 3200, Q: 2 });
        s.tone(this.bus.snare, t, { type: 'triangle', f: 820, dur: 0.025, vol: ghost ? 0.03 : 0.07 });
      } else {
        s.noise(this.bus.snare, t, { dur: 0.09, vol: ghost ? 0.06 : 0.16, fl: 'bandpass', fq: 1900, Q: 0.8 });
        if (!ghost) {
          s.noise(this.bus.snare, t, { dur: 0.22, vol: 0.075, fl: 'lowpass', fq: 6500, sus: 0.85, rel: 0.012 });
          s.tone(this.bus.snare, t, { type: 'triangle', f: 210, f2: 160, dur: 0.07, vol: 0.1 });
        }
      }
    }
    // Hihat
    if (this.on('hat')) {
      const h = part.h[k];
      if (dense || h !== '.') {
        const open = h === 'o';
        s.noise(this.bus.hat, t, { dur: open ? 0.18 : 0.035, vol: open ? 0.05 : h === 'X' || k % 4 === 0 ? 0.055 : 0.035 });
      }
    }
    // Perkussion
    const pc = part.p[k];
    if (pc !== '.' && this.on('perc')) {
      if (pc === 't' || pc === 'T') {
        const f = pc === 't' ? 190 : 120;
        s.tone(this.bus.perc, t, { type: 'sine', f, f2: f * 0.45, dur: 0.22, vol: 0.22 });
      } else if (pc === 'c') {
        s.noise(this.bus.perc, t, { dur: 0.03, vol: 0.08, fl: 'bandpass', fq: 1500, Q: 1.2 });
        s.noise(this.bus.perc, t + 0.014, { dur: 0.12, vol: 0.09, fl: 'bandpass', fq: 1300, Q: 1.2 });
      } else if (pc === 'k') {
        s.tone(this.bus.perc, t, { type: 'triangle', f: 2900, dur: 0.02, vol: 0.05, a: 0.0005 });
      } else if (pc === 's') {
        s.noise(this.bus.perc, t, { dur: 0.05, vol: 0.03, a: 0.02, fl: 'highpass', fq: 6000 });
      }
    }
    // Spannung (Schleichen, Verdacht): Herzschlag und hohes Tremolo auf der Quinte
    if (this.on('tens')) {
      if (k === 0 || k === 3) s.tone(this.bus.tens, t, { type: 'sine', f: 72, f2: 44, dur: 0.18, vol: k === 0 ? 0.28 : 0.2 });
      if (k % 2 === 0) {
        const q = bar.pad[Math.min(2, bar.pad.length - 1)] + 24;
        s.tone(this.bus.tens, t, { type: 'p125', f: mtof(q), dur: sd * 0.8, vol: 0.014, a: 0.004, sus: 0.6, rel: 0.02, det });
      }
    }
    // Bass mit Filter-Zupfen
    const be = bar.bass[k];
    if (be && this.on('bass')) {
      s.tone(this.bus.bass, t, {
        type: def.bassWave, f: mtof(be.m), dur: Math.max(0.06, be.len * sd * 0.9),
        vol: def.bassVol * (k % 4 === 0 ? 1 : 0.85), a: 0.004, sus: 0.7, rel: 0.03, det,
        fl: 'lowpass', fq: def.bassCut * 3, fq2: def.bassCut, Q: 2,
      });
    }
    // Lead oder Sirene
    if (this.on('lead')) {
      if (part.siren) {
        if (k % 8 === 0) {
          const up = (this.sirenUp = !this.sirenUp);
          const lo = mtof(bar.top);
          const hi = mtof(bar.top + 5);
          const dur = sd * 8 * 0.96;
          s.tone(this.bus.lead, t, { type: 'sawtooth', f: up ? lo : hi, f2: up ? hi : lo, glide: dur * 0.6, dur, vol: def.leadVol, a: 0.02, sus: 0.8, rel: 0.06, det });
          s.tone(this.bus.lead, t, { type: 'square', f: (up ? lo : hi) / 2, f2: (up ? hi : lo) / 2, glide: dur * 0.6, dur, vol: def.leadVol * 0.5, a: 0.02, sus: 0.8, rel: 0.06, det });
        }
      } else {
        const le = bar.lead[k];
        if (le) {
          const dur = Math.max(0.06, le.len * sd * 0.92);
          s.tone(this.bus.lead, t, { type: def.lead, f: mtof(le.m), dur, vol: def.leadVol, a: 0.008, sus: 0.7, rel: 0.06, det, vib: le.len >= 6 ? 18 : 0 });
          if (lay.dense > 0.3 || this.def === DEFS.finale) {
            s.tone(this.bus.lead, t, { type: 'p125', f: mtof(le.m + 12), dur, vol: def.leadVol * 0.35, a: 0.008, sus: 0.6, rel: 0.06, det });
          }
        }
      }
    }
    // Arpeggio: kurz gegatet
    const rate = dense ? 1 : part.arpRate;
    if (k % rate === 0 && this.on('arp')) {
      const pa = part.arp;
      const idx = pa[(k / rate + (this.barNo & 1 ? 2 : 0)) % pa.length];
      const note = bar.arp[idx % bar.arp.length];
      s.tone(this.bus.arp, t, { type: def.arpWave, f: mtof(note), dur: sd * rate * 0.55, vol: def.arpVol, a: 0.002, sus: 0.6, rel: 0.015, det });
    }
  }

  /** Plant alle Schritte bis horizon */
  tick(now: number, horizon: number): void {
    if (this.done) return;
    // Zu weit zurückgefallen (gedrosselte Timer, Pause): ohne Nachholen ab jetzt weiter
    if (this.nextT < now - 0.05) this.nextT = now + 0.03;
    while (this.nextT < horizon) {
      if (this.step >= 16) {
        this.step = 0;
        this.startBar(this.nextT);
        if (this.done) return;
      }
      // Tempo (Alarm) und Overclock weich nachführen
      this.tm += (this.tmTarget - this.tm) * 0.08;
      this.tf += ((this.ocOn ? OC_TEMPO : 1) - this.tf) * 0.2;
      this.det = ((1 - this.tf) / (1 - OC_TEMPO)) * OC_DET;
      this.sd = 15 / (this.def.bpm * this.tm * this.tf);
      const sw = this.def.swing && this.step % 2 === 1 ? this.def.swing * this.sd : 0;
      this.doStep(this.step, this.nextT + sw);
      this.nextT += this.sd;
      this.step++;
    }
  }

  fadeOut(t: number, dur: number): void {
    const g = this.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.0001, t + dur);
  }

  dispose(): void {
    for (const n of this.nodes) n.disconnect();
    this.nodes.length = 0;
  }
}

const FADE = 0.8;

export class Music {
  private cur: Player | null = null;
  private track: Track = 'none';
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastTick = 0;
  private look = 0.12;
  private overclock = false;
  private readonly songs = new Map<Track, Song>();
  private readonly dying = new Set<Player>();
  private readonly st: MState = { i: 0, rank: 0, alarm: 0 };

  constructor(private readonly s: Synth, private readonly dest: AudioNode) {}

  get current(): Track { return this.track; }

  set intensity(v: number) { this.st.i = clamp01(v); }
  get intensity(): number { return this.st.i; }
  set rank(v: number) { this.st.rank = Math.max(0, Math.min(6, Math.round(v))); }
  set alarm(v: number) { this.st.alarm = Math.max(0, Math.min(2, Math.round(v))); }

  setOverclock(on: boolean): void {
    if (this.overclock === on) return;
    this.overclock = on;
    if (this.cur) this.cur.setOverclock(on, this.s.ctx.currentTime);
  }

  play(track: Track): void {
    if (track === this.track) return;
    this.track = track;
    const now = this.s.ctx.currentTime;
    const old = this.cur;
    this.cur = null;
    if (old) this.retire(old, now, FADE);
    if (track === 'none') return;
    const def = DEFS[track];
    let song = this.songs.get(track);
    if (!song) { song = compose(def); this.songs.set(track, song); }
    this.cur = new Player(this.s, def, song, this.dest, () => this.st, now + 0.05, FADE, this.overclock);
    this.ensureTimer();
    this.tick();
  }

  /** Player ausblenden und nach dem Ausklingen abbauen */
  private retire(p: Player, now: number, fade: number): void {
    if (!p.done) p.fadeOut(now, fade);
    this.dying.add(p);
    whenPast(this.s.ctx, now + fade + 3.5, () => { p.dispose(); this.dying.delete(p); });
  }

  private ensureTimer(): void {
    if (this.timer !== null) return;
    this.lastTick = performance.now();
    this.timer = setInterval(this.tick, 25);
  }

  private readonly tick = (): void => {
    const ms = performance.now();
    const gap = (ms - this.lastTick) / 1000;
    this.lastTick = ms;
    // Lookahead passt sich an gedrosselte Timer an (Hintergrund-Tab), sinkt dann langsam zurück
    if (gap > 0 && gap < 10) this.look = Math.min(1.5, Math.max(0.12, this.look * 0.97, gap * 1.4));
    const p = this.cur;
    if (p && !p.done) {
      const now = this.s.ctx.currentTime;
      p.tick(now, now + this.look);
    }
    if (p && p.done) {
      // Track zu Ende (z. B. Niederlage): Player abbauen, Track bleibt gesetzt
      this.cur = null;
      this.retire(p, this.s.ctx.currentTime, 3);
    }
    if (!this.cur && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  };

  /** Für Tests: Anzahl Player (aktiv + ausblendend) */
  players(): number { return (this.cur ? 1 : 0) + this.dying.size; }
}

/** Für Tests: komponierten Song eines Tracks ansehen */
export function composeTrack(track: Exclude<Track, 'none'>): { intro: number; loop: number; variant: boolean } {
  const s = compose(DEFS[track]);
  return { intro: s.intro.length, loop: s.a.length, variant: s.b !== null };
}
