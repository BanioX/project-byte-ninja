/**
 * Kleine DOM-Helfer für die Menüs: Elemente bauen, Bilder aus dem Atlas (mehrseitig) als CSS-Sprite,
 * drehende Stack-Ansicht, Zahlen formatieren, Hinweise.
 */
type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;
type Child = Node | string | number | null | undefined | false;

/** h('div.panel#id', {onclick}, kinder…) */
export function h<K extends keyof HTMLElementTagNameMap = 'div'>(sel: string, attrs?: Attrs | Child, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(sel);
  const tag = (m?.[1] || 'div') as K;
  const el = document.createElement(tag);
  for (const part of (m?.[2] ?? '').match(/[.#][\w-]+/g) ?? []) {
    if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  if (attrs !== undefined && (typeof attrs !== 'object' || attrs === null || attrs instanceof Node)) { kids.unshift(attrs as Child); attrs = undefined; }
  if (attrs) for (const [k, v] of Object.entries(attrs as Attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style') el.setAttribute('style', String(v));
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

// ---------- Atlas (mehrere Seiten) ----------
interface Frame { x: number; y: number; w: number; h: number; page: number; }
const frames: Record<string, Frame> = {};
const pages: { url: string; w: number; h: number }[] = [];
interface AtlasJson { textures: { image: string; size: { w: number; h: number }; frames: { filename: string; frame: { x: number; y: number; w: number; h: number } }[] }[]; }
export async function loadAtlasFrames(base = 'assets/gen/'): Promise<void> {
  const j = (await (await fetch(base + 'atlas.json')).json()) as AtlasJson;
  j.textures.forEach((tex, p) => {
    pages.push({ url: base + tex.image, w: tex.size.w, h: tex.size.h });
    for (const f of tex.frames) frames[f.filename] = { ...f.frame, page: p };
  });
}
export const hasFrame = (name: string): boolean => name in frames;

/** Bild aus dem Atlas auf ein Element legen (Hintergrund), skaliert */
export function paintFrame(el: HTMLElement, name: string, scale: number): void {
  const f = frames[name];
  if (!f) return;
  const pg = pages[f.page];
  el.style.width = f.w * scale + 'px';
  el.style.height = f.h * scale + 'px';
  el.style.backgroundImage = `url(${pg.url})`;
  el.style.backgroundSize = `${pg.w * scale}px ${pg.h * scale}px`;
  el.style.backgroundPosition = `${-f.x * scale}px ${-f.y * scale}px`;
}
export function sprite(name: string, scale = 1, cls = ''): HTMLSpanElement {
  const el = h('span.spr' + (cls ? '.' + cls : ''));
  paintFrame(el, name, scale);
  return el;
}
/** Bild, das in eine Box (px) passt */
export function spriteFit(name: string, box: number, cls = ''): HTMLSpanElement {
  const f = frames[name];
  const s = f ? Math.min(4, box / Math.max(f.w, f.h)) : 1;
  return sprite(name, s, cls);
}

/** Drehende Stack-Ansicht (Werkstatt, Kodex): wechselt die Winkelbilder s/<modell>/<i> */
export function spinner(model: string, n: number, box: number, rpm = 10): HTMLSpanElement {
  const wrap = h('span.spin');
  wrap.style.width = wrap.style.height = box + 'px';
  const img = h('span.spr');
  wrap.appendChild(img);
  let i = 0, dead = false;
  const step = () => {
    if (dead) return;
    if (!wrap.isConnected && i > 0) { dead = true; return; }
    const name = `s/${model}/${i % n}`;
    const f = frames[name];
    if (f) {
      const s = Math.min(4, (box * 0.95) / Math.max(f.w, f.h));
      paintFrame(img, name, s);
    }
    i++;
    setTimeout(step, 60000 / rpm / n);
  };
  step();
  return wrap;
}

// ---------- Formatierung ----------
export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtNum(n: number): string {
  n = Math.round(n);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e5) return (n / 1e3).toFixed(0) + 'k';
  return n.toLocaleString(document.documentElement.lang === 'en' ? 'en' : 'de');
}
/** Wert eines Talents/Implantats lesbar: Anteile als %, sonst Zahl mit Vorzeichen */
export function fmtStat(stat: string, v: number): string {
  const pct = ['dmg', 'crit', 'critMul', 'heavyDmg', 'launcherDmg', 'airDmg', 'statusPower', 'elementDmg', 'ultRate', 'gadgetCdr', 'armor', 'hackSpeed', 'stealth', 'cdr', 'lifesteal', 'xpMul', 'credits', 'finisherAt'];
  if (pct.includes(stat)) return `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
  const r = Math.abs(v) < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
  return `${v >= 0 ? '+' : ''}${r}`;
}

// ---------- Hinweise ----------
let toastBox: HTMLElement | null = null;
/** Kurzer Hinweis oben (z. B. Erfolg freigeschaltet) */
export function toast(text: string, kind: '' | 'good' | 'bad' | 'gold' = '', ms = 2800): void {
  if (!toastBox || !toastBox.isConnected) { toastBox = h('div.toasts'); document.getElementById('ui')!.appendChild(toastBox); }
  const el = h('div.toast' + (kind ? '.' + kind : ''), text);
  toastBox.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}
