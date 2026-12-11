/**
 * Pixel-Porträts der Funksprecher (24×24, aus Code gezeichnet), je Stimmung andere Augen/Mund.
 * Byte zeigt Gefühle als LED-Zeichen im Visier.
 */
import type { Speaker, Mood } from '../data/story';

type Px = (x: number, y: number, w: number, h: number, c: string) => void;
const cache: Record<string, string> = {};

export function portraitUrl(who: Speaker, mood: Mood = 'neutral', frame = 0): string {
  const key = who + mood + frame;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const g = c.getContext('2d')!;
  const px: Px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // Hintergrund: Funk-Raster
  px(0, 0, 24, 24, '#0a1024');
  for (let y = 1; y < 24; y += 3) px(0, y, 24, 1, '#0d1630');
  DRAW[who](px, mood, frame);
  return (cache[key] = c.toDataURL());
}

const DRAW: Record<Speaker, (px: Px, m: Mood, f: number) => void> = {
  byte(px, m, f) {
    // Antenne, Kapuze, Visier mit LED-Augen
    px(17, 1, 1, 5, '#8b93a8'); px(16, 0, 3, 2, f ? '#ffd23f' : '#3ff0ff');
    px(5, 4, 14, 3, '#1a2350'); px(3, 6, 18, 14, '#1a2350'); px(2, 10, 2, 12, '#141c40'); px(20, 10, 2, 12, '#141c40');
    px(6, 8, 12, 11, '#2a2d36'); // Gesichtsmaske
    px(5, 10, 14, 5, '#05060c'); // Visier
    px(3, 9, 2, 6, '#3d414e'); px(19, 9, 2, 6, '#3d414e'); // Headset
    const L = (x: number, y: number) => px(x, y, 1, 1, m === 'angry' ? '#ff3355' : m === 'sad' ? '#3f8cff' : '#3ff0ff');
    switch (m) {
      case 'happy': L(7, 12); L(8, 11); L(9, 12); L(14, 12); L(15, 11); L(16, 12); break;
      case 'angry': L(7, 11); L(8, 12); L(9, 13); L(16, 11); L(15, 12); L(14, 13); break;
      case 'sad': L(7, 13); L(8, 12); L(9, 12); L(14, 12); L(15, 12); L(16, 13); break;
      case 'surprised': px(7, 11, 3, 3, '#3ff0ff'); px(8, 12, 1, 1, '#05060c'); px(14, 11, 3, 3, '#3ff0ff'); px(15, 12, 1, 1, '#05060c'); break;
      case 'smug': L(7, 12); L(8, 12); L(9, 12); L(14, 12); L(15, 12); L(16, 11); break;
      case 'worried': L(7, 12); L(8, 13); L(9, 13); L(14, 13); L(15, 13); L(16, 12); break;
      case 'glitch': for (let i = 0; i < 6; i++) px(6 + ((i * 5 + f * 3) % 12), 11 + (i % 3), 2, 1, i % 2 ? '#ff2f6e' : '#3ff0ff'); break;
      default: px(7, 12, 3, 1, '#3ff0ff'); px(14, 12, 3, 1, '#3ff0ff');
    }
    if (f && m !== 'glitch') px(5, 10 + (f % 5), 14, 1, 'rgba(63,240,255,0.25)');
    // Blitznähte am Kragen
    px(4, 20, 16, 4, '#1a2350'); px(8, 20, 1, 2, '#ffd23f'); px(9, 21, 1, 2, '#ffd23f'); px(15, 20, 1, 2, '#ffd23f'); px(14, 21, 1, 2, '#ffd23f');
  },
  static(px, m, f) {
    // Funker: wilde orange Haare, Kopfhörer, Brille auf der Stirn, breites Grinsen
    px(5, 2, 14, 6, '#ff8a2a'); px(4, 4, 2, 4, '#ff8a2a'); px(18, 3, 2, 4, '#ff8a2a'); px(9, 1, 3, 2, '#ff8a2a');
    px(6, 7, 12, 12, '#d9a27a'); // Gesicht
    px(6, 6, 12, 2, '#3d414e'); px(8, 6, 3, 2, '#3ff0ff'); px(13, 6, 3, 2, '#3ff0ff'); // Brille oben
    px(3, 8, 3, 6, '#2a2d36'); px(18, 8, 3, 6, '#2a2d36'); px(4, 9, 1, 4, '#ffd23f'); // Kopfhörer
    px(2, 13, 2, 6, '#2a2d36'); px(3, 18, 4, 1, '#8b93a8'); // Mikro
    const eye = m === 'angry' ? '#7a1020' : '#1a1a2a';
    if (m === 'happy' || m === 'smug') { px(8, 11, 3, 1, eye); px(13, 11, 3, 1, eye); } else if (m === 'surprised') { px(8, 10, 2, 2, eye); px(14, 10, 2, 2, eye); } else { px(8, 10, 2, 2, eye); px(14, 10, 2, 2, eye); }
    if (m === 'angry' || m === 'worried') { px(7, 9, 3, 1, '#a0522d'); px(14, 9, 3, 1, '#a0522d'); }
    const open = f % 2 === 1;
    if (m === 'sad' || m === 'worried') px(10, 15, 4, 1, '#5a2a2a');
    else if (m === 'surprised') px(11, 14, 2, 3, '#5a2a2a');
    else { px(9, 14, 6, open ? 2 : 1, '#5a2a2a'); if (m === 'happy' || m === 'smug') { px(8, 13, 1, 1, '#5a2a2a'); px(15, 13, 1, 1, '#5a2a2a'); } }
    px(5, 19, 14, 5, '#3a6cff'); px(11, 19, 2, 5, '#ffd23f'); // Jacke
  },
  echo(px, m, f) {
    // ECHO: Ring aus Magenta, inneres Auge, Glitch-Streifen; wird menschlicher (sad/happy zeigen Mund)
    for (let a = 0; a < 32; a++) { const t = (a / 32) * Math.PI * 2; px(Math.round(12 + Math.cos(t) * 8), Math.round(12 + Math.sin(t) * 8), 1, 1, a % 4 === f % 4 ? '#ffffff' : '#ff2f6e'); }
    px(9, 9, 6, 6, '#3a0a1e'); px(10, 10, 4, 4, '#ff2f6e'); px(11, 11, 2, 2, m === 'glitch' ? '#3ff0ff' : '#ffffff');
    if (m === 'glitch' || f % 3 === 2) for (let i = 0; i < 4; i++) px(((i * 7 + f * 5) % 18) + 2, (i * 5 + f) % 22, 6, 1, i % 2 ? '#3ff0ff' : '#ff2f6e');
    if (m === 'happy') px(9, 17, 6, 1, '#ffd0e0');
    if (m === 'sad') { px(9, 18, 6, 1, '#ffd0e0'); px(8, 17, 1, 1, '#ffd0e0'); px(15, 17, 1, 1, '#ffd0e0'); }
    if (m === 'angry') { px(8, 8, 3, 1, '#ffffff'); px(13, 8, 3, 1, '#ffffff'); }
  },
  ceo(px, m, f) {
    // Halvorsen: silbernes, zurückgekämmtes Haar, schmale Augen, Anzug, goldene Krawatte
    px(6, 2, 12, 5, '#c8ccd8'); px(5, 4, 2, 5, '#a8acb8'); px(17, 4, 2, 5, '#a8acb8');
    px(6, 6, 12, 13, '#e0b896');
    px(7, 9, 4, 1, '#6a6a7a'); px(13, 9, 4, 1, '#6a6a7a');
    const eye = '#20202a';
    if (m === 'angry') { px(8, 10, 2, 1, eye); px(14, 10, 2, 1, eye); px(7, 9, 3, 1, '#4a4a5a'); px(14, 9, 3, 1, '#4a4a5a'); }
    else if (m === 'surprised') { px(8, 10, 2, 2, eye); px(14, 10, 2, 2, eye); }
    else { px(8, 11, 2, 1, eye); px(14, 11, 2, 1, eye); }
    px(11, 12, 2, 3, '#c89a7a');
    if (m === 'smug' || m === 'happy') { px(9, 16, 5, 1, '#7a3a3a'); px(14, 15, 1, 1, '#7a3a3a'); }
    else if (m === 'angry') px(9, 16, 6, 1, '#7a3a3a');
    else px(10, 16, 4, f % 2 ? 2 : 1, '#7a3a3a');
    px(3, 19, 18, 5, '#1d1f27'); px(9, 19, 6, 2, '#e8f4ff'); px(11, 19, 2, 5, '#ffd23f');
  },
  pixel(px, m, f) {
    // Oma Pixel: weißer Dutt, runde Brille mit Cyan-Spiegelung, violettes Tuch
    px(9, 0, 6, 4, '#eeeef4'); px(5, 3, 14, 5, '#eeeef4'); px(4, 6, 2, 7, '#dcdce6'); px(18, 6, 2, 7, '#dcdce6');
    px(6, 7, 12, 12, '#c69472');
    px(7, 10, 4, 3, '#8b93a8'); px(13, 10, 4, 3, '#8b93a8'); px(8, 11, 2, 1, f % 2 ? '#ffffff' : '#3ff0ff'); px(14, 11, 2, 1, '#3ff0ff'); px(11, 11, 2, 1, '#8b93a8');
    px(7, 15, 1, 1, '#a57452'); px(16, 15, 1, 1, '#a57452');
    if (m === 'happy' || m === 'smug') { px(9, 16, 6, 1, '#6a2e3a'); px(8, 15, 1, 1, '#6a2e3a'); px(15, 15, 1, 1, '#6a2e3a'); }
    else if (m === 'sad' || m === 'worried') px(10, 17, 4, 1, '#6a2e3a');
    else if (m === 'angry') { px(9, 16, 6, 1, '#6a2e3a'); px(7, 9, 4, 1, '#eeeef4'); px(13, 9, 4, 1, '#eeeef4'); }
    else px(10, 16, 4, f % 2 ? 2 : 1, '#6a2e3a');
    px(3, 19, 18, 5, '#9b5cff'); px(5, 20, 1, 1, '#ffd23f'); px(18, 21, 1, 1, '#ffd23f'); px(11, 19, 2, 2, '#3ff0ff');
  },
  system(px, _m, f) {
    px(3, 4, 18, 14, '#1d1f27'); px(4, 5, 16, 12, '#05060c');
    px(6, 7, 6, 1, '#3ff0ff'); px(6, 9, 10, 1, '#3ff0ff'); px(6, 11, 8, 1, '#3ff0ff');
    if (f % 2) px(6, 13, 2, 2, '#ffd23f');
    px(9, 18, 6, 2, '#3d414e'); px(6, 20, 12, 2, '#2a2d36');
  },
};
