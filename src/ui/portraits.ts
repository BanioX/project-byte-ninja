/**
 * Funk-Porträts (48×48 Pixel, aus Code gezeichnet), je Stimmung andere Augen, Brauen und Mund; Bild 1 = spricht, Bild 2 = blinzelt.
 * Byte und die Menschen (Static, Pixel, Halvorsen) entstehen aus schattierten Formen mit Umriss: Kopf mit Wangen und Kinn, Ohren, Hals,
 * Augen mit Iris und Glanzpunkt; Byte mit Visierhelm und LED-Augen. ECHO und das System bleiben bewusst grafisch (24er-Raster, ×2).
 */
import type { Speaker, Mood } from '../data/story';

type Px = (x: number, y: number, w: number, h: number, c: string) => void;
const cache: Record<string, string> = {};
const S = 48;

export function portraitUrl(who: Speaker, mood: Mood = 'neutral', frame = 0): string {
  const key = who + mood + frame;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const px: Px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // Hintergrund: Funk-Raster
  px(0, 0, S, S, '#0a1024');
  for (let y = 2; y < S; y += 6) px(0, y, S, 2, '#0d1630');
  const face = FACES[who];
  if (face) {
    const pic = new Pic();
    face(pic, mood, frame);
    pic.outline('#05060c');
    pic.paint(px);
  } else {
    const px2: Px = (x, y, w, h, col) => px(x * 2, y * 2, w * 2, h * 2, col);
    DRAW[who as 'echo' | 'system'](px2, mood, frame);
  }
  return (cache[key] = c.toDataURL());
}

// ---------------------------------------------------------------- Maler für Gesichter

/** dunkel, mittel, hell */
type Ramp = [string, string, string];
/** Licht von links oben */
const LX = -0.62, LY = -0.78;

class Pic {
  readonly g: (string | null)[] = new Array(S * S).fill(null);
  set(x: number, y: number, c: string): void { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < S && y < S) this.g[y * S + x] = c; }
  get(x: number, y: number): string | null { return x >= 0 && y >= 0 && x < S && y < S ? this.g[y * S + x] : null; }
  rect(x: number, y: number, w: number, h: number, c: string): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  line(x0: number, y0: number, x1: number, y1: number, c: string): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  /** Ellipse, schattiert nach der Lage auf der Wölbung */
  ell(cx: number, cy: number, rx: number, ry: number, r: Ramp | string, lift = 0): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      this.set(x, y, typeof r === 'string' ? r : shade(r, nx * LX + ny * LY + lift));
    }
  }
  /** Gefülltes Vieleck (Haare, Kragen, Schultern) */
  poly(pts: [number, number][], r: Ramp | string, cx = 24, cy = 24, span = 16): void {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        const yy = y + 0.5;
        if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
        this.set(x, y, typeof r === 'string' ? r : shade(r, ((x - cx) / span) * LX + ((y - cy) / span) * LY));
      }
    }
  }
  /** Kopf: oben rund, unten zum Kinn verjüngt; Wangen schattiert, Kinn unten dunkler */
  head(cx: number, top: number, bot: number, rx: number, chin: number, r: Ramp): void {
    const mid = top + (bot - top) * 0.44;
    for (let y = top; y <= bot; y++) {
      const t = (y - mid) / (y < mid ? mid - top : bot - mid);
      const hw = y < mid ? rx * Math.sqrt(Math.max(0, 1 - t * t)) : rx - (rx - chin) * Math.pow(t, 1.7);
      for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
        const nx = (x + 0.5 - cx) / Math.max(hw, 1), ny = (y - (top + bot) / 2) / ((bot - top) / 2);
        this.set(x, y, shade(r, nx * LX * 1.1 + ny * LY * 0.55 + (y > bot - 3 ? -0.35 : 0)));
      }
    }
  }
  /** 1 Pixel dunkler Umriss um alles Gezeichnete */
  outline(c: string): void {
    const add: number[] = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (this.g[y * S + x]) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push(y * S + x);
    }
    for (const i of add) this.g[i] = c;
  }
  paint(px: Px): void { for (let i = 0; i < S * S; i++) { const c = this.g[i]; if (c) px(i % S, Math.floor(i / S), 1, 1, c); } }
}

const shade = (r: Ramp, v: number): string => (v > 0.38 ? r[2] : v < -0.3 ? r[0] : r[1]);

/** Auge 5×4: Lederhaut, Iris mit Pupille und Glanzpunkt; Lid je nach Stimmung. dir: −1 links, 1 rechts (Blick leicht zur Mitte) */
function eye(p: Pic, x: number, y: number, m: Mood, f: number, iris: string, skin: Ramp, dir: number): void {
  const lash = '#1a1420';
  if (f === 2) { p.line(x, y + 2, x + 4, y + 2, lash); return; } // blinzeln
  if (m === 'happy') { p.set(x, y + 2, lash); p.set(x + 1, y + 1, lash); p.rect(x + 2, y + 1, 1, 1, lash); p.set(x + 3, y + 1, lash); p.set(x + 4, y + 2, lash); return; }
  const tall = m === 'surprised' ? 4 : 3;
  const y0 = m === 'surprised' ? y - 1 : y;
  p.rect(x, y0, 5, tall, '#eef2f8');
  const ix = x + (dir < 0 ? 2 : 1);
  p.rect(ix, y0, 2, tall, iris);
  p.rect(ix + (dir < 0 ? 0 : 1), y0 + 1, 1, tall - 1, '#0b0d14');
  p.set(ix, y0, '#ffffff');
  p.line(x, y0 - 1, x + 4, y0 - 1, lash); // Lidrand oben
  if (m === 'smug' || m === 'angry') p.rect(x, y0, 5, 1, skin[1]); // halb geschlossen
  if (m === 'sad' || m === 'worried') p.set(dir < 0 ? x + 4 : x, y0, skin[1]);
}

/** Braue über dem Auge; innen = zur Gesichtsmitte */
function brow(p: Pic, x: number, y: number, m: Mood, c: string, dir: number): void {
  const inner = dir < 0 ? x + 5 : x - 1, outer = dir < 0 ? x - 1 : x + 5;
  const dy = m === 'angry' ? [1, -1] : m === 'sad' || m === 'worried' ? [-2, 0] : m === 'surprised' ? [-2, -2] : m === 'smug' ? (dir < 0 ? [0, 0] : [-1, -2]) : [0, 0];
  p.line(inner, y + dy[0], outer, y + dy[1], c);
  p.line(inner, y + dy[0] + 1, (inner + outer) / 2, y + (dy[0] + dy[1]) / 2 + 1, c);
}

/** Mund um (cx, y); f = 1 spricht */
function mouth(p: Pic, cx: number, y: number, m: Mood, f: number, lip: string, skin: Ramp): void {
  const dark = '#3a1018', teeth = '#f4f0ea';
  const talk = f === 1;
  if (m === 'surprised') { p.rect(cx - 1, y - 1, 3, talk ? 4 : 3, dark); p.set(cx, y, '#6a2030'); return; }
  if (talk) {
    const w = m === 'happy' || m === 'smug' ? 4 : 3;
    p.rect(cx - w, y, w * 2 + 1, 3, dark); p.rect(cx - w + 1, y, w * 2 - 1, 1, teeth); p.rect(cx - 1, y + 2, 3, 1, '#b04a5a');
    if (m === 'happy') { p.set(cx - w - 1, y - 1, lip); p.set(cx + w + 1, y - 1, lip); }
    return;
  }
  switch (m) {
    case 'happy': p.line(cx - 4, y - 1, cx - 3, y, lip); p.line(cx - 2, y + 1, cx + 2, y + 1, lip); p.line(cx + 3, y, cx + 4, y - 1, lip); p.rect(cx - 2, y, 5, 1, teeth); break;
    case 'smug': p.line(cx - 3, y + 1, cx + 2, y + 1, lip); p.line(cx + 3, y, cx + 4, y - 1, lip); break;
    case 'sad': p.line(cx - 3, y + 1, cx - 2, y, lip); p.line(cx - 1, y, cx + 1, y, lip); p.line(cx + 2, y, cx + 3, y + 1, lip); break;
    case 'worried': p.line(cx - 3, y + 1, cx - 1, y, lip); p.line(cx, y, cx + 1, y + 1, lip); p.line(cx + 2, y + 1, cx + 3, y, lip); break;
    case 'angry': p.rect(cx - 3, y, 7, 2, dark); p.rect(cx - 2, y, 5, 1, teeth); break;
    default: p.line(cx - 3, y + 1, cx + 3, y + 1, lip);
  }
  p.rect(cx - 1, y + 3, 3, 1, skin[0]); // Schatten unter der Unterlippe
}

/** Nase: Schatten rechts, Nasenflügel */
function nose(p: Pic, cx: number, y: number, len: number, skin: Ramp): void {
  p.line(cx + 1, y, cx + 1, y + len - 1, skin[0]);
  p.rect(cx - 1, y + len, 3, 1, skin[0]); p.set(cx - 1, y + len - 1, skin[2]);
}

const FACES: Partial<Record<Speaker, (p: Pic, m: Mood, f: number) => void>> = {
  byte(p, m, f) {
    // Byte: Graphit-Visierhelm mit LED-Augen (Gefühle), Kapuze, Headset mit Antenne, Nachtblau-Jacke mit gelber Blitznaht
    const jacket: Ramp = ['#0e1430', '#1a2350', '#2c3a78'], helm: Ramp = ['#1b1d26', '#32363f', '#5a6072'];
    p.poly([[3, 48], [7, 39], [15, 35], [33, 35], [41, 39], [45, 48]], jacket, 24, 40, 18); // Schultern
    p.ell(10, 40, 5, 3.5, jacket); p.ell(38, 40, 5, 3.5, jacket); // Schulterpolster
    p.ell(24, 24, 15, 16, ['#0a0f26', '#141c40', '#22306a']); // Kapuze hinter dem Helm
    p.poly([[17, 33], [31, 33], [30, 40], [24, 43], [18, 40]], ['#0e1430', '#141c40', '#1a2350'], 24, 37, 8); // hoher Kragen
    p.line(24, 34, 24, 47, '#5a6070'); // Reißverschluss
    // Blitznaht links (Zickzack) und Cyan-Kabel über die rechte Schulter
    const Y = '#ffd23f';
    p.line(13, 37, 16, 40, Y); p.line(16, 40, 13, 43, Y); p.line(13, 43, 16, 46, Y); p.line(16, 46, 15, 47, Y);
    p.line(33, 36, 37, 39, '#18a8d8'); p.line(37, 39, 40, 44, '#18a8d8'); p.set(40, 45, '#3ff0ff');
    // Helm
    p.ell(24, 21, 12, 13.5, helm);
    p.line(16, 11, 19, 9, '#8b93a8'); p.line(15, 13, 16, 12, '#8b93a8'); p.set(19, 10, '#c8ccd8'); p.set(20, 9, '#c8ccd8'); // Glanz
    p.line(13, 27, 16, 32, helm[0]); p.line(35, 27, 32, 32, helm[0]); // Kinnteil
    p.rect(19, 30, 10, 1, '#3d414e'); p.rect(21, 32, 6, 1, '#3d414e'); // Lüftungsschlitze
    // Visier: dunkles Glas, Spiegelung oben links, Lichtkante unten
    p.ell(24, 21.5, 10.5, 5.5, ['#05060c', '#070a14', '#0e1628'], -0.2);
    p.line(16, 18, 19, 17, '#1e2a48'); p.line(15, 19, 16, 19, '#1e2a48');
    p.line(17, 27, 31, 27, '#18a8d8');
    p.line(35, 17, 35, 25, '#46506a'); p.line(34, 14, 34, 16, '#46506a'); // Kantenlicht rechts
    // LED-Augen
    const col = m === 'angry' ? ['#ff3355', '#7a1426'] : m === 'sad' ? ['#3f8cff', '#173a78'] : ['#3ff0ff', '#11506a'];
    const E: Record<string, string[]> = {
      neutral: ['......', '######', '######', '......'],
      happy: ['.####.', '##..##', '#....#', '......'],
      angry: ['##....', '.###..', '..####', '......'],
      sad: ['...###', '.####.', '##....', '......'],
      surprised: ['.####.', '#....#', '#....#', '.####.'],
      worried: ['....##', '..###.', '###...', '......'],
      smug: ['......', '######', '......', '......'],
      blink: ['......', '......', '######', '......'],
    };
    const led = (x0: number, rows: string[], mirror: boolean): void => {
      const pts: [number, number][] = [];
      rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') pts.push([x0 + (mirror ? 5 - i : i), 19 + j]); }));
      for (const [x, y] of pts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + dx, y + dy, col[1]); // Schein
      for (const [x, y] of pts) p.set(x, y, col[0]);
    };
    if (m === 'glitch') {
      for (let i = 0; i < 9; i++) { const y = 18 + ((i * 3 + f) % 8), x = 15 + ((i * 11 + f * 5) % 16); p.rect(x, y, 3 + (i % 3), 1, i % 2 ? '#ff2f6e' : '#3ff0ff'); }
    } else {
      const k = f === 2 ? 'blink' : m in E ? m : 'neutral';
      led(16, E[k], false);
      led(26, m === 'smug' && f !== 2 ? ['....##', '..####', '####..', '......'] : E[k], true);
    }
    // Sprechen: Wellenform im Visier
    if (f === 1 && m !== 'glitch') [1, 2, 1, 2, 2, 1, 2].forEach((h, i) => p.rect(21 + i, 27 - h, 1, h, col[0]));
    // Headset links mit Licht, Antenne mit leuchtender Spitze
    p.ell(11.5, 22, 2.5, 4.5, ['#17181f', '#3d414e', '#6a7080']);
    p.set(11, 22, '#3ff0ff'); p.set(11, 23, '#3ff0ff');
    p.line(11, 17, 11, 4, '#8b93a8'); p.line(12, 17, 12, 8, '#5a6070');
    p.ell(11.5, 3, 1.6, 1.6, f === 1 ? '#fff27a' : Y);
  },
  static(p, m, f) {
    // Funker Static: junger Hacker, wilde orange Haare, Brille auf der Stirn, Kopfhörer mit Mikro, Sommersprossen, blaue Jacke
    const skin: Ramp = ['#b97553', '#dda07a', '#f2c49c'], hair: Ramp = ['#b4461a', '#ff7f2a', '#ffb35c'], jacket: Ramp = ['#1e3a8a', '#3a6cff', '#7099ff'];
    p.poly([[4, 48], [8, 40], [17, 36], [31, 36], [40, 40], [44, 48]], jacket, 24, 40, 18); // Schultern
    p.poly([[18, 36], [24, 44], [30, 36], [28, 35], [24, 39], [20, 35]], '#16245c'); // Kragen innen
    p.rect(23, 40, 2, 8, '#ffd23f'); // Reißverschluss
    p.rect(20, 31, 8, 7, skin[0]); // Hals
    p.ell(13, 25, 2.5, 3.5, skin); p.ell(35, 25, 2.5, 3.5, skin); // Ohren
    p.head(24, 9, 38, 11, 5, skin);
    // Haare: Stacheln nach oben und zur Seite, Pony in die Stirn
    p.poly([[11, 21], [7, 13], [12, 13], [10, 6], [17, 9], [18, 2], [23, 7], [28, 1], [30, 8], [36, 4], [35, 11], [41, 12], [37, 16], [38, 21], [34, 16], [29, 15], [27, 18], [23, 14], [19, 17], [16, 15], [14, 18]], hair, 24, 10, 14);
    p.line(19, 5, 21, 11, hair[2]); p.line(29, 6, 28, 11, hair[2]); p.line(14, 8, 16, 13, hair[0]);
    // Brille auf der Stirn
    p.rect(13, 13, 22, 1, '#3d414e');
    p.ell(19, 13, 3, 2, ['#1a8fa0', '#3ff0ff', '#c8fbff']); p.ell(29, 13, 3, 2, ['#1a8fa0', '#3ff0ff', '#c8fbff']);
    brow(p, 17, 18, m, hair[0], -1); brow(p, 27, 18, m, hair[0], 1);
    eye(p, 16, 21, m, f, '#2f9a5a', skin, -1); eye(p, 27, 21, m, f, '#2f9a5a', skin, 1);
    nose(p, 24, 23, 5, skin);
    for (const [x, y] of [[15, 27], [17, 28], [16, 29], [31, 27], [33, 28], [32, 29]]) p.set(x, y, '#c46a45'); // Sommersprossen
    mouth(p, 24, 31, m, f, '#8a3a3a', skin);
    // Kopfhörer: Bügel über die Haare, Muscheln auf den Ohren, Mikro zum Mund
    p.line(11, 18, 13, 6, '#2a2d36'); p.line(13, 6, 24, 2, '#2a2d36'); p.line(24, 2, 35, 6, '#2a2d36'); p.line(35, 6, 37, 18, '#2a2d36');
    p.ell(11, 24, 3, 5, ['#1a1c24', '#2a2d36', '#4a4f60']); p.ell(37, 24, 3, 5, ['#1a1c24', '#2a2d36', '#4a4f60']);
    p.rect(10, 22, 1, 4, f === 1 ? '#fff27a' : '#ffd23f');
    p.line(11, 29, 17, 34, '#3d414e'); p.rect(17, 33, 3, 2, '#8b93a8');
  },
  pixel(p, m, f) {
    // Oma Pixel: alte Ingenieurin, weißer Dutt, runde Brille mit Cyan-Spiegelung, Lachfalten, violettes Tuch, Ohrringe
    const skin: Ramp = ['#a06a4a', '#c99270', '#e4b592'], hair: Ramp = ['#9c9eae', '#dcdce8', '#ffffff'], scarf: Ramp = ['#4c2490', '#9b5cff', '#c8a2ff'];
    p.poly([[3, 48], [8, 40], [18, 36], [30, 36], [40, 40], [45, 48]], ['#3a2a4a', '#55406a', '#6e5888'], 24, 42, 18); // Strickjacke
    p.poly([[13, 38], [24, 46], [35, 38], [31, 35], [24, 40], [17, 35]], scarf, 24, 40, 12); // Tuch
    p.line(18, 39, 22, 43, scarf[0]); p.line(30, 39, 26, 43, scarf[0]);
    p.rect(20, 31, 8, 6, skin[0]);
    p.ell(14, 25, 2.5, 3.5, skin); p.ell(34, 25, 2.5, 3.5, skin);
    p.set(13, 29, '#ffd23f'); p.set(13, 30, '#ffd23f'); p.set(35, 29, '#ffd23f'); p.set(35, 30, '#ffd23f'); // Ohrringe
    p.ell(24, 6, 6, 5, hair); // Dutt
    p.head(24, 10, 38, 10.5, 5.5, skin);
    // Haar: aus der Stirn gekämmt, Wellen an den Seiten
    p.poly([[13, 22], [13, 13], [17, 9], [24, 8], [31, 9], [35, 13], [35, 22], [33, 16], [28, 13], [24, 14], [20, 13], [15, 16]], hair, 24, 12, 12);
    p.line(17, 11, 22, 10, hair[0]); p.line(26, 10, 31, 11, hair[0]);
    brow(p, 16, 18, m, '#b8b8c8', -1); brow(p, 28, 18, m, '#b8b8c8', 1);
    eye(p, 16, 21, m, f, '#6a4a2a', skin, -1); eye(p, 27, 21, m, f, '#6a4a2a', skin, 1);
    // Runde Brille mit Spiegelung
    for (const cx of [18.5, 29.5]) {
      for (let y = 18; y <= 27; y++) for (let x = Math.floor(cx - 5); x <= Math.ceil(cx + 5); x++) {
        const d = Math.hypot((x + 0.5 - cx) / 4.6, (y + 0.5 - 22.5) / 4);
        if (d > 0.8 && d <= 1.05) p.set(x, y, y < 22 ? '#b8c0d4' : '#8b93a8');
      }
      p.set(cx - 2, 20, f === 1 ? '#ffffff' : '#3ff0ff'); p.set(cx - 1, 20, '#3ff0ff');
    }
    p.line(23, 22, 25, 22, '#8b93a8');
    // Lachfalten und Wangen
    p.line(12, 23, 13, 24, skin[0]); p.line(35, 24, 36, 23, skin[0]);
    p.line(18, 28, 19, 31, skin[0]); p.line(30, 28, 29, 31, skin[0]);
    p.rect(16, 27, 2, 1, '#d98080'); p.rect(31, 27, 2, 1, '#d98080');
    nose(p, 24, 24, 4, skin);
    mouth(p, 24, 31, m, f, '#7a3040', skin);
  },
  ceo(p, m, f) {
    // Halvorsen: Konzernchef, silbernes zurückgekämmtes Haar, langes kantiges Gesicht, Implantat an der Schläfe, Anzug, goldene Krawatte
    const skin: Ramp = ['#b0886a', '#dcb594', '#f2d4b6'], hair: Ramp = ['#70748a', '#c4c8d6', '#f0f2f8'], suit: Ramp = ['#0c0d12', '#1d1f27', '#363a4c'];
    p.poly([[2, 48], [7, 39], [17, 35], [31, 35], [41, 39], [46, 48]], suit, 24, 40, 18);
    p.poly([[19, 35], [24, 44], [29, 35]], '#e8f0ff'); // Hemd
    p.poly([[23, 37], [25, 37], [26, 47], [24, 48], [22, 47]], ['#b08a1a', '#ffd23f', '#fff0a0'], 24, 40, 6); // Krawatte
    p.line(17, 36, 22, 45, suit[2]); p.line(31, 36, 26, 45, suit[2]); // Revers
    p.rect(20, 30, 8, 6, skin[0]);
    p.ell(14, 24, 2, 3.5, skin); p.ell(34, 24, 2, 3.5, skin);
    p.head(24, 8, 38, 10, 6.5, skin);
    // Kantiger Kiefer: Schatten an den Kieferwinkeln
    p.line(15, 31, 18, 35, skin[0]); p.line(33, 31, 30, 35, skin[0]);
    // Haar: glatt nach hinten, Kammspuren, Geheimratsecken
    p.poly([[13, 19], [13, 11], [17, 6], [24, 4], [31, 6], [35, 11], [35, 19], [33, 13], [29, 11], [24, 10], [19, 11], [15, 13]], hair, 24, 8, 12);
    p.line(18, 7, 22, 10, hair[0]); p.line(24, 5, 26, 9, hair[0]); p.line(29, 7, 31, 11, hair[0]);
    // Implantat an der linken Schläfe
    p.rect(14, 17, 2, 4, '#3d414e'); p.set(14, 18, '#ffd23f'); p.set(14, 20, f === 1 ? '#ff2f6e' : '#ffd23f');
    brow(p, 16, 18, m === 'neutral' ? 'angry' : m, '#5a5e70', -1); brow(p, 28, 18, m === 'neutral' ? 'smug' : m, '#5a5e70', 1);
    eye(p, 17, 21, m === 'neutral' ? 'smug' : m, f, '#4a6a9a', skin, -1); eye(p, 27, 21, m === 'neutral' ? 'smug' : m, f, '#4a6a9a', skin, 1);
    p.line(15, 25, 17, 26, skin[0]); p.line(33, 25, 31, 26, skin[0]); // Tränensäcke
    nose(p, 24, 23, 6, skin);
    p.line(19, 29, 20, 32, skin[0]); p.line(29, 29, 28, 32, skin[0]); // Falten zum Mund
    mouth(p, 24, 32, m, f, '#7a3a3a', skin);
  },
};

/** ECHO und System auf 24er-Raster (werden ×2 gezeichnet) */
const DRAW: Record<'echo' | 'system', (px: Px, m: Mood, f: number) => void> = {
  echo(px, m, f) {
    // ECHO: Ring aus Magenta, inneres Auge, Glitch-Streifen; wird menschlicher (sad/happy zeigen Mund)
    for (let a = 0; a < 32; a++) { const t = (a / 32) * Math.PI * 2; px(Math.round(12 + Math.cos(t) * 8), Math.round(12 + Math.sin(t) * 8), 1, 1, a % 4 === f % 4 ? '#ffffff' : '#ff2f6e'); }
    px(9, 9, 6, 6, '#3a0a1e'); px(10, 10, 4, 4, '#ff2f6e'); px(11, 11, 2, 2, m === 'glitch' ? '#3ff0ff' : '#ffffff');
    if (m === 'glitch' || f % 3 === 2) for (let i = 0; i < 4; i++) px(((i * 7 + f * 5) % 18) + 2, (i * 5 + f) % 22, 6, 1, i % 2 ? '#3ff0ff' : '#ff2f6e');
    if (m === 'happy') px(9, 17, 6, 1, '#ffd0e0');
    if (m === 'sad') { px(9, 18, 6, 1, '#ffd0e0'); px(8, 17, 1, 1, '#ffd0e0'); px(15, 17, 1, 1, '#ffd0e0'); }
    if (m === 'angry') { px(8, 8, 3, 1, '#ffffff'); px(13, 8, 3, 1, '#ffffff'); }
  },
  system(px, _m, f) {
    px(3, 4, 18, 14, '#1d1f27'); px(4, 5, 16, 12, '#05060c');
    px(6, 7, 6, 1, '#3ff0ff'); px(6, 9, 10, 1, '#3ff0ff'); px(6, 11, 8, 1, '#3ff0ff');
    if (f % 2) px(6, 13, 2, 2, '#ffd23f');
    px(9, 18, 6, 2, '#3d414e'); px(6, 20, 12, 2, '#2a2d36');
  },
};
