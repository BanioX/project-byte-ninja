#!/usr/bin/env node
/**
 * Bildergalerie für die README: echte Spielszenen als WebP in media/shots/.
 *
 *   npm run shots
 *
 * Startet einen eigenen Vite-Dev-Server (Port 5192, ohne HMR) und Chromium mit Software-WebGL.
 * Jede Szene wird mit festem Startwert aufgebaut, darum sehen die Bilder bei jedem Lauf gleich aus (bis auf Zufall im Kampf).
 */
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'media', 'shots');
const TMP = join(ROOT, 'shots');
const PORT = 5192;
const BASE = `http://127.0.0.1:${PORT}`;

/** Szenen: Name, Adresse, Aufbau im Browser */
const SCENES = [
  { id: 'kampf', url: '/?bot&theme=downtown&k1=2&k2=4&evo=2&seed=21', wait: 14 },
  { id: 'ult', url: '/?bot&theme=harbor&k1=5&k2=3&evo=2&seed=33', wait: 10, ult: true },
  { id: 'schleichen', url: '/?play&type=stealth&goal=cut&seed=11', wait: 1, tactic: true },
  { id: 'waechter', mission: 'm2_05', wait: 7 },
  { id: 'karte', menu: 'map' },
  { id: 'werkstatt', menu: 'hub' },
];

async function main() {
  const { createServer } = await import('vite');
  const vite = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: join(ROOT, 'node_modules/.vite-shots'), logLevel: 'warn', clearScreen: false, server: { port: PORT, strictPort: true, hmr: false, watch: null } });
  await vite.listen();
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const errs = [];
  try {
    for (const s of SCENES) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'de-DE' });
      page.on('pageerror', (e) => errs.push(`${s.id}: ${e.message}`));
      await page.goto(BASE + (s.url ?? '/'));
      if (s.url) {
        await page.waitForFunction(() => !!window.bn?.world?.player, null, { timeout: 60_000 });
        await page.evaluate(() => { const p = window.bn.world.player; p.hp = p.maxHp = 1e9; });
      } else {
        await page.waitForSelector('.title-screen', { timeout: 60_000 });
        await page.evaluate(async ({ mission, menu }) => {
          const S = await import('/src/core/save.ts');
          const M = await import('/src/data/missions.ts');
          const C = await import('/src/core/campaign.ts');
          const app = window.bn.app;
          const s = S.fresh(0);
          // Spielstand mitten in Akt 2: Akt 1 gespielt wie von einem guten Spieler
          const won = (m) => ({ win: true, why: '', time: m.par * 0.7, kills: 60, maxCombo: 40, style: 0, perfects: 6, finishers: 4, takedowns: 2, dmgTaken: 20, alarms: 0, detected: false, copies: 0, copiesStopped: 2, swaps: 4, gadgets: 2, rank: 'A', score: 9000, wave: 0, dashes: 30, hacks: 1, launches: 5, airHits: 10, ults: 1, useKatana: [300, 100], seen: [] });
          for (const m of M.MISSIONS.filter((x) => x.act === 1)) C.finishMission(s, m, won(m), '2099-01-01T00:00:00.000Z');
          s.credits = 3480; s.frags = 260;
          s.flags.seen_map_first = 1; s.flags.seen_intro = 1;
          app.open(s);
          app.settings.music = 0;
          if (mission) app.play(M.missionById(mission));
          else if (menu === 'hub') app.hub('workshop');
          else app.map();
        }, { mission: s.mission, menu: s.menu });
        await page.waitForTimeout(1500);
        for (let i = 0; i < 4 && (await page.locator('.radio .skip').count()); i++) { await page.locator('.radio .skip').first().click(); await page.waitForTimeout(400); }
        if (s.mission) {
          await page.waitForFunction(() => !!window.bn?.world?.player, null, { timeout: 60_000 });
          await page.evaluate(() => { const p = window.bn.world.player; p.hp = p.maxHp = 1e9; });
        }
      }
      if (s.wait) await page.evaluate((t) => window.bn.scene.fast(t), s.wait);
      if (s.ult) await page.evaluate(() => { const p = window.bn.world.player; p.ult = 100; window.bn.scene.intent.ult = true; window.bn.scene.fast(0.35); });
      if (s.tactic) {
        await page.evaluate(() => {
          const w = window.bn.world, pl = w.player;
          const g = w.enemies.filter((e) => e.alive && e.def.vision).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0];
          if (!g) return;
          pl.x = g.x - 70; pl.y = g.y + 10;
          window.bn.scene.fast(0.1);
          w.toggleTactic();
          const sc = window.bn.scene;
          for (const [a, x, y] of [['dash', g.x - 30, g.y + 30], ['attack', g.x, g.y], ['dash', g.x + 40, g.y - 20]]) { sc.intent.point = true; sc.intent.px = x; sc.intent.py = y; w.buffer.push(a, w.real); window.bn.scene.fast(0.05); }
        });
      }
      await page.waitForTimeout(900);
      const png = join(TMP, s.id + '.png');
      await page.screenshot({ path: png });
      await page.close();
      const webp = join(OUT, s.id + '.webp');
      spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '82', webp], { stdio: 'inherit' });
      console.log(`${s.id}: ${(statSync(webp).size / 1024).toFixed(0)} KB`);
    }
  } finally {
    await browser.close();
    await vite.close();
  }
  if (errs.length) { console.error('Fehler im Spiel:\n' + errs.join('\n')); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
