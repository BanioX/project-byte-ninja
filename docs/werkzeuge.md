# Werkzeuge und GitHub-Repos für die Byte-Ninja-Spiele

Stand: 13.12.2026. Geprüft über die öffentlichen GitHub- und npm-Seiten: Lizenz, letzte Pflege und Sterne. „ungeprüft“ heißt, dass sich der Wert nicht bestätigen ließ. Grundregel bleibt: Grafik und Ton aus Code, **keine fremden Assets**. Code-Bibliotheken mit freier Lizenz sind erlaubt.

## Technik-Stand (wie Chipstorm)

| Baustein | Version | Hinweis |
|---|---|---|
| Node.js | 24 (LTS) | Capacitor 9 verlangt Node 24 |
| Phaser | 4.3.0 | neuer Renderer, Filter statt FX, Tint-Modi |
| TypeScript | 7.0 | nativer Compiler, Typprüfung in unter 1 s |
| Vite | 8 (Rolldown) | Build etwa 7-mal schneller als mit Vite 6 |
| Vitest | 5 | |
| Electron / electron-builder | 45 / 26 | |
| Capacitor | 9 | |

Chipstorm läuft bereits auf diesem Stand (Branch `claude/hopeful-brown-fyvw8q` im Repo `siliziumnacht`).

## Sofort einbauen (Top 8)

1. **Phaser-Skills und Phaser Docs MCP.** Offiziell, auf 4.3 abgestimmt; damit schreibt die KI keinen Phaser-3-Code mehr. Die Skills liegen nach `npm i phaser` schon in `node_modules/phaser/skills/` (33 Stück, darunter `v3-to-v4-migration`), außerdem in [phaserjs/skills](https://github.com/phaserjs/skills). Docs-MCP einrichten:
   `claude mcp add --transport http phaser-docs https://phaser.io/oss/docs/mcp`
2. **[phaserjs/template-vite-ts](https://github.com/phaserjs/template-vite-ts)** oder `npm create @phaserjs/game` ([phaserjs/create-game](https://github.com/phaserjs/create-game)). Offizielle Startbasis, beide MIT. Sie stehen noch auf Phaser 4.0 und Vite 6, also danach auf 4.3 und Vite 8 heben.
3. **[KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX)** (MIT, 10/2026): winziger Soundeffekt-Generator. Für fertige Presets (Sprung, Laser, Münze) dazu **[chr15m/jsfxr](https://github.com/chr15m/jsfxr)** (Unlicense).
4. **[y-lohse/inkjs](https://github.com/y-lohse/inkjs)** (MIT, 12/2026): Dialog-Laufzeit mit Compiler und TS-Typen. Für Fräulein vom Amt, Funkmast, Schicht 7 und Würfelgericht.
5. **[Patashu/break_eternity.js](https://github.com/Patashu/break_eternity.js)** (MIT, 11/2026): riesige Zahlen für Kaskade, falls das Spiel über `∞` hinaus weitergehen soll.
6. **[statelyai/xstate](https://github.com/statelyai/xstate)** (MIT, 12/2026): Zustandsmaschinen für Zeitplan-NPCs (Schicht 7) und Haustier-Zustände (Pixelchen), testbar ohne Phaser.
7. **[itchio/butler](https://github.com/itchio/butler)** und **[remarkablegames/setup-butler](https://github.com/remarkablegames/setup-butler)** (beide MIT): automatischer Upload aus GitHub Actions, `butler push dist user/spiel:html5`, Schlüssel als Secret `BUTLER_API_KEY`.
8. **[vite-pwa/vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa)** (MIT, 10/2026): Service Worker und Manifest ohne eigenen Code.

Dazu ohne Zusatzpaket die **eingebauten Phaser-4-Filter**: `Quantize` (mit Dithering), `GradientMap` (Palette), `Threshold` (1-Bit), `Barrel` + `Vignette` (Röhren-Look), `Blocky` und `Pixelate`. Scanlines sind nicht dabei und brauchen einen eigenen Filter. Alle Filter gibt es nur unter WebGL.

## Nach Spiel

| Spiel | Empfohlen |
|---|---|
| Schattenschnitt | ZzFX, Seed-Zufall ([dubzzz/pure-rand](https://github.com/dubzzz/pure-rand), MIT) für den Tageslauf |
| Das Fräulein vom Amt | inkjs, Filter `Threshold` |
| Patchnotes | Arcade-Physik von Phaser, Patchnotes als Daten |
| Würfelgericht | pure-rand, ZzFX; Filter `GradientMap`, um Farbe zu „verlieren“ |
| Kaskade | break_eternity.js (oder bewusst bei `Number.MAX_VALUE` enden), ZzFX |
| Standbild | Filter `Quantize`/`Threshold` |
| Pixelchen | xstate, eigener Spielstand mit Uhrzeit |
| Diskettenringen | Gamepad-Eingabe von Phaser (2–4 Spieler) |
| Funkmast | Matter (in Phaser eingebaut) oder [piqnt/planck.js](https://github.com/piqnt/planck.js) (MIT) für Gelenke, inkjs für den Moderator |
| Schicht 7 | xstate, inkjs |

## Alle geprüften Repos

| Repo | Wofür | Lizenz | Gepflegt | Sterne ca. |
|---|---|---|---|---|
| [phaserjs/phaser](https://github.com/phaserjs/phaser) | Engine mit Skills | MIT | 4.3.0, 10.12.2026 | 41k |
| [phaserjs/examples](https://github.com/phaserjs/examples) | über 3000 Beispiele | Code MIT, **Assets nicht frei** | ungeprüft | 1,7k |
| [phaserjs/editor-mcp-server](https://github.com/phaserjs/editor-mcp-server) | MCP für Phaser Editor v5 | ISC | 09/2025 | 38 |
| [gka/chroma.js](https://github.com/gka/chroma.js) | Paletten aus Code | BSD-3 | 11/2026 | 10,6k |
| [Evercoder/culori](https://github.com/Evercoder/culori) | Farbräume (OKLCH) | MIT | 06/2025 | 1,3k |
| [rexrainbow/phaser3-rex-notes](https://github.com/rexrainbow/phaser3-rex-notes) | UI-Plugins, als npm `phaser4-rex-plugins` | MIT | 07/2026 | 1,3k |
| [Tonejs/Tone.js](https://github.com/Tonejs/Tone.js) | Synth und Sequencer | MIT | Commits 12/2026, npm 04/2025 | 15k |
| [keithclark/ZzFXM](https://github.com/keithclark/ZzFXM) | Mini-Tracker | MIT | 01/2021 | 475 |
| [liabru/matter-js](https://github.com/liabru/matter-js) | Physik (in Phaser) | MIT | Commits 09/2026 | 18,8k |
| [dimforge/rapier](https://github.com/dimforge/rapier) | Physik WASM, auch deterministisch | Apache-2.0 | 09/2026 | 6,3k |
| [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS) | ECS | MPL-2.0 | 12/2025 | 1,6k |
| [i18next/i18next](https://github.com/i18next/i18next) | Lokalisierung | MIT | 12/2026 | 8,7k |
| [mapeditor/tiled](https://github.com/mapeditor/tiled) | Karteneditor | GPL-2.0 (nur das Programm) | 05/2026 | 13,1k |
| [deepnight/ldtk](https://github.com/deepnight/ldtk) | Level-Editor, kein gepflegter Phaser-Loader | MIT | 10/2026 | 5,2k |
| [GoogleChrome/lighthouse](https://github.com/GoogleChrome/lighthouse) | Ladezeit- und PWA-Prüfung | Apache-2.0 | 12/2026 | 31,4k |
| [ellisonleao/magictools](https://github.com/ellisonleao/magictools) | Gamedev-Linkliste | MIT | 12/2026 | 18k |

## Vorsicht

- **Phaser-3-Material funktioniert nicht unverändert:** Pipelines, `preFX`/`postFX`, `BitmapMask`, `setTintFill`, `Geom.Point` und `Math.TAU` (jetzt 2π). Das gilt auch für fast alles in [awesome-phaser](https://github.com/Raiper34/awesome-phaser) und für Phaser Editor v4.
- **Entfernt in Phaser 4:** `textures.generate()` (Pixel-Art aus Zeichen-Arrays). Stattdessen mit Graphics zeichnen und `generateTexture()` aufrufen, oder eine Dynamic Texture nehmen und danach `render()` aufrufen.
- **`roundPixels`** ist in Phaser 4 standardmäßig aus. Für Pixel-Art `pixelArt: true` setzen (Chipstorm tut das).
- **`Phaser.AUTO`** fällt ab 4.3 auf Canvas zurück, und dort gibt es keine Filter. Lieber `Phaser.WEBGL` oder Filter absichern.
- **Veraltet:** break_infinity.js (2023), seedrandom (2019), pixel-sprite-generator (2014), gamecontroller.js (2020), yarn-bound. Für Yarn Spinner gibt es keine offizielle JS-Laufzeit, besser inkjs nehmen.
- **Lizenzen:** bitECS steht unter MPL (Änderungen an dessen Dateien müssen offen bleiben). Die Action `yeslayla/butler-publish-itchio-action` ist GPL-3.0; das betrifft nur den Workflow, besser trotzdem setup-butler nehmen. Assets aus Phaser-Examples nicht übernehmen.

Quelle der Phaser-Änderungen: [MIGRATION-GUIDE.md](https://github.com/phaserjs/phaser/blob/master/changelog/v4/4.0/MIGRATION-GUIDE.md) und der Skill `v3-to-v4-migration`.
