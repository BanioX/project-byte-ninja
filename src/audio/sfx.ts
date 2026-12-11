/**
 * Soundeffekte von Byte-Ninja, alle prozedural. Jeder Effekt hat eine Mindestpause, ein Limit
 * gleichzeitiger Instanzen und (außer wichtigen Signalen und UI) einen Platz im globalen
 * Stimmen-Pool. Der Aufruf prüft die Drosselung zuerst und legt erst danach Knoten an.
 *
 * Klangbild: Byte = blaue Elektrizität (Zischen, Funken, Knistern), Echos = digitale Glitches
 * (gestotterte Rechteck-Splitter, schräge Intervalle), UI = weich und kurz.
 */
import type { Sfx, SfxOpts } from './api';
import { whenPast, type Synth } from './synth';

/** Spielt den Effekt ab Zeit t, liefert die Dauer in s */
type Play = (s: Synth, o: AudioNode, t: number, p: number, v: number) => number;

interface Def {
  /** Mindestpause in ms */
  gap: number;
  /** gleichzeitige Instanzen */
  max: number;
  /** wichtig: zählt nicht gegen den globalen Pool */
  vip?: boolean;
  /** zufällige Tonhöhen-Variation (± Anteil) */
  vr: number;
  play: Play;
}

const GLOBAL_VOICES = 20;
const VR = 0.06;
const VR_SOFT = 0.02;

/** Halbtöne in Frequenzfaktor */
const st = (n: number): number => Math.pow(2, n / 12);
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

// ---------------------------------------------------------------- Bausteine

/** Elektrisches Knistern: winzige Rausch- und Rechteck-Funken zu Zufallszeiten */
function crackle(s: Synth, o: AudioNode, t: number, n: number, span: number, v: number, p = 1): void {
  for (let i = 0; i < n; i++) {
    const ti = t + Math.random() * span;
    if (i % 2 === 0) s.noise(o, ti, { dur: 0.012, vol: 0.06 * v, fl: 'highpass', fq: 4500 * p });
    else s.tone(o, ti, { type: 'square', f: rnd(2200, 5200) * p, dur: 0.01, vol: 0.025 * v, a: 0.0005 });
  }
}

/** Bitcrush-artige Splitter: harte Rechteck-Stufen auf wenigen quantisierten Tonhöhen */
function shards(s: Synth, o: AudioNode, t: number, n: number, step: number, lo: number, hi: number, v: number, fall = 0): void {
  const r = hi / lo;
  for (let i = 0; i < n; i++) {
    const q = Math.floor(Math.random() * 6) / 5;
    const f = lo * Math.pow(r, q) * (1 - fall * (i / n));
    s.tone(o, t + i * step, { type: 'square', f, dur: step * 0.9, vol: 0.03 * v, a: 0.001, sus: 1, rel: 0.003 });
  }
}

/** Kurzer Elektro-Zap: Rechteck fällt durch einen Bandpass */
function zap(s: Synth, o: AudioNode, t: number, f: number, v: number, dur = 0.05): void {
  s.tone(o, t, { type: 'square', f, f2: f * 0.3, dur, vol: 0.05 * v, a: 0.001, fl: 'bandpass', fq: f * 1.1, Q: 1.8 });
}

/** Tiefer Schlag (Sub) */
function thump(s: Synth, o: AudioNode, t: number, f: number, v: number, dur: number): void {
  s.tone(o, t, { type: 'sine', f, f2: f * 0.33, glide: dur * 0.7, dur, vol: v, a: 0.002 });
}

/** Funk-Knacken mit kurzem Rauschstoß (Sfx 'radio' und Beginn jeder Piep-Stimme) */
export function radioBurst(s: Synth, o: AudioNode, t: number, v: number): number {
  s.tone(o, t, { type: 'square', f: 1800, f2: 600, dur: 0.018, vol: 0.05 * v, a: 0.0005 });
  s.noise(o, t + 0.006, { dur: 0.11, vol: 0.05 * v, a: 0.004, fl: 'bandpass', fq: 1900, Q: 0.9, sus: 0.6, rel: 0.02 });
  s.tone(o, t + 0.1, { type: 'square', f: 1200, dur: 0.012, vol: 0.03 * v, a: 0.0005 });
  return 0.13;
}

// ---------------------------------------------------------------- Effekte

const DEFS: Record<Sfx, Def> = {
  // ---------- Kampf: Byte ----------
  slash1: {
    gap: 40, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.13, vol: 0.13 * v, a: 0.012, fl: 'bandpass', fq: 900 * p, fq2: 5200 * p, Q: 1.3 });
      s.tone(o, t + 0.02, { type: 'sawtooth', f: 2600 * p, f2: 900 * p, dur: 0.06, vol: 0.03 * v, fl: 'highpass', fq: 1500 });
      crackle(s, o, t + 0.03, 3, 0.08, v, p);
      return 0.14;
    },
  },
  slash2: {
    gap: 40, max: 3, vr: VR,
    play(s, o, t, p, v) {
      // Rückhand: Sweep von hell nach dunkel
      s.noise(o, t, { dur: 0.14, vol: 0.13 * v, a: 0.01, fl: 'bandpass', fq: 5000 * p, fq2: 1100 * p, Q: 1.3 });
      s.tone(o, t + 0.015, { type: 'sawtooth', f: 1900 * p, f2: 3000 * p, dur: 0.05, vol: 0.026 * v, fl: 'highpass', fq: 1500 });
      crackle(s, o, t + 0.02, 3, 0.09, v, p * 1.1);
      return 0.15;
    },
  },
  slashHeavy: {
    gap: 80, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.26, vol: 0.17 * v, a: 0.04, fl: 'bandpass', fq: 400 * p, fq2: 3600 * p, Q: 1.1 });
      s.tone(o, t + 0.03, { type: 'sawtooth', f: 200 * p, f2: 60 * p, dur: 0.22, vol: 0.09 * v, fl: 'lowpass', fq: 1400, fq2: 300 });
      zap(s, o, t + 0.05, 3200 * p, v);
      crackle(s, o, t + 0.05, 5, 0.18, v, p);
      return 0.28;
    },
  },
  whoosh: {
    gap: 50, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.2, vol: 0.08 * v, a: 0.07, fl: 'bandpass', fq: 500 * p, fq2: 2200 * p, Q: 1.5 });
      return 0.21;
    },
  },
  hit: {
    gap: 30, max: 4, vr: VR,
    play(s, o, t, p, v) {
      thump(s, o, t, 190 * p, 0.17 * v, 0.07);
      s.noise(o, t, { dur: 0.03, vol: 0.08 * v, fl: 'highpass', fq: 2800 });
      zap(s, o, t + 0.005, 3400 * p, v, 0.04);
      return 0.08;
    },
  },
  hitHeavy: {
    gap: 50, max: 3, vr: VR,
    play(s, o, t, p, v) {
      thump(s, o, t, 130 * p, 0.26 * v, 0.18);
      s.noise(o, t, { dur: 0.12, vol: 0.12 * v, fl: 'lowpass', fq: 3200, fq2: 300 });
      zap(s, o, t, 2000 * p, v * 1.3, 0.07);
      crackle(s, o, t + 0.01, 3, 0.07, v, p);
      return 0.19;
    },
  },
  crit: {
    gap: 45, max: 3, vr: VR,
    play(s, o, t, p, v) {
      thump(s, o, t, 110 * p, 0.24 * v, 0.2);
      zap(s, o, t, 4200 * p, v * 1.2, 0.04);
      zap(s, o, t + 0.04, 5200 * p, v * 1.2, 0.05);
      s.tone(o, t + 0.04, { type: 'triangle', f: 3520 * p, dur: 0.18, vol: 0.04 * v });
      s.noise(o, t, { dur: 0.08, vol: 0.09 * v, fl: 'highpass', fq: 3500 });
      return 0.22;
    },
  },
  block: {
    gap: 50, max: 2, vr: VR,
    play(s, o, t, p, v) {
      // metallisches Klirren: zwei unharmonische Teiltöne
      s.tone(o, t, { type: 'square', f: 1250 * p, dur: 0.1, vol: 0.04 * v, fl: 'bandpass', fq: 2500, Q: 3 });
      s.tone(o, t, { type: 'square', f: 1870 * p, dur: 0.08, vol: 0.035 * v, fl: 'bandpass', fq: 3800, Q: 3 });
      s.tone(o, t, { type: 'sine', f: 2650 * p, dur: 0.22, vol: 0.035 * v });
      s.noise(o, t, { dur: 0.03, vol: 0.08 * v, fl: 'highpass', fq: 3000 });
      return 0.23;
    },
  },
  shieldBreak: {
    gap: 120, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.32, vol: 0.1 * v, fl: 'highpass', fq: 4000 });
      shards(s, o, t, 7, 0.022, 700 * p, 3600 * p, v, 0.5);
      thump(s, o, t, 95 * p, 0.2 * v, 0.25);
      s.tone(o, t + 0.02, { type: 'sine', f: 3100 * p, f2: 1500 * p, dur: 0.3, vol: 0.03 * v });
      return 0.33;
    },
  },
  kill: {
    gap: 35, max: 4, vr: VR,
    play(s, o, t, p, v) {
      // digitales Glas: Daten zerbrechen
      shards(s, o, t, 5, 0.018, 900 * p, 3400 * p, v);
      s.noise(o, t, { dur: 0.15, vol: 0.06 * v, fl: 'highpass', fq: 6000 });
      thump(s, o, t, 150 * p, 0.1 * v, 0.08);
      return 0.16;
    },
  },
  shatter: {
    gap: 60, max: 3, vr: VR,
    play(s, o, t, p, v) {
      shards(s, o, t, 8, 0.02, 600 * p, 4200 * p, v * 1.1, 0.3);
      for (let i = 0; i < 3; i++) {
        s.tone(o, t + 0.02 + i * 0.035, { type: 'sine', f: rnd(2600, 6200) * p, dur: 0.16, vol: 0.03 * v });
      }
      s.noise(o, t, { dur: 0.28, vol: 0.08 * v, fl: 'highpass', fq: 5000 });
      thump(s, o, t, 120 * p, 0.12 * v, 0.12);
      return 0.3;
    },
  },
  cut: {
    gap: 40, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.07, vol: 0.1 * v, fl: 'bandpass', fq: 7000 * p, fq2: 3000 * p, Q: 2 });
      s.tone(o, t, { type: 'sine', f: 4400 * p, f2: 2700 * p, dur: 0.06, vol: 0.035 * v });
      return 0.08;
    },
  },
  finisher: {
    gap: 200, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Anlauf, dann Hieb mit Einschlag
      s.noise(o, t, { dur: 0.16, vol: 0.09 * v, a: 0.14, fl: 'bandpass', fq: 600 * p, fq2: 3000 * p, Q: 2 });
      s.noise(o, t + 0.16, { dur: 0.2, vol: 0.18 * v, a: 0.01, fl: 'bandpass', fq: 5000 * p, fq2: 800 * p, Q: 1.1 });
      thump(s, o, t + 0.17, 120 * p, 0.32 * v, 0.4);
      zap(s, o, t + 0.17, 3000 * p, v * 1.5, 0.08);
      s.tone(o, t + 0.17, { type: 'sawtooth', f: 160 * p, f2: 45 * p, dur: 0.35, vol: 0.07 * v, fl: 'lowpass', fq: 1500, fq2: 200 });
      crackle(s, o, t + 0.17, 6, 0.3, v, p);
      return 0.58;
    },
  },
  takedown: {
    gap: 150, max: 1, vr: VR,
    play(s, o, t, p, v) {
      // leise Schleich-Ausschaltung: gedämpft, kurz
      s.noise(o, t, { dur: 0.09, vol: 0.07 * v, a: 0.02, fl: 'bandpass', fq: 1400 * p, fq2: 600 * p, Q: 1.2 });
      thump(s, o, t + 0.05, 140 * p, 0.12 * v, 0.12);
      s.tone(o, t + 0.05, { type: 'square', f: 1800 * p, f2: 500 * p, dur: 0.04, vol: 0.015 * v, fl: 'lowpass', fq: 2500 });
      return 0.18;
    },
  },
  launch: {
    gap: 80, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sine', f: 120 * p, f2: 460 * p, dur: 0.16, vol: 0.14 * v });
      s.noise(o, t, { dur: 0.18, vol: 0.08 * v, a: 0.03, fl: 'bandpass', fq: 600 * p, fq2: 3200 * p, Q: 1.3 });
      return 0.19;
    },
  },
  land: {
    gap: 80, max: 2, vr: VR,
    play(s, o, t, p, v) {
      thump(s, o, t, 110 * p, 0.18 * v, 0.13);
      s.noise(o, t, { dur: 0.09, vol: 0.07 * v, fl: 'lowpass', fq: 900 });
      return 0.14;
    },
  },
  slam: {
    gap: 150, max: 2, vr: VR,
    play(s, o, t, p, v) {
      thump(s, o, t, 95 * p, 0.34 * v, 0.45);
      s.noise(o, t, { dur: 0.5, vol: 0.18 * v, fl: 'lowpass', fq: 3200 * p, fq2: 90, rate: 0.7 });
      s.tone(o, t, { type: 'square', f: 70 * p, f2: 35 * p, dur: 0.3, vol: 0.06 * v, fl: 'lowpass', fq: 400 });
      crackle(s, o, t, 5, 0.25, v, p);
      return 0.52;
    },
  },
  dash: {
    gap: 60, max: 2, vr: VR,
    play(s, o, t, p, v) {
      // kurzer Elektro-Zip
      s.tone(o, t, { type: 'sawtooth', f: 500 * p, f2: 2900 * p, dur: 0.1, vol: 0.06 * v, a: 0.004, fl: 'bandpass', fq: 1200, fq2: 5500, Q: 3 });
      s.noise(o, t, { dur: 0.08, vol: 0.06 * v, a: 0.02, fl: 'highpass', fq: 3000 });
      crackle(s, o, t + 0.02, 2, 0.06, v, p);
      return 0.11;
    },
  },
  perfect: {
    gap: 300, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Zeitlupen-"Whoomp" nach unten plus Glitzern
      s.tone(o, t, { type: 'sine', f: 620 * p, f2: 65 * p, glide: 0.45, dur: 0.55, vol: 0.2 * v, a: 0.01 });
      s.noise(o, t, { dur: 0.5, vol: 0.11 * v, a: 0.01, fl: 'lowpass', fq: 3500, fq2: 180 });
      const sp = [0, 7, 12, 19];
      for (let i = 0; i < sp.length; i++) {
        s.tone(o, t + 0.05 + i * 0.05, { type: 'sine', f: 1760 * p * st(sp[i]), dur: 0.65, vol: 0.025 * v, a: 0.004 });
      }
      return 0.8;
    },
  },
  afterimageBoom: {
    gap: 120, max: 2, vr: VR,
    play(s, o, t, p, v) {
      thump(s, o, t, 150 * p, 0.24 * v, 0.3);
      s.noise(o, t, { dur: 0.3, vol: 0.12 * v, fl: 'bandpass', fq: 2600 * p, fq2: 400 * p, Q: 0.9 });
      shards(s, o, t, 4, 0.025, 1200 * p, 4800 * p, v);
      s.tone(o, t, { type: 'triangle', f: 1320 * p, f2: 660 * p, dur: 0.3, vol: 0.035 * v });
      return 0.32;
    },
  },
  counter: {
    gap: 100, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'square', f: 1400 * p, dur: 0.07, vol: 0.04 * v, fl: 'bandpass', fq: 2800, Q: 3 });
      s.tone(o, t, { type: 'sine', f: 2800 * p, dur: 0.15, vol: 0.03 * v });
      s.tone(o, t + 0.05, { type: 'sawtooth', f: 800 * p, f2: 3600 * p, dur: 0.09, vol: 0.06 * v, fl: 'bandpass', fq: 1500, fq2: 6000, Q: 2.5 });
      crackle(s, o, t + 0.06, 3, 0.08, v, p);
      return 0.17;
    },
  },
  swap: {
    gap: 80, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 880 * p, dur: 0.05, vol: 0.06 * v });
      s.tone(o, t + 0.05, { type: 'triangle', f: 1320 * p, dur: 0.07, vol: 0.06 * v });
      s.noise(o, t, { dur: 0.04, vol: 0.04 * v, fl: 'highpass', fq: 5000 });
      return 0.13;
    },
  },
  rankUp: {
    gap: 250, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const b = 659 * p;
      const arp = [0, 3, 7, 12];
      for (let i = 0; i < arp.length; i++) {
        s.tone(o, t + i * 0.055, { type: 'p25', f: b * st(arp[i]), dur: 0.1, vol: 0.045 * v, sus: 0.8, rel: 0.03 });
      }
      s.tone(o, t + 0.22, { type: 'sawtooth', f: b * 2, dur: 0.35, vol: 0.03 * v, fl: 'lowpass', fq: 5000, fq2: 1500 });
      crackle(s, o, t + 0.2, 3, 0.15, v * 0.7, p);
      return 0.58;
    },
  },
  ultReady: {
    gap: 800, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const b = 440 * p;
      const ch = [0, 7, 12, 15];
      for (let i = 0; i < ch.length; i++) {
        s.tone(o, t + i * 0.04, { type: 'sine', f: b * st(ch[i]), dur: 0.9, vol: 0.035 * v, a: 0.08 });
      }
      s.tone(o, t, { type: 'sawtooth', f: b, dur: 0.8, vol: 0.04 * v, a: 0.2, fl: 'bandpass', fq: 500, fq2: 5000, Q: 5 });
      crackle(s, o, t + 0.1, 4, 0.5, v * 0.8, p);
      return 0.95;
    },
  },
  ult: {
    gap: 1000, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // großes Aufladen …
      s.tone(o, t, { type: 'sawtooth', f: 110 * p, f2: 880 * p, dur: 0.62, vol: 0.09 * v, a: 0.55, fl: 'bandpass', fq: 300, fq2: 4500, Q: 4 });
      s.tone(o, t, { type: 'sawtooth', f: 111.5 * p, f2: 892 * p, dur: 0.62, vol: 0.06 * v, a: 0.55, fl: 'lowpass', fq: 600, fq2: 3000 });
      s.noise(o, t, { dur: 0.62, vol: 0.08 * v, a: 0.58, fl: 'highpass', fq: 1500, fq2: 6000 });
      crackle(s, o, t + 0.2, 6, 0.4, v, p);
      // … und Entladung
      const b = t + 0.62;
      thump(s, o, b, 85 * p, 0.38 * v, 1.0);
      s.noise(o, b, { dur: 1.1, vol: 0.24 * v, fl: 'lowpass', fq: 5000, fq2: 70, rate: 0.7 });
      zap(s, o, b, 2400 * p, v * 2, 0.2);
      s.tone(o, b, { type: 'square', f: 55 * p, f2: 30 * p, dur: 0.5, vol: 0.07 * v, fl: 'lowpass', fq: 400 });
      crackle(s, o, b, 8, 0.6, v, p);
      return 1.75;
    },
  },
  charge: {
    gap: 200, max: 1, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sawtooth', f: 180 * p, f2: 900 * p, dur: 0.5, vol: 0.06 * v, a: 0.4, fl: 'bandpass', fq: 400, fq2: 3500, Q: 3 });
      s.tone(o, t, { type: 'sine', f: 360 * p, f2: 1800 * p, dur: 0.5, vol: 0.03 * v, a: 0.4 });
      crackle(s, o, t + 0.15, 4, 0.33, v * 0.8, p);
      return 0.52;
    },
  },
  // ---------- Fähigkeiten ----------
  skillShock: {
    gap: 120, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'square', f: 3200 * p, f2: 180 * p, dur: 0.18, vol: 0.06 * v, fl: 'bandpass', fq: 2600, Q: 1.5 });
      s.noise(o, t, { dur: 0.22, vol: 0.12 * v, fl: 'bandpass', fq: 3600 * p, Q: 1 });
      thump(s, o, t, 160 * p, 0.14 * v, 0.12);
      crackle(s, o, t, 6, 0.2, v, p);
      return 0.24;
    },
  },
  skillWind: {
    gap: 200, max: 1, vr: VR,
    play(s, o, t, p, v) {
      // Tornado: zwei gegenläufige Rausch-Wirbel und ein Pfeifen
      s.noise(o, t, { dur: 0.7, vol: 0.12 * v, a: 0.18, fl: 'bandpass', fq: 350 * p, fq2: 2600 * p, Q: 4 });
      s.noise(o, t + 0.2, { dur: 0.6, vol: 0.1 * v, a: 0.15, fl: 'bandpass', fq: 2600 * p, fq2: 500 * p, Q: 4 });
      s.tone(o, t + 0.1, { type: 'sine', f: 900 * p, f2: 1500 * p, dur: 0.6, vol: 0.02 * v, a: 0.2, vib: 60 });
      return 0.82;
    },
  },
  skillThunder: {
    gap: 250, max: 2, vr: VR,
    play(s, o, t, p, v) {
      // Knall, dann Grollen
      s.noise(o, t, { dur: 0.06, vol: 0.22 * v, fl: 'highpass', fq: 1800 });
      zap(s, o, t, 2800 * p, v * 2, 0.12);
      crackle(s, o, t, 6, 0.1, v * 1.4, p);
      s.noise(o, t + 0.04, { dur: 1.2, vol: 0.24 * v, a: 0.03, fl: 'lowpass', fq: 900, fq2: 60, rate: 0.5 });
      thump(s, o, t, 70 * p, 0.3 * v, 0.8);
      return 1.25;
    },
  },
  skillPlasma: {
    gap: 150, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sawtooth', f: 230 * p, f2: 55 * p, dur: 0.38, vol: 0.09 * v, fl: 'lowpass', fq: 3200, fq2: 300 });
      s.tone(o, t, { type: 'square', f: 236 * p, f2: 57 * p, dur: 0.38, vol: 0.05 * v, fl: 'lowpass', fq: 2000, fq2: 250 });
      s.noise(o, t, { dur: 0.32, vol: 0.09 * v, fl: 'bandpass', fq: 1300 * p, fq2: 400, Q: 1 });
      thump(s, o, t, 140 * p, 0.18 * v, 0.2);
      return 0.4;
    },
  },
  skillStorm: {
    gap: 400, max: 1, vip: true, vr: VR,
    play(s, o, t, p, v) {
      const hits = [0, 0.16, 0.34];
      for (let i = 0; i < hits.length; i++) {
        const ti = t + hits[i];
        zap(s, o, ti, rnd(2200, 3200) * p, v * 1.6, 0.09);
        s.noise(o, ti, { dur: 0.05, vol: 0.14 * v, fl: 'highpass', fq: 2200 });
        crackle(s, o, ti, 3, 0.08, v, p);
      }
      s.noise(o, t + 0.05, { dur: 1.2, vol: 0.2 * v, a: 0.1, fl: 'lowpass', fq: 1100, fq2: 70, rate: 0.5 });
      thump(s, o, t, 65 * p, 0.28 * v, 0.9);
      return 1.25;
    },
  },
  skillTime: {
    gap: 300, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Uhrticken, das sich verlangsamt, darunter Zeitwirbel
      const ticks = [0, 0.11, 0.25, 0.43];
      for (let i = 0; i < ticks.length; i++) {
        s.tone(o, t + ticks[i], { type: 'triangle', f: 2400 * p * st(-i * 2), dur: 0.03, vol: 0.06 * v, a: 0.0008 });
      }
      s.tone(o, t, { type: 'sine', f: 1300 * p, f2: 260 * p, dur: 0.7, vol: 0.09 * v, a: 0.03 });
      s.tone(o, t + 0.05, { type: 'sine', f: 3136 * p, dur: 0.7, vol: 0.02 * v, a: 0.1, vib: 50 });
      s.noise(o, t, { dur: 0.6, vol: 0.05 * v, a: 0.05, fl: 'bandpass', fq: 3000, fq2: 400, Q: 3 });
      return 0.76;
    },
  },
  skillReboot: {
    gap: 400, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // digitaler Reset: Glitch-Gewitter, kurze Stille, Hochfahren mit Startton
      shards(s, o, t, 10, 0.016, 200 * p, 4000 * p, v * 1.2);
      s.noise(o, t, { dur: 0.16, vol: 0.06 * v, fl: 'bandpass', fq: 2500, Q: 0.7, sus: 1, rel: 0.003 });
      s.tone(o, t + 0.24, { type: 'sine', f: 180 * p, f2: 1600 * p, dur: 0.32, vol: 0.08 * v, a: 0.02 });
      s.tone(o, t + 0.56, { type: 'triangle', f: 1047 * p, dur: 0.25, vol: 0.05 * v });
      s.tone(o, t + 0.56, { type: 'triangle', f: 1568 * p, dur: 0.35, vol: 0.04 * v });
      return 0.92;
    },
  },
  chain: {
    gap: 70, max: 2, vr: VR,
    play(s, o, t, p, v) {
      for (let i = 0; i < 3; i++) {
        zap(s, o, t + i * 0.045, 2200 * p * st(i * 3), v, 0.04);
      }
      crackle(s, o, t, 4, 0.14, v, p);
      return 0.16;
    },
  },
  zap: {
    gap: 35, max: 3, vr: VR,
    play(s, o, t, p, v) {
      zap(s, o, t, 2900 * p, v, 0.05);
      s.noise(o, t, { dur: 0.03, vol: 0.05 * v, fl: 'bandpass', fq: 4200 * p, Q: 2 });
      return 0.06;
    },
  },
  explode: {
    gap: 60, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.5, vol: 0.15 * v, a: 0.003, fl: 'lowpass', fq: 4200 * p, fq2: 140, rate: 0.8 });
      thump(s, o, t, 110 * p, 0.2 * v, 0.32);
      crackle(s, o, t, 2, 0.1, v, p);
      return 0.52;
    },
  },
  explodeBig: {
    gap: 150, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 1.1, vol: 0.26 * v, a: 0.004, fl: 'lowpass', fq: 5000 * p, fq2: 60, rate: 0.6 });
      thump(s, o, t, 90 * p, 0.36 * v, 0.9);
      s.tone(o, t, { type: 'square', f: 62 * p, f2: 28 * p, dur: 0.45, vol: 0.07 * v, fl: 'lowpass', fq: 350 });
      s.noise(o, t + 0.1, { dur: 0.6, vol: 0.06 * v, fl: 'highpass', fq: 3000, fq2: 800 });
      crackle(s, o, t, 5, 0.4, v, p);
      return 1.12;
    },
  },
  emp: {
    gap: 300, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Stromausfall: alles fällt nach unten
      s.tone(o, t, { type: 'sine', f: 1700 * p, f2: 55 * p, dur: 0.75, vol: 0.13 * v });
      s.tone(o, t, { type: 'square', f: 820 * p, f2: 40 * p, dur: 0.6, vol: 0.04 * v, fl: 'lowpass', fq: 2000, fq2: 200 });
      s.noise(o, t, { dur: 0.6, vol: 0.1 * v, fl: 'bandpass', fq: 1600, fq2: 200, Q: 1.2 });
      s.tone(o, t, { type: 'sine', f: 8000 * p, f2: 1800 * p, dur: 0.5, vol: 0.012 * v });
      crackle(s, o, t, 4, 0.3, v, p);
      return 0.77;
    },
  },
  // ---------- Gegner (Echos: leicht glitchig) ----------
  enemyShot: {
    gap: 50, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'square', f: 1150 * p, f2: 480 * p, dur: 0.07, vol: 0.03 * v, fl: 'lowpass', fq: 3200 });
      s.tone(o, t + 0.02, { type: 'p125', f: 1730 * p, dur: 0.015, vol: 0.02 * v, a: 0.001 });
      return 0.08;
    },
  },
  laserCharge: {
    gap: 150, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sawtooth', f: 150 * p, f2: 1400 * p, dur: 0.62, vol: 0.05 * v, a: 0.5, fl: 'bandpass', fq: 300, fq2: 4000, Q: 6 });
      s.tone(o, t, { type: 'p125', f: 2200 * p, f2: 3300 * p, dur: 0.6, vol: 0.012 * v, a: 0.45 });
      return 0.64;
    },
  },
  laser: {
    gap: 120, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'square', f: 1850 * p, f2: 1700 * p, dur: 0.38, vol: 0.035 * v, a: 0.005, fl: 'lowpass', fq: 3800 });
      s.tone(o, t, { type: 'sawtooth', f: 925 * p, f2: 880 * p, dur: 0.38, vol: 0.035 * v, a: 0.005, det: 9 });
      s.noise(o, t, { dur: 0.36, vol: 0.05 * v, a: 0.01, fl: 'highpass', fq: 5000 });
      return 0.4;
    },
  },
  telegraph: {
    gap: 100, max: 3, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 210 * p, f2: 620 * p, dur: 0.4, vol: 0.04 * v, a: 0.34 });
      s.tone(o, t + 0.36, { type: 'p25', f: 1244 * p, dur: 0.06, vol: 0.03 * v });
      return 0.43;
    },
  },
  copyStart: {
    gap: 200, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // steigendes digitales Stottern
      for (let i = 0; i < 8; i++) {
        const glitch = Math.random() < 0.25 ? st(6) : 1;
        s.tone(o, t + i * 0.042, { type: 'p25', f: 392 * p * st(i * 2) * glitch, dur: 0.03, vol: 0.035 * v, a: 0.001, sus: 1, rel: 0.004 });
      }
      s.noise(o, t, { dur: 0.36, vol: 0.04 * v, a: 0.3, fl: 'bandpass', fq: 800, fq2: 5000, Q: 3 });
      return 0.38;
    },
  },
  copyDone: {
    gap: 120, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Duplikat: zweimal derselbe Blip, der zweite minimal verstimmt
      s.tone(o, t, { type: 'p25', f: 1318 * p, dur: 0.055, vol: 0.05 * v, sus: 0.8, rel: 0.01 });
      s.tone(o, t + 0.09, { type: 'p25', f: 1318 * p, dur: 0.055, vol: 0.05 * v, sus: 0.8, rel: 0.01, det: 14 });
      s.tone(o, t + 0.09, { type: 'sine', f: 1864 * p, dur: 0.12, vol: 0.02 * v });
      return 0.21;
    },
  },
  copyStop: {
    gap: 120, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      for (let i = 0; i < 3; i++) {
        s.tone(o, t + i * 0.04, { type: 'p25', f: 1046 * p * st(-i * 4), dur: 0.03, vol: 0.035 * v, sus: 1, rel: 0.004 });
      }
      s.noise(o, t + 0.12, { dur: 0.06, vol: 0.06 * v, fl: 'bandpass', fq: 2000, Q: 1, sus: 1, rel: 0.003 });
      return 0.19;
    },
  },
  spawn: {
    gap: 80, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sawtooth', f: 2800 * p, f2: 260 * p, dur: 0.3, vol: 0.04 * v, fl: 'bandpass', fq: 3000, fq2: 400, Q: 5 });
      shards(s, o, t + 0.05, 3, 0.025, 500 * p, 2000 * p, v * 0.8);
      thump(s, o, t + 0.2, 90 * p, 0.1 * v, 0.12);
      return 0.33;
    },
  },
  // ---------- Byte nimmt Schaden / Beute ----------
  hurt: {
    gap: 120, max: 1, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sawtooth', f: 300 * p, f2: 110 * p, dur: 0.15, vol: 0.1 * v, fl: 'lowpass', fq: 1600 });
      s.noise(o, t, { dur: 0.08, vol: 0.08 * v, fl: 'bandpass', fq: 1000, Q: 1 });
      shards(s, o, t + 0.04, 2, 0.02, 300 * p, 1400 * p, v * 0.8);
      return 0.16;
    },
  },
  death: {
    gap: 1000, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // System-Absturz: fallende Moll-Linie mit Glitches, dann Abschalten
      const line = [0, -2, -3, -7, -8, -12];
      const b = 587 * p;
      for (let i = 0; i < line.length; i++) {
        const ti = t + i * 0.17;
        s.tone(o, ti, { type: 'triangle', f: b * st(line[i]), dur: 0.26, vol: 0.09 * v, a: 0.005 });
        s.tone(o, ti + 0.1, { type: 'square', f: rnd(300, 2400), dur: 0.02, vol: 0.022 * v, a: 0.001 });
      }
      s.tone(o, t + 1.05, { type: 'sine', f: 420 * p, f2: 38 * p, dur: 1.2, vol: 0.13 * v });
      s.noise(o, t + 1.05, { dur: 0.8, vol: 0.05 * v, fl: 'lowpass', fq: 3000, fq2: 100 });
      return 2.3;
    },
  },
  heal: {
    gap: 150, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sine', f: 440 * p, f2: 880 * p, dur: 0.42, vol: 0.07 * v, a: 0.05 });
      s.tone(o, t + 0.06, { type: 'triangle', f: 660 * p, f2: 1320 * p, dur: 0.38, vol: 0.03 * v, a: 0.05 });
      s.tone(o, t + 0.2, { type: 'sine', f: 2637 * p, dur: 0.3, vol: 0.015 * v });
      return 0.45;
    },
  },
  pickup: {
    gap: 50, max: 3, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 660 * p, f2: 1320 * p, dur: 0.08, vol: 0.06 * v });
      s.tone(o, t + 0.05, { type: 'sine', f: 1980 * p, dur: 0.08, vol: 0.035 * v });
      return 0.13;
    },
  },
  frag: {
    gap: 25, max: 4, vr: VR,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'p125', f: 1760 * p, dur: 0.035, vol: 0.03 * v });
      s.tone(o, t + 0.03, { type: 'sine', f: 2637 * p, dur: 0.06, vol: 0.025 * v });
      return 0.09;
    },
  },
  key: {
    gap: 150, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.02, vol: 0.05 * v, fl: 'highpass', fq: 4000 });
      s.tone(o, t + 0.01, { type: 'p25', f: 1046 * p, dur: 0.07, vol: 0.045 * v, sus: 0.8, rel: 0.02 });
      s.tone(o, t + 0.09, { type: 'p25', f: 1568 * p, dur: 0.2, vol: 0.045 * v });
      return 0.3;
    },
  },
  // ---------- Gadgets, Schleichen ----------
  gadget: {
    gap: 100, max: 2, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.02, vol: 0.06 * v, fl: 'highpass', fq: 3500 });
      s.tone(o, t + 0.02, { type: 'triangle', f: 500 * p, f2: 950 * p, dur: 0.11, vol: 0.05 * v });
      return 0.14;
    },
  },
  grapple: {
    gap: 150, max: 1, vr: VR,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.2, vol: 0.08 * v, a: 0.02, fl: 'bandpass', fq: 1500 * p, fq2: 3400 * p, Q: 1.5 });
      s.tone(o, t, { type: 'square', f: 300 * p, f2: 1300 * p, dur: 0.17, vol: 0.025 * v, fl: 'lowpass', fq: 2500 });
      s.tone(o, t + 0.2, { type: 'square', f: 2400 * p, dur: 0.015, vol: 0.04 * v, a: 0.0008 });
      thump(s, o, t + 0.2, 200 * p, 0.06 * v, 0.06);
      return 0.27;
    },
  },
  mine: {
    gap: 150, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.02, vol: 0.05 * v, fl: 'highpass', fq: 3000 });
      s.tone(o, t + 0.06, { type: 'sine', f: 1800 * p, dur: 0.04, vol: 0.04 * v, sus: 0.9, rel: 0.01 });
      s.tone(o, t + 0.16, { type: 'sine', f: 1800 * p, dur: 0.04, vol: 0.04 * v, sus: 0.9, rel: 0.01 });
      return 0.21;
    },
  },
  decoy: {
    gap: 200, max: 1, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Hologramm baut sich auf
      s.tone(o, t, { type: 'sawtooth', f: 400 * p, f2: 820 * p, dur: 0.4, vol: 0.04 * v, a: 0.05, fl: 'bandpass', fq: 600, fq2: 3500, Q: 8 });
      s.tone(o, t + 0.1, { type: 'sine', f: 1661 * p, dur: 0.35, vol: 0.02 * v, vib: 40 });
      s.tone(o, t + 0.15, { type: 'sine', f: 2217 * p, dur: 0.3, vol: 0.015 * v });
      return 0.42;
    },
  },
  scan: {
    gap: 300, max: 1, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 600 * p, f2: 2400 * p, dur: 0.25, vol: 0.03 * v, a: 0.02 });
      s.tone(o, t + 0.22, { type: 'sine', f: 1480 * p, dur: 0.6, vol: 0.06 * v, a: 0.003 });
      s.tone(o, t + 0.22, { type: 'sine', f: 2960 * p, dur: 0.25, vol: 0.015 * v });
      return 0.83;
    },
  },
  hack: {
    gap: 90, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const pen = [0, 3, 5, 7, 10, 12];
      for (let i = 0; i < 5; i++) {
        s.tone(o, t + i * 0.045, { type: 'p125', f: 880 * p * st(pen[Math.floor(Math.random() * pen.length)]), dur: 0.03, vol: 0.03 * v, sus: 0.8, rel: 0.005 });
      }
      return 0.23;
    },
  },
  hackDone: {
    gap: 300, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const ch = [0, 4, 7, 12];
      for (let i = 0; i < ch.length; i++) {
        s.tone(o, t + i * 0.05, { type: 'p25', f: 784 * p * st(ch[i]), dur: 0.09, vol: 0.04 * v, sus: 0.8, rel: 0.02 });
      }
      s.tone(o, t + 0.2, { type: 'sine', f: 2093 * p, dur: 0.45, vol: 0.035 * v });
      return 0.66;
    },
  },
  door: {
    gap: 300, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // Servotür gleitet
      s.noise(o, t, { dur: 0.38, vol: 0.07 * v, a: 0.05, fl: 'lowpass', fq: 1400 * p, fq2: 400 });
      s.tone(o, t, { type: 'sawtooth', f: 95 * p, f2: 70 * p, dur: 0.38, vol: 0.04 * v, a: 0.04, fl: 'lowpass', fq: 500 });
      s.noise(o, t + 0.38, { dur: 0.03, vol: 0.06 * v, fl: 'bandpass', fq: 1800, Q: 1 });
      return 0.42;
    },
  },
  alarm: {
    gap: 900, max: 1, vip: true, vr: 0,
    play(s, o, t, p, v) {
      // klassische Zwei-Ton-Sirene, ~1 s
      for (let i = 0; i < 4; i++) {
        const f = (i % 2 ? 660 : 880) * p;
        s.tone(o, t + i * 0.25, { type: 'square', f, dur: 0.24, vol: 0.05 * v, a: 0.005, sus: 0.9, rel: 0.02, fl: 'lowpass', fq: 2600 });
        s.tone(o, t + i * 0.25, { type: 'sawtooth', f: f * 1.005, dur: 0.24, vol: 0.025 * v, a: 0.005, sus: 0.9, rel: 0.02, fl: 'lowpass', fq: 1800 });
      }
      return 1.02;
    },
  },
  detect: {
    gap: 300, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // "!" über dem Kopf
      s.tone(o, t, { type: 'square', f: 1200 * p, f2: 1800 * p, dur: 0.06, vol: 0.04 * v, fl: 'lowpass', fq: 4000 });
      s.tone(o, t + 0.06, { type: 'triangle', f: 2400 * p, dur: 0.16, vol: 0.05 * v });
      return 0.23;
    },
  },
  alert: {
    gap: 500, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // dissonanter Stich: Entdeckt!
      s.tone(o, t, { type: 'sawtooth', f: 440 * p, dur: 0.32, vol: 0.06 * v, fl: 'lowpass', fq: 3000, fq2: 800 });
      s.tone(o, t, { type: 'sawtooth', f: 466 * p, dur: 0.32, vol: 0.06 * v, fl: 'lowpass', fq: 3000, fq2: 800 });
      s.tone(o, t, { type: 'square', f: 622 * p, dur: 0.2, vol: 0.03 * v, fl: 'lowpass', fq: 2000 });
      thump(s, o, t, 90 * p, 0.2 * v, 0.25);
      return 0.34;
    },
  },
  lightOff: {
    gap: 200, max: 2, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 0.012, vol: 0.08 * v, fl: 'highpass', fq: 2500 });
      s.tone(o, t, { type: 'sine', f: 620 * p, f2: 70 * p, dur: 0.28, vol: 0.05 * v });
      s.tone(o, t, { type: 'square', f: 100 * p, dur: 0.12, vol: 0.025 * v, fl: 'lowpass', fq: 600 });
      return 0.3;
    },
  },
  objective: {
    gap: 400, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'p25', f: 784 * p, dur: 0.1, vol: 0.04 * v, sus: 0.8, rel: 0.03 });
      s.tone(o, t + 0.11, { type: 'p25', f: 1175 * p, dur: 0.3, vol: 0.04 * v });
      s.tone(o, t + 0.11, { type: 'sine', f: 2349 * p, dur: 0.4, vol: 0.018 * v });
      return 0.52;
    },
  },
  // ---------- Bosse, Belohnungen ----------
  boss: {
    gap: 800, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      for (let i = 0; i < 2; i++) {
        const ti = t + i * 0.6;
        s.tone(o, ti, { type: 'sawtooth', f: 73 * p, f2: 55 * p, dur: 0.55, vol: 0.12 * v, a: 0.01, fl: 'lowpass', fq: 900, fq2: 200 });
        s.tone(o, ti, { type: 'sawtooth', f: 77.8 * p, f2: 58 * p, dur: 0.55, vol: 0.08 * v, a: 0.01, fl: 'lowpass', fq: 700, fq2: 200 });
        s.tone(o, ti, { type: 'square', f: 1100 * p * st(i), dur: 0.4, vol: 0.015 * v, fl: 'bandpass', fq: 2200, Q: 6 });
      }
      s.tone(o, t, { type: 'sine', f: 41 * p, dur: 1.8, vol: 0.18 * v, a: 0.4 });
      shards(s, o, t + 1.2, 5, 0.03, 200 * p, 900 * p, v);
      return 1.85;
    },
  },
  bossPhase: {
    gap: 800, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      shards(s, o, t, 8, 0.02, 300 * p, 2400 * p, v * 1.2);
      s.tone(o, t + 0.15, { type: 'sawtooth', f: 80 * p, f2: 320 * p, dur: 0.5, vol: 0.08 * v, a: 0.4, fl: 'lowpass', fq: 500, fq2: 3000 });
      thump(s, o, t + 0.65, 80 * p, 0.32 * v, 0.6);
      s.noise(o, t + 0.65, { dur: 0.6, vol: 0.16 * v, fl: 'lowpass', fq: 3000, fq2: 100 });
      return 1.27;
    },
  },
  bossDie: {
    gap: 1000, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.noise(o, t, { dur: 2.6, vol: 0.24 * v, a: 0.01, fl: 'lowpass', fq: 5000, fq2: 70, rate: 0.7 });
      s.tone(o, t, { type: 'square', f: 900 * p, f2: 40 * p, dur: 2.2, vol: 0.045 * v, fl: 'lowpass', fq: 2200 });
      shards(s, o, t, 12, 0.03, 200 * p, 3200 * p, v, 0.6);
      for (let i = 0; i < 5; i++) {
        thump(s, o, t + 0.2 + i * 0.36 + Math.random() * 0.08, 120 * p, 0.22 * v, 0.34);
      }
      crackle(s, o, t, 8, 1.6, v, p);
      return 2.7;
    },
  },
  katanaFound: {
    gap: 800, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      // legendäres Fundstück: Klingen-Klang, schimmernder Akkord, Funken
      s.tone(o, t, { type: 'sine', f: 2637 * p, dur: 1.2, vol: 0.04 * v, a: 0.002 });
      s.tone(o, t, { type: 'sine', f: 2637 * p * 2.76, dur: 0.5, vol: 0.012 * v, a: 0.002 });
      const ch = [0, 3, 7, 10, 14];
      for (let i = 0; i < ch.length; i++) {
        s.tone(o, t + 0.15 + i * 0.07, { type: 'triangle', f: 440 * p * st(ch[i]), dur: 1.6, vol: 0.035 * v, a: 0.02, vib: 12 });
      }
      s.tone(o, t + 0.15, { type: 'sawtooth', f: 110 * p, dur: 1.5, vol: 0.04 * v, a: 0.1, fl: 'lowpass', fq: 600, fq2: 2500 });
      crackle(s, o, t + 0.1, 8, 1.2, v * 0.8, p);
      return 2.0;
    },
  },
  evolve: {
    gap: 500, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const sc = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19];
      const b = 330 * p;
      for (let i = 0; i < sc.length; i++) {
        s.tone(o, t + i * 0.05, { type: 'p25', f: b * st(sc[i]), dur: 0.18, vol: 0.035 * v });
      }
      const ch = [12, 15, 19, 24];
      for (let i = 0; i < ch.length; i++) {
        s.tone(o, t + 0.62 + i * 0.015, { type: 'sawtooth', f: b * st(ch[i]), dur: 1.3, vol: 0.025 * v, a: 0.01, fl: 'lowpass', fq: 3500, fq2: 900 });
      }
      thump(s, o, t + 0.62, 110 * p, 0.2 * v, 0.5);
      crackle(s, o, t + 0.62, 6, 0.6, v, p);
      return 1.95;
    },
  },
  levelup: {
    gap: 300, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const b = 523 * p;
      const arp = [0, 3, 7, 10, 12];
      for (let i = 0; i < arp.length; i++) s.tone(o, t + i * 0.06, { type: 'p25', f: b * st(arp[i]), dur: 0.11, vol: 0.05 * v });
      const ch = [12, 15, 19];
      for (let i = 0; i < ch.length; i++) s.tone(o, t + 0.32, { type: 'triangle', f: b * st(ch[i]), dur: 0.55, vol: 0.045 * v, a: 0.01 });
      s.tone(o, t + 0.32, { type: 'sine', f: b * 4, dur: 0.4, vol: 0.018 * v });
      return 0.9;
    },
  },
  achievement: {
    gap: 500, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const n = [0, 7, 12];
      for (let i = 0; i < n.length; i++) {
        s.tone(o, t + i * 0.08, { type: 'sine', f: 1047 * p * st(n[i]), dur: 0.7, vol: 0.04 * v, a: 0.003 });
        s.tone(o, t + i * 0.08, { type: 'sine', f: 1047 * p * st(n[i]) * 2.76, dur: 0.2, vol: 0.01 * v });
      }
      return 0.88;
    },
  },
  spread: {
    gap: 120, max: 2, vr: VR,
    play(s, o, t, p, v) {
      // Effekt springt auf Nachbarn über
      for (let i = 0; i < 3; i++) {
        zap(s, o, t + i * 0.07, 1800 * p * st(i * 2), v * (1 - i * 0.25), 0.05);
      }
      s.noise(o, t, { dur: 0.22, vol: 0.04 * v, a: 0.05, fl: 'bandpass', fq: 1500, fq2: 4000, Q: 2 });
      return 0.25;
    },
  },
  // ---------- Menüs ----------
  click: {
    gap: 30, max: 3, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 1400 * p, dur: 0.03, vol: 0.045 * v });
      s.noise(o, t, { dur: 0.008, vol: 0.02 * v, fl: 'highpass', fq: 5000 });
      return 0.035;
    },
  },
  hover: {
    gap: 40, max: 2, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'sine', f: 2100 * p, dur: 0.025, vol: 0.018 * v });
      return 0.03;
    },
  },
  back: {
    gap: 40, max: 2, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 950 * p, f2: 620 * p, dur: 0.07, vol: 0.045 * v });
      return 0.08;
    },
  },
  error: {
    gap: 100, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'square', f: 208 * p, dur: 0.08, vol: 0.035 * v, sus: 0.9, rel: 0.02, fl: 'lowpass', fq: 900 });
      s.tone(o, t + 0.1, { type: 'square', f: 196 * p, dur: 0.11, vol: 0.035 * v, sus: 0.9, rel: 0.03, fl: 'lowpass', fq: 900 });
      return 0.22;
    },
  },
  confirm: {
    gap: 60, max: 2, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      s.tone(o, t, { type: 'triangle', f: 1047 * p, dur: 0.06, vol: 0.045 * v });
      s.tone(o, t + 0.06, { type: 'triangle', f: 1568 * p, dur: 0.12, vol: 0.045 * v });
      return 0.19;
    },
  },
  radio: {
    gap: 150, max: 1, vip: true, vr: 0,
    play(s, o, t, _p, v) {
      return radioBurst(s, o, t, v);
    },
  },
  victory: {
    gap: 1000, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const b = 523 * p;
      const up = [-5, 0, 3, 7];
      for (let i = 0; i < up.length; i++) s.tone(o, t + i * 0.1, { type: 'p25', f: b * st(up[i]), dur: 0.12, vol: 0.05 * v, sus: 0.8, rel: 0.03 });
      const ch = [12, 16, 19];
      for (let i = 0; i < ch.length; i++) s.tone(o, t + 0.45, { type: 'sawtooth', f: b * st(ch[i]), dur: 0.9, vol: 0.03 * v, sus: 0.7, rel: 0.4, fl: 'lowpass', fq: 3000 });
      s.tone(o, t + 0.45, { type: 'triangle', f: b / 4, dur: 0.9, vol: 0.09 * v, sus: 0.8, rel: 0.4 });
      crackle(s, o, t + 0.45, 4, 0.4, v * 0.6, p);
      return 1.4;
    },
  },
  fail: {
    gap: 800, max: 1, vip: true, vr: VR_SOFT,
    play(s, o, t, p, v) {
      const line = [0, -1, -5];
      for (let i = 0; i < line.length; i++) {
        s.tone(o, t + i * 0.2, { type: 'triangle', f: 440 * p * st(line[i]), dur: i === 2 ? 0.6 : 0.2, vol: 0.07 * v, sus: 0.8, rel: 0.1 });
      }
      s.tone(o, t + 0.4, { type: 'sawtooth', f: 110 * p, dur: 0.6, vol: 0.04 * v, sus: 0.8, rel: 0.2, fl: 'lowpass', fq: 600 });
      return 1.05;
    },
  },
};

interface Slot { last: number; ends: Float64Array }

export class SfxBank {
  private readonly slots = new Map<string, Slot>();
  private readonly pool = new Float64Array(GLOBAL_VOICES);
  private readonly canPan: boolean;

  constructor(private readonly s: Synth, private readonly out: AudioNode) {
    for (const k of Object.keys(DEFS)) this.slots.set(k, { last: -1e9, ends: new Float64Array(DEFS[k as Sfx].max) });
    this.canPan = typeof s.ctx.createStereoPanner === 'function';
  }

  play(name: Sfx, opts?: SfxOpts): void {
    if (this.s.ctx.state !== 'running') return;
    this.playAt(name, this.s.ctx.currentTime, performance.now(), opts);
  }

  /** Effekt zu einer festen Zeit planen (ms = Uhr für die Mindestpause) */
  playAt(name: Sfx, now: number, ms: number, opts?: SfxOpts): void {
    const d = DEFS[name];
    if (d === undefined) return;
    const sl = this.slots.get(name)!;
    if (ms - sl.last < d.gap) return;
    const ends = sl.ends;
    let slot = -1;
    for (let i = 0; i < ends.length; i++) if (ends[i] <= now) { slot = i; break; }
    if (slot < 0) return;
    let g = -1;
    if (!d.vip) {
      const pool = this.pool;
      for (let i = 0; i < GLOBAL_VOICES; i++) if (pool[i] <= now) { g = i; break; }
      if (g < 0) return;
    }
    let v = opts?.vol ?? 1;
    if (!(v > 0)) return;
    if (v > 4) v = 4;
    let p = opts?.pitch ?? 1;
    if (!(p > 0)) p = 1;
    p = Math.min(4, Math.max(0.25, p)) * (1 + (Math.random() * 2 - 1) * d.vr);
    sl.last = ms;
    // Stereo nur bei gesetztem Pan: eigener Panner, nach dem Effekt wieder abgebaut
    let dest: AudioNode = this.out;
    let sp: StereoPannerNode | null = null;
    const pan = opts?.pan;
    if (this.canPan && pan !== undefined && Number.isFinite(pan) && Math.abs(pan) > 0.02) {
      sp = this.s.ctx.createStereoPanner();
      sp.pan.value = Math.max(-1, Math.min(1, pan));
      sp.connect(this.out);
      dest = sp;
    }
    const dur = d.play(this.s, dest, now, p, v);
    ends[slot] = now + dur;
    if (g >= 0) this.pool[g] = now + dur;
    if (sp) {
      const node = sp;
      whenPast(this.s.ctx, now + dur + 0.15, () => node.disconnect());
    }
  }

  /** Belegte Plätze im globalen Pool (Debug) */
  busy(): number {
    const now = this.s.ctx.currentTime;
    let n = 0;
    for (let i = 0; i < GLOBAL_VOICES; i++) if (this.pool[i] > now) n++;
    return n;
  }
}

export const SFX_NAMES = Object.keys(DEFS) as Sfx[];
