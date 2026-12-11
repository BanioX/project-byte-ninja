# Project: Byte-Ninja – Regeln für die Arbeit an diesem Repo

Action-Strategie-Spiel in Neon-Kowloon 2099: Phaser 4, TypeScript strict, Vite, PWA, Electron, Capacitor. Überblick und Veröffentlichung stehen in `README.md`, alle Werte in `docs/DESIGN.md`, alle Grundsatzentscheidungen in `docs/DECISIONS.md`.

## Immer

- Vor jedem Commit: `npm run typecheck && npm test && npm run build`. Nur committen, wenn alles fehlerfrei durchläuft.
- Nach Änderungen an Spieldaten (`src/data/*`, Texte in `src/i18n/*`): `npm run wiki` und `npm run docs`, `wiki/` und `docs/DESIGN.md` mitcommitten. Die CI prüft das Wiki.
- Nach Änderungen an Balance-Werten: `npm run sim -- --runs 8 --out docs/BALANCE.md` und die Ziele in `docs/BALANCE.md` prüfen.
- Neue Texte nur über `t('…')`, immer in `src/i18n/de.ts` und `src/i18n/en.ts`.
- Spielstand nie brechen: neue Felder mit Standardwert in `fresh()`, Umzüge in `migrate()` (`src/core/save.ts`), Version hochzählen, Test in `tests/unit/save.test.ts`.
- Logik (`src/core`, `src/input/keys.ts`) kennt weder Phaser noch DOM. Inhalte stehen als Daten in `src/data`.
- Grafik, Musik und Geräusche entstehen aus Code (`src/art`, `scripts/build-art.ts`, `scripts/brand.ts`, `src/audio`). Keine fremden Assets, Namen oder Figuren. Kein Nachbau bestehender Spiele oder Figuren.
- Neue Entscheidungen mit Begründung in `docs/DECISIONS.md` eintragen.
- Antworten an den Nutzer auf Deutsch, mit „du“.

## Grafik

- `npm run art` baut den Atlas (`public/assets/gen/`, nicht im Repo) aus `src/art/*`. Zwischengespeichert über einen Hash; `npx tsx scripts/build-art.ts --force` erzwingt.
- `npm run brand` baut Logo, Icons und Splash (im Repo), nach Änderungen an Byte oder der Palette neu ausführen.

## Testen

- `npm run dev` (Port 5175) oder `npm run build && npm run preview` (Port 4174).
- Browser-Tests: `npm run build && npm run test:e2e`.
- URL-Schalter: `?play` (Arena), `?bot` (Bot spielt), `?stress` (150 Gegner), `?seed=`, `?theme=`, `?k1=&k2=` (Katanas), `?evo=`, `?endless`. Debug-Anzeige F3.
- Im Browser: `window.bn.scene`, `window.bn.world`, `window.bn.fast(sekunden)`.

## Veröffentlichen

- Web: `npm run deploy` (Cloudflare Worker `byte-ninja`). Vorher `CACHE` in `public/sw.js` hochzählen.
- Desktop: `npm run dist:linux`, `npm run dist:win` (Ausgabe in `release/`, nicht im Repo).
- Trailer: `npm run trailer`, Ergebnis nach `media/`. Jede Datei unter 50 MB halten.
