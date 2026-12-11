/** Gemeinsame Bausteine der Kampagnen-Bildschirme: Kopfleiste mit Währungen und Stufe, Belohnungs-Chips. */
import type { App } from '../app';
import type { MissionDef } from '../../core/types';
import { h, fmtNum, fmtTime } from '../dom';
import { glyph } from '../glyphs';
import { t } from '../../i18n';
import { xpFor } from '../../core/save';

export function currencies(app: App): HTMLElement {
  const s = app.save!;
  const xp = xpFor(s.level);
  return h('div.cur',
    h('span.c-lv', { title: t('ui.xp') }, glyph('xp', 18), h('b', t('ui.level', { n: s.level })), h('i.xpbar', h('i', { style: `width:${Math.round((s.xp / xp) * 100)}%` }))),
    h('span', { title: t('ui.credits') }, glyph('credits', 18), h('b', fmtNum(s.credits))),
    h('span', { title: t('ui.frags') }, glyph('frags', 18), h('b', fmtNum(s.frags))),
    h('span', { title: t('ui.keys') }, glyph('keys', 18), h('b', String(s.keys))),
  );
}
export function topBar(app: App, title: string, back?: () => void, extra?: HTMLElement | null): HTMLElement {
  return h('header.bar',
    back ? h('button.btn.back', { onclick: back }, '‹ ' + t('ui.back')) : null,
    h('h1', title),
    extra ?? null,
    currencies(app),
    h('button.btn.small.gear', { 'aria-label': t('ui.settings'), title: t('ui.settings'), onclick: () => app.openSettings() }, '⚙'),
  );
}
export function missionName(m: MissionDef): string {
  if (m.id.startsWith('op_')) return t('m.op.name', { d: t('d.' + m.district + '.name') });
  if (m.type === 'training' || m.type === 'endless') return t('m.' + m.type + '.name');
  return t('m.' + m.id + '.name');
}
export function challengeText(kind: string, v: number, par: number): string {
  return t('ch.' + kind, { v, t: fmtTime(kind === 'time' ? v || par : v) });
}
export function rewardChips(m: MissionDef): HTMLElement {
  const r = m.reward;
  return h('div.chips',
    h('span.chip', glyph('credits', 18), fmtNum(r.credits)),
    r.frags ? h('span.chip', glyph('frags', 18), String(r.frags)) : null,
    r.keys ? h('span.chip.gold', glyph('keys', 18), String(r.keys)) : null,
    r.katana ? h('span.chip.gold', '⚡ ', t('k.' + r.katana + '.name')) : null,
    r.gadget ? h('span.chip.cy', glyph(r.gadget, 18), t('g.' + r.gadget + '.name')) : null,
  );
}
