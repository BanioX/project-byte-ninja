/**
 * Phaser starten: Bild-Atlas laden, Größe an das Fenster anpassen (360 Weltpixel hoch, doppelt aufgelöst).
 */
import Phaser from 'phaser';
import { RunScene } from './run';
import { setMeta, ATLAS, type ArtMeta } from '../render/meta';

class BootScene extends Phaser.Scene {
  constructor(private done: () => void, private progress: (p: number) => void) { super('boot'); }
  preload(): void {
    this.load.on('progress', (p: number) => this.progress(p));
    this.load.multiatlas(ATLAS, 'assets/gen/atlas.json', 'assets/gen/');
  }
  create(): void { this.done(); }
}

/** Spielfläche: Höhe 720 (2× 360), Breite nach Seitenverhältnis */
export function gameSize(): { w: number; h: number } {
  const ar = Math.max(1.2, Math.min(2.4, window.innerWidth / Math.max(1, window.innerHeight)));
  const h = 720;
  return { w: Math.round(h * ar), h };
}

export async function createGame(progress: (p: number) => void): Promise<Phaser.Game> {
  const meta = (await (await fetch('assets/gen/meta.json')).json()) as ArtMeta;
  setMeta(meta);
  const { w, h } = gameSize();
  return new Promise((res) => {
    const game: Phaser.Game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      width: w, height: h,
      backgroundColor: '#05060c',
      render: { antialias: true, smoothPixelArt: true, roundPixels: false, powerPreference: 'high-performance' },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      input: { gamepad: false, keyboard: false, mouse: { preventDefaultWheel: false } },
      audio: { noAudio: true },
      fps: { target: 60, smoothStep: true },
      banner: false,
      scene: [new BootScene(() => res(game), progress), RunScene],
    });
    window.addEventListener('resize', () => { const s = gameSize(); game.scale.setGameSize(s.w, s.h); });
  });
}
