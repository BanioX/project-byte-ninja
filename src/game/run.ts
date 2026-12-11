/**
 * Ein Einsatz im Spiel: Phaser-Szene mit fester Logik-Schrittweite (60 Hz), Darstellung, Eingabe, HUD, Ton.
 * Die Szene kennt nur World/Renderer/Input; Missionsregeln kommen über RunConfig (Wellen, Ziele, Ende).
 */
import Phaser from 'phaser';
import { World, DIFFICULTIES, type WorldOpts } from '../core/world';
import { generateLevel, type GenOpts } from '../core/levelgen';
import { WaveDirector, type WaveSpec } from '../core/waves';
import { MissionRules, rateMission, type RulesSpec } from '../core/objectives';
import { emptyIntent, type Intent } from '../core/intent';
import { Renderer, defaultRenderSettings, type RenderSettings } from '../render/renderer';
import { Input } from '../input/input';
import { touch, isTouchDevice, type TouchLayout } from '../input/touch';
import type { Device } from '../input/input';
import { Hud } from '../ui/run/hud';
import { audio } from '../audio/audio';
import { haptic } from '../platform/storage';
import { t } from '../i18n';
import type { MissionType } from '../core/types';
import type { KatanaRun, GadgetRun, PlayerStats } from '../core/entities';
import type { Track } from '../audio/api';
import { Bot } from '../core/bot';

export const STEP = 1 / 60;

export interface RunConfig {
  seed: number;
  level: GenOpts;
  mode: MissionType;
  difficulty?: string;
  katanas: KatanaRun[];
  gadgets: GadgetRun[];
  stats?: PlayerStats;
  /** Einsatz-Regeln; ohne Angabe: Wellen aus `waves` */
  rules?: RulesSpec;
  waves?: WaveSpec[];
  loopWaves?: boolean;
  infection?: number;
  ng?: number;
  music?: Track;
  render?: RenderSettings;
  /** Bot spielt (Anziehungsmodus, Tests, Trailer) */
  bot?: boolean;
  /** Tastenbelegung aus den Einstellungen */
  keys?: Record<string, string[]>;
  colorblind?: boolean;
  /** Spielgefühl und Bedienung aus den Einstellungen */
  hitstop?: number;
  aimAssist?: number;
  touch?: TouchLayout;
  showFps?: boolean;
  /** Tastenhinweise erzwingen */
  prompts?: 'auto' | Device;
  /** Steuerungshinweise (erste Einsätze) */
  hints?: boolean;
  /** Ende melden (gewonnen/verloren) */
  onEnd?: (r: RunResult) => void;
}
export type { RunResult } from '../core/campaign';
import type { RunResult } from '../core/campaign';

export class RunScene extends Phaser.Scene {
  world!: World;
  rend!: Renderer;
  input2!: Input;
  hud!: Hud;
  cfg!: RunConfig;
  director: WaveDirector | null = null;
  rules!: MissionRules;
  bot: Bot | null = null;
  private acc = 0;
  private intent: Intent = emptyIntent();
  paused = false;
  /** Zeitraffer für Tests (Schritte pro Bild) */
  speed = 1;
  private rotCd = 0;
  private ended = false;
  /** Zeitpunkt (performance.now) der Ergebnis-Meldung, vorher zeigt das Banner */
  private endAt = -1;
  private endResult: RunResult | null = null;
  private debugEl: HTMLElement | null = null;
  private fpsAcc = 0; private fpsN = 0; private fps = 60;
  onPause: (() => void) | null = null;
  constructor() { super('run'); }

  init(cfg: RunConfig): void { this.hintsShown = new Set(); this.hintNext = 0; this.cfg = cfg; this.ended = false; this.endAt = -1; this.endResult = null; this.acc = 0; this.paused = false; }

  create(): void {
    const cfg = this.cfg;
    const level = generateLevel(cfg.level);
    const diff = DIFFICULTIES.find((d) => d.id === cfg.difficulty) ?? DIFFICULTIES[1];
    const opts: WorldOpts = { seed: cfg.seed, diff, katanas: cfg.katanas, gadgets: cfg.gadgets, stats: cfg.stats, mode: cfg.mode, infection: cfg.infection, ng: cfg.ng, hitstopScale: cfg.hitstop, assist: cfg.aimAssist };
    this.world = new World(level, opts);
    const spec: RulesSpec = cfg.rules ?? { type: cfg.loopWaves ? 'endless' : cfg.mode, size: cfg.waves?.length ?? 6, mix: [['homebot', 3], ['swarm', 3]], par: 240, waves: cfg.waves };
    this.rules = new MissionRules(this.world, spec);
    this.rules.setup();
    this.rend = new Renderer(this, this.world, cfg.render ?? defaultRenderSettings());
    this.rend.onSfx = (s, o) => audio.sfx(s, o);
    this.rend.onText = (k, v) => this.onText(k, v);
    this.rend.onRumble = (s, ms) => { haptic(s, ms); this.rumble(s, ms); };
    this.input2 = new Input(this.game.canvas);
    if (cfg.keys) Object.assign(this.input2.keys, cfg.keys);
    this.input2.toCam = (x, y) => {
      const cam = this.cameras.main;
      const sx = x * (this.scale.width / this.game.canvas.getBoundingClientRect().width), sy = y * (this.scale.height / this.game.canvas.getBoundingClientRect().height);
      const p = cam.getWorldPoint(sx, sy);
      return [p.x, p.y];
    };
    const ui = document.getElementById('ui')!;
    this.hud = new Hud(ui);
    this.hud.colorblind = !!cfg.colorblind;
    if (cfg.keys) this.hud.keys = cfg.keys;
    if (cfg.touch) touch.layout = { ...cfg.touch };
    if (isTouchDevice()) { touch.mount(ui); touch.show(true); }
    if (cfg.showFps && !this.debugEl) this.toggleDebug();
    this.bot = cfg.bot ? new Bot(0.85, cfg.seed + 1) : null;
    this.director = this.rules.director;
    this.world.onKill = () => undefined;
    this.layout();
    this.scale.on('resize', this.layout, this);
    audio.music(cfg.music ?? 'action');
    this.events.once('shutdown', () => this.cleanup());
    (window as unknown as { bn: Record<string, unknown> }).bn = Object.assign((window as unknown as { bn?: Record<string, unknown> }).bn ?? {}, { scene: this, world: this.world, fast: (s: number) => this.fast(s) });
  }

  private layout(): void {
    const w = this.scale.width, h = this.scale.height;
    // Ziel: ca. 360 Weltpixel hoch sichtbar
    const zoom = h / 320;
    this.rend.baseZoom = zoom;
    this.rend.resize(w / zoom, h / zoom);
    this.cameras.main.setSize(w, h);
  }

  private rumble(s: number, ms: number): void {
    try {
      const pads = navigator.getGamepads?.() ?? [];
      for (const p of pads) {
        const act = (p as Gamepad & { vibrationActuator?: { playEffect: (t: string, o: object) => Promise<unknown> } } | null)?.vibrationActuator;
        if (act) void act.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: Math.min(1, s * 1.3) }).catch(() => undefined);
      }
    } catch { /* egal */ }
  }

  private onText(k: string, v: number): void {
    if (k === 'wave') this.hud.showBanner(t('run.wave', { n: v }), this.director ? `${v} / ${this.director.total}` : '', 1400);
    else if (k === 'tacticOn') this.hud.showBanner(t('run.tactic'), t('run.tacticHint'), 900);
    else if (k === 'relayCut') this.hud.showBanner(t('run.relay'), '', 1000);
    else if (k === 'bossPhase') { const b = this.world.enemies.find((e) => e.alive && e.boss); if (b) this.hud.showBanner(t('b.' + b.boss!.id + '.name'), t('b.' + b.boss!.id + '.p' + v), 1800); }
    else if (k === 'bossOpen') this.hud.showBanner('', t('run.bossOpen'), 700);
    else if (k === 'bossShield') this.hud.showBanner('', t('run.bossShield'), 1400);
    else if (k === 'bossShieldDown') this.hud.showBanner('', t('run.bossShieldDown'), 1200);
  }

  /** Logik schneller laufen lassen (Tests): s Sekunden sofort simulieren */
  fast(s: number): void { const n = Math.round(s / STEP); for (let i = 0; i < n; i++) this.tick(this.intent); }

  private tick(intent: Intent): void {
    if (this.bot) intent = this.bot.think(this.world, STEP);
    this.world.step(STEP, intent);
    this.rules.update(STEP * this.world.slow);
    if (!this.ended) this.checkEnd();
  }

  /** Pause umschalten (Menü über dem Spiel) */
  setPaused(p: boolean): void { this.paused = p; audio.setPaused(p); }
  /** Einsatz abbrechen: zählt als verloren */
  abort(): void {
    if (this.ended) return;
    this.rules.lose = true; this.rules.loseWhy = 'obj.lose.abort';
    this.world.player.state = 'dead'; this.world.player.st = 2;
    this.setPaused(false);
    this.checkEnd();
  }

  private checkEnd(): void {
    const w = this.world, p = w.player;
    const ru = this.rules;
    const lose = ru.lose && (p.state !== 'dead' || p.st > 1.6);
    const win = ru.win;
    if (!lose && !win) return;
    this.ended = true;
    const rate = rateMission({ type: ru.spec.type, time: ru.timer, par: ru.spec.par, dmgTaken: p.dmgTaken, maxHp: p.maxHp, style: p.styleTotal, maxCombo: p.maxCombo, alarms: w.alarms, detected: w.detected, takedowns: p.takedowns, kills: w.kills });
    const r: RunResult = { win: !!win, why: ru.loseWhy, time: ru.timer, kills: w.kills, maxCombo: p.maxCombo, style: p.styleTotal, perfects: p.perfects, finishers: p.finishers, takedowns: p.takedowns, dmgTaken: p.dmgTaken, alarms: w.alarms, detected: w.detected, copies: w.copiesMade, copiesStopped: w.copiesStopped, swaps: p.swaps, gadgets: p.gadgetUses, rank: win ? rate.rank : 'D', score: win ? rate.score : 0, wave: ru.done, dashes: p.dashes, hacks: p.hacks, launches: p.launches, airHits: p.airHitsTotal, ults: p.ults, useKatana: [p.katanas[0]?.use ?? 0, p.katanas[1]?.use ?? 0], seen: [...new Set(w.enemies.filter((e) => e.def).map((e) => e.def.id))] };
    if (win) { this.hud.showBanner(t('run.clear'), t('run.rank', { r: r.rank }), 2400); audio.sfx('victory'); w.player.state = 'victory'; }
    else { this.hud.showBanner(t('run.down'), ru.loseWhy ? t(ru.loseWhy) : '', 2400); audio.sfx('fail'); }
    this.endAt = performance.now() + 2200; this.endResult = r;
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    const inp = this.input2;
    this.fpsAcc += dt; this.fpsN++; if (this.fpsAcc > 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    if (inp.pause()) { this.onPause?.(); }
    if (inp.debug()) this.toggleDebug();
    if (this.paused) { inp.endFrame(); return; }
    if (this.endResult && performance.now() >= this.endAt) {
      // außerhalb des Phaser-Takts melden: der Empfänger darf die Szene beenden
      { const r = this.endResult; this.endResult = null; setTimeout(() => this.cfg.onEnd?.(r), 0); }
    }
    this.rotCd -= dt;
    const r = inp.rotate();
    if (r && this.rotCd <= 0) { this.rend.turn(r); this.rotCd = 0.25; }
    inp.poll(this.rend.view, this.world.player.x, this.world.player.y, this.intent);
    this.acc += dt * this.speed;
    let first = true;
    while (this.acc >= STEP) {
      this.tick(this.intent);
      if (first) { first = false; clearEdges(this.intent); }
      this.acc -= STEP;
    }
    inp.endFrame();
    this.rend.update(dt);
    this.hud.device = this.cfg.prompts && this.cfg.prompts !== 'auto' ? this.cfg.prompts : inp.device;
    this.hud.update(this.world, dt);
    // Einsatzziel
    const ov = this.rules.view();
    let objText = ov.key ? t(ov.key, ov.vars) : '';
    if (ov.timer >= 0) objText += `  ${Math.floor(ov.timer / 60)}:${String(Math.floor(ov.timer % 60)).padStart(2, '0')}`;
    if (ov.bar >= 0) objText += `  ${Math.round(ov.bar * 100)}%`;
    this.hud.setObjective(objText);
    this.rend.target = this.rules.target();
    touch.setUltReady(this.world.player.ult >= 100);
    // Musik folgt dem Kampf
    const w = this.world;
    if (this.cfg.hints) this.updateHints(w);
    audio.setIntensity(Math.min(1, w.alive / 40 + (w.player.combo > 10 ? 0.2 : 0)));
    audio.setRank(w.player.rank);
    audio.setOverclock(w.player.overclock > 0);
    if (w.mode === 'stealth') audio.setAlarm(w.alarm > 0 ? 2 : w.enemies.some((e) => e.alive && e.detect > 0.15) ? 1 : 0);
    if (this.debugEl) this.debugEl.textContent = `FPS ${this.fps.toFixed(0)}  Gegner ${w.alive}  Partikel ${this.rend.parts.alive}  Geschosse ${w.projs.filter((q) => q.alive).length}  Zeit ${w.time.toFixed(1)}  Welle ${(this.director?.wave ?? 0) + 1}`;
  }
  // ---------------------------------------------------------------- Steuerungshinweise
  private hintsShown = new Set<string>();
  private hintNext = 0;
  private updateHints(w: World): void {
    if (w.time < this.hintNext || this.ended) return;
    const p = w.player, hud = this.hud, touchDev = hud.device === 'touch';
    const k = (a: string) => hud.keyName(a);
    const list: [string, () => boolean, () => string][] = [
      ['move', () => w.time > 1, () => touchDev ? t('hint.move.touch') : t('hint.move', { m: hud.moveName(), a: k('attack') })],
      ['dash', () => w.time > 8, () => touchDev ? t('hint.dash.touch') : t('hint.dash', { d: k('dash') })],
      ['copy', () => w.enemies.some((e) => e.alive && e.state === 'copying'), () => t('hint.copy')],
      ['air', () => p.kills >= 6, () => touchDev ? t('hint.air.touch') : t('hint.air', { l: k('launcher'), s: k('slam') })],
      ['skills', () => w.time > 26 || p.kills >= 14, () => touchDev ? t('hint.skills.touch') : t('hint.skills', { a: k('skill1'), b: k('skill2'), u: k('ult') })],
      ['swap', () => p.katanas.length > 1 && w.time > 42, () => touchDev ? t('hint.swap.touch') : t('hint.swap', { s: k('swap') })],
      ['gadget', () => w.time > 58 && p.gadgets.length > 0, () => touchDev ? t('hint.gadget.touch') : t('hint.gadget', { g: k('gadget1') })],
      ['tactic', () => w.mode === 'stealth' && w.time > 4, () => touchDev ? t('hint.tactic.touch') : t('hint.tactic', { t: k('tactic'), i: k('interact') })],
    ];
    for (const [id, cond, text] of list) {
      if (this.hintsShown.has(id) || !cond()) continue;
      this.hintsShown.add(id);
      hud.showHint(text(), 6500);
      this.hintNext = w.time + 7;
      return;
    }
  }

  toggleDebug(): void {
    if (this.debugEl) { this.debugEl.remove(); this.debugEl = null; return; }
    this.debugEl = document.createElement('div'); this.debugEl.className = 'debug';
    document.getElementById('ui')!.appendChild(this.debugEl);
  }
  private cleanup(): void {
    this.scale.off('resize', this.layout, this);
    this.input2.destroy();
    this.hud.destroy();
    this.debugEl?.remove(); this.debugEl = null;
    touch.unmount();
    this.rend.destroy();
  }
}

function clearEdges(i: Intent): void {
  i.attackP = i.attackR = i.launcher = i.slam = i.dash = i.skill1 = i.skill2 = i.ult = i.gadget1 = i.gadget2 = i.swap = i.interact = i.tactic = false;
}
