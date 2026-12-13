/**
 * Trailer: Steuerung im laufenden Spiel (nur über den Dev-Server eingebunden, nie im Spiel-Bundle).
 * make.mjs lädt diese Datei in die Spielseite und ruft window.trailer.* auf.
 *
 * - Bild für Bild: virtuelle Uhr (aus make.mjs, window.__vclock) um 1/30 s weiterstellen, Phaser einen Schritt rechnen lassen,
 *   CSS-Animationen auf dieselbe Zeit stellen. So ist jedes Bild gleich, egal wie langsam der Rechner zeichnet.
 * - Szenen aufbauen: Kampf (Bot spielt), Wächter, Schleichen mit Taktikmodus, Stadtkarte, Werkstatt.
 * - Texttafeln als HTML über dem Spiel.
 * - Soundeffekte mitschreiben und am Ende Musik + Effekte offline rendern (OfflineAudioContext).
 */
import type Phaser from 'phaser';
import type { App } from '../../src/ui/app';
import type { RunScene, RunConfig } from '../../src/game/run';
import type { World } from '../../src/core/world';
import type { SaveData } from '../../src/core/save';
import type { Theme } from '../../src/core/levelgen';
import type { Sfx, SfxOpts, Track } from '../../src/audio/api';
import { audio } from '../../src/audio/audio';
import { Synth } from '../../src/audio/synth';
import { SfxBank } from '../../src/audio/sfx';
import { Music } from '../../src/audio/music';
import { KATANAS } from '../../src/data/katanas';
import { gadgetById } from '../../src/data/gadgets';
import { missionById } from '../../src/data/missions';
import { ARENA_WAVES } from '../../src/core/waves';
import { fresh } from '../../src/core/save';
import { runConfigFor } from '../../src/game/mission';
import { emptyIntent, type Intent } from '../../src/core/intent';

interface VClock { start(): void; advance(ms: number): void; readonly t: number }
interface Bn { app: App; game: Phaser.Game; scene?: RunScene; world?: World }
const win = window as unknown as { bn: Bn; __vclock: VClock; trailer: unknown };
const bn = (): Bn => win.bn;
const clock = (): VClock => win.__vclock;

const FRAME = 1000 / 30;

// ---------------------------------------------------------------- Ton mitschreiben

let rec = false;
const sfxLog: [number, string, number, number, number][] = [];
audio.sfx = (name: Sfx, o?: SfxOpts): void => {
  if (rec) sfxLog.push([clock().t / 1000, name, o?.pitch ?? 1, o?.vol ?? 1, o?.pan ?? 0]);
};
audio.music = (): void => undefined;
audio.voice = (): number => 0;

// ---------------------------------------------------------------- Aussehen

const css = document.createElement('style');
css.textContent = `
  #splash, .debug, .h-hint, .toasts, .radio, .demo { display: none !important; }
  body.tr-nohud #ui > .hud { visibility: hidden !important; }
  #tr { position: fixed; inset: 0; z-index: 10000; pointer-events: none; font-family: var(--font); color: var(--white); }
  #tr .dim { position: absolute; inset: 0; background: #05060c; }
  #tr .scan { position: absolute; inset: 0; background: repeating-linear-gradient(0deg, #0000 0 3px, #00000038 3px 4px); }
  #tr .vig { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, #05060c22 0%, #05060ca8 60%, #05060cf0 100%); }
  #tr .logo { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-58%); display: flex; flex-direction: column; align-items: center; line-height: 1; text-transform: uppercase; }
  #tr .logo small { color: var(--yellow); letter-spacing: .55em; font-size: 26px; font-weight: 700; margin-bottom: 14px; text-shadow: 0 0 10px #000; }
  #tr .logo b { font-size: 112px; letter-spacing: .08em; color: var(--white); text-shadow: 0 0 8px var(--cyan), 0 0 34px var(--cyanD), 4px 0 0 rgba(255,47,110,.6), -4px 0 0 rgba(63,240,255,.6); }
  #tr .logo i { font-style: normal; color: var(--echo); letter-spacing: .62em; font-size: 24px; font-weight: 700; margin-top: 22px; text-shadow: 0 0 12px rgba(255,47,110,.6); }
  #tr .logo .line { margin-top: 46px; font-size: 26px; letter-spacing: .08em; text-transform: none; color: #d7e6f5; text-shadow: 0 0 10px #000; }
  #tr .bar { position: absolute; left: 50%; top: 50%; width: 520px; height: 3px; margin-left: -260px; background: linear-gradient(90deg, #3ff0ff00, var(--cyan), #3ff0ff00); box-shadow: 0 0 14px var(--cyan); }
  #tr .cap { position: absolute; left: 44px; bottom: 120px; display: flex; flex-direction: column; gap: 6px; padding: 14px 120px 16px 22px;
    background: linear-gradient(90deg, #05060cf0 0, #05060cd8 calc(100% - 120px), #05060c00 100%); border-left: 5px solid var(--cyan); }
  #tr .cap b { font-size: 34px; font-weight: 800; letter-spacing: .04em; color: #fff; text-shadow: 3px 3px 0 #16304a; }
  #tr .cap small { font-size: 15px; font-weight: 700; letter-spacing: .4em; text-transform: uppercase; color: var(--cyan); }
  #tr .cap.boss { border-left-color: var(--echo); } #tr .cap.boss small { color: var(--echo); }
  #tr .cap.gold { border-left-color: var(--yellow); } #tr .cap.gold small { color: var(--yellow); }
  #tr .cap.top { bottom: auto; top: 96px; }
`;
document.head.appendChild(css);
const ov = document.createElement('div');
ov.id = 'tr';
document.body.appendChild(ov);

const el = (cls: string, html = ''): HTMLElement => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };

/** Überblendung aus Bildzeit: 0..1 */
const ramp = (t: number, a: number, d: number): number => Math.max(0, Math.min(1, (t - a) / d));
const ease = (x: number): number => 1 - (1 - x) ** 3;

type OverlayFn = (t: number) => void;
let overlay: OverlayFn | null = null;
let overlayT0 = 0;

// ---------------------------------------------------------------- Szenen

interface FightOpts { theme: Theme; k1: number; k2: number; evo?: number; seed?: number; keep?: number; mix?: string[]; ult?: number; zoom?: number }

let keep = 0;
let mix: string[] = ['homebot', 'swarm'];
let bossLock = false;
let god = true;
let ultAt = -1;
/** Skript-Eingabe statt Bot (Schleichen) */
let si: Intent = emptyIntent();

function scene(): RunScene { return bn().app.runScene()!; }
function world(): World { return scene().world; }

function toRun(cfg: RunConfig): void {
  const app = bn().app;
  app.stopAttract();
  app.screen?.remove(); app.screen = null;
  document.body.classList.add('inrun');
  bn().game.scene.start('run', cfg);
}

function toMenu(): void {
  const app = bn().app;
  app.stopAttract();
  if (app.runScene()?.scene.isActive()) bn().game.scene.stop('run');
  document.body.classList.remove('inrun');
}

/** Spielstand mit etwas Fortschritt für Karte und Werkstatt */
function demoSave(): SaveData {
  const s = fresh(0);
  s.act = 2; s.level = 9; s.credits = 2480; s.frags = 140; s.keys = 2;
  s.flags = { ...s.flags, seen_intro: 1, seen_map_first: 1, seen_hub_first: 1, seen_push: 1 };
  for (const id of ['m1_01', 'm1_02', 'm1_03', 'm1_04', 'm1_05', 'm1_06', 'm1_07']) s.missions[id] = { done: 1, rank: 'A', time: 120, score: 1000, challenges: [] };
  s.available = ['m2_01', 'm2_02'];
  s.liberated = ['markt', 'hafen'];
  s.infection = { markt: 0, hafen: 0, gassen: 22, glas: 41, kanal: 35, bahn: 48, werk: 55, daecher: 30, kuehl: 60, halvor: 25, antenne: 70, kern: 92 };
  s.katanas = [{ id: 'shortcircuit', evo: 2, use: 900 }, { id: 'eddy', evo: 1, use: 400 }, { id: 'thunderbolt', evo: 1, use: 300 }, { id: 'plasmasickle', evo: 0, use: 60 }];
  s.equipped = ['thunderbolt', 'shortcircuit'];
  s.codex.katanas = s.katanas.map((k) => k.id);
  return s;
}

function fightConfig(o: FightOpts): RunConfig {
  const evo = o.evo ?? 2;
  return {
    seed: o.seed ?? 1234,
    level: { seed: (o.seed ?? 7) % 997, theme: o.theme, layout: 'arena' },
    mode: 'waves',
    katanas: [KATANAS[o.k1], KATANAS[o.k2]].map((def) => ({ def, evo, cd: [0, 0] as [number, number], use: 0 })),
    gadgets: ['emp', 'decoy'].map((id) => ({ def: gadgetById(id), level: 2, charges: gadgetById(id).charges[1], cd: gadgetById(id).cd[1] })),
    waves: ARENA_WAVES, loopWaves: true, bot: true, music: 'action', hints: false,
  };
}

function spawnAround(n: number, rMin: number, rMax: number): void {
  const w = world(), p = w.player;
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, d = rMin + Math.random() * (rMax - rMin);
    const x = Math.max(24, Math.min(w.level.w - 24, p.x + Math.cos(a) * d)), y = Math.max(24, Math.min(w.level.h - 24, p.y + Math.sin(a) * d));
    w.spawnEnemy(mix[(Math.random() * mix.length) | 0], x, y, { spawnT: 0.3 });
  }
}

function resetCaps(): void { overlay = null; ov.replaceChildren(); document.body.classList.remove('tr-nohud'); }

const trailer = {
  /** Einmal nach dem Laden: Spielschleife anhalten, virtuelle Uhr an */
  init(): void {
    const app = bn().app;
    app.startAttract = () => undefined;
    app.settings.music = 0; app.settings.sfx = 0; app.settings.voice = 0;
    bn().game.loop.sleep();
    clock().start();
  },

  /** Ein Bild weiter (Uhr, Timer, rAF, Phaser, CSS-Animationen) */
  frame(): void {
    const c = clock();
    c.advance(FRAME);
    const sc = bn().app.runScene();
    if (sc?.scene.isActive() && sc.world) {
      const w = sc.world, p = w.player;
      if (god && p.hp < p.maxHp * 0.6) p.hp = p.maxHp;
      if (keep > 0 && w.alive < keep) spawnAround(Math.min(6, keep - w.alive), 110, 190);
      if (bossLock) {
        for (const e of w.enemies) if (e.alive && e.boss && e.hp < e.maxHp * 0.12) e.hp = e.maxHp * 0.3;
        sc.rules.win = false;
      }
      if (ultAt >= 0 && w.time >= ultAt) { ultAt = -1; p.ult = 100; w.buffer.push('ult', w.real); }
    }
    bn().game.step(c.t, FRAME);
    this.anim();
    if (overlay) overlay((c.t - overlayT0) / 1000);
  },

  /** Alle Web-Animationen auf die virtuelle Uhr stellen */
  anim(): void {
    const t = clock().t;
    for (const a of document.getAnimations()) {
      const x = a as Animation & { _t0?: number };
      if (x._t0 === undefined) x._t0 = t;
      if (a.playState !== 'paused') a.pause();
      a.currentTime = t - x._t0;
    }
  },

  /** Kampf in einem Bezirk, Bot spielt */
  fight(o: FightOpts): void {
    resetCaps();
    keep = o.keep ?? 14; mix = o.mix ?? ['homebot', 'swarm', 'homebot', 'bomber']; bossLock = false; god = true; ultAt = -1;
    toRun(fightConfig(o));
  },
  /** nach dem Start (ein Bild später): Gegner um Byte, Werte setzen */
  setup(o: { crowd?: number; ult?: number; warm?: number; script?: boolean } = {}): void {
    const sc = scene(), w = sc.world, p = w.player;
    const hit = w.hitPlayer.bind(w);
    w.hitPlayer = (dmg, ...rest) => { if (god && p.hp - dmg < p.maxHp * 0.4) p.hp = p.maxHp; return hit(dmg, ...rest); };
    if (o.script) { si = emptyIntent(); sc.bot = { think: () => si } as unknown as RunScene['bot']; }
    if (o.warm) sc.fast(o.warm);
    if (o.crowd) spawnAround(o.crowd, 60, 160);
    if (o.ult !== undefined) ultAt = w.time + o.ult;
    w.player.ult = Math.max(w.player.ult, 60);
  },
  ult(): void { const w = world(); w.player.ult = 100; w.buffer.push('ult', w.real); },
  act(a: string): void { const w = world(); if (a === 'skill1' || a === 'skill2') w.player.kat.cd = [0, 0]; w.buffer.push(a as never, w.real); },

  /** Wächter-Einsatz (Kranriese) */
  boss(id = 'm1_07'): void {
    resetCaps();
    keep = 0; bossLock = true; god = true; ultAt = -1;
    const app = bn().app;
    const save = demoSave();
    app.save = save;
    const cfg = runConfigFor(save, missionById(id)!, app.settings, { bot: true, hints: false });
    toRun(cfg);
  },
  /** Wächter auf Phasengrenze bringen (Banner) */
  bossHit(frac: number): void {
    const w = world();
    for (const e of w.enemies) if (e.alive && e.boss) e.hp = Math.floor(e.maxHp * frac);
  },
  bossNear(): void {
    const w = world(), p = w.player;
    const b = w.enemies.find((e) => e.alive && e.boss);
    if (b) { p.x = b.x - 70; p.y = b.y + 50; }
  },

  /** Schleich-Einsatz: Wachen mit Sichtkegeln */
  stealth(seed = 11): void {
    resetCaps();
    keep = 0; bossLock = false; god = true; ultAt = -1;
    const cfg: RunConfig = {
      ...fightConfig({ theme: 'corp', k1: 0, k2: 2, evo: 1, seed }),
      mode: 'stealth', bot: false, loopWaves: false,
      level: { seed, theme: 'corp', layout: 'stealth' },
      rules: { type: 'stealth', goal: 'cut', size: 3, mix: [['guard', 5], ['patrol', 2], ['camera', 2]], par: 180 },
      music: 'stealth',
    };
    toRun(cfg);
  },
  /** Byte hinter die nächste Wache stellen */
  stealthPlace(): { x: number; y: number } {
    const w = world(), p = w.player;
    const gs = w.enemies.filter((e) => e.alive && e.def.vision && e.def.id === 'guard').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const g = gs[0];
    if (!g) return { x: p.x, y: p.y };
    p.x = g.x - Math.cos(g.face) * 64; p.y = g.y - Math.sin(g.face) * 64;
    if (w.level.solidFor(w.level.tileAt(p.x, p.y), false, false)) { p.x = g.x - 70; p.y = g.y + 10; }
    return { x: g.x, y: g.y };
  },
  /** Bewegung (Byte schleicht) */
  move(mx: number, my: number): void {
    si.mx = mx; si.my = my;
  },
  /** Taktikmodus: Plan aus drei Aktionen zur nächsten Wache */
  tactic(): void {
    const w = world(), p = w.player;
    const g = w.enemies.filter((e) => e.alive && e.def.id === 'guard').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!w.tactic) w.toggleTactic();
    if (!g) return;
    const sc = scene();
    const plan: [string, number, number][] = [['dash', g.x - 24, g.y + 26], ['attack', g.x, g.y], ['dash', g.x + 46, g.y - 18]];
    for (const [a, x, y] of plan) { si.point = true; si.px = x; si.py = y; w.buffer.push(a as never, w.real); sc.fast(1 / 60); }
    si.point = false;
  },
  tacticGo(): void { const w = world(); if (w.tactic) w.toggleTactic(); },

  /** Stadtkarte */
  map(): void {
    resetCaps();
    toMenu();
    const app = bn().app;
    app.lastReport = { push: [{ district: 'bahn', v: 8 }], liberated: ['hafen'] } as unknown as App['lastReport'];
    app.district = 'glas';
    app.open(demoSave());
  },
  /** Bezirk auf der Karte wählen */
  pin(id: string): void { document.querySelector<HTMLElement>(`[data-key="pin-${id}"]`)?.click(); },
  /** Unterschlupf: Werkstatt mit drehendem Katana */
  hub(): void {
    resetCaps();
    toMenu();
    const app = bn().app;
    if (!app.save) app.save = demoSave();
    app.hub('workshop');
  },
  pick(key: string): void { document.querySelector<HTMLElement>(`[data-key="${key}"]`)?.click(); },

  // ------------------------------------------------------------ Tafeln
  /** Titel/Ende: Logo über abgedunkeltem Spiel */
  logo(kind: 'intro' | 'outro', line = ''): void {
    const dim = el('dim'), vig = el('vig'), scan = el('scan'), bar = el('bar');
    const logo = el('logo', `<small>PROJECT:</small><b>BYTE-NINJA</b><i>NEON-KOWLOON 2099</i>${line ? `<div class="line">${line}</div>` : ''}`);
    ov.replaceChildren(vig, dim, scan, bar, logo);
    document.body.classList.add('tr-nohud');
    overlayT0 = clock().t;
    overlay = (t) => {
      // Bild aus Schwarz, dann Blitzlinie, dann Logo
      const d0 = kind === 'intro' ? 1 - ramp(t, 0, 1.2) * 0.64 : 0.15 + ramp(t, 0, 1) * 0.3;
      dim.style.opacity = String(d0);
      const bx = ramp(t, 0.5, 0.35);
      bar.style.opacity = String(bx * (1 - ramp(t, 1.1, 0.5)));
      bar.style.transform = `translateY(-50%) scaleX(${ease(bx)})`;
      const lx = ramp(t, 0.9, 0.7);
      logo.style.opacity = String(lx);
      logo.style.transform = `translateY(calc(-58% + ${Math.round((1 - ease(lx)) * 28)}px))`;
      logo.style.filter = lx < 1 ? `blur(${((1 - lx) * 6).toFixed(1)}px)` : '';
    };
  },
  /** Bauchbinde unten links */
  caption(title: string, tag = '', kind = '', at = 0.25, until = 99): void {
    const cap = el('cap' + (kind ? ' ' + kind : ''), `${tag ? `<small>${tag}</small>` : ''}<b>${title}</b>`);
    ov.replaceChildren(cap);
    overlayT0 = clock().t;
    overlay = (t) => {
      const x = ramp(t, at, 0.35) * (1 - ramp(t, until, 0.3));
      cap.style.opacity = String(x);
      cap.style.transform = `translateX(${Math.round((1 - ease(x)) * -40)}px)`;
    };
  },
  clear(): void { resetCaps(); },

  // ------------------------------------------------------------ Ton
  record(on: boolean): void { rec = on; },
  takeLog(): [number, string, number, number, number][] { return sfxLog.splice(0, sfxLog.length); },
  renderAudio,
  pcmChunk,
};

// ---------------------------------------------------------------- Offline-Ton

export interface MusicCue { t: number; track: Track; i?: number; r?: number }
export interface AudioPlan { total: number; music: MusicCue[]; sfx: [number, string, number, number, number][]; fadeOut: number }

let pcm: Int16Array | null = null;

async function renderAudio(plan: AudioPlan): Promise<number> {
  const sr = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil(plan.total * sr), sr);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
  comp.connect(ctx.destination);
  const master = ctx.createGain(); master.connect(comp);
  master.gain.setValueAtTime(0.0001, 0); master.gain.linearRampToValueAtTime(0.95, 0.6);
  master.gain.setValueAtTime(0.95, Math.max(0.7, plan.total - plan.fadeOut)); master.gain.linearRampToValueAtTime(0.0001, plan.total);
  const music = ctx.createGain(); music.gain.value = 0.62; music.connect(master);
  const sfx = ctx.createGain(); sfx.gain.value = 0.42; sfx.connect(master);
  const synth = new Synth(ctx as unknown as AudioContext);
  const seq = new Music(synth, music);
  const tick = (seq as unknown as { tick: () => void }).tick;
  const bank = new SfxBank(synth, sfx);
  // Effekte vorab planen (die Bank prüft Stimmen gegen ctx-Zeit, daher sortiert)
  const list = [...plan.sfx].sort((a, b) => a[0] - b[0]);
  for (const [t, name, p, v, pan] of list) bank.playAt(name as Sfx, t, t * 1000, { pitch: p, vol: v, pan });
  // Musik: an festen Punkten anhalten, Spur/Intensität setzen und vorausplanen
  const cues = [...plan.music].sort((a, b) => a.t - b.t);
  const STEP = 0.1;
  const apply = (from: number, to: number): void => {
    for (const c of cues) if (c.t >= from && c.t < to) { seq.play(c.track); if (c.i !== undefined) seq.intensity = c.i; seq.rank = c.r ?? 0; }
    tick();
  };
  apply(-1, STEP);
  for (let k = 1; k * STEP < plan.total - 0.05; k++) {
    const at = k * STEP;
    ctx.suspend(at).then(() => { apply(at, at + STEP); return ctx.resume(); }).catch(() => undefined);
  }
  const buf = await ctx.startRendering();
  const a = buf.getChannelData(0), b = buf.getChannelData(1);
  pcm = new Int16Array(a.length * 2);
  for (let i = 0; i < a.length; i++) {
    pcm[i * 2] = Math.max(-1, Math.min(1, a[i])) * 32767;
    pcm[i * 2 + 1] = Math.max(-1, Math.min(1, b[i])) * 32767;
  }
  return pcm.length;
}

function pcmChunk(from: number, len: number): string {
  const part = new Uint8Array(pcm!.buffer, from * 2, Math.min(len, pcm!.length - from) * 2);
  let s = '';
  for (let i = 0; i < part.length; i += 0x8000) s += String.fromCharCode(...part.subarray(i, i + 0x8000));
  return btoa(s);
}

win.trailer = trailer;
