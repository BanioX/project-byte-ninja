/**
 * Abspann: rollt automatisch, mit dem gewählten Ende als Überschrift. Zurück mit Esc/B oder Klick.
 */
import type { App } from '../app';
import { h } from '../dom';
import { t } from '../../i18n';
import { portraitUrl } from '../portraits';

export function creditsScreen(app: App, ending: string | null, back: () => void): void {
  const block = (head: string, ...lines: string[]) => h('div.cr-block', h('small', t(head)), ...lines.map((l) => h('p', t(l))));
  const faces = h('div.cr-faces', ...(['byte', 'static', 'pixel', 'ceo', 'echo'] as const).map((w) => h('img', { src: portraitUrl(w, 'happy', 0), alt: '' })));
  const roll = h('div.cr-roll',
    ending ? h('div.cr-end', h('small', t('cr.ending')), h('b', t('a.end_' + ending + '.name')), h('p', t('cr.end.' + ending))) : null,
    h('div.logo', h('small', 'PROJECT:'), h('b', 'BYTE-NINJA'), h('i', 'NEON-KOWLOON 2099')),
    faces,
    block('cr.cast', 'cr.cast.byte', 'cr.cast.static', 'cr.cast.pixel', 'cr.cast.ceo', 'cr.cast.echo'),
    block('cr.game', 'cr.game.1', 'cr.game.2'),
    block('cr.art', 'cr.art.1', 'cr.art.2'),
    block('cr.sound', 'cr.sound.1', 'cr.sound.2'),
    block('cr.tech', 'cr.tech.1', 'cr.tech.2'),
    block('cr.thanks', 'cr.thanks.1'),
    h('p.cr-last', t('cr.last')),
  );
  const done = () => { clearInterval(timer); back(); };
  const el = h('div.credits-screen', h('div.cr-view', roll), h('button.btn.small.cr-back', { 'data-autofocus': true, onclick: done }, t('ui.back')));
  let y = 0, user = 0;
  const view = el.querySelector<HTMLElement>('.cr-view')!;
  view.addEventListener('wheel', () => { user = performance.now(); }, { passive: true });
  view.addEventListener('touchstart', () => { user = performance.now(); }, { passive: true });
  const timer = window.setInterval(() => {
    if (!el.isConnected) { clearInterval(timer); return; }
    if (performance.now() - user < 2500) { y = view.scrollTop; return; }
    y += 0.6; view.scrollTop = y;
  }, 16);
  app.show(el, { onBack: done }, 'credits');
}
