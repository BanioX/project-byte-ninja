/**
 * Einstieg: Einstellungen laden, Sprache/Audio einrichten, Atlas laden, Phaser starten, Titel zeigen.
 */
import './ui/style.css';
import { setLang, t } from './i18n';
import { loadSettings } from './platform/storage';
import { audio } from './audio/audio';
import { createGame } from './game/boot';
import { KATANAS } from './data/katanas';
import { gadgetById } from './data/gadgets';
import { ARENA_WAVES } from './core/waves';
import type { RunConfig } from './game/run';

const splashBar = document.querySelector<HTMLElement>('#splash .bar i');
const progress = (p: number) => { if (splashBar) splashBar.style.width = Math.round(p * 100) + '%'; };

async function boot(): Promise<void> {
  progress(0.05);
  const settings = await loadSettings();
  setLang(settings.lang);
  audio.setVolumes(settings.music, settings.sfx, settings.voice);
  const game = await createGame((p) => progress(0.1 + p * 0.85));
  progress(1);
  const unlock = () => { audio.unlock(); };
  window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
  document.body.classList.remove('booting');
  document.getElementById('splash')?.classList.add('gone');
  setTimeout(() => document.getElementById('splash')?.remove(), 700);
  const params = new URLSearchParams(location.search);
  const start = (): void => {
    const cfg: RunConfig = {
      seed: Number(params.get('seed') ?? 0) || (Date.now() % 100000),
      level: { seed: 7, theme: (params.get('theme') as RunConfig['level']['theme']) ?? 'market', layout: 'arena' },
      mode: 'waves',
      katanas: [KATANAS[Number(params.get('k1') ?? 0)], KATANAS[Number(params.get('k2') ?? 2)]].map((def) => ({ def, evo: Number(params.get('evo') ?? 0), cd: [0, 0] as [number, number], use: 0 })),
      gadgets: ['emp', 'decoy'].map((id) => ({ def: gadgetById(id), level: 1, charges: gadgetById(id).charges[0], cd: gadgetById(id).cd[0] })),
      waves: ARENA_WAVES, loopWaves: params.has('endless'), bot: params.has('bot'),
      // Test-Einsätze: ?type=stealth&goal=cut, ?type=defense, ?type=race, ?type=chase
      ...(params.get('type') ? {
        mode: params.get('type') as RunConfig['mode'],
        level: { seed: Number(params.get('seed') ?? 7), theme: (params.get('theme') as RunConfig['level']['theme']) ?? (params.get('type') === 'stealth' ? 'corp' : 'market'), layout: params.get('type') === 'stealth' ? 'stealth' as const : 'arena' as const },
        rules: { type: params.get('type') as RunConfig['mode'], goal: (params.get('goal') ?? 'steal') as 'steal', size: Number(params.get('size') ?? (params.get('type') === 'defense' || params.get('type') === 'chase' ? 90 : 3)), mix: (params.get('type') === 'stealth' ? [['guard', 4], ['patrol', 2], ['hacker', 1]] : [['guard', 3], ['patrol', 2], ['homebot', 2], ['swarm', 2]]) as [string, number][], par: 180 },
        music: params.get('type') === 'stealth' ? 'stealth' as const : 'action' as const,
      } : {}),
      onEnd: () => game.scene.start('run', cfg),
    };
    document.getElementById('title')?.remove();
    game.scene.start('run', cfg);
  };
  if (params.has('play') || params.has('bot') || params.has('stress')) { start(); return; }
  const title = document.createElement('div');
  title.id = 'title';
  title.innerHTML = `<div class="logo"><small>PROJECT:</small><b>BYTE-NINJA</b></div><p class="blink">${t('title.press')}</p>`;
  document.getElementById('ui')!.appendChild(title);
  const go = () => { window.removeEventListener('keydown', go); title.removeEventListener('pointerdown', go); audio.unlock(); start(); };
  window.addEventListener('keydown', go); title.addEventListener('pointerdown', go);
  Object.assign(((window as unknown as { bn?: object }).bn ??= {}), { game });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/Electron/.test(navigator.userAgent)) {
    navigator.serviceWorker.register('sw.js').catch(() => undefined);
  }
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f66;position:fixed;inset:auto 0 0 0;z-index:99">${String(e)}</pre>`); });
