<p align="center"><img src="media/banner.png" alt="Project: Byte-Ninja" width="100%"></p>

<p align="center">
  <a href="https://byte-ninja.hyseni-alban.workers.dev"><img alt="Im Browser spielen" src="https://img.shields.io/badge/jetzt%20spielen-im%20Browser-3ff0ff?style=for-the-badge"></a>
  <a href="https://github.com/BanioX/project-byte-ninja/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/BanioX/project-byte-ninja/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/BanioX/project-byte-ninja/wiki"><img alt="Wiki" src="https://img.shields.io/badge/Wiki-DE%20%C2%B7%20EN-ff3fa4"></a>
  <img alt="Phaser 4" src="https://img.shields.io/badge/Phaser-4.3-ffd84a">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178c6">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-offline-5a2ea6">
  <img alt="Plattformen" src="https://img.shields.io/badge/Web%20%C2%B7%20Windows%20%C2%B7%20Linux%20%C2%B7%20Android%20%C2%B7%20iOS-grey">
</p>

# Project: Byte-Ninja

Action-Strategie in **Neon-Kowloon 2099**. Die Stadt-KI **ECHO** ist ausgebrochen und kopiert sich in alles, was Strom hat. Du bist **Byte**, ein Kurier mit Visierhelm, Antennen-Headset und zwei elektrischen Katanas. Schneide ECHO Bezirk für Bezirk aus dem Netz: mit schnellen Kombos, Dash und Overclock, als Schatten an Wachen vorbei oder im Duell mit acht Wächtern. Am Ende entscheidest du, was aus ECHO wird.

Alles im Spiel entsteht aus Code: Figuren, Stadt, Effekte, Musik und Geräusche. Es gibt keine fremden Bilder, Töne oder Schriften.

## Trailer

<p align="center">
  <a href="media/byte-ninja-trailer-1080p.mp4"><img src="media/byte-ninja-trailer.webp" alt="Trailer (Ausschnitt), Klick öffnet das Video in 1080p" width="720"></a><br>
  <sub>Ausschnitt. Klick öffnet den ganzen Trailer (72 s, 1080p, mit Ton): <a href="media/byte-ninja-trailer-1080p.mp4">MP4</a> · <a href="media/byte-ninja-trailer.gif">GIF</a></sub>
</p>

## Galerie

| | |
|---|---|
| ![Kampf in Downtown](media/shots/kampf.webp) | ![Plasmasichel in der Hafenarena](media/shots/ult.webp) |
| **Kampf**: Kettenblitze, Trefferzähler mit Stilwertung | **Sieben Katanas**, jede mit eigenen Fähigkeiten und Ult |
| ![Schleich-Einsatz im Taktikmodus](media/shots/schleichen.webp) | ![Bosskampf gegen die Hydra](media/shots/waechter.webp) |
| **Schleichen**: Sichtkegel, Taktikmodus plant drei Züge | **Wächter**: acht Bosse mit Phasen und Schwachstellen |
| ![Stadtkarte mit Bezirken](media/shots/karte.webp) | ![Unterschlupf mit Katanas](media/shots/werkstatt.webp) |
| **Stadtkarte**: 12 Bezirke, ECHO breitet sich aus | **Unterschlupf**: Katanas, Werkstatt, Talente, Händler |

## Inhalt

| Bereich | Umfang |
|---|---|
| Geschichte | 4 Akte, Funksprüche mit Porträts, 3 Enden, danach NG+ |
| Stadt | 12 Bezirke mit eigenem Stil, ECHO-Vorstöße nach jedem 3. Einsatz, Bezirks-Einsätze ohne Ende |
| Einsätze | 31 Story-Einsätze in 6 Arten: Wellen, Schleichen (Stehlen, Kappen, Sabotieren, Befreien), Verfolgung, Verteidigung, Wettlauf, Boss. Wertung S bis D, je 3 Herausforderungen |
| Kampf | 5er-Hiebkette, schwerer Hieb, Hochschleudern, Luftkombo, Stampfer, Dash mit Perfekt-Ausweichen, Overclock, Konter, Finisher, 7 Statuseffekte |
| Katanas | 7 Klingen in 4 Seltenheiten, je 2 Fähigkeiten, Ult, Passiv und 3 Evolutionsstufen; 2 gleichzeitig, Wechsel mitten in der Kombo |
| Gadgets | 12, z. B. Enterhaken, EMP, Köder, Rauch, Minen, Hack-Drohne, Phasenschritt, Schild; je 3 Stufen |
| Gegner | 25 Arten plus Elite-Varianten mit Affixen; Kopierer, die sich vervielfältigen |
| Wächter | 8 Bosse mit je 3 Phasen, Schilden, Relais und Schwachstellen |
| Fortschritt | Stufen und Talente (24), Implantate (16), Werkstatt, 3 Währungen (Credits, Fragmente, Schlüssel), 52 Erfolge, Bestenlisten je Einsatz, Endlos-Netz |
| Schwierigkeit | Story, Normal, Hart, Albtraum, jederzeit umstellbar |
| Steuerung | Tastatur und Maus, Gamepad, Touch (frei anpassbar), alles neu belegbar, Trainingsraum |
| Ton | Synthwave aus dem eigenen Synthesizer, 10 Stücke, Geräusche und Funk-Stimmen aus Code |
| Komfort | Deutsch und Englisch, Textgröße, Farbschwäche-Modus, ruhiger Modus, Effekte einzeln abschaltbar, 3 Spielstände mit Export |

Alle Zahlen und Werte stehen im erzeugten [Design-Dokument](docs/DESIGN.md), für Spieler aufbereitet im [Wiki](https://github.com/BanioX/project-byte-ninja/wiki) (Deutsch und Englisch, mit Bildern; dieselben Seiten liegen auch im Ordner [`wiki/`](wiki/README.md)).

## Steuerung

| Aktion | Tastatur und Maus | Gamepad | Touch |
|---|---|---|---|
| Bewegen | W A S D oder Pfeile | linker Stick | linker Daumen-Stick |
| Zielen | Maus | rechter Stick | automatisch (Zielhilfe) |
| Hieb (halten = schwerer Hieb) | Linksklick oder J | X | ⚡ |
| Dash | Leertaste oder Rechtsklick | A | » |
| Hochschleudern, Stampfer | C oder Mausrad-Klick, X | Y, B | von ⚡ nach oben oder unten wischen |
| Fähigkeiten 1 und 2 | Q, E | LB, RB | 1, 2 |
| Ult | R | linken Stick drücken oder LB + RB | ★ |
| Gadgets | F, G | LT, RT | ◈ (erstes Gadget) |
| Katana wechseln | Tab | rechten Stick drücken | ⇄ |
| Benutzen (Terminal, Tür, Geisel), Ausschalten | V | Steuerkreuz unten | ◎ (Ausschalten auch mit ⚡) |
| Taktikmodus (Schleichen) | Umschalt | Steuerkreuz oben | ⏸ |
| Kamera drehen | `,` und `.` | Steuerkreuz links und rechts | – |
| Pause | Esc oder P | Start | II |

Alles lässt sich unter *Einstellungen → Steuerung* neu belegen. Im *Trainingsraum* (Unterschlupf) übst du ohne Risiko.

## Schnellstart

Du brauchst [Node.js 22](https://nodejs.org) oder neuer.

```bash
npm install
npm run dev          # http://localhost:5175
```

| Adresse | Was passiert |
|---|---|
| `/` | normales Spiel mit Titelbild. Nach 12 s ohne Eingabe spielt der Bot eine Vorführung |
| `/?play` | direkt in die Arena |
| `/?bot` | der Bot spielt die Arena |
| `/?stress` | Stresstest, ständig 150 Gegner |
| `/?type=stealth&goal=cut` | Test-Einsatz einer Art (`stealth`, `defense`, `chase`, `race`) |
| `?seed=`, `?theme=`, `?k1=&k2=`, `?evo=`, `?endless` | Startwert, Schauplatz, Katanas (0–6), Evolutionsstufe, Endloswellen |

F3 zeigt die Debug-Anzeige (Bilder/s, Gegner, Partikel). In der Browser-Konsole steht `window.bn` bereit: `bn.app`, `bn.scene`, `bn.world`, `bn.fast(sekunden)`.

## Projektaufbau

```
src/
  core/       Spiellogik ohne Phaser und DOM: Welt, Kampf, Gegner-KI, Bosse, Schleichen, Einsätze, Kampagne, Spielstand, Bot
  data/       Inhalte als Daten: Katanas, Gadgets, Gegner, Bosse, Einsätze, Bezirke, Fortschritt, Geschichte
  game/       Phaser-Szenen: Einsatz (RunScene), Aufbau aus dem Spielstand
  render/     Darstellung: Sprite-Stacking, Licht, Partikel, Bildeffekte
  art/        Pixel-Modelle aus Code (Byte, Gegner, Bosse, Stadt), daraus baut `npm run art` den Atlas
  audio/      Synthesizer, Musik, Geräusche, Funk-Stimmen
  ui/         Menüs, HUD, Funk, Einstellungen (DOM)
  input/      Tastatur, Maus, Gamepad, Touch
  i18n/       Texte Deutsch und Englisch
tests/unit/   Vitest: Logik, Inhalte, Spielstand, Bosse, Einsätze
tests/e2e/    Playwright: ganzer Ablauf im Browser
scripts/      Grafik bauen, Logo, Balance-Simulation, Design-Dokument, Wiki, Trailer, Galerie, Cloudflare
electron/     Desktop-Hülle
docs/         DECISIONS (alle Grundsatzentscheidungen), DESIGN (erzeugt), BALANCE (erzeugt), ART_SPEC
wiki/         Spieler-Wiki (erzeugt)
media/        Banner, Trailer, Galerie
```

## Inhalte hinzufügen

Inhalte sind Daten. Neue Einträge brauchen fast nie neuen Spielcode. Danach immer:

```bash
npm run typecheck && npm test        # Tests prüfen u. a., dass jeder Text in beiden Sprachen existiert
npm run wiki && npm run docs         # Wiki und DESIGN.md neu erzeugen und mitcommitten (die CI prüft das Wiki)
npm run sim -- --runs 8 --out docs/BALANCE.md   # nach Balance-Änderungen, Ziele oben in BALANCE.md prüfen
```

**Neue Katana**
1. In `src/data/katanas.ts` einen Eintrag anlegen: Schaden, Tempo, Reichweite, Klingenform, Passiv, zwei Fähigkeiten, Ult. Die Hiebkette kommt aus `chain(tempo, reichweite, bogen)`.
2. Texte `k.<id>.name`, `k.<id>.desc` und die Fähigkeitsnamen in `src/i18n/content_de.ts` und `content_en.ts` eintragen.
3. Freischalten: als Belohnung eines Einsatzes (`katana: '<id>'` in `src/data/missions.ts`) oder im Händler.

**Neuer Gegner**
1. Eintrag in `src/data/enemies.ts`: Leben, Tempo, Radius, Angriffe und eine bestehende KI-Art (`ai`). Eine neue KI-Art kommt als Funktion in `src/core/ai.ts` dazu.
2. Aussehen: Modell in `src/art/` anlegen (Voxel aus Code, siehe `docs/ART_SPEC.md`), dann `npm run art`.
3. Texte `e.<id>.name` und `e.<id>.desc` in beiden Sprachen. In einen Einsatz kommt er über die Gegnermischung `mix` in `src/data/missions.ts`.

**Neuer Einsatz**
1. Eintrag in `src/data/missions.ts`: Bezirk, Art (`t`), Größe, Zielzeit (`par`), Belohnung, drei Herausforderungen (`ch`).
2. Funksprüche davor und danach in `src/data/story.ts` (Szenen `pre` und `post`), Texte in beiden Sprachen.

**Neuer Wächter**: Eintrag in `src/data/bosses.ts` mit Phasen. Jede Phase hat Angriffe aus dem Baukasten in `src/core/boss.ts` (Strahl, Spirale, Sturmangriff, Schild mit Relais, Beschwören …).

**Neue Texte** nur über `t('schlüssel')` und immer in beiden Sprachdateien. **Spielstand**: neue Felder mit Standardwert in `fresh()` und Umzug in `migrate()` (`src/core/save.ts`), Version hochzählen, Test in `tests/unit/save.test.ts`.

## Prüfen

```bash
npm run typecheck && npm test && npm run build   # vor jedem Commit
npm run build && npm run test:e2e                # Browser-Tests (Chromium, ohne Grafikkarte)
npm run sim -- --runs 8 --out docs/BALANCE.md    # Balance: Bot spielt Kampagne, Bosse, Katanas, Schwierigkeit, Endlos
npm run wiki:check                               # passt das Wiki zu den Daten?
```

Die CI (GitHub Actions) macht bei jedem Push: Typprüfung, Unit-Tests, Build, Wiki-Prüfung und Browser-Tests. Den Build legt sie als Artefakt ab.

## Bauen und veröffentlichen

### Web (Cloudflare Worker)

```bash
npm run deploy
```

Baut das Spiel, packt `dist/` in einen Cloudflare Worker (`scripts/cf-embed.mjs`) und lädt ihn als `byte-ninja` hoch. Das Spiel läuft dann unter **https://byte-ninja.hyseni-alban.workers.dev**. Vorher in `public/sw.js` die Zahl in `CACHE` hochzählen, sonst sehen Spieler den alten Stand aus dem Offline-Speicher. Beim ersten Mal fragt `wrangler` nach der Anmeldung bei Cloudflare (Browser-Fenster).

Das Spiel ist eine PWA: Im Browser lässt es sich installieren und läuft danach offline.

### Desktop (Windows, Linux, macOS)

```bash
npm run dist:linux    # AppImage in release/
npm run dist:win      # portable .exe und Zip in release/ (geht auch unter Linux)
npm run dist:mac      # .dmg, nur auf einem Mac
```

Ohne eigenen Bau: Die CI baut bei jedem Push die Linux- und Windows-Version und legt sie als Download **desktop** am jeweiligen Lauf unter *Actions* ab (90 Tage). Für eine feste Version ein Tag setzen, dann entsteht ein GitHub-Release mit allen Dateien:

```bash
git tag v1.0.0 && git push origin v1.0.0
```

Die Windows-Version ist eine portable .exe ohne Installation (plus Zip). Sie ist nicht signiert, darum zeigt Windows beim ersten Start „Der Computer wurde durch Windows geschützt“ → *Weitere Informationen* → *Trotzdem ausführen*.

### Handy (Android, iOS)

```bash
npm run cap:android   # öffnet das Projekt in Android Studio, dort bauen und signieren
npm run cap:ios       # öffnet Xcode (nur auf einem Mac)
```

### GitHub-Wiki

Der Wiki-Reiter wird aus dem Ordner `wiki/` gefüllt: Bei jedem Push auf `main` wandelt die CI die Seiten um (`npm run wiki:github`, Ausgabe in `.ghwiki/`) und lädt sie hoch. Einmalig von Hand: *Settings → General → Features → Wikis* einschalten, im Reiter *Wiki* die erste Seite anlegen (Inhalt egal, wird überschrieben) und danach den CI-Lauf auf `main` neu starten.

### Trailer und Galerie

```bash
npm run trailer       # nimmt den Trailer im echten Spiel auf (Szenen in scripts/trailer/make.mjs), Ergebnis in trailer/ und media/
npm run shots         # Galerie-Bilder für diese README nach media/shots/
npm run brand         # Logo, Icons, Splash und Banner neu erzeugen
```

Jede Datei in `media/` muss unter 50 MB bleiben (Grenze von GitHub).

## Was du brauchst

| Wofür | Konto | Gerät | Kosten |
|---|---|---|---|
| Entwickeln und testen | – | jeder Rechner mit Node.js 22 | kostenlos |
| Web-Version | [Cloudflare](https://dash.cloudflare.com) (Workers) | – | kostenlos bis 100 000 Aufrufe am Tag |
| Code und CI | [GitHub](https://github.com) | – | kostenlos (privates Repo: 2 000 CI-Minuten im Monat) |
| Windows- und Linux-Version | – | Linux- oder Windows-Rechner | kostenlos. Ohne Code-Signatur warnt Windows beim ersten Start (SmartScreen); ein Zertifikat kostet etwa 100–400 € im Jahr |
| macOS-Version | Apple Developer Program | Mac | 99 $ im Jahr (für Signatur und Notarisierung) |
| Android im Play Store | Google Play Console | Rechner mit Android Studio | einmalig 25 $ |
| iOS im App Store | Apple Developer Program | Mac mit Xcode | 99 $ im Jahr |
| Steam (optional) | Steamworks | – | 100 $ je Spiel |
| itch.io (optional) | itch.io | – | kostenlos, Anteil frei wählbar |

## Dokumente

- [docs/DECISIONS.md](docs/DECISIONS.md): alle Grundsatzentscheidungen mit Begründung
- [docs/DESIGN.md](docs/DESIGN.md): alle Werte, aus dem Code erzeugt
- [docs/BALANCE.md](docs/BALANCE.md): Ergebnis der Balance-Simulation mit Zielen
- [docs/ART_SPEC.md](docs/ART_SPEC.md): Grafikstil, Palette, Byte, neue Modelle
- [Wiki](https://github.com/BanioX/project-byte-ninja/wiki): Spieler-Wiki auf Deutsch und Englisch (Quelle: [`wiki/`](wiki/README.md), erzeugt mit `npm run wiki`, die CI überträgt es bei jedem Push auf `main` in den Wiki-Reiter)
- [CLAUDE.md](CLAUDE.md): Regeln für die Arbeit am Code
