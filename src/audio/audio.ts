/**
 * Audio-Schicht von Byte-Ninja: reine WebAudio-API, alles prozedural (keine Samples).
 *
 * Mischpult: Musik-Track-Busse → music → duck ─┐
 *                                 SFX → sfx ───┼→ master → Kompressor → Ausgang
 *                         Piep-Stimme → voice ─┘
 *
 * Der AudioContext entsteht erst in unlock() (Autoplay-Regeln). Vorher sind alle Aufrufe
 * No-ops; Einstellungen (Lautstärken, Track, Intensität, Rang, Alarm, Overclock, Pause,
 * Dämpfung) werden gemerkt und beim Entsperren übernommen. Ohne WebAudio (Node, SSR) wirft nichts.
 */
import type { AudioApi, Sfx, SfxOpts, Speaker, Track } from './api';
import { Music } from './music';
import { SfxBank, SFX_NAMES } from './sfx';
import { Synth } from './synth';
import { planVoice, VoiceBox } from './voice';

interface Rig {
  ctx: AudioContext;
  synth: Synth;
  master: GainNode;
  comp: DynamicsCompressorNode;
  music: GainNode;
  duck: GainNode;
  sfx: GainNode;
  voice: GainNode;
  bank: SfxBank;
  seq: Music;
  vbox: VoiceBox;
  an?: AnalyserNode;
}

let rig: Rig | null = null;
let failed = false;

const st = {
  music: 0.7,
  sfx: 0.8,
  voice: 0.8,
  ducked: false,
  paused: false,
  track: 'none' as Track,
  intensity: 0,
  rank: 0,
  alarm: 0,
  overclock: false,
};

const DUCK = 0.3;
const noop = (): void => {};
const clamp01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0);
/** Regler wirken quadratisch (gehörrichtiger als linear) */
const curve = (v: number): number => {
  const x = clamp01(v);
  return x * x;
};

function build(): Rig | null {
  const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AC = g.AudioContext ?? g.webkitAudioContext;
  if (typeof AC !== 'function') return null;
  let ctx: AudioContext;
  try {
    ctx = new AC({ latencyHint: 'interactive' });
  } catch {
    try { ctx = new AC(); } catch { return null; }
  }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  comp.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(comp);
  const duck = ctx.createGain();
  duck.gain.value = st.ducked ? DUCK : 1;
  duck.connect(master);
  const music = ctx.createGain();
  music.gain.value = curve(st.music);
  music.connect(duck);
  const sfx = ctx.createGain();
  sfx.gain.value = curve(st.sfx);
  sfx.connect(master);
  const voice = ctx.createGain();
  voice.gain.value = curve(st.voice);
  voice.connect(master);
  const synth = new Synth(ctx);
  const bank = new SfxBank(synth, sfx);
  const seq = new Music(synth, music);
  seq.intensity = st.intensity;
  seq.rank = st.rank;
  seq.alarm = st.alarm;
  seq.setOverclock(st.overclock);
  const vbox = new VoiceBox(synth, voice);
  return { ctx, synth, master, comp, music, duck, sfx, voice, bank, seq, vbox };
}

/** iOS: ein stiller Puffer innerhalb der Nutzergeste schaltet die Ausgabe frei */
function kick(ctx: AudioContext): void {
  const b = ctx.createBufferSource();
  b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
  b.connect(ctx.destination);
  b.onended = () => b.disconnect();
  b.start(0);
}

function ramp(p: AudioParam, ctx: AudioContext, v: number, tc = 0.06): void {
  const now = ctx.currentTime;
  p.cancelScheduledValues(now);
  p.setTargetAtTime(v, now, tc);
}

const num = (v: number, d: number): number => (Number.isFinite(v) ? v : d);

export const audio: AudioApi = {
  unlock(): void {
    try {
      if (!rig) {
        if (failed) return;
        rig = build();
        if (!rig) { failed = true; return; }
        if (st.track !== 'none') rig.seq.play(st.track);
        if (st.paused) { rig.ctx.suspend().catch(noop); return; }
      }
      if (st.paused) return;
      if (rig.ctx.state !== 'running') {
        kick(rig.ctx);
        rig.ctx.resume().catch(noop);
      }
    } catch {
      // nie werfen
    }
  },

  sfx(name: Sfx, opts?: SfxOpts): void {
    const r = rig;
    if (r === null || st.paused) return;
    try { r.bank.play(name, opts); } catch { /* nie werfen */ }
  },

  music(track: Track): void {
    st.track = track;
    const r = rig;
    if (r === null) return;
    try { r.seq.play(track); } catch { /* nie werfen */ }
  },

  setIntensity(v: number): void {
    st.intensity = clamp01(num(v, 0));
    if (rig) rig.seq.intensity = st.intensity;
  },

  setRank(rank: number): void {
    st.rank = Math.max(0, Math.min(6, Math.round(num(rank, 0))));
    if (rig) rig.seq.rank = st.rank;
  },

  setOverclock(on: boolean): void {
    st.overclock = !!on;
    const r = rig;
    if (r === null) return;
    try { r.seq.setOverclock(st.overclock); } catch { /* nie werfen */ }
  },

  setAlarm(level: number): void {
    st.alarm = Math.max(0, Math.min(2, Math.round(num(level, 0))));
    if (rig) rig.seq.alarm = st.alarm;
  },

  setVolumes(music: number, sfx: number, voice: number): void {
    if (Number.isFinite(music)) st.music = clamp01(music);
    if (Number.isFinite(sfx)) st.sfx = clamp01(sfx);
    if (Number.isFinite(voice)) st.voice = clamp01(voice);
    const r = rig;
    if (r === null) return;
    try {
      ramp(r.music.gain, r.ctx, curve(st.music), 0.03);
      ramp(r.sfx.gain, r.ctx, curve(st.sfx), 0.03);
      ramp(r.voice.gain, r.ctx, curve(st.voice), 0.03);
    } catch { /* nie werfen */ }
  },

  voice(text: string, speaker: Speaker): number {
    let dur = 0;
    try {
      const plan = planVoice(text, speaker);
      dur = plan.dur;
      const r = rig;
      if (r !== null && !st.paused) r.vbox.speak(plan, speaker);
    } catch { /* nie werfen */ }
    return dur;
  },

  stopVoice(): void {
    const r = rig;
    if (r === null) return;
    try { r.vbox.stop(); } catch { /* nie werfen */ }
  },

  setPaused(p: boolean): void {
    if (st.paused === p) return;
    st.paused = p;
    const r = rig;
    if (r === null) return;
    try {
      if (p) r.ctx.suspend().catch(noop);
      else r.ctx.resume().catch(noop);
    } catch { /* nie werfen */ }
  },

  setDucked(d: boolean): void {
    if (st.ducked === d) return;
    st.ducked = d;
    const r = rig;
    if (r === null) return;
    try { ramp(r.duck.gain, r.ctx, d ? DUCK : 1, 0.15); } catch { /* nie werfen */ }
  },
};

/** Nur für Tests und Debug-Overlays, nicht Teil der AudioApi. */
export const audioDebug = {
  /** Zustand: Context, laufende Quellen, Player, belegter SFX-Pool, Stimme aktiv */
  state(): {
    ctx: AudioContextState | 'none'; live: number; made: number; players: number; pool: number;
    track: Track; time: number; voice: boolean; intensity: number; rank: number; alarm: number; overclock: boolean;
  } {
    const r = rig;
    const base = { track: st.track, intensity: st.intensity, rank: st.rank, alarm: st.alarm, overclock: st.overclock };
    if (!r) return { ctx: 'none', live: 0, made: 0, players: 0, pool: 0, time: 0, voice: false, ...base };
    return {
      ctx: r.ctx.state, live: r.synth.live, made: r.synth.made, players: r.seq.players(),
      pool: r.bank.busy(), time: r.ctx.currentTime, voice: r.vbox.active, ...base, track: r.seq.current,
    };
  },
  /** Spitzenpegel (0..1) am Ausgang hinter dem Kompressor */
  level(): number {
    const r = rig;
    if (!r) return 0;
    if (!r.an) {
      r.an = r.ctx.createAnalyser();
      r.an.fftSize = 2048;
      r.comp.connect(r.an);
    }
    const buf = new Float32Array(r.an.fftSize);
    r.an.getFloatTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
    return peak;
  },
  names: SFX_NAMES,
};
