/**
 * Einstellungen als Ebene über dem aktuellen Bildschirm (auch aus dem Pausemenü):
 * Ton, Grafik, Steuerung (Tasten neu belegen), Touch-Layout, Barrierefreiheit, Spiel (Sprache, Schwierigkeit).
 * Jede Änderung wirkt sofort und wird gespeichert.
 */
import type { App } from '../app';
import type { DifficultyId } from '../../core/save';
import { freshSettings } from '../../core/save';
import { ACTIONS, DEFAULT_KEYS, keyLabel, rebind, type Action } from '../../input/keys';
import { DIFFICULTIES } from '../../core/world';
import { h } from '../dom';
import { nav, type NavScope } from '../nav';
import { t } from '../../i18n';
import { audio } from '../../audio/audio';
import { applySettings } from '../settings-apply';

export type SetTab = 'audio' | 'video' | 'controls' | 'touch' | 'access' | 'game';
const TABS: SetTab[] = ['audio', 'video', 'controls', 'touch', 'access', 'game'];
let tab: SetTab = 'audio';

type NumKey = 'music' | 'sfx' | 'voice' | 'shake' | 'hitstop' | 'aimAssist' | 'textSize';
type BoolKey = 'bloom' | 'scanlines' | 'chroma' | 'calm' | 'colorblind' | 'dmgNumbers' | 'vibration' | 'showFps' | 'rain' | 'lights';

export function settingsScreen(app: App, back?: () => void): void {
  const s = app.settings;
  const root = h('div.screen.settings-screen.overlay');
  let capture: ((e: KeyboardEvent | MouseEvent) => void) | null = null;
  const changed = (redraw = false) => {
    applySettings(s, app.runScene()?.scene.isActive() ? app.runScene() : null);
    app.saveSettings();
    if (redraw) draw();
  };
  const close = () => {
    stopCapture();
    nav.pop(scope);
    root.remove();
    back?.();
  };
  const scope: NavScope = { root, onBack: () => (capture ? stopCapture(true) : close()), onTab: (d) => { tab = TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length]; draw(); } };

  // ---------------------------------------------------------------- Bausteine
  const row = (label: string, ctl: HTMLElement, hint?: string) => h('div.set-row', h('div.set-l', h('b', label), hint ? h('small', hint) : null), ctl);
  const slider = (k: NumKey, min: number, max: number, step: number, fmt: (v: number) => string, onSet?: () => void) => {
    const out = h('span.val', fmt(s[k]));
    const inp = h<'input'>('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(s[k]), 'data-key': 'r-' + k, 'aria-label': t('set.' + k) });
    inp.addEventListener('input', () => { s[k] = Number(inp.value); out.textContent = fmt(s[k]); changed(); onSet?.(); });
    return row(t('set.' + k), h('div.set-c', inp, out), t('set.' + k + '.hint'));
  };
  const toggle = (k: BoolKey) => row(t('set.' + k),
    h('button.btn.small.tgl' + (s[k] ? '.on' : ''), { 'data-key': 'b-' + k, 'aria-pressed': String(s[k]), onclick: () => { s[k] = !s[k]; changed(true); } }, s[k] ? t('ui.on') : t('ui.off')),
    t('set.' + k + '.hint'));
  const cycle = <T extends string>(key: string, vals: readonly T[], cur: T, label: (v: T) => string, set: (v: T) => void, hint?: string) => row(t(key),
    h('button.btn.small.cyc', { 'data-key': 'c-' + key, onclick: () => { set(vals[(vals.indexOf(cur) + 1) % vals.length]); changed(true); } }, '‹ ', label(cur), ' ›'), hint);
  const pct = (v: number) => Math.round(v * 100) + ' %';

  // ---------------------------------------------------------------- Tastenbelegung
  const keyName = (c: string) => (c.startsWith('Mouse') || c === 'Space' ? t('key.' + c) : keyLabel(c));
  let waiting: { a: Action; i: number } | null = null;
  function stopCapture(cancel = false): void {
    if (!capture) return;
    window.removeEventListener('keydown', capture, true);
    window.removeEventListener('mousedown', capture, true);
    capture = null; waiting = null;
    if (cancel) draw();
  }
  const startCapture = (a: Action, i: number) => {
    stopCapture();
    waiting = { a, i };
    capture = (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      let code = '';
      if (e instanceof KeyboardEvent) { if (e.code === 'Escape') { stopCapture(true); return; } code = e.code; }
      else code = 'Mouse' + e.button;
      if (!code) return;
      rebind(s.keys, a, i, code);
      stopCapture();
      changed(true);
      audio.sfx('confirm');
    };
    // ein Tick Abstand, damit der auslösende Klick nicht gleich als Taste zählt
    setTimeout(() => { if (!capture) return; window.addEventListener('keydown', capture, true); window.addEventListener('mousedown', capture, true); }, 50);
    draw();
  };
  const keyRows = () => ACTIONS.filter((a) => a !== 'debug').map((a) => h('div.key-row',
    h('b', t('ac.' + a)),
    ...[0, 1].map((i) => {
      const on = waiting?.a === a && waiting.i === i;
      return h('button.btn.small.key' + (on ? '.wait' : ''), { 'data-key': `k-${a}-${i}`, onclick: () => startCapture(a, i) }, on ? t('set.pressKey') : keyName(s.keys[a][i] ?? ''));
    })));

  // ---------------------------------------------------------------- Touch-Vorschau
  const touchPreview = () => {
    const l = s.touch;
    return h('div.tprev' + (l.left ? '.lefty' : ''), { style: `--ts:${l.size};--to:${l.opacity};--tx:${l.offX}px;--ty:${l.offY}px` },
      h('div.tp-stick'), h('div.tp-btns', ...['⚔', '»', '★', '◆', '◇'].map((g) => h('span', g))), h('small', t('set.touchPreview')));
  };
  const touchSlider = (k: 'size' | 'opacity' | 'offX' | 'offY', min: number, max: number, step: number, fmt: (v: number) => string) => {
    const out = h('span.val', fmt(s.touch[k]));
    const inp = h<'input'>('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(s.touch[k]), 'data-key': 't-' + k, 'aria-label': t('set.t.' + k) });
    inp.addEventListener('input', () => {
      s.touch[k] = Number(inp.value); out.textContent = fmt(s.touch[k]); changed();
      const p = root.querySelector<HTMLElement>('.tprev');
      if (p) { p.style.setProperty('--ts', String(s.touch.size)); p.style.setProperty('--to', String(s.touch.opacity)); p.style.setProperty('--tx', s.touch.offX + 'px'); p.style.setProperty('--ty', s.touch.offY + 'px'); }
    });
    return row(t('set.t.' + k), h('div.set-c', inp, out));
  };

  // ---------------------------------------------------------------- Reiter
  const body = (): HTMLElement[] => {
    switch (tab) {
      case 'audio': return [
        slider('music', 0, 1, 0.05, pct), slider('sfx', 0, 1, 0.05, pct, () => audio.sfx('hit', { vol: 0.8 })), slider('voice', 0, 1, 0.05, pct, () => audio.voice('Byte', 'byte')),
      ];
      case 'video': return [
        toggle('bloom'), toggle('scanlines'), toggle('chroma'), toggle('rain'), toggle('lights'), toggle('dmgNumbers'),
        slider('shake', 0, 1, 0.1, pct), toggle('showFps'),
      ];
      case 'controls': return [
        slider('aimAssist', 0, 1, 0.1, pct), slider('hitstop', 0, 1, 0.1, pct),
        cycle('set.prompts', ['auto', 'kb', 'pad', 'touch'] as const, s.prompts, (v) => t('set.prompts.' + v), (v) => { s.prompts = v; }, t('set.prompts.hint')),
        toggle('vibration'),
        h('h3', t('set.keys'), h('button.btn.small.ghost', { 'data-key': 'k-reset', onclick: () => { s.keys = structuredClone(DEFAULT_KEYS); changed(true); } }, t('set.reset'))),
        h('div.keys', ...keyRows()),
        h('p.dim.small', t('set.padInfo')),
      ];
      case 'touch': return [
        touchPreview(),
        touchSlider('size', 0.7, 1.5, 0.05, pct), touchSlider('opacity', 0.25, 1, 0.05, pct),
        touchSlider('offX', -80, 80, 4, (v) => v + ' px'), touchSlider('offY', -80, 80, 4, (v) => v + ' px'),
        row(t('set.t.left'), h('button.btn.small.tgl' + (s.touch.left ? '.on' : ''), { 'data-key': 't-left', 'aria-pressed': String(s.touch.left), onclick: () => { s.touch.left = !s.touch.left; changed(true); } }, s.touch.left ? t('ui.on') : t('ui.off')), t('set.t.left.hint')),
        h('button.btn.small.ghost', { 'data-key': 't-reset', onclick: () => { s.touch = freshSettings().touch; changed(true); } }, t('set.reset')),
      ];
      case 'access': return [
        slider('textSize', 0.85, 1.4, 0.05, pct), toggle('colorblind'), toggle('calm'),
        h('p.dim.small', t('set.accessInfo')),
      ];
      case 'game': {
        const sv = app.save;
        return [
          cycle('set.lang', ['auto', 'de', 'en'] as const, s.lang, (v) => t('set.lang.' + v), (v) => { s.lang = v; }),
          sv ? cycle('set.difficulty', DIFFICULTIES.map((d) => d.id as DifficultyId), sv.difficulty, (v) => t('diff.' + v), (v) => { sv.difficulty = v; app.persist(); }, t('set.difficulty.hint')) : row(t('set.difficulty'), h('span.dim', t('set.difficulty.none'))),
          h('button.btn.small.danger', { 'data-key': 'all-reset', onclick: () => { const keep = s.lang; Object.assign(s, freshSettings(), { lang: keep }); changed(true); } }, t('set.resetAll')),
        ];
      }
    }
  };
  const draw = () => {
    const focus = (document.activeElement as HTMLElement | null)?.dataset?.key;
    root.replaceChildren(
      h('header.bar', h('button.btn.back', { onclick: close }, '‹ ' + t('ui.back')), h('h1', t('ui.settings'))),
      h('nav.tabs', ...TABS.map((x) => h('button.tab' + (x === tab ? '.on' : ''), { 'data-key': 'tab-' + x, onclick: () => { tab = x; draw(); } }, t('set.tab.' + x)))),
      h('div.scroll.set-body.set-' + tab, ...body()),
    );
    requestAnimationFrame(() => {
      const el = (focus && root.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)) || root.querySelector<HTMLElement>('.tab.on');
      el?.focus({ preventScroll: true });
    });
  };
  draw();
  app.root.appendChild(root);
  nav.push(scope);
}
