#!/usr/bin/env node
/**
 * Trailer bauen: nimmt das echte Spiel Bild für Bild auf (virtuelle Uhr, feste 1/30 s je Bild, darum flüssig auch ohne
 * Grafikkarte), rendert Musik und Soundeffekte des Spiels offline und schneidet alles mit ffmpeg.
 *
 *   npm run trailer                       alles
 *   npm run trailer -- --only=boss,map    nur diese Szenen neu aufnehmen (dann Schnitt wie gewohnt)
 *   npm run trailer -- --fresh            alle Szenen neu aufnehmen
 *   npm run trailer -- --cut              nichts aufnehmen, nur Ton + Schnitt aus vorhandenen Szenen
 *
 * Ergebnis in trailer/ (nicht im Repo) und kopiert nach media/:
 *   byte-ninja-trailer-1080p.mp4  1920×1080, H.264, 30 Bilder/s, mit Ton
 *   byte-ninja-trailer.gif/.webp  kurze Fassung (ca. 10 s, 720 px breit) für die README
 *
 * Braucht ffmpeg und Chromium (Playwright). Startet einen eigenen Vite-Dev-Server (Port 5191) ohne HMR und ohne Dateibeobachtung:
 * Änderungen an Quelldateien während der Aufnahme laden die Seite nicht neu.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = new URL('../..', import.meta.url).pathname;
const OUT = join(ROOT, 'trailer');
const TMP = join(OUT, 'tmp');
const MEDIA = join(ROOT, 'media');
const FPS = 30;
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const PORT = Number(args.port ?? 5191);
const BASE = `http://127.0.0.1:${PORT}`;

// ---------------------------------------------------------------- Drehbuch
// Jede Szene: start (Aufbau), pre (Vorlauf-Bilder ohne Aufnahme), setup (nach dem Vorlauf), at (Aktionen je Bild), dur (s)

const S = [
  {
    id: 'intro', dur: 6, music: 'title', mi: 0.3,
    start: ['fight', { theme: 'core', k1: 6, k2: 3, seed: 77, keep: 16 }], setup: { crowd: 12, warm: 6 },
    overlay: ['logo', 'intro'],
  },
  {
    id: 'market', dur: 6, music: 'action', mi: 0.7,
    start: ['fight', { theme: 'market', k1: 0, k2: 2, seed: 101, keep: 14 }], setup: { crowd: 10, warm: 10 },
    cap: ['Elektrische Katanas.', 'Neon-Kowloon 2099'], at: { 40: ['act', 'skill1'], 110: ['act', 'skill2'] },
  },
  {
    id: 'downtown', dur: 5, music: 'action', mi: 0.8,
    start: ['fight', { theme: 'downtown', k1: 1, k2: 4, seed: 202, keep: 16, mix: ['homebot', 'swarm', 'shieldbearer', 'bomber'] }], setup: { crowd: 12, warm: 14 },
    cap: ['Kombos, Dash und Fähigkeiten.', 'Kampf'], at: { 30: ['act', 'dash'], 60: ['act', 'skill1'], 95: ['act', 'skill2'] },
  },
  {
    id: 'harbor', dur: 5, music: 'action', mi: 0.9,
    start: ['fight', { theme: 'harbor', k1: 3, k2: 5, seed: 303, keep: 20, mix: ['homebot', 'swarm', 'swarm', 'copier', 'bomber'] }], setup: { crowd: 16, warm: 12 },
    cap: ['Ultimative Angriffe.', 'Ult'], at: { 36: ['ult'] },
  },
  {
    id: 'industry', dur: 4.5, music: 'action', mi: 0.9,
    start: ['fight', { theme: 'industry', k1: 4, k2: 1, seed: 404, keep: 14, mix: ['homebot', 'mech', 'swarm', 'hacker'] }], setup: { crowd: 10, warm: 16 },
    cap: ['7 Katanas mit eigenen Fähigkeiten.', 'Arsenal'], at: { 20: ['act', 'skill2'], 70: ['act', 'skill1'] },
  },
  {
    id: 'rooftop', dur: 4.5, music: 'action', mi: 1,
    start: ['fight', { theme: 'rooftop', k1: 5, k2: 6, seed: 505, keep: 16, mix: ['homebot', 'swarm', 'duelist', 'dropper'] }], setup: { crowd: 12, warm: 12 },
    cap: ['Bezirk für Bezirk durch die Stadt.', 'Zehn Schauplätze'], at: { 50: ['ult'] },
  },
  {
    id: 'server', dur: 4, music: 'action', mi: 1,
    start: ['fight', { theme: 'server', k1: 2, k2: 0, seed: 606, keep: 26, mix: ['swarm', 'swarm', 'homebot', 'ghost', 'splitter'] }], setup: { crowd: 22, warm: 10 },
    at: { 15: ['act', 'skill1'], 45: ['ult'], 90: ['act', 'skill2'] },
  },
  {
    id: 'boss', dur: 10, music: 'boss', mi: 1,
    start: ['boss', 'm1_07'], pre: 30, setup: { warm: 7 },
    cap: ['Wächter mit mehreren Phasen.', 'Bosskampf', 'boss'], at: { 0: ['bossNear'], 96: ['bossHit', 0.64], 150: ['ult'], 200: ['bossHit', 0.32] },
  },
  {
    id: 'stealth', dur: 9.5, music: 'stealth', mi: 0.4,
    start: ['stealth', 11], pre: 20, setup: { script: true },
    cap: ['Sichtkegel meiden. Im Taktikmodus planen.', 'Infiltration', 'gold'],
    at: { 0: ['stealthPlace'], 1: ['move', 0.35, 0.0], 70: ['move', 0, 0], 75: ['tactic'], 190: ['tacticGo'] },
  },
  {
    id: 'map', dur: 5.5, music: 'map', mi: 0.3,
    start: ['map'], pre: 6,
    cap: ['Befreie die Stadt von ECHO.', 'Stadtkarte', '', 'top'], at: { 70: ['pin', 'bahn'], 120: ['pin', 'kern'] },
  },
  {
    id: 'hub', dur: 5.5, music: 'hub', mi: 0.3,
    start: ['hub'], pre: 6,
    cap: ['Katanas in der Werkstatt ausbauen.', 'Unterschlupf', '', 'top'], at: { 80: ['pick', 'k-shortcircuit'] },
  },
  {
    id: 'outro', dur: 7, music: 'title', mi: 0.3,
    start: ['fight', { theme: 'rail', k1: 2, k2: 6, seed: 909, keep: 18 }], setup: { crowd: 12, warm: 8 },
    overlay: ['logo', 'outro', 'Schneide die Stadt-KI ECHO aus dem Netz.'],
  },
];

function timeline() {
  let t = 0;
  for (const s of S) { s.t0 = t; s.frames = Math.round(s.dur * FPS); t += s.frames / FPS; }
  return t;
}

// ---------------------------------------------------------------- Werkzeuge

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const sh = (cmd, a) => new Promise((res, rej) => {
  const p = spawn(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] });
  let err = '';
  p.stderr.on('data', (d) => { err += d; if (err.length > 20000) err = err.slice(-20000); });
  p.on('close', (c) => (c === 0 ? res() : rej(new Error(`${cmd} ${a.join(' ')}\n${err.slice(-2000)}`))));
});

/** ffmpeg, der JPEG-Bilder über stdin annimmt (Zwischenstand fast verlustfrei) */
function encoder(file) {
  const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-vf', 'scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', file], { stdio: ['pipe', 'ignore', 'inherit'] });
  const done = new Promise((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + file)))));
  return {
    async write(buf) { if (!p.stdin.write(buf)) await new Promise((r) => p.stdin.once('drain', r)); },
    async end() { p.stdin.end(); await done; },
  };
}

/**
 * Virtuelle Uhr (vor allen Skripten der Seite): performance.now, setTimeout/setInterval und requestAnimationFrame
 * laufen nach start() nur noch, wenn advance() sie weiterschiebt. Vorher wie gewohnt in Echtzeit.
 */
function vclock() {
  const N = {
    now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window),
    st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window),
  };
  const V = { on: false, t: 0, id: 1e7, timers: new Map(), rafs: new Map() };
  performance.now = () => (V.on ? V.t : N.now());
  window.setTimeout = (fn, ms, ...a) => {
    if (!V.on) return N.st(fn, ms, ...a);
    const id = ++V.id; V.timers.set(id, { fn, due: V.t + Math.max(0, Number(ms) || 0), every: 0, a }); return id;
  };
  window.setInterval = (fn, ms, ...a) => {
    if (!V.on) return N.si(fn, ms, ...a);
    const id = ++V.id, every = Math.max(4, Number(ms) || 0); V.timers.set(id, { fn, due: V.t + every, every, a }); return id;
  };
  window.clearTimeout = window.clearInterval = (id) => { if (V.timers.has(id)) V.timers.delete(id); else N.ct(id); };
  window.requestAnimationFrame = (fn) => { if (!V.on) return N.raf(fn); const id = ++V.id; V.rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { if (V.rafs.has(id)) V.rafs.delete(id); else N.caf(id); };
  window.__vclock = {
    start() { if (!V.on) { V.t = Math.ceil(N.now()); V.on = true; } },
    advance(ms) {
      const end = V.t + ms;
      for (let guard = 0; guard < 4000; guard++) {
        let best = null, bid = 0;
        for (const [id, x] of V.timers) if (x.due <= end && (!best || x.due < best.due)) { best = x; bid = id; }
        if (!best) break;
        V.t = Math.max(V.t, best.due);
        if (best.every) best.due += best.every; else V.timers.delete(bid);
        try { if (typeof best.fn === 'function') best.fn(...best.a); } catch (e) { console.error(e); }
      }
      V.t = end;
      const list = [...V.rafs.values()];
      V.rafs.clear();
      for (const f of list) { try { f(V.t); } catch (e) { console.error(e); } }
    },
    get t() { return V.t; },
  };
}

// ---------------------------------------------------------------- Aufnahme

async function openGame(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: 'de-DE' });
  page.on('pageerror', (e) => console.log('Seitenfehler:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('Konsole:', m.text().slice(0, 300)); });
  await page.addInitScript(vclock);
  await page.addInitScript(() => { try { localStorage.clear(); } catch { /* egal */ } });
  await page.goto(BASE + '/');
  await page.waitForSelector('.title-screen', { timeout: 90000 });
  await page.addScriptTag({ type: 'module', url: '/scripts/trailer/api.ts' });
  await page.waitForFunction(() => !!window.trailer, null, { timeout: 60000 });
  await page.evaluate(() => window.trailer.init());
  return page;
}

const call = (page, [fn, ...a]) => page.evaluate(([fn, a]) => window.trailer[fn](...a), [fn, a]);

async function shot(page, cdp, s) {
  const file = join(TMP, `shot-${s.id}.mp4`);
  log('Szene', s.id, `${s.dur} s`);
  const t0 = Date.now();
  await call(page, s.start);
  const pre = s.pre ?? 12;
  for (let f = 0; f < pre; f++) await page.evaluate(() => window.trailer.frame());
  if (s.setup) await page.evaluate((o) => window.trailer.setup(o), s.setup);
  if (s.overlay) await call(page, s.overlay);
  else if (s.cap) {
    const [title, tag = '', kind = '', pos = ''] = s.cap;
    await page.evaluate(([a, b, c, d]) => window.trailer.caption(a, b, c, d), [title, tag, [kind, pos].filter(Boolean).join(' '), 0.35, s.dur - 0.6]);
  }
  await page.evaluate(() => { window.trailer.takeLog(); window.trailer.record(true); });
  const enc = encoder(file);
  for (let f = 0; f < s.frames; f++) {
    const a = s.at?.[f];
    if (a) await call(page, a);
    await page.evaluate(() => window.trailer.frame());
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
    await enc.write(Buffer.from(data, 'base64'));
    if (f % 60 === 59) log(`  ${s.id} ${f + 1}/${s.frames}  ${((Date.now() - t0) / (f + 1) / 1000).toFixed(2)} s/Bild`);
  }
  await enc.end();
  const sfx = await page.evaluate(() => { window.trailer.record(false); return window.trailer.takeLog(); });
  // Zeiten relativ zur Szene (virtuelle Uhr in s)
  const first = await page.evaluate(() => window.__vclock.t / 1000);
  const start = first - s.frames / FPS;
  writeFileSync(file.replace('.mp4', '.sfx.json'), JSON.stringify(sfx.map(([t, ...r]) => [t - start, ...r])));
  log('  fertig', s.id, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// ---------------------------------------------------------------- Ton

function audioPlan(total) {
  const music = [];
  const sfx = [];
  for (const s of S) {
    music.push({ t: Math.max(0, s.t0 - 0.2), track: s.music, i: s.mi });
    const f = join(TMP, `shot-${s.id}.sfx.json`);
    if (existsSync(f)) {
      const mul = s.id === 'intro' || s.id === 'outro' ? 0.45 : s.id === 'map' || s.id === 'hub' ? 0.6 : 1;
      for (const [t, n, p, v, pan] of JSON.parse(readFileSync(f, 'utf8'))) if (t >= 0 && t < s.dur) sfx.push([s.t0 + t, n, p, v * mul, pan]);
    }
    if (s.id === 'boss') sfx.push([s.t0 + 0.1, 'boss', 1, 1, 0]);
    if (s.id === 'intro') sfx.push([s.t0 + 0.95, 'katanaFound', 1, 0.9, 0]);
    if (s.id === 'outro') sfx.push([s.t0 + 0.95, 'katanaFound', 1, 0.9, 0]);
    if (s.cap) sfx.push([s.t0 + 0.35, 'whoosh', 1.2, 0.5, 0]);
  }
  return { total, music, sfx, fadeOut: 2.2 };
}

async function renderAudio(page, plan, file) {
  const n = await page.evaluate((p) => window.trailer.renderAudio(p), plan);
  const chunks = [];
  const CH = 1 << 20;
  for (let i = 0; i < n; i += CH) chunks.push(Buffer.from(await page.evaluate(([a, b]) => window.trailer.pcmChunk(a, b), [i, CH]), 'base64'));
  const data = Buffer.concat(chunks);
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write('WAVE', 8); hdr.write('fmt ', 12);
  hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(44100, 24);
  hdr.writeUInt32LE(44100 * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([hdr, data]));
}

// ---------------------------------------------------------------- Schnitt

async function assemble(total, wav) {
  const lst = join(TMP, 'list.txt');
  writeFileSync(lst, S.map((s) => `file '${join(TMP, `shot-${s.id}.mp4`)}'`).join('\n'));
  const all = join(TMP, 'all.mp4');
  await sh('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', all]);
  const out = join(OUT, 'byte-ninja-trailer-1080p.mp4');
  const vf = `fade=in:st=0:d=0.6,fade=out:st=${(total - 1.2).toFixed(2)}:d=1.2`;
  const audioIn = wav ? ['-i', wav, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] : ['-an'];
  // Zwei Durchgänge mit Zielbitrate: sicher unter 50 MB
  const kbps = Math.min(9000, Math.floor((46 * 8 * 1024) / total) - 200);
  const v = ['-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-maxrate', `${Math.round(kbps * 1.6)}k`, '-bufsize', `${kbps * 2}k`, '-pix_fmt', 'yuv420p', '-r', String(FPS)];
  const pass = join(TMP, 'pass');
  await sh('ffmpeg', ['-y', '-i', all, ...v, '-pass', '1', '-passlogfile', pass, '-an', '-f', 'mp4', '/dev/null']);
  await sh('ffmpeg', ['-y', '-i', all, ...audioIn, ...v, '-pass', '2', '-passlogfile', pass,
    '-t', total.toFixed(3), '-movflags', '+faststart', out]);
  log('fertig:', out, `${(statSync(out).size / 1048576).toFixed(1)} MB`);

  // Kurzfassung für die README: Ausschnitte aus Kampf, Ult, Wächter, Schleichen (je ~2 s), 720 px breit
  const cuts = [['market', 1.2, 2.2], ['harbor', 0.9, 2.4], ['server', 1.2, 2.0], ['boss', 2.9, 2.6], ['stealth', 2.4, 2.2]];
  const parts = [];
  for (const [id, a, d] of cuts) {
    const p = join(TMP, `gif-${id}.mp4`);
    await sh('ffmpeg', ['-y', '-ss', String(a), '-t', String(d), '-i', join(TMP, `shot-${id}.mp4`), '-vf', 'scale=720:-2:flags=lanczos,fps=15', '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', p]);
    parts.push(p);
  }
  const glst = join(TMP, 'gif-list.txt');
  writeFileSync(glst, parts.map((p) => `file '${p}'`).join('\n'));
  const short = join(TMP, 'short.mp4');
  await sh('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', glst, '-c', 'copy', short]);
  const gif = join(OUT, 'byte-ninja-trailer.gif');
  const pal = join(TMP, 'palette.png');
  await sh('ffmpeg', ['-y', '-i', short, '-vf', 'fps=10,scale=560:-1:flags=lanczos,palettegen=max_colors=128:stats_mode=diff', pal]);
  await sh('ffmpeg', ['-y', '-i', short, '-i', pal, '-lavfi', 'fps=10,scale=560:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', gif]);
  const webp = join(OUT, 'byte-ninja-trailer.webp');
  await sh('ffmpeg', ['-y', '-i', short, '-vf', 'fps=15,scale=720:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '62', '-compression_level', '6', '-loop', '0', '-an', '-f', 'webp', webp]);
  for (const f of [out, gif, webp]) log(f, `${(statSync(f).size / 1048576).toFixed(2)} MB`);
  return [out, gif, webp];
}

// ---------------------------------------------------------------- Ablauf

async function main() {
  const T0 = Date.now();
  if (args.fresh) rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  const total = timeline();
  log(`Drehbuch: ${S.length} Szenen, ${total.toFixed(1)} s`);
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: join(ROOT, 'node_modules/.vite-trailer'), logLevel: 'warn', clearScreen: false,
    server: { port: PORT, strictPort: true, host: '127.0.0.1', hmr: false, watch: { ignored: ['**/*'] } },
  });
  await vite.listen();
  try {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    const page = await openGame(browser);
    const cdp = await page.context().newCDPSession(page);
    const only = args.only ? String(args.only).split(',') : null;
    if (!args.cut) {
      for (const s of S) {
        const done = existsSync(join(TMP, `shot-${s.id}.mp4`));
        if (only ? !only.includes(s.id) : done && !args.fresh) continue;
        await shot(page, cdp, s);
      }
    }
    if (args.only && args['no-cut']) { await browser.close(); return; }
    const missing = S.filter((s) => !existsSync(join(TMP, `shot-${s.id}.mp4`)));
    if (missing.length) throw new Error('Szenen fehlen: ' + missing.map((s) => s.id).join(', '));
    let wav = join(TMP, 'audio.wav');
    if (!args.silent) {
      log('Ton rendern …');
      try { await renderAudio(page, audioPlan(total), wav); } catch (e) { console.log('Ton fehlgeschlagen, Video ohne Ton:', e.message); wav = null; }
    } else wav = null;
    await browser.close();
    const files = await assemble(total, wav);
    mkdirSync(MEDIA, { recursive: true });
    for (const f of files) copyFileSync(f, join(MEDIA, f.split('/').pop()));
    log(`kopiert nach media/, gesamt ${((Date.now() - T0) / 60000).toFixed(1)} min`);
  } finally {
    await vite.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
