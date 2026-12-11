/**
 * Titel und Spielstände: 3 Plätze mit Fortschritt, Neues Spiel (Schwierigkeit wählen), Laden, Export, Import, Löschen.
 */
import type { App } from '../app';
import type { DifficultyId, SaveData } from '../../core/save';
import { loadAllSlots, newSlot, exportSave, importSave, deleteSlot, SLOTS } from '../../platform/storage';
import { h, fmtTime, toast } from '../dom';
import { glyph } from '../glyphs';
import { t } from '../../i18n';
import { DISTRICTS } from '../../data/districts';
import { creditsScreen } from './credits';

export function titleScreen(app: App): void {
  void loadAllSlots().then((slots) => {
    const recent = slots.filter((s): s is SaveData => !!s).sort((a, b) => b.updated.localeCompare(a.updated))[0];
    const el = h('div.title-screen',
      h('div.logo', h('small', 'PROJECT:'), h('b', 'BYTE-NINJA'), h('i', 'NEON-KOWLOON 2099')),
      h('div.menu',
        recent ? h('button.btn.big', { 'data-autofocus': true, onclick: () => app.open(recent) }, t('ui.continue'), h('small', `${t('ui.slot', { n: recent.slot + 1 })} · ${t('ui.act', { n: recent.act })} · ${t('ui.level', { n: recent.level })}`)) : null,
        h('button.btn.big', { 'data-autofocus': !recent, onclick: () => slotsScreen(app) }, recent ? t('ui.slots') : t('ui.newGame')),
        h('div.row', h('button.btn.small', { onclick: () => app.openSettings() }, t('ui.settings')), h('button.btn.small', { onclick: () => creditsScreen(app, null, () => app.title()) }, t('cr.title'))),
      ),
      h('p.foot', t('ui.footer')),
      h('div.demo', t('ui.demo')),
    );
    app.show(el, {}, 'title');
    attractIdle(app, el);
  });
}

function slotsScreen(app: App): void {
  void loadAllSlots().then((slots) => {
    const cards: HTMLElement[] = [];
    for (let i = 0; i < SLOTS; i++) cards.push(slotCard(app, i, slots[i]));
    const el = h('div.slots-screen',
      h('header.bar', h('button.btn.back', { onclick: () => app.title() }, '‹ ' + t('ui.back')), h('h1', t('ui.slots'))),
      h('div.slot-row', ...cards),
    );
    app.show(el, { onBack: () => app.title() });
  });
}

function slotCard(app: App, i: number, s: SaveData | null): HTMLElement {
  const reload = () => slotsScreen(app);
  const imp = async () => {
    const d = await importSave(i);
    if (!d) { toast(t('ui.importFail'), 'bad'); return; }
    app.save = d; app.persist(); toast(t('ui.imported'), 'good'); reload();
  };
  if (!s) {
    return h('div.slot.empty',
      h('h3', t('ui.slot', { n: i + 1 })), h('p.dim', t('ui.empty')),
      h('button.btn', { 'data-autofocus': i === 0, onclick: () => diffPicker(app, i) }, t('ui.newGame')),
      h('button.btn.small', { onclick: imp }, t('ui.import')),
    );
  }
  let armed = false;
  const del = h('button.btn.small.danger', { onclick: () => {
    if (!armed) { armed = true; del.textContent = t('ui.confirmDelete'); return; }
    deleteSlot(i); toast(t('ui.deleted')); reload();
  } }, t('ui.delete'));
  const freed = s.liberated.length;
  return h('div.slot',
    h('h3', t('ui.slot', { n: i + 1 }), s.ng ? h('span.ng', 'NG+' + (s.ng > 1 ? s.ng : '')) : null),
    h('div.slot-info',
      h('div', h('b', t('ui.act', { n: s.act })), ' · ', t('diff.' + s.difficulty)),
      h('div', glyph('xp', 18), ' ', t('ui.level', { n: s.level })),
      h('div', glyph('star', 18), ' ', t('ui.missionsDone', { n: Object.keys(s.missions).length })),
      h('div', glyph('check', 18), ' ', t('ui.freed', { n: freed, m: DISTRICTS.length })),
      h('div.dim', t('ui.playTime'), ' ', fmtTime(s.stats.playTime)),
      h('div.dim.small', new Date(s.updated).toLocaleString()),
    ),
    h('button.btn', { 'data-autofocus': i === 0, onclick: () => app.open(s) }, t('ui.load')),
    h('div.row', h('button.btn.small', { onclick: () => { void exportSave(s).then((c) => toast(c ? t('ui.exportedClip') : t('ui.exported'), 'good')); } }, t('ui.export')),
      h('button.btn.small', { onclick: imp }, t('ui.import')), del),
  );
}

function diffPicker(app: App, slot: number): void {
  const ids: DifficultyId[] = ['story', 'normal', 'hard', 'nightmare'];
  const el = h('div.diff-screen',
    h('header.bar', h('button.btn.back', { onclick: () => slotsScreen(app) }, '‹ ' + t('ui.back')), h('h1', t('ui.chooseDiff'))),
    h('div.diff-row', ...ids.map((d) => h('button.diff.card', { 'data-autofocus': d === 'normal', onclick: () => {
      const s = newSlot(slot, d);
      app.open(s);
    } }, h('b', t('diff.' + d)), h('p', t('diff.' + d + '.desc'))))),
    h('p.dim.center', t('ui.diffHint')),
  );
  app.show(el, { onBack: () => slotsScreen(app) });
}

/** Anziehungsmodus: nach 12 s ohne Eingabe spielt der Bot; die erste Eingabe danach beendet nur die Demo */
const IDLE_MS = 12000;
function attractIdle(app: App, el: HTMLElement): void {
  let last = performance.now();
  const input = (e: Event) => {
    last = performance.now();
    if (app.attracting) { app.stopAttract(); e.preventDefault(); e.stopImmediatePropagation(); }
  };
  const evs = ['keydown', 'pointerdown', 'wheel', 'touchstart'] as const;
  for (const ev of evs) window.addEventListener(ev, input, { capture: true });
  const timer = window.setInterval(() => {
    if (!el.isConnected) { window.clearInterval(timer); for (const ev of evs) window.removeEventListener(ev, input, { capture: true }); app.stopAttract(); return; }
    const pad = [...(navigator.getGamepads?.() ?? [])].some((g) => g && (g.buttons.some((b) => b.pressed) || g.axes.some((a) => Math.abs(a) > 0.5)));
    if (pad) { last = performance.now(); if (app.attracting) app.stopAttract(); }
    if (!app.attracting && performance.now() - last > IDLE_MS && !document.querySelector('.settings-screen, .radio') && document.visibilityState === 'visible') app.startAttract();
    // nach 75 s neue Demo (andere Klingen, anderer Bezirk)
    if (app.attracting && performance.now() - last > IDLE_MS + 75000) { last = performance.now() - IDLE_MS; app.stopAttract(); app.startAttract(); }
  }, 500);
}
