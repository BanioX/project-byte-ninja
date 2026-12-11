/**
 * Ergebnis nach dem Einsatz: Wertung S–D, Werte, Herausforderungen, Belohnung, Stufenaufstieg, Befreiung, ECHO-Schub, Aktwechsel.
 * Danach (gewonnen) der Funkspruch nach dem Einsatz, dann zurück zur Karte.
 */
import type { App } from '../app';
import type { MissionDef } from '../../core/types';
import type { Report, RunResult } from '../../core/campaign';
import { h, fmtTime, fmtNum, toast } from '../dom';
import { glyph } from '../glyphs';
import { t } from '../../i18n';
import { audio } from '../../audio/audio';
import { topBar, missionName, challengeText } from './common';
import { radio } from '../radio';
import { hasScene, CHOICE } from '../../data/story';
import { chooseEnding } from '../../core/campaign';
import { creditsScreen } from './credits';

export function resultsScreen(app: App, m: MissionDef, r: RunResult, rep: Report): void {
  const s = app.save!;
  const cont = () => {
    const post = r.win && m.post && hasScene(m.post) && !s.flags['seen_' + m.post] ? m.post : '';
    const after = () => {
      if (r.win && m.choice === 'ending') {
        radio(app, 'choice.prompt', (c) => {
          const id = (CHOICE.find((x) => x.id === c) ?? CHOICE[1]).id as 'delete' | 'coexist' | 'cage';
          const ach = chooseEnding(s, id);
          app.persist();
          for (const a of ach) toast(t('ui.achievement', { n: t('a.' + a + '.name') }), 'gold');
          radio(app, 'ending.' + id, () => creditsScreen(app, id, () => app.hub('trophies')));
        }, CHOICE.map((x) => ({ id: x.id, label: t('st.choice.' + x.id) })));
        return;
      }
      if (rep.liberated.length && hasScene('liberated') && !s.flags.seen_liberated) { s.flags.seen_liberated = 1; app.persist(); radio(app, 'liberated', () => app.map()); return; }
      if (!r.win) { const k = 'death.' + (s.stats.deaths % 3); if (hasScene(k) && s.stats.deaths <= 3) { radio(app, k, () => app.map()); return; } }
      if (m.type === 'endless') { app.hub('training'); return; }
      app.map();
    };
    if (post) { s.flags['seen_' + post] = 1; app.persist(); radio(app, post, after); } else after();
  };
  const stat = (k: string, v: string | number) => h('div.st', h('small', t(k)), h('b', String(v)));
  const el = h('div.results-screen' + (r.win ? '.win' : '.lose'),
    topBar(app, missionName(m)),
    h('div.res-body.scroll',
      h('section.res-head',
        h('div.big-rank.r' + r.rank, r.win ? r.rank : '✕'),
        h('div',
          h('h2', r.win ? t('ui.success') : t('ui.failed')),
          !r.win && r.why ? h('p.warn', t(r.why)) : null,
          r.win ? h('p', t('ui.score'), ' ', h('b', fmtNum(r.score)), rep.best ? h('span.gold', ' · ', t('ui.newBest')) : null) : null,
        ),
      ),
      h('div.stats',
        stat('ui.time', fmtTime(r.time)), stat('ui.kills', r.kills), stat('ui.maxCombo', r.maxCombo), stat('ui.perfects', r.perfects),
        stat('ui.finishers', r.finishers), m.type === 'stealth' ? stat('ui.takedowns', r.takedowns) : stat('ui.dmgTaken', Math.round(r.dmgTaken)),
        m.type === 'stealth' ? stat('ui.alarms', r.alarms) : stat('ui.copiesStopped', r.copiesStopped), m.type === 'endless' ? stat('ui.wave', r.wave) : stat('ui.swaps', r.swaps),
      ),
      rep.challenges.length ? h('ul.chal', ...rep.challenges.map((c) => h('li' + (c.ok ? '.ok' : '.no'), glyph(c.ok ? 'check' : 'cross', 18), ' ', challengeText(c.kind, c.v, m.par)))) : null,
      h('div.gains',
        h('span.chip', glyph('xp', 18), '+' + fmtNum(rep.xp), ' XP'),
        rep.credits ? h('span.chip', glyph('credits', 18), '+' + fmtNum(rep.credits)) : null,
        rep.frags ? h('span.chip', glyph('frags', 18), '+' + rep.frags) : null,
        rep.keys ? h('span.chip.gold', glyph('keys', 18), '+' + rep.keys) : null,
      ),
      rep.levels ? h('p.levelup', '▲ ', t('ui.levelUp', { n: s.level }), ' · ', t('ui.talentPoints', { n: s.talentPoints })) : null,
      rep.newKatana ? h('p.gold', '⚡ ', t('ui.newKatana', { n: t('k.' + rep.newKatana + '.name') })) : null,
      rep.newGadget ? h('p.cy', glyph(rep.newGadget, 18), ' ', t('ui.newGadget', { n: t('g.' + rep.newGadget + '.name') })) : null,
      ...rep.liberated.map((d) => h('p.good', '✔ ', t('ui.liberatedNow', { d: t('d.' + d + '.name') }))),
      rep.actUp ? h('p.gold.big', t('ui.actUp', { n: s.act }), ' – ', t('act.' + s.act)) : null,
      rep.push.length ? h('p.warn', glyph('echo', 18), ' ', t('ui.pushed'), ' ', rep.push.map((p) => `${t('d.' + p.district + '.name')} +${p.v}%`).join(' · ')) : null,
    ),
    h('footer.brief-foot', h('button.btn.big', { 'data-autofocus': true, onclick: cont }, t('ui.continue'))),
  );
  app.show(el, { onBack: cont }, r.win ? 'victory' : 'gameover');
  if (rep.levels) setTimeout(() => audio.sfx('levelup'), 600);
  if (rep.newKatana) setTimeout(() => audio.sfx('katanaFound'), 1100);
}
