/**
 * Ablauf außerhalb des Einsatzes: Titel → Spielstände → Stadtkarte ⇄ Unterschlupf → Briefing → Einsatz → Ergebnis.
 * Hält Spielstand und Einstellungen, speichert nach jeder Änderung, startet die RunScene mit der passenden RunConfig.
 */
import type Phaser from 'phaser';
import type { SaveData, Settings } from '../core/save';
import type { MissionDef } from '../core/types';
import { ensureCampaign, finishMission, addScore, type Report, type RunResult } from '../core/campaign';
import { writeSlot, writeSettings } from '../platform/storage';
import { audio } from '../audio/audio';
import type { Track } from '../audio/api';
import { runConfigFor } from '../game/mission';
import type { RunScene, RunConfig } from '../game/run';
import type { Theme } from '../core/levelgen';
import { KATANAS } from '../data/katanas';
import { gadgetById } from '../data/gadgets';
import { ARENA_WAVES } from '../core/waves';
import { renderSettingsFrom } from '../render/renderer';
import { nav, type NavScope } from './nav';
import { closeRadio } from './radio';
import { h, toast } from './dom';
import { t } from '../i18n';
import { titleScreen } from './screens/title';
import { mapScreen } from './screens/map';
import { hubScreen, type HubTab } from './screens/hub';
import { briefingScreen } from './screens/briefing';
import { resultsScreen } from './screens/results';
import { settingsScreen } from './screens/settings';

export class App {
  root: HTMLElement;
  save: SaveData | null = null;
  screen: HTMLElement | null = null;
  /** Letztes Ergebnis (die Karte zeigt Ausbreitung/Befreiung als Animation) */
  lastReport: Report | null = null;
  /** Auf der Karte gewählter Bezirk */
  district = 'markt';
  private pauseEl: HTMLElement | null = null;
  private pauseScope: NavScope | null = null;

  constructor(public game: Phaser.Game, public settings: Settings) {
    this.root = document.getElementById('ui')!;
    nav.init();
  }

  // ---------------------------------------------------------------- Bildschirme
  /** Bildschirm wechseln: altes Element raus, neues rein, Fokus-Bereich setzen */
  show(el: HTMLElement, scope: Omit<NavScope, 'root'> = {}, music?: Track): void {
    closeRadio();
    this.stopAttract();
    this.screen?.remove();
    this.screen = el;
    el.classList.add('screen');
    this.root.appendChild(el);
    nav.replace({ root: el, ...scope });
    if (music) audio.music(music);
  }
  /** Bildschirm neu zeichnen, ohne den Fokus zu verlieren (Index des fokussierten Elements bleibt) */
  refresh(build: () => HTMLElement, scope: Omit<NavScope, 'root'> = {}): void {
    const list = nav.focusables();
    const idx = list.indexOf(document.activeElement as HTMLElement);
    const key = (document.activeElement as HTMLElement)?.dataset?.key;
    const scrollers = this.screen ? Array.from(this.screen.querySelectorAll<HTMLElement>('.scroll')).map((e) => e.scrollTop) : [];
    const el = build();
    this.screen?.remove();
    this.screen = el;
    el.classList.add('screen', 'noanim');
    this.root.appendChild(el);
    nav.replace({ root: el, ...scope });
    el.querySelectorAll<HTMLElement>('.scroll').forEach((s, i) => { s.scrollTop = scrollers[i] ?? 0; });
    requestAnimationFrame(() => {
      const byKey = key ? el.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) : null;
      const now = nav.focusables();
      (byKey ?? now[Math.min(idx, now.length - 1)] ?? now[0])?.focus({ preventScroll: true });
    });
  }
  persist(): void { if (this.save) writeSlot(this.save); }
  saveSettings(): void { writeSettings(this.settings); }

  /** zuletzt gezeigter Menü-Bildschirm (zum Neuzeichnen nach Sprachwechsel) */
  last: () => void = () => this.title();
  title(): void { this.last = () => this.title(); titleScreen(this); }
  open(save: SaveData): void {
    this.save = save;
    ensureCampaign(save);
    this.persist();
    this.map();
  }
  map(): void { this.last = () => this.map(); mapScreen(this); }
  hub(tab: HubTab = 'workshop'): void { this.last = () => this.hub(tab); hubScreen(this, tab); }
  briefing(m: MissionDef): void { this.last = () => this.briefing(m); briefingScreen(this, m); }
  openSettings(): void { const lang = this.settings.lang; settingsScreen(this, () => { if (this.settings.lang !== lang) this.last(); }); }

  // ---------------------------------------------------------------- Einsatz
  play(m: MissionDef, opts: { bot?: boolean } = {}): void {
    this.stopAttract();
    const s = this.save!;
    closeRadio();
    this.screen?.remove(); this.screen = null;
    nav.clear();
    document.body.classList.add('inrun');
    const started = performance.now();
    const cfg = runConfigFor(s, m, this.settings, {
      bot: opts.bot,
      keys: this.settings.keys,
      colorblind: this.settings.colorblind,
      hitstop: this.settings.hitstop,
      aimAssist: this.settings.aimAssist,
      touch: this.settings.touch,
      showFps: this.settings.showFps,
      prompts: this.settings.prompts,
      hints: s.stats.missions < 4 || (m.type === 'stealth' && !s.flags.hint_stealth),
      onEnd: (r) => this.endRun(m, r, (performance.now() - started) / 1000),
    });
    this.game.scene.start('run', cfg);
    const sc = this.runScene();
    if (sc) sc.onPause = () => this.togglePause();
  }
  runScene(): RunScene | null { return (this.game.scene.getScene('run') as RunScene) ?? null; }

  private endRun(m: MissionDef, r: RunResult, _real: number): void {
    this.closePause();
    this.game.scene.stop('run');
    document.body.classList.remove('inrun');
    const s = this.save!;
    if (m.type === 'training') { this.hub('training'); return; }
    if (m.type === 'stealth') s.flags.hint_stealth = 1;
    const rep = finishMission(s, m, r);
    if (r.win) addScore(s, m.id.startsWith('op_') ? 'ops' : m.id, r.score, r.rank, r.time);
    if (m.type === 'endless') addScore(s, 'endless', r.wave * 1000 + r.kills, r.rank, r.time);
    this.lastReport = rep;
    this.persist();
    resultsScreen(this, m, r, rep);
    for (const a of rep.achievements) setTimeout(() => { toast(t('ui.achievement', { n: t('a.' + a + '.name') }), 'gold'); audio.sfx('achievement'); }, 900);
  }

  // ---------------------------------------------------------------- Anziehungsmodus (Titel)
  attracting = false;
  /** Bot spielt im Hintergrund des Titels; jede Eingabe beendet die Demo */
  startAttract(): void {
    if (this.attracting || document.hidden) return;
    this.attracting = true;
    document.body.classList.add('attract');
    const st = this.settings;
    audio.setVolumes(st.music, st.sfx * 0.25, st.voice);
    const r = Math.floor(Math.random() * 1e6);
    const themes: Theme[] = ['market', 'downtown', 'harbor', 'industry', 'slums', 'rail', 'rooftop', 'core'];
    const k1 = KATANAS[r % KATANAS.length], k2 = KATANAS[(r + 1 + ((r >> 4) % (KATANAS.length - 1))) % KATANAS.length];
    const cfg: RunConfig = {
      seed: r, level: { seed: r % 997, theme: themes[r % themes.length], layout: 'arena' }, mode: 'waves',
      katanas: [k1, k2].map((def) => ({ def, evo: 1 + (r % 2), cd: [0, 0] as [number, number], use: 0 })),
      gadgets: ['emp', 'decoy'].map((id) => ({ def: gadgetById(id), level: 2, charges: gadgetById(id).charges[1], cd: gadgetById(id).cd[1] })),
      waves: ARENA_WAVES, loopWaves: true, bot: true, music: 'title', render: renderSettingsFrom(st),
      onEnd: () => { if (!this.attracting) return; this.stopAttract(); this.startAttract(); },
    };
    this.game.scene.start('run', cfg);
  }
  stopAttract(): void {
    if (!this.attracting) return;
    this.attracting = false;
    document.body.classList.remove('attract');
    this.game.scene.stop('run');
    const st = this.settings;
    audio.setVolumes(st.music, st.sfx, st.voice);
  }

  // ---------------------------------------------------------------- Pause
  togglePause(): void { if (this.pauseEl) this.closePause(); else this.openPause(); }
  private openPause(): void {
    const sc = this.runScene();
    if (!sc || !sc.scene.isActive()) return;
    sc.setPaused(true);
    const close = () => this.closePause();
    const el = h('div.pause.screen',
      h('div.pause-box',
        h('h2', t('ui.paused')),
        h('button.btn', { 'data-autofocus': true, onclick: close }, t('ui.resume')),
        h('button.btn', { onclick: () => settingsScreen(this) }, t('ui.settings')),
        h('button.btn', { onclick: () => { this.closePause(); sc.abort(); } }, t('ui.abort')),
      ));
    this.pauseEl = el;
    this.root.appendChild(el);
    this.pauseScope = { root: el, onBack: close, escByGame: true };
    nav.push(this.pauseScope);
  }
  private closePause(): void {
    if (!this.pauseEl) return;
    this.pauseEl.remove(); this.pauseEl = null;
    if (this.pauseScope) nav.pop(this.pauseScope);
    this.pauseScope = null;
    this.runScene()?.setPaused(false);
  }
}
