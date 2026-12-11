# Entscheidungen

Alle offenen Punkte der Vorgabe wurden hier entschieden, mit Begründung. Neueste Einträge unten im jeweiligen Abschnitt.

## Technik

| # | Entscheidung | Warum |
|---|---|---|
| T1 | **Phaser 4.3** statt Phaser 3 (Wunsch im Gespräch). | Neuer Renderer, Kamera-Filter (Bloom, Farbmatrix, Vignette) ohne eigene Shader. |
| T2 | **Eigene Sichtdrehung** (`src/render/view.ts`) statt Kamera-Rotation. Die Phaser-Kamera macht nur Zoom und Wackeln. | Sprite-Stacks müssen je Drehwinkel ein anderes Bild zeigen; eine gedrehte Kamera würde die Stacks schief kippen. So bleibt „oben“ immer oben, die Welt dreht sich darunter. |
| T3 | **Sprite-Stacks werden beim Bauen vorgerendert** (16 Winkel für Statisches, 32 für Bewegtes) und in einen Atlas gepackt, statt zur Laufzeit Schicht für Schicht gezeichnet. | 150 Gegner + Stadt bei 60 FPS auf Mittelklasse-Handys: ein Sprite pro Objekt statt 20–60. Zwischen-Winkel springen kaum sichtbar, weil die Kamera ohnehin in 45°-Stufen dreht. |
| T4 | **Figuren als gestellte Voxel-Modelle** (Gelenke, Posen, Zwischenbilder) aus `src/art/humanoid.ts`; Byte in 16 Richtungen, Gegner in 8. | Echte Animationen aus Code, ohne Zeichen-Assets. 16 Richtungen für den Helden, weil man ihn ständig sieht. |
| T5 | **Elektro-Klingen werden zur Laufzeit gezeichnet** (Grafik-Linien mit Flackern, Bögen, Nachglühen), nur der Griff kommt aus dem Atlas. Ankerpunkte (Hand, Parier, Spitze) liegen je Bild in `meta.json`. | Blitz-Klingen leben vom Zufall pro Bild; vorgerendert sähen sie tot aus. |
| T6 | **Licht: Lichtkarte in halber Auflösung, multipliziert nur auf den Boden**; Figuren und Gebäude bekommen Glühen über additive Sprites und Bloom. | Billig (ein Render-Ziel), lesbar (Figuren bleiben hell vor dunklem Boden). Echte Normalen-Beleuchtung lohnt bei Pixel-Stacks nicht. |
| T7 | **Bildschirm 720 Pixel hoch, Zoom = Höhe/320**, `smoothPixelArt`. | Pixel bleiben scharf, die Szene ist auf allen Seitenverhältnissen gleich groß. |
| T8 | **Menüs und HUD in DOM/CSS** über dem Canvas, Scanlines als CSS-Ebene. | Schärfere Schrift, Barrierefreiheit (Textgröße, Screenreader-Titel), einfache Safe-Area-Ränder. |
| T9 | **Chromatische Aberration als eigener Kamera-Filter** (`src/render/chroma.ts`, Phaser-4-Filter-Controller mit Fragment-Shader), nur aktiv während eines Stoßes. | Phaser 4 hat keinen fertigen Filter dafür; im Canvas-Modus entfällt er still. Abschaltbar in den Einstellungen. |
| T16 | **Bezirks-Stimmung** (`src/render/theme.ts`): Grundlicht, Leuchtfarbe, Nebelfarbe je Bezirk; zusätzlich eine additive Glühkarte, damit Neon nasse Straßen färbt. | Elf Bezirke müssen sich auf einen Blick unterscheiden, ohne eigene Kachelsätze zu zeichnen. |
| T10 | **Feste Logik-Schrittweite 1/60 s**, Trefferstopp und Zeitlupe in `World.step`. | Gleiches Verhalten auf 30/60/120-Hz-Geräten; Bot und Balance-Simulation laufen ohne Grafik identisch. |
| T11 | **Bot in `src/core/bot.ts`** (rein). | Derselbe Bot treibt Balance-Simulation, Trailer-Aufnahme und Titel-Vorführung. |
| T12 | **Einstellungen global, Spielstände in 3 Plätzen**, Export/Import als JSON-Datei. Auf Mobilgeräten zusätzlich über Capacitor Preferences gespiegelt. | Einstellungen gehören zum Gerät, Fortschritt zum Platz. |
| T13 | **Eingabe selbst gebaut** (Tastatur, Maus, Gamepad, Touch), Phasers Eingabe aus. | Ein gemeinsames Absichts-Objekt (`Intent`) für alle Geräte, Belegung frei änderbar, Bot nutzt dasselbe. |
| T14 | **Audio komplett synthetisch** über die Web Audio API (`src/audio`). Musik als Sequencer mit Ebenen, die nach Kampfintensität, Stil-Rang, Overclock und Alarm zu- und abschalten. Stimmen als Piep-Silben je Sprecher. | Keine fremden Assets, winzige Downloadgröße, Musik reagiert direkt auf das Spiel. |
| T15 | **Level werden aus Missionsdaten erzeugt** (`src/core/levelgen.ts`: Stadtblöcke, Plätze, Gebäude nach Bezirks-Thema, BSP-Räume für Schleich-Einsätze). | 30+ Missionen plus Endlos-Modus ohne Handarbeit pro Karte; gleicher Seed = gleiche Karte. |

## Plattformen und Grenzen

| # | Entscheidung | Warum |
|---|---|---|
| P1 | **macOS-Builds werden hier nicht erzeugt.** Die Konfiguration steht in `package.json`, Bauen geht nur auf einem Mac (`npm run dist:mac`). | Apple-Werkzeuge laufen nur auf macOS. |
| P2 | **Android- und iOS-Ordner liegen nicht im Repo**, `npm run cap:android` / `cap:ios` erzeugen sie. | Generierte Projekte veralten; so bleibt das Repo klein. |
| P3 | **Desktop-Binärdateien nicht im Repo** (`release/`). | Zu groß für Git. |

## Gestaltung

| # | Entscheidung | Warum |
|---|---|---|
| G1 | **Byte**: schlanker Cyber-Ninja, geschlossener Visierhelm mit LED-Anzeige (Gefühle/Zustände), Headset mit Antenne, Kapuzen-Techjacke mit gelben Blitznähten, Tech-Handschuhe, Stiefel mit Dash-Düsen. Farben Nachtblau, Graphit, Cyan, Gelb. | Eigene Figur; das Stimmungsbild diente nur für Farbwelt und Silhouette, keine Nummern, Logos oder Details daraus. |
| G2 | **Gegner-Farbcode**: ECHO-Rosa/Magenta für alle Kopien, Elite mit gelbem Rand. | Freund/Feind auf einen Blick, auch bei Farbschwäche (zusätzlich Form und Umriss). |
| G3 | **Katanas sind alle elektrisch blau-nah, aber farbcodiert** nach Seltenheit: Himmelblau (Gewöhnlich), Türkis (Ungewöhnlich), Kobalt (Selten), Violett (Episch), Gold (Legendär), Neonrosa (Mythisch), Weißblitz (Singulär). Dazu je eigene Klingenform (gerade, breit, gezackt, Sichel, Krone, gespalten, Leere). | Die Vorgabe „Klingen aus blauer Elektrizität“ bleibt erkennbar, Seltenheit liest man trotzdem an Farbe und Form. |
