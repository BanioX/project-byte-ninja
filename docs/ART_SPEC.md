# Project: Byte-Ninja – Grafik-Spezifikation

Von Hand gepflegt. Beschreibt, wie die Grafik von Neon-Kowloon 2099 aussieht und wie sie im Code entsteht. Grundsatzentscheidungen stehen in [`DECISIONS.md`](DECISIONS.md) (Abschnitte „Technik“ T2–T9, T16 und „Gestaltung“ G1–G3, dazu K8 und E5); dieses Dokument ist die Arbeitsanleitung dazu. Bilder: aus dem Wiki (`npm run wiki`), also aus derselben Pipeline wie das Spiel.

Grundregel: **Alles entsteht aus Code** (`src/art/*`, `scripts/build-art.ts`, `scripts/brand.ts`, Effekte in `src/render/*`, Porträts und Symbole in `src/ui/*`). Keine fremden Bilder, Schriften, Namen oder Figuren, kein Nachbau bestehender Spiele.

## 1. Farbwelt

Quelle: `P` in [`src/art/palette.ts`](../src/art/palette.ts). Nachtblau und Graphit tragen das Bild, Cyan ist Bytes Strom, Gelb warnt und markiert, ECHO-Rosa gehört nur dem Feind.

| Rolle | Name in `P` | Farbe | Einsatz |
|---|---|---|---|
| Umriss, tiefstes Schwarz | `ink` | `#05060c` | 1-Pixel-Umriss aller Figuren und Stacks, Vignette |
| Nachtblau | `night0` … `night4` | `#070912` → `#34508f` | Himmel, Bytes Jacke (`night1`–`night3`), Gebäude |
| Graphit | `graph0` … `graph4` | `#131419` → `#5a6072` | Helm, Hose, Handschuhe, Technik, Gegnerkörper |
| Stahl | `steel` | `#8b93a8` | Reißverschluss, Glanzpunkte, Antenne |
| Cyan (Strom) | `cyan`, `cyanD`, `cyanL` | `#3ff0ff`, `#18a8d8`, `#b4fbff` | Bytes Visier, Düsen, Kabel, UI-Akzent, gehackte Gegner |
| Gelb (Warnung) | `yellow`, `yellowD` | `#ffd23f`, `#c28a12` | Bytes Blitznähte, Finisher-Dreieck, Betäubungs-Punkte |
| ECHO-Rosa | `echo`, `echoD`, `echoL` | `#ff2f6e`, `#8c1240`, `#ff9cc0` | Visiere und Nähte aller Echos, Kopiervorgang, Glitch-Pixel |
| Neon der Stadt | `magenta`, `pink`, `violet`, `green`, `teal`, `orange`, `red` | | Schilder, Hologramme, Bezirks-Akzente, Statusfarben |
| Boden | `concrete`, `concreteL`, `asphalt`, `water`, `rust` | | Kacheln, Kanäle, Industrie |

Regeln:

- **Rot (`#ff3355`) heißt Gefahr**: Angriffs-Warnflächen, Laser, Alarm. Nicht für Dekoration in Spielhöhe.
- **ECHO-Rosa nie an Byte oder Verbündeten.** Wer rosa leuchtet, ist eine Kopie von ECHO.
- Leuchtende Voxel (`glow()` in `voxel.ts`) werden nicht abgedunkelt und fangen den Bloom. Sparsam: Visier, Nähte, Düsen, Neon.
- Jeder Bezirk färbt Licht und Nebel über `LOOKS` in [`src/render/theme.ts`](../src/render/theme.ts) (Grundlicht `amb`, Leuchtfarbe `accent`, Nebel `fog`, Glühstärke `glow`), nicht über eigene Kachelsätze (T16).

## 2. Held: Byte

<img src="../wiki/img/byte.png" alt="Byte" width="108" height="180"> <img src="../wiki/img/byte_moves.png" alt="Byte in Bewegung" width="705" height="168">

Schlanker Cyber-Ninja (G1), gebaut in `humanRig(BYTE_STYLE)` ([`src/art/humanoid.ts`](../src/art/humanoid.ts)):

| Teil | Umsetzung |
|---|---|
| **Visierhelm** | Graphit-Ellipsoid mit Glanzpunkt, vorn ein leuchtender Cyan-LED-Streifen. Die LEDs zeigen Gefühle: In den Funk-Porträts ([`src/ui/portraits.ts`](../src/ui/portraits.ts), 48×48, mit schattiertem Helm, Kapuze und Antenne) bilden sie Augen je Stimmung – fröhlich (Bögen), wütend (rot, schräg), traurig (blau, hängend), überrascht (Kreise), selbstsicher, besorgt, Glitch (rosa/cyan Störstreifen); beim Sprechen läuft eine Wellenform durchs Visier. |
| **Headset mit Antenne** | Hörer links am Helm mit Cyan-Licht, Antennenstab nach oben, Spitze gelb leuchtend. |
| **Kapuzen-Techjacke** | Nachtblau in drei Stufen, Kapuze hinten, Schulterpolster, Stahl-Reißverschluss. Daneben die **gelbe Blitznaht** als Zickzack (leuchtend). Ein Cyan-Kabel läuft über die Schulter. |
| **Tech-Handschuhe** | dunkle Hände mit Cyan-Leuchtpunkt am Handrücken. |
| **Stiefel mit Dash-Düsen** | dunkle Stiefel, hinten je eine leuchtende Cyan-Düse, gelber Akzent. |
| **Katana-Griff** | Graphit mit gelbem Stichblatt und Cyan-Ansatz. Die Klinge selbst ist Strom und wird zur Laufzeit gezeichnet (siehe 5). |

Byte wird in **16 Richtungen** gerendert (Gegner in 8, T4), damit der Held bei jeder Drehung sauber läuft. Animationen (`HUMAN_ANIMS`): Stand, Lauf, fünf Hiebe, schwerer Hieb mit Aufladen, Aufwärtshieb, Luft, Stampfer, Dash, Hacken, Ausschalten, Treffer, Tod. Zwischenbilder entstehen durch `lerpPose` (Anzahl je Animation in `SUB`, `build-art.ts`).

<img src="../wiki/img/byte_turn.png" alt="Byte aus acht Richtungen" width="498" height="147">

## 3. Voxel und Sprite-Stacking

Alles Räumliche ist ein **Voxel-Gitter** (`Vox`, 1 Voxel = 1 Pixel) und wird in der **Sprite-Stacking-Projektion** gezeichnet: Draufsicht, jede Höhenschicht 1 Pixel nach oben versetzt, um den Drehwinkel gedreht (`renderStack` in [`src/art/voxel.ts`](../src/art/voxel.ts)). Die Abtastung läuft rückwärts (Bildpixel → Modellpunkt), deshalb gibt es bei keinem Winkel Löcher. Licht kommt von oben links, untere Schichten werden leicht abgedunkelt (`ao`), danach folgt ein 1-Pixel-Umriss in `ink`.

Zwei Arten von Modellen ([`src/art/models.ts`](../src/art/models.ts)):

- **Stacks** (`STACKS`): Gebäude, Requisiten, Fahrzeuge, Drohnen, Bosse. Jedes Modell ist eine Funktion, die ein `Vox` baut, dazu `angles`, `outline` und `shadow`.
- **Figuren** (`FIGURES`): Körperteile als eigene Voxel-Gitter mit Drehpunkt und Elternteil (`Rig`), gestellt mit Gelenkwinkeln (`Pose`). `pose()` setzt die Figur in ein Gitter (2×2×2-fache Abtastung gegen Löcher) und liefert benannte Punkte (Hand, Parier, Spitze, Visier, Kopf).

### Drehschritte

| Was | Bilder im Atlas | Schritt |
|---|---|---|
| Statisches (Gebäude, Requisiten, `angles: 16`) | 16 Winkel | 22,5° |
| Bewegtes (Fahrzeuge, Drohnen, Bosse, Katanas, `angles: 32`) | 32 Winkel | 11,25° |
| Byte | 16 Richtungen je Animationsbild | 22,5° |
| Gegner-Figuren | 8 Richtungen je Animationsbild | 45° |

Die Kamera dreht in **45°-Schritten** (Tasten „Kamera links/rechts“); gedreht wird nicht die Phaser-Kamera, sondern die eigene Sicht in [`src/render/view.ts`](../src/render/view.ts) (T2), die je Objekt das passende Winkelbild wählt. Die Szene ist 720 Pixel hoch mit Zoom = Höhe / 320 und `smoothPixelArt` (T7): Pixel bleiben scharf.

### Atlas: `npm run art`

[`scripts/build-art.ts`](../scripts/build-art.ts) rendert alle Figuren (jede Animation, jedes Zwischenbild, jede Richtung), alle Stacks (alle Winkel), die sieben Katana-Modelle (`katana0` … `katana6`, Index = Seltenheit) und die Effekt-Texturen (`fx/glow`, `fx/rain`, `fx/cone`, `fx/ring` …) und packt sie in Seiten zu 2048 px nach `public/assets/gen/` (`atlas<N>.png`, `atlas.json` im Phaser-Format, `meta.json` mit Animationslängen, Winkelzahlen, Modellgrößen und Ankerpunkten). Der Atlas ist nicht im Repo. Über einen SHA-1 der Quellen (`src/art/*`, `build-art.ts`) wird nur neu gebaut, wenn sich etwas geändert hat; `npx tsx scripts/build-art.ts --force` erzwingt es.

### Logo, Icons, Splash: `npm run brand`

[`scripts/brand.ts`](../scripts/brand.ts) zeichnet Byte (dieselbe Voxel-Figur, Blickwinkel π·0,62) vor Neonhimmel mit elektrischer Klinge und einer eigenen 5×7-Pixelschrift. Ausgabe (im Repo): `public/favicon.png`, `public/icons/icon-{180,192,512}.png`, `public/icons/maskable-512.png`, `public/logo.png`, `media/banner.png`, `build/icon.png`, `resources/icon.png`, `resources/splash.png`. Nach Änderungen an Byte oder der Palette neu ausführen.

## 4. Effekte

Alle Bildschirm-Effekte lassen sich in den Einstellungen abschalten oder dämpfen („Ruhiger Bildschirm“, E5).

| Effekt | Umsetzung |
|---|---|
| **Bloom** | `Phaser.Actions.AddEffectBloom` (Schwelle 0,62, Radius 3, 4 Schritte, Mischung 0,85), nur WebGL. Leuchtende Voxel und additive Glüh-Sprites (`fx/glow`) blühen auf. |
| **Farbmatrix** | Kamera-Filter: im Overclock und Taktik-Modus entsättigt (Taktik dunkler), bei weniger als 25 % Leben blasser. Die Bezirks-Stimmung selbst kommt aus `LOOKS` (Grundlicht, Glühen, Nebel). |
| **Vignette** | Kamera-Filter, Farbe `ink`, Stärke 0,45. |
| **Licht** | Lichtkarte in halber Auflösung, multipliziert nur auf den Boden (T6); Neon färbt nasse Straßen über eine additive Glühkarte (T16). Figuren bleiben hell vor dunklem Boden. |
| **Regen** | Streifen-Sprites `fx/rain` (1×7, nach unten heller), blassblau getönt, halbtransparent, mit Spritzern `fx/splash` am Boden. |
| **Nebel** | große `fx/glow`-Flächen in der Nebelfarbe des Bezirks. |
| **Scanlines** | CSS-Ebene über dem Canvas (`#fx-scan` in `src/ui/style.css`, jede dritte Zeile abgedunkelt, Deckkraft 0,16), abschaltbar (`body.noscan`). |
| **Chromatische Aberration** | eigener Kamera-Filter [`src/render/chroma.ts`](../src/render/chroma.ts): Rot und Blau vom Bildmittelpunkt weg verschoben, am Rand stärker. **Nur kurz** als Stoß (Krit, perfektes Ausweichen, Byte getroffen, Phasenwechsel und Tod eines Wächters, klingt in rund 0,3 s ab), dazu ein schwacher Dauersaum während Overclock (T9). Die Stöße entfallen bei „Ruhiger Bildschirm“. |
| **Trefferstopp und Wackeln** | in der Logik (`World.step`), Stärke regelbar. |

## 5. Katanas: Strom-Klingen und Seltenheit

<img src="../wiki/img/k_shortcircuit.png" alt="Kurzschluss" width="86" height="72"> <img src="../wiki/img/k_eddy.png" alt="Wirbelstrom" width="86" height="72"> <img src="../wiki/img/k_thunderbolt.png" alt="Donnerkeil" width="86" height="72"> <img src="../wiki/img/k_plasmasickle.png" alt="Plasmasichel" width="84" height="76"> <img src="../wiki/img/k_stormcrown.png" alt="Sturmkrone" width="86" height="72"> <img src="../wiki/img/k_chronoblade.png" alt="Chronoklinge" width="88" height="72"> <img src="../wiki/img/k_zeropoint.png" alt="Nullpunkt" width="90" height="76">

Alle Klingen sind **elektrisch und blau-nah**, aber nach Seltenheit farbcodiert und jede hat eine eigene Form (G3). Im Kampf zeichnet der Renderer die Klinge zur Laufzeit als Linien mit Kern und Glühen, Flackern, Bögen und Nachglühen zwischen den Ankerpunkten Hand–Parier–Spitze aus `meta.json` (T5); mehr Bögen mit jeder Evolutionsstufe. Im Menü drehen sich die Atlas-Modelle `katana<Seltenheit>` (K8).

| Seltenheit | Symbol | Klingenstrom (`BLADE_COLORS`) | Klingenform | UI-Farbe normal / Farbschwäche (`RARITY_COLORS`) |
|---|---|---|---|---|
| Gewöhnlich | ● | Himmelblau `#3fc8ff` | gerade (`straight`) | `#b8c0d0` / `#d0d0d0` |
| Ungewöhnlich | ▲ | Türkis `#2de2d0` | breit (`wide`) | `#5ee08a` / `#009e73` |
| Selten | ◆ | Kobalt `#6e8cff` | gezackt (`jag`) | `#3fa8ff` / `#0072b2` |
| Episch | ★ | Violett `#a46bff` | Sichel (`sickle`) | `#b46cff` / `#cc79a7` |
| Legendär | ⬟ | Gold `#ffd84a` | Krone (`crown`) | `#ffa53a` / `#e69f00` |
| Mythisch | ✦ | Neonrosa `#ff5ad6` | gespalten (`split`) | `#ff4d6d` / `#d55e00` |
| Singulär | ✶ | Weißblitz `#f2fbff` | Leere (`void`) | `#e8fbff` / `#f0e442` |

Der Kern jeder Klinge (`BLADE_CORE`) ist eine fast weiße Aufhellung der Stromfarbe. Seltenheit wird **immer doppelt** gezeigt: Farbe und Symbol, in der Farbschwäche-Hilfe mit der zweiten Farbreihe (E5).

## 6. Gegner: Lesbarkeit

Ziel: Freund und Feind, Gefahr und Gelegenheit auf einen Blick, auch klein, im Regen, bei 150 Gegnern und bei Farbschwäche.

- **Silhouette zuerst.** Jede Rolle hat eine eigene Grundform: Schwarm-Drohnen klein und flach, Fußvolk als Figur mit Kuppelkopf (`dome`), Wachen mit Kamerakopf (`mono`), Elite-Echos mit Hörnern (`horn`), Schwere breit (`bulk`), Bosse ein Vielfaches von Byte. Größe folgt dem Radius `r` in `src/data/enemies.ts`.
- **ECHO-Code.** Echo-Figuren bauen auf `echoStyle()` auf: Graphit-Körper, **ECHO-Rosa** an Visier, Nähten und Akzenten, verstreute rosa Glitch-Pixel (`glitch`, Kopierer und Phantome mehr). Byte und Menschen (Geisel) tragen nie Rosa.
- **Umriss.** 1 Pixel `ink` um jede Figur und fast jeden Stack (`outline: true`); Ausnahme sind bewusst geisterhafte Modelle (Hologramm-Brett `ghost`).
- **Schatten** am Bodenpunkt (`shadow` je Stack, Figuren fest), damit Flieger sichtbar über dem Boden schweben.
- **Zustände im Spiel** (Renderer):

| Zustand | Darstellung |
|---|---|
| holt aus (Angriff gleich) | blinkt rot (`#ff5070`, additiv) |
| getroffen | kurzer weißer Blitz |
| kopiert sich | ECHO-rosa Überzug, der mit dem Fortschritt kräftiger wird, leichtes Zittern |
| Elite | Schein in der Farbe des Affixes (`AFFIXES[...].color`), oranger Lebensbalken |
| Elite oder zäh (ab 150 Leben), sobald verletzt | kleiner Lebensbalken über dem Kopf (Elite orange, sonst ECHO-Rosa) |
| Finisher möglich | gelbes Dreieck |
| betäubt | drei kreisende gelbe Punkte |
| geschockt | hellblaue Blitzzacken |
| überladen | violetter Schimmer, ein violetter Punkt je Stapel |
| markiert | roter Schimmer, pulsierender roter Kreis |
| gehackt | Cyan-Tönung |
| verlangsamt | Blau-Tönung |
| Frontschild | blauer Bogen vor dem Gegner |
| Sichtkegel (Schleichen) | gelb ahnungslos, orange misstrauisch, rot Alarm |

- **Warnflächen** der Gegner und Wächter sind rot (`#ff3355`); mit Farbschwäche-Hilfe orange (`#ffa000`) **und schraffiert**, damit sie auch ohne Farbe erkennbar sind (E5). Scharfschützen zeigen beim Zielen eine rote Linie, die kräftiger wird, je näher der Schuss ist.

## 7. Neues Modell hinzufügen

1. **Stack oder Figur?** Starres Ding (Gebäude, Drohne, Fahrzeug, Boss) → Stack. Etwas mit Gliedern → Figur.
2. **Stack:** In [`src/art/models.ts`](../src/art/models.ts) eine Funktion schreiben, die ein `Vox` baut (`box`, `ell`, `line`, `set`; Farben mit `col()` bzw. `glow()` aus der Palette `P`, Muster mit `hash3()` statt `Math.random()` – alles muss deterministisch sein). Vorderseite zeigt nach **+x**. Eintrag in `STACKS`: `{ build, angles: 16 | 32, outline: true, shadow: <px> }` – 32 Winkel nur für Dinge, die sich drehen oder bewegen.
3. **Figur:** Stil mit `humanRig(echoStyle({ … }))` (Gegner) oder eigenem `HumanStyle` zusammensetzen und in `FIGURES` mit `anims: 'enemy'` eintragen. Neue Animationen als Posen-Liste in `ENEMY_ANIMS`/`HUMAN_ANIMS`; Gelenkwinkel [yaw, pitch, roll] in Grad.
4. **Verknüpfen:** In den Daten (`src/data/enemies.ts` oder `bosses.ts`) `art: '<id>'` setzen, bei Figuren zusätzlich `humanoid: true`.
5. **Prüfen:** `npm run wiki` schreibt das Modell als Einzelbild nach `wiki/img/` (schnellste Vorschau ohne Browser; für Byte-Animationen gibt es `npx tsx scripts/preview-art.ts <datei.png>`). Dann `npm run art` (baut den Atlas neu), im Spiel mit `?play` oder `?stress` ansehen und mit der Kamera drehen. Lesbarkeit: Umriss geschlossen? Silhouette eindeutig? Kein Rosa an Freunden, kein Rot außer für Gefahr?
6. **Dokumentation:** Das Wiki-Bild (`wiki/img/e_<id>.png` bzw. `b_<id>.png`, aus `scripts/artshots.ts`) entsteht automatisch; `wiki/` und nach `npm run docs` auch `docs/DESIGN.md` mitcommitten. Bei Änderungen an Byte oder der Palette zusätzlich `npm run brand`.
7. **Budget:** Figuren bleiben im Rahmen von `humanRig` (Gitter 34×34×36). Stacks so klein wie möglich: jeder Winkel ist ein eigenes Bild im Atlas.
