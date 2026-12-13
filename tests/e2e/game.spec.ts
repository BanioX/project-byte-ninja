import { test, expect, type Page } from '@playwright/test';

/** Browser-Tests gegen den gebauten Stand. Jeder Test sammelt Konsolenfehler und verlangt am Ende: keine. */

type BN = { bn: { app: any; world: any; scene: any } };

function watch(page: Page): string[] {
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  return errs;
}

async function fresh(page: Page, url = '/'): Promise<void> {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url);
}

async function skipRadio(page: Page): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const skip = page.locator('.radio .skip');
    if (await skip.count()) { await skip.first().click(); await page.waitForTimeout(400); } else break;
  }
}

test('Titel, neues Spiel, erster Einsatz, Auswertung, Karte', async ({ page }) => {
  const errs = watch(page);
  await fresh(page);
  await expect(page.locator('.title-screen')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.title-screen .logo b')).toHaveText('BYTE-NINJA');
  await page.locator('.title-screen .btn.big').last().click();
  await page.locator('.slot .btn').first().click();
  await page.locator('.diff.card').nth(1).click();
  await page.waitForTimeout(800);
  await skipRadio(page);
  await expect(page.locator('.mission').first()).toBeVisible();
  await page.locator('.mission').first().click();
  await page.locator('.go').click();
  await page.waitForTimeout(1500);
  await skipRadio(page);
  // Einsatz läuft: Welt und Byte existieren
  await page.waitForFunction(() => !!(window as unknown as BN).bn?.world?.player, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as BN).bn.scene.fast(3));
  const hp = await page.evaluate(() => (window as unknown as BN).bn.world.player.hp);
  expect(hp).toBeGreaterThan(0);
  // Sieg erzwingen, Auswertung erscheint
  await page.evaluate(() => { const s = (window as unknown as BN).bn.scene; s.rules.win = true; s.fast(0.1); });
  // Die Auswertung kommt nach 2,2 s Echtzeit; auf langsamen Rechnern dauert das länger. Funksprüche dazwischen wegklicken.
  for (let i = 0; i < 60 && !(await page.locator('.brief-foot .btn').count()); i++) { await skipRadio(page); await page.waitForTimeout(500); }
  await expect(page.locator('.brief-foot .btn').first()).toBeVisible({ timeout: 15_000 });
  await page.locator('.brief-foot .btn').first().click();
  await page.waitForTimeout(800);
  await skipRadio(page);
  await expect(page.locator('.mission').first()).toBeVisible();
  // Spielstand ist gespeichert und übersteht Neuladen
  const done = await page.evaluate(() => Object.keys((window as unknown as BN).bn.app.save.missions).length);
  expect(done).toBe(1);
  await page.reload();
  await expect(page.locator('.title-screen')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.title-screen .btn.big').first()).toContainText('Weiter');
  expect(errs).toEqual([]);
});

test('Einstellungen: Sprache wechseln, Textgröße, Tastenbelegung', async ({ page }) => {
  const errs = watch(page);
  await fresh(page);
  await expect(page.locator('.title-screen')).toBeVisible({ timeout: 30_000 });
  await page.locator('.title-screen .row .btn').first().click();
  await expect(page.locator('.settings-screen')).toBeVisible();
  await page.locator('[data-key="tab-game"]').click();
  // auto → de → en
  await page.locator('[data-key="c-set.lang"]').click();
  await page.locator('[data-key="c-set.lang"]').click();
  await expect(page.locator('.settings-screen h1')).toHaveText('Settings');
  await page.locator('[data-key="tab-access"]').click();
  await page.locator('[data-key="r-textSize"]').fill('1.3');
  await page.locator('[data-key="r-textSize"]').dispatchEvent('input');
  const ui = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui').trim());
  expect(Number(ui)).toBeCloseTo(1.3, 2);
  await page.locator('[data-key="tab-controls"]').click();
  await page.locator('[data-key="k-dash-0"]').click();
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyL');
  await expect.poll(() => page.evaluate(() => (window as unknown as BN).bn.app.settings.keys.dash[0])).toBe('KeyL');
  await page.locator('.settings-screen .btn.back').click();
  await expect(page.locator('.title-screen .btn.big').last()).toHaveText('New Game');
  // Einstellungen bleiben nach dem Neuladen
  await page.reload();
  await expect(page.locator('.title-screen .btn.big').last()).toHaveText('New Game', { timeout: 30_000 });
  expect(errs).toEqual([]);
});

test('Bot spielt die Arena ohne Fehler', async ({ page }) => {
  const errs = watch(page);
  await page.goto('/?bot&seed=3');
  await page.waitForFunction(() => !!(window as unknown as BN).bn?.world?.player, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as BN).bn.scene.fast(40));
  const st = await page.evaluate(() => { const w = (window as unknown as BN).bn.world; return { kills: w.kills, alive: w.player.hp > 0 }; });
  expect(st.kills).toBeGreaterThan(5);
  expect(errs).toEqual([]);
});

test('Stresstest: 150 Gegner, Logik bleibt schnell', async ({ page }) => {
  const errs = watch(page);
  await page.goto('/?stress');
  await page.waitForFunction(() => ((window as unknown as BN).bn?.world?.alive ?? 0) >= 140, null, { timeout: 60_000 });
  const ms = await page.evaluate(() => {
    const w = (window as unknown as BN).bn.world;
    const i = { mx: 0, my: 0, ax: 0, ay: 0 } as any;
    const t0 = performance.now();
    for (let k = 0; k < 120; k++) w.step(1 / 60, i);
    return (performance.now() - t0) / 120;
  });
  // Software-Rendering im Test, darum großzügig: im Spiel braucht ein Logikschritt etwa 1 ms
  expect(ms).toBeLessThan(8);
  expect(errs).toEqual([]);
});

test('Handy hochkant: Touch-Steuerung erscheint im Einsatz', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE' });
  const page = await ctx.newPage();
  const errs = watch(page);
  await page.goto('/?play&seed=4');
  await page.waitForFunction(() => !!(window as unknown as BN).bn?.world?.player, null, { timeout: 30_000 });
  await expect(page.locator('.touch')).toBeVisible();
  await expect(page.locator('.touch .tpad')).toBeVisible();
  // eigene Taste zum Benutzen (Terminals, Türen, Geiseln): ohne sie wären Schleich-Einsätze auf dem Handy nicht lösbar
  await expect(page.locator('.touch .tbtn.int')).toBeVisible();
  expect(errs).toEqual([]);
  await ctx.close();
});
