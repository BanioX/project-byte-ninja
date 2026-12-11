/**
 * Funkspruch-Dialoge: Porträt (sprechend animiert), Name, Text erscheint Zeichen für Zeichen, Piep-Stimme je Sprecher.
 * Weiter mit Klick / Enter / A, Esc / B überspringt die ganze Szene. Optional mit Auswahl am Ende (Endentscheidung).
 */
import type { App } from './app';
import { SCENES, type Line } from '../data/story';
import { h } from './dom';
import { nav } from './nav';
import { audio } from '../audio/audio';
import { t } from '../i18n';
import { portraitUrl } from './portraits';

export interface RadioChoice { id: string; label: string; }

let abortCurrent: (() => void) | null = null;
/** Laufenden Funkspruch ohne Rückruf schließen (z. B. wenn ein Einsatz direkt startet) */
export function closeRadio(): void { abortCurrent?.(); }

export function radio(app: App, scene: string, done: (choice?: string) => void, choices?: RadioChoice[]): void {
  const lines: Line[] = SCENES[scene] ?? [];
  if (!lines.length) { done(); return; }
  const img = h<'img'>('img.portrait', { alt: '' });
  const name = h('b.who');
  const text = h('p.say');
  const hint = h('small.next', '▼');
  const box = h('div.radio-box', { 'data-nav': true }, h('div.pframe', img), h('div.rtext', name, text, hint));
  const opts = h('div.choices');
  const el = h('div.radio', box, opts, h('button.btn.small.skip', { onclick: () => finish() }, t('ui.skip')));
  app.root.appendChild(el);
  let i = -1, shown = 0, full = '', who = lines[0].who, mood = lines[0].mood ?? 'neutral', talkT = 0, raf = 0, ended = false;
  const scope = { root: el, onBack: () => finish() };
  nav.push(scope, false);
  audio.setDucked(true);
  const finish = (choice?: string) => {
    if (ended) return;
    if (choices && !choice && i < lines.length) { i = lines.length - 1; shown = full.length; showChoices(); return; }
    ended = true;
    cancelAnimationFrame(raf);
    audio.stopVoice(); audio.setDucked(false);
    nav.pop(scope);
    el.remove();
    abortCurrent = null;
    done(choice);
  };
  closeRadio();
  abortCurrent = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); audio.stopVoice(); audio.setDucked(false); nav.pop(scope); el.remove(); abortCurrent = null; };
  const showChoices = () => {
    if (!choices || opts.childElementCount) return;
    hint.remove();
    for (const c of choices) opts.appendChild(h('button.btn.choice', { onclick: () => finish(c.id) }, c.label));
    requestAnimationFrame(() => (opts.firstElementChild as HTMLElement)?.focus());
  };
  const next = () => {
    if (shown < full.length) { shown = full.length; return; }
    i++;
    if (i >= lines.length) { if (choices) { i = lines.length - 1; showChoices(); return; } finish(); return; }
    const ln = lines[i];
    who = ln.who; mood = ln.mood ?? 'neutral';
    full = t(`st.${scene}.${i}`);
    shown = 0; talkT = 0;
    name.textContent = t('spk.' + who);
    el.dataset.who = who;
    audio.sfx('radio', { vol: 0.5 });
    audio.voice(full, who);
    if (i === lines.length - 1 && choices) setTimeout(showChoices, 200);
  };
  box.addEventListener('click', next);
  let last = performance.now();
  const loop = (now: number) => {
    if (ended) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (shown < full.length) shown = Math.min(full.length, shown + dt * 48);
    text.textContent = full.slice(0, Math.floor(shown));
    talkT += dt;
    const talking = shown < full.length;
    img.src = portraitUrl(who, mood, talking ? Math.floor(talkT * 10) % 2 : Math.floor(talkT * 2) % 6 === 0 ? 2 : 0);
    hint.style.visibility = talking ? 'hidden' : 'visible';
    raf = requestAnimationFrame(loop);
  };
  next();
  raf = requestAnimationFrame(loop);
  requestAnimationFrame(() => box.focus());
  box.tabIndex = 0;
}
