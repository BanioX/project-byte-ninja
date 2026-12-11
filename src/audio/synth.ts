/**
 * Klangbausteine für SFX und Musik: Oszillator- und Rausch-Stimmen mit Hüllkurve,
 * Tonhöhen-Sweep und optionalem Filter. Jede Stimme räumt sich nach dem Ende selbst ab
 * (stop + disconnect), damit über eine lange Rechennacht keine Knoten liegen bleiben.
 */
export type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'p25' | 'p125';

export interface ToneOpts {
  type: Wave;
  /** Start-Frequenz in Hz */
  f: number;
  /** Ziel-Frequenz (Sweep), sonst konstant */
  f2?: number;
  /** Dauer des Sweeps in s (Standard: ganze Note) */
  glide?: number;
  /** Gesamtdauer in s */
  dur: number;
  vol: number;
  /** Anstieg in s */
  a?: number;
  /** Haltepegel 0..1: gesetzt = Musik-Note (ADSR), sonst exponentielles Abklingen */
  sus?: number;
  rel?: number;
  /** Verstimmung in Cent */
  det?: number;
  /** Vibrato-Tiefe in Cent (nur bei langen Noten) */
  vib?: number;
  fl?: BiquadFilterType;
  fq?: number;
  fq2?: number;
  Q?: number;
}

export interface NoiseOpts {
  dur: number;
  vol: number;
  a?: number;
  fl?: BiquadFilterType;
  fq?: number;
  fq2?: number;
  Q?: number;
  /** Abspielrate des Rauschens (dunkler < 1 < heller) */
  rate?: number;
  /** Haltepegel 0..1: gesetzt = flache Hüllkurve mit hartem Ende (Gate), sonst Abklingen */
  sus?: number;
  rel?: number;
}

const MIN = 0.0001;

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

/**
 * fn aufrufen, sobald die Audio-Uhr t erreicht hat. Pausiert der Context, wird weiter gewartet
 * (nach etwa 10 Minuten Wartezeit gibt die Prüfung auf und ruft fn trotzdem).
 */
export function whenPast(ctx: BaseAudioContext, t: number, fn: () => void, tries = 0): void {
  const left = t - ctx.currentTime;
  if (left <= 0 || tries > 1200) { fn(); return; }
  setTimeout(() => whenPast(ctx, t, fn, tries + 1), Math.min(500, Math.max(30, left * 1000 + 20)));
}

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const n = 40;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    re[k] = Math.sin(2 * Math.PI * k * duty) / (Math.PI * k);
    im[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (Math.PI * k);
  }
  return ctx.createPeriodicWave(re, im);
}

function envelope(p: AudioParam, t: number, a: number, dur: number, vol: number, sus?: number, rel = 0.04): void {
  const v = Math.max(MIN, vol);
  p.setValueAtTime(MIN, t);
  if (sus === undefined) {
    const at = Math.min(a, dur * 0.8);
    p.linearRampToValueAtTime(v, t + at);
    p.exponentialRampToValueAtTime(MIN, t + dur);
  } else {
    const r = Math.min(rel, dur * 0.4);
    const at = Math.min(a, dur - r);
    const d = Math.max(0, Math.min(0.12, dur - r - at));
    const sv = Math.max(MIN, v * sus);
    p.linearRampToValueAtTime(v, t + at);
    if (d > 0) p.linearRampToValueAtTime(sv, t + at + d);
    p.setValueAtTime(sv, t + dur - r);
    p.linearRampToValueAtTime(MIN, t + dur);
  }
}

export class Synth {
  readonly noiseBuf: AudioBuffer;
  private readonly p25: PeriodicWave;
  private readonly p125: PeriodicWave;
  private readonly vibCurves = new Map<number, Float32Array>();
  /** Laufende Quellen (für Tests/Debug) */
  live = 0;
  /** Insgesamt erzeugte Quellen */
  made = 0;

  constructor(readonly ctx: AudioContext) {
    const len = Math.floor(ctx.sampleRate * 2);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.p25 = pulseWave(ctx, 0.25);
    this.p125 = pulseWave(ctx, 0.125);
  }

  private vibCurve(cycles: number, cents: number): Float32Array {
    const key = cycles * 1000 + cents;
    let c = this.vibCurves.get(key);
    if (!c) {
      const n = Math.max(16, cycles * 16);
      c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1);
        // Vibrato blendet sich weich ein
        c[i] = Math.sin(x * cycles * 2 * Math.PI) * cents * Math.min(1, x * 3);
      }
      this.vibCurves.set(key, c);
    }
    return c;
  }

  private watch(src: AudioScheduledSourceNode, g: GainNode, fl: BiquadFilterNode | null): void {
    this.live++;
    this.made++;
    src.onended = () => {
      this.live--;
      src.disconnect();
      g.disconnect();
      if (fl) fl.disconnect();
    };
  }

  private filter(t: number, dur: number, type: BiquadFilterType, fq: number, fq2?: number, Q?: number): BiquadFilterNode {
    const fl = this.ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(fq, t);
    if (fq2 !== undefined && fq2 !== fq) fl.frequency.exponentialRampToValueAtTime(Math.max(20, fq2), t + dur);
    if (Q !== undefined) fl.Q.value = Q;
    return fl;
  }

  /** Oszillator-Stimme */
  tone(dest: AudioNode, t: number, o: ToneOpts): void {
    const c = this.ctx;
    const osc = c.createOscillator();
    if (o.type === 'p25') osc.setPeriodicWave(this.p25);
    else if (o.type === 'p125') osc.setPeriodicWave(this.p125);
    else osc.type = o.type;
    const fr = osc.frequency;
    fr.setValueAtTime(o.f, t);
    if (o.f2 !== undefined && o.f2 !== o.f) {
      fr.exponentialRampToValueAtTime(Math.max(1, o.f2), t + Math.min(o.glide ?? o.dur, o.dur));
    }
    if (o.det) osc.detune.setValueAtTime(o.det, t);
    if (o.vib && o.dur > 0.4) {
      const start = t + 0.15;
      const len = o.dur - 0.15;
      osc.detune.setValueCurveAtTime(this.vibCurve(Math.max(1, Math.round(len * 5.5)), o.vib), start, len);
    }
    const g = c.createGain();
    envelope(g.gain, t, o.a ?? 0.002, o.dur, o.vol, o.sus, o.rel);
    let fl: BiquadFilterNode | null = null;
    if (o.fl) {
      fl = this.filter(t, o.dur, o.fl, o.fq ?? 1000, o.fq2, o.Q);
      osc.connect(fl);
      fl.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(t);
    osc.stop(t + o.dur + 0.02);
    this.watch(osc, g, fl);
  }

  /** Rausch-Stimme aus dem gemeinsamen Rausch-Buffer */
  noise(dest: AudioNode, t: number, o: NoiseOpts): void {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    if (o.rate) src.playbackRate.setValueAtTime(o.rate, t);
    const g = c.createGain();
    envelope(g.gain, t, o.a ?? 0.002, o.dur, o.vol, o.sus, o.rel);
    let fl: BiquadFilterNode | null = null;
    if (o.fl) {
      fl = this.filter(t, o.dur, o.fl, o.fq ?? 1000, o.fq2, o.Q);
      src.connect(fl);
      fl.connect(g);
    } else {
      src.connect(g);
    }
    g.connect(dest);
    src.start(t, Math.random() * 1.8);
    src.stop(t + o.dur + 0.02);
    this.watch(src, g, fl);
  }
}
