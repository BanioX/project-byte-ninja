#!/usr/bin/env node
/**
 * Spieler-Wiki (wiki/) für den Wiki-Reiter auf GitHub aufbereiten.
 *
 *   node scripts/gh-wiki.mjs [zielordner]      (Standard: .ghwiki)
 *
 * Das GitHub-Wiki kennt keine Unterordner für Seiten: Jede Seite heißt dort nach ihrem Dateinamen, darum bekommen
 * die Seiten ein Sprachkürzel (DE-Katanas, EN-Katanas). Links werden umgeschrieben, Bilder liegen in img/.
 * Dazu kommen Home (Startseite), _Sidebar (Navigation) und _Footer (Spiel-Link, Trailer).
 * Hochladen übernimmt die CI (.github/workflows/ci.yml, Job wiki) bei jedem Push auf main.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = join(ROOT, 'wiki');
const OUT = process.argv[2] ?? join(ROOT, '.ghwiki');
const REPO = 'https://github.com/BanioX/project-byte-ninja';
const GAME = 'https://byte-ninja.hyseni-alban.workers.dev';

/** wiki/<lang>/<Name>.md → Seitenname im GitHub-Wiki */
const pageName = (lang, file) => `${lang.toUpperCase()}-${basename(file, '.md')}`;

function rewrite(md, lang) {
  return md
    // Links zwischen Seiten: ../en/Katanas.md, Katanas.md, de/Katanas.md (mit Anker)
    .replace(/\]\((?:\.\.\/)?(de|en)\/([A-Za-z0-9-]+)\.md(#[^)]*)?\)/g, (_, l, n, a) => `](${pageName(l, n + '.md')}${a ?? ''})`)
    .replace(/\]\(([A-Za-z0-9-]+)\.md(#[^)]*)?\)/g, (m, n, a) => (n === 'README' ? m : `](${pageName(lang, n + '.md')}${a ?? ''})`))
    .replace(/\]\((?:\.\.\/)?README\.md(#[^)]*)?\)/g, (_, a) => `](Home${a ?? ''})`)
    // Verweise ins Hauptrepo (../docs/DESIGN.md …) als volle Adresse
    .replace(/\]\(\.\.\/(?!img\/|de\/|en\/|README)([^)]+)\)/g, (_, p) => `](${REPO}/blob/main/${p})`)
    // Bilder: ../img/x.png und img/x.png → img/x.png (liegt im Wiki-Repo)
    .replace(/(\]\(|src=")(?:\.\.\/)?img\//g, '$1img/')
    // Hinweis „nicht von Hand bearbeiten“ zeigt auf die Quelle im Hauptrepo
    .replace(/<!-- Automatisch erzeugt[^>]*-->/, `<!-- Erzeugt aus wiki/ im Hauptrepo (npm run wiki, scripts/gh-wiki.mjs). Änderungen hier werden überschrieben. -->`);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'img'), { recursive: true });
const pages = { de: [], en: [] };
for (const lang of ['de', 'en']) {
  for (const f of readdirSync(join(SRC, lang)).filter((x) => x.endsWith('.md')).sort()) {
    const md = readFileSync(join(SRC, lang, f), 'utf8');
    const title = (md.match(/^# (.+)$/m) ?? [, basename(f, '.md')])[1];
    pages[lang].push({ name: pageName(lang, f), title });
    writeFileSync(join(OUT, pageName(lang, f) + '.md'), rewrite(md, lang));
  }
}
for (const f of readdirSync(join(SRC, 'img'))) copyFileSync(join(SRC, 'img', f), join(OUT, 'img', f));

// Startseite: README des Wikis plus Trailer und Spiel-Link
const home = rewrite(readFileSync(join(SRC, 'README.md'), 'utf8'), 'de').replace(
  /^(# .+\n)/m,
  `$1\n**[▶ Im Browser spielen](${GAME})** · **[Trailer (1080p)](${REPO}/blob/main/media/byte-ninja-trailer-1080p.mp4)** · **[Projekt und Quellcode](${REPO})**\n\n` +
  `[![Trailer](${REPO}/raw/main/media/byte-ninja-trailer.webp)](${REPO}/blob/main/media/byte-ninja-trailer-1080p.mp4)\n`,
);
writeFileSync(join(OUT, 'Home.md'), home);

// Navigation: Reihenfolge wie auf der Startseite
const order = (lang) => [...(readFileSync(join(SRC, 'README.md'), 'utf8').matchAll(new RegExp(`\\]\\(${lang}/([A-Za-z0-9-]+)\\.md\\)`, 'g')))].map((m) => pageName(lang, m[1] + '.md'));
const list = (lang) => order(lang).map((n) => `- [${pages[lang].find((p) => p.name === n)?.title ?? n}](${n})`).join('\n');
writeFileSync(join(OUT, '_Sidebar.md'), `**[Byte-Ninja Wiki](Home)**\n\n**Deutsch**\n${list('de')}\n\n**English**\n${list('en')}\n\n---\n[▶ Spielen / Play](${GAME})\n`);
writeFileSync(join(OUT, '_Footer.md'), `Project: Byte-Ninja · [Spielen / Play](${GAME}) · [Trailer](${REPO}/blob/main/media/byte-ninja-trailer-1080p.mp4) · [Code](${REPO}) · erzeugt aus den Spieldaten / generated from game data\n`);

// Prüfen: jeder Seitenlink zeigt auf eine vorhandene Seite, jedes Bild existiert
const all = new Set(readdirSync(OUT).filter((x) => x.endsWith('.md')).map((x) => basename(x, '.md')));
const bad = [];
for (const f of readdirSync(OUT).filter((x) => x.endsWith('.md'))) {
  const md = readFileSync(join(OUT, f), 'utf8');
  for (const m of md.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    const t = m[1];
    if (/^https?:/.test(t)) continue;
    if (t.startsWith('img/')) { if (!existsSync(join(OUT, t))) bad.push(`${f}: Bild ${t}`); continue; }
    if (!all.has(t)) bad.push(`${f}: Seite ${t}`);
  }
  for (const m of md.matchAll(/src="(img\/[^"]+)"/g)) if (!existsSync(join(OUT, m[1]))) bad.push(`${f}: Bild ${m[1]}`);
}
if (bad.length) { console.error('Kaputte Links:\n' + bad.join('\n')); process.exit(1); }
console.log(`${OUT}: ${all.size} Seiten, ${readdirSync(join(OUT, 'img')).length} Bilder`);
