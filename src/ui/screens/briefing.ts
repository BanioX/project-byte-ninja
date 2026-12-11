/**
 * Briefing: Einsatzart, Ziel, Herausforderungen, Belohnung, Ausrüstung (2 Katanas, 2 Gadgets) wählen, Start.
 */
import type { App } from '../app';
import type { MissionDef } from '../../core/types';
import { h, spinner, fmtTime } from '../dom';
import { glyph } from '../glyphs';
import { t } from '../../i18n';
import { topBar, missionName, rewardChips, challengeText } from './common';
import { KATANAS } from '../../data/katanas';
import { RARITY_COLORS, RARITY_SHAPES, hex } from '../../art/palette';
import { radio } from '../radio';
import { hasScene } from '../../data/story';

export function briefingScreen(app: App, m: MissionDef): void {
  const build = (): HTMLElement => {
    const s = app.save!;
    const prev = s.missions[m.id];
    const back = () => (m.type === 'training' || m.type === 'endless' ? app.hub('training') : app.map());
    const done = new Set(prev?.challenges ?? []);
    const go = () => {
      const pre = m.pre && hasScene(m.pre) && !s.flags['seen_' + m.pre] ? m.pre : '';
      if (pre) { s.flags['seen_' + pre] = 1; app.persist(); radio(app, pre, () => app.play(m)); }
      else app.play(m);
    };
    return h('div.brief-screen',
      topBar(app, missionName(m), back),
      h('div.brief-body.scroll',
        h('section.brief-main',
          h('div.mtype', glyph(m.type, 36), h('div', h('b', t('mt.' + m.type)), m.goal ? h('span', ' · ', t('goal.' + m.goal)) : null, m.district ? h('small', t('d.' + m.district + '.name'), m.act ? ' · ' + t('ui.act', { n: m.act }) : '') : null)),
          h('p', t('mt.' + m.type + '.desc')),
          m.challenges.length ? h('h3', t('ui.challenges')) : null,
          m.challenges.length ? h('ul.chal', ...m.challenges.map((c) => h('li' + (done.has(c.kind + ':' + c.v) ? '.ok' : ''), glyph(done.has(c.kind + ':' + c.v) ? 'check' : 'star', 18), ' ', challengeText(c.kind, c.v, m.par)))) : null,
          m.reward.credits ? h('h3', t('ui.rewards')) : null,
          m.reward.credits ? rewardChips(m) : null,
          prev ? h('p.dim', t('ui.best'), ': ', h('b.rank.r' + prev.rank, prev.rank), ' · ', fmtTime(prev.time), ' · ', String(prev.score)) : null,
        ),
        h('section.loadout',
          h('h3', t('ui.loadout')),
          h('div.lo-row', ...[0, 1].map((i) => katanaSlot(app, i, () => app.refresh(build, scope)))),
          h('div.lo-row', ...[0, 1].map((i) => gadgetSlot(app, i, () => app.refresh(build, scope)))),
          h('p.dim.small', t('ui.loadoutHint')),
        ),
      ),
      h('footer.brief-foot', h('button.btn.big.go', { 'data-autofocus': true, onclick: go }, t('ui.go'))),
    );
  };
  const scope = { onBack: () => (m.type === 'training' || m.type === 'endless' ? app.hub('training') : app.map()) };
  app.show(build(), scope);
}

/** Katana-Platz: Klick wechselt reihum durch alle eigenen Katanas (der andere Platz bleibt verschieden) */
export function katanaSlot(app: App, i: number, redraw: () => void): HTMLElement {
  const s = app.save!;
  const id = s.equipped[i];
  const own = s.katanas.filter((k) => k.id !== s.equipped[1 - i]);
  const cycle = () => {
    const ids = ['', ...own.map((k) => k.id)].filter((x) => i === 0 ? x !== '' : true);
    const at = ids.indexOf(id);
    s.equipped[i] = ids[(at + 1) % ids.length];
    if (!s.equipped[0]) s.equipped[0] = s.katanas[0].id;
    app.persist(); redraw();
  };
  const def = KATANAS.find((k) => k.id === id);
  const own0 = s.katanas.find((k) => k.id === id);
  return h('button.lo-slot', { 'data-key': 'k' + i, onclick: cycle },
    def ? spinner('katana' + def.rarity, 32, 64, 14) : h('span.empty-slot', '+'),
    h('span',
      h('small', t('ui.katana') + ' ' + (i + 1)),
      def ? h('b', { style: `color:${hex(RARITY_COLORS.normal[def.rarity])}` }, RARITY_SHAPES[def.rarity] + ' ' + t('k.' + def.id + '.name')) : h('b.dim', t('ui.none')),
      own0 ? h('small', t('evo.' + own0.evo)) : null,
    ),
  );
}
export function gadgetSlot(app: App, i: number, redraw: () => void): HTMLElement {
  const s = app.save!;
  const id = s.equippedGadgets[i];
  const cycle = () => {
    const ids = ['', ...s.gadgets.map((g) => g.id).filter((g) => g !== s.equippedGadgets[1 - i])];
    s.equippedGadgets[i] = ids[(ids.indexOf(id) + 1) % ids.length];
    app.persist(); redraw();
  };
  const lv = s.gadgets.find((g) => g.id === id)?.level ?? 0;
  return h('button.lo-slot.g', { 'data-key': 'g' + i, onclick: cycle },
    id ? glyph(id, 45) : h('span.empty-slot', '+'),
    h('span', h('small', t('ui.gadget') + ' ' + (i + 1)), id ? h('b', t('g.' + id + '.name')) : h('b.dim', t('ui.none')), id ? h('small', t('ui.lv', { n: lv })) : null),
  );
}
