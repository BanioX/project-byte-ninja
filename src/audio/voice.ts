/**
 * Piep-Stimme für Funksprüche: ein kurzer Blip je Silbe (2–3 Buchstaben), Pausen an Leerzeichen
 * und Satzzeichen. Die Tonhöhe folgt deterministisch aus den Buchstaben (gleicher Satz klingt
 * immer gleich), Fragen steigen am Ende, Aussagen fallen. Jeder Sprecher hat eine eigene Klangfarbe.
 *
 * Geplant wird wie bei der Musik mit kleinem Vorlauf; stop() bricht ab und blendet die
 * Stimmen-Kette sofort aus.
 */
import type { Speaker } from './api';
import { radioBurst } from './sfx';
import { whenPast, type Synth, type Wave } from './synth';

interface Prof {
  wave: Wave;
  /** Grundfrequenz in Hz */
  base: number;
  /** Tonleiter (Halbtöne) für die Tonhöhen */
  scale: readonly number[];
  /** Zeit je Silbe in s */
  step: number;
  /** Blip-Länge in s */
  blip: number;
  vol: number;
  a: number;
  /** Tiefpass je Blip */
  cut?: number;
  /** Gleiten vom letzten Ton */
  glide?: boolean;
  /** Glitch-Sprünge (Echo): Grundwahrscheinlichkeit */
  glitch?: number;
  /** Rauschanteil je Blip (Funk) */
  hiss?: number;
  /** Funkband und Bitcrush auf der ganzen Stimme */
  radio?: boolean;
  /** zweiter, leicht verstimmter Ton (Schwebung) */
  ghost?: boolean;
}

const PROFS: Record<Speaker, Prof> = {
  // Byte: spricht selten, weich und mittig
  byte: { wave: 'triangle', base: 220, scale: [0, 3, 5, 7, 10], step: 0.078, blip: 0.058, vol: 0.12, a: 0.006 },
  // Static, die Funkerin: fröhliches Rechteck durchs Funkband, etwas knisternd
  static: { wave: 'square', base: 392, scale: [0, 2, 4, 7, 9, 12], step: 0.066, blip: 0.048, vol: 0.06, a: 0.002, hiss: 0.02, radio: true },
  // Echo, die KI: Sinus mit Glitch-Sprüngen, wird mit der Zeit unheimlicher
  echo: { wave: 'sine', base: 466, scale: [0, 1, 6, 7, 11], step: 0.08, blip: 0.062, vol: 0.11, a: 0.004, glitch: 0.12, ghost: true },
  // CEO: tiefer, glatter, gefilterter Sägezahn
  ceo: { wave: 'sawtooth', base: 104, scale: [0, 2, 3, 7, 8], step: 0.086, blip: 0.07, vol: 0.09, a: 0.014, cut: 750, glide: true },
  // Pixel, die alte Hackerin: hohe Pulswelle, schnell
  pixel: { wave: 'p25', base: 587, scale: [0, 2, 4, 7, 9, 12, 14], step: 0.054, blip: 0.04, vol: 0.055, a: 0.002 },
  // System: neutrale Pieptöne
  system: { wave: 'sine', base: 880, scale: [0, 7, 12], step: 0.07, blip: 0.05, vol: 0.07, a: 0.003 },
};

interface Blip { t: number; f: number; f2: number; d: number; v: number }

export interface VoicePlan { blips: Blip[]; dur: number }

/** Vorlauf für das Funk-Knacken vor dem ersten Blip */
const LEAD_IN = 0.12;
const MAX_CHARS = 600;

const isWord = (c: string): boolean => /[\p{L}\p{N}]/u.test(c);

function hash(s: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  h ^= h >>> 13;
  return Math.imul(h, 0x5bd1e995) >>> 0;
}

/** Text in Blips zerlegen (rein rechnerisch, ohne Audio) */
export function planVoice(text: string, speaker: Speaker): VoicePlan {
  const pr = PROFS[speaker] ?? PROFS.system;
  const src = String(text ?? '').slice(0, MAX_CHARS);
  const blips: Blip[] = [];
  const total = Math.max(1, src.length);
  let t = 0;
  let grp = '';
  let target = 2;
  let prevF = pr.base;
  let deg = 1;

  const flush = (pos: number): void => {
    if (!grp) return;
    const h = hash(grp.toLowerCase(), 0x9e37 + grp.length);
    // Tonhöhe: kleiner Schritt auf der Sprecher-Tonleiter, vom Wort bestimmt
    const L = pr.scale.length;
    deg = Math.max(0, Math.min(L - 1, deg + ((h % 5) - 2)));
    let f = pr.base * Math.pow(2, pr.scale[deg] / 12);
    let f2 = f;
    if (pr.glitch !== undefined) {
      // Echo: Glitches werden im Lauf des Satzes häufiger
      const p = pr.glitch + 0.3 * (pos / total);
      const r = ((h >>> 8) % 1000) / 1000;
      if (r < p * 0.5) f *= 2;
      else if (r < p) f2 = f * (((h >>> 4) & 1) ? 0.5 : 1.5);
    }
    const f0 = pr.glide ? prevF : f;
    blips.push({ t, f: f0, f2: pr.glide ? f : f2, d: pr.blip, v: 0.85 + ((h >>> 16) % 30) / 100 });
    prevF = f;
    t += pr.step * (0.9 + ((h >>> 20) % 20) / 100);
    grp = '';
  };

  /** Satzende: letzte Silbe heben (Frage) oder senken (Aussage) */
  const endSentence = (c: string): void => {
    const b = blips[blips.length - 1];
    if (!b) return;
    if (c === '?') b.f2 = b.f * 1.3;
    else if (c === '!') { b.f *= 1.12; b.f2 = b.f; b.v *= 1.15; }
    else b.f2 = b.f * 0.84;
  };

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (isWord(c)) {
      if (!grp) target = 2 + (hash(c, i) & 1);
      grp += c;
      if (grp.length >= target) flush(i);
      continue;
    }
    flush(i);
    if (c === ' ' || c === '\t') t += 0.025;
    else if (c === ',' || c === ';' || c === ':' || c === '-' || c === '–' || c === '—') t += 0.12;
    else if (c === '.' || c === '!' || c === '?') { endSentence(c); t += 0.24; deg = 1; }
    else if (c === '…') { endSentence('.'); t += 0.34; }
    else if (c === '\n') t += 0.2;
  }
  flush(src.length);
  const last = blips[blips.length - 1];
  const dur = last ? LEAD_IN + last.t + last.d : 0;
  return { blips, dur };
}

function crushCurve(levels: number): Float32Array {
  const n = 512;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.round(x * levels) / levels;
  }
  return c;
}

export class VoiceBox {
  private chain: AudioNode[] = [];
  private input: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private crush: Float32Array | null = null;

  constructor(private readonly s: Synth, private readonly out: AudioNode) {}

  /** Spricht gerade? */
  get active(): boolean { return this.input !== null; }

  speak(plan: VoicePlan, speaker: Speaker): void {
    this.stop();
    if (plan.blips.length === 0) return;
    const pr = PROFS[speaker] ?? PROFS.system;
    const c = this.s.ctx;
    const g = c.createGain();
    const chain: AudioNode[] = [g];
    let tail: AudioNode = g;
    if (pr.radio) {
      // Funk: leichtes Bitcrush und Bandpass ~800–3000 Hz
      const ws = c.createWaveShaper();
      ws.curve = this.crush ?? (this.crush = crushCurve(10));
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1550;
      bp.Q.value = 0.55;
      tail.connect(ws);
      ws.connect(bp);
      tail = bp;
      chain.push(ws, bp);
    }
    tail.connect(this.out);
    this.chain = chain;
    this.input = g;

    const t0 = c.currentTime + 0.02;
    radioBurst(this.s, g, t0, 0.8);
    const start = t0 + LEAD_IN;
    const blips = plan.blips;
    let i = 0;
    const pump = (): void => {
      if (this.input !== g) return;
      const horizon = c.currentTime + 0.15;
      while (i < blips.length && start + blips[i].t < horizon) {
        this.blip(g, pr, start + blips[i].t, blips[i]);
        i++;
      }
      if (i >= blips.length) {
        if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
        const end = start + blips[blips.length - 1].t + 0.3;
        whenPast(c, end, () => { if (this.input === g) this.release(); });
      }
    };
    this.timer = setInterval(pump, 30);
    pump();
  }

  private blip(o: AudioNode, pr: Prof, t: number, b: Blip): void {
    const s = this.s;
    const v = pr.vol * b.v;
    s.tone(o, t, {
      type: pr.wave, f: b.f, f2: b.f2, glide: b.d * 0.8, dur: b.d, vol: v, a: pr.a, sus: 0.75, rel: 0.012,
      fl: pr.cut ? 'lowpass' : undefined, fq: pr.cut,
    });
    if (pr.ghost) s.tone(o, t, { type: 'sine', f: b.f * 1.5, f2: b.f2 * 1.5, dur: b.d, vol: v * 0.25, a: pr.a, sus: 0.6, rel: 0.012, det: 18 });
    if (pr.hiss) s.noise(o, t, { dur: b.d * 0.6, vol: pr.hiss, fl: 'bandpass', fq: 2400, Q: 1 });
  }

  /** Kette abbauen (ohne Ausblenden, Stimme ist schon zu Ende) */
  private release(): void {
    for (const n of this.chain) n.disconnect();
    this.chain = [];
    this.input = null;
  }

  stop(): void {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    const g = this.input;
    if (!g) return;
    const chain = this.chain;
    this.chain = [];
    this.input = null;
    const now = this.s.ctx.currentTime;
    // schnell ausblenden, dann abklemmen; bereits geplante Blips räumen sich selbst ab
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(0, now + 0.03);
    whenPast(this.s.ctx, now + 0.06, () => { for (const n of chain) n.disconnect(); });
  }
}
