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
| G2 | **Gegner-Farbcode**: ECHO-Rosa/Magenta für alle Kopien, Elite leuchtet in der Farbe ihres Affixes und hat einen orangen Lebensbalken (Gelb bleibt Byte vorbehalten). | Freund/Feind auf einen Blick, auch bei Farbschwäche (zusätzlich Form und Umriss). |
| G3 | **Katanas sind alle elektrisch blau-nah, aber farbcodiert** nach Seltenheit: Himmelblau (Gewöhnlich), Türkis (Ungewöhnlich), Kobalt (Selten), Violett (Episch), Gold (Legendär), Neonrosa (Mythisch), Weißblitz (Singulär). Dazu je eigene Klingenform (gerade, breit, gezackt, Sichel, Krone, gespalten, Leere). | Die Vorgabe „Klingen aus blauer Elektrizität“ bleibt erkennbar, Seltenheit liest man trotzdem an Farbe und Form. |

## Kampagne und Menüs (Meilenstein 6)

| # | Entscheidung | Warum |
|---|---|---|
| K1 | **Menüs sind DOM über der Spielfläche**, nicht Phaser. Steuerung über eine eigene Fokus-Navigation (`src/ui/nav.ts`): Pfeile/WASD/Stick räumlich, Enter/A, Esc/B, Q/E bzw. LB/RB für Reiter. | Text, Layout, Bildlauf, Safe Areas und Barrierefreiheit sind im DOM einfacher und schärfer; die RunScene läuft nur im Einsatz. |
| K2 | **Die Kampagnenlogik (`src/core/campaign.ts`) arbeitet rein auf dem Spielstand**: Belohnung, Herausforderungen, Infektion, Befreiung, Aktwechsel, Talente, Werkstatt, Händler, Erfolge, Bestenlisten und NG+ sind ohne Browser testbar. | Unit-Tests ohne DOM, Balance-Simulation kann dieselben Regeln nutzen. |
| K3 | **ECHO breitet sich in Schüben aus**: Nach jedem 2. Einsatz steigt die Infektion in 2–3 offenen Bezirken (ab Akt 3: 3) um 8–15 %. Bezirke neben stark befallenen sind wahrscheinlicher. Befreite Bezirke sind geschützt, solange kein Nachbar über 80 % liegt. | Druck auf der Karte ohne Zeitlimit; Befreien lohnt sich dauerhaft, aber nicht endgültig. |
| K4 | **Akt-Tore über Kern-Schlüssel** (Akt 2: 1, Akt 3: 2, Akt 4: 3). Wächter geben je 1, jeder 4. Bezirks-Einsatz 1, die Nachtschicht tauscht 60 Fragmente gegen 1. | Verbindet Story, wiederholbare Einsätze und Hacker-Kollektiv; niemand bleibt stecken. |
| K5 | **Bezirks-Einsätze rotieren** (Säuberung, Verteidigung, Infiltration, Verfolgung, Wettlauf), stärker mit Akt und Infektion, und senken die Infektion um 15. | Wiederholbar mit Abwechslung, Belohnung passt zum Risiko. |
| K6 | **Katana-Entwicklung braucht Einsatzpunkte und Fragmente**, Gadget-Stufen nur Fragmente, Werkstatt-Upgrades und Implantate Credits. | Drei Währungen mit klarer Aufgabe: Credits = Breite, Fragmente = Tiefe, Schlüssel = Fortschritt. |
| K7 | **Händler nur, solange ein Händler-Bezirk unter 70 % Infektion ist.** Das Angebot (4 Implantate) wechselt nach jedem Einsatz. | Die Karte wirkt auf den Unterschlupf zurück. |
| K8 | **Symbole und Funk-Porträts aus Code**: 9×9-Pixelsymbole (`src/ui/glyphs.ts`), 48×48-Porträts je Sprecher und Stimmung (`src/ui/portraits.ts`, seit Q14; ECHO und System auf 24er-Raster ×2). Katanas und Gegner zeigen im Menü die echten Atlas-Bilder, Katanas drehend. | Keine fremden Assets; einheitlicher Pixel-Look. |
| K9 | **Funksprüche laufen über `radio()`**: Text erscheint Zeichen für Zeichen, Piep-Stimme je Sprecher, Überspringen jederzeit. Vor- und Nachgespräche erscheinen nur beim ersten Mal (`flags.seen_*`). | Story ohne Wiederholungen beim erneuten Spielen. |
| K10 | **Wächter ohne eigene Daten fallen auf den Schrottkoloss zurück.** Seit Meilenstein 7 haben alle 8 Wächter eigene Daten; der Rückfall bleibt nur als Absicherung für Modder. | Jeder Meilenstein bleibt spielbar. |
| K11 | **„Oma Pixel“ heißt auf Englisch „Granny Pixel“.** | Die Vorgabe nannte keinen englischen Namen; so bleibt der warme Ton. |

## Wächter, Ende und Endlos-Netz (Meilenstein 7)

| # | Entscheidung | Warum |
|---|---|---|
| B1 | **Wächter sind Daten** (`src/data/bosses.ts`): je 3 Phasen mit Lebensschwelle, Tempo, Pause und Angriffsliste. Die Logik (`src/core/boss.ts`) kennt 18 Angriffsarten (Klaue, Minen, Container-Regen, Autos, Rammen, Strahl, Drehstrahl, Lasergitter, Nova, Ring, Spirale, gezielte Schüsse, Rufen, Kopien, Relais-Schild, Teleport, Spiegel-Dash, Stampfer). | Neue Wächter entstehen ohne neuen Code; die Angriffe lassen sich frei kombinieren. |
| B2 | **Jeder Angriff wird angekündigt** (rote Warnfläche: Kreis, Linie, Bogen), Schaden kommt erst nach der Ankündigung. | Fair und lesbar auch bei vielen Effekten; perfektes Ausweichen bleibt planbar. |
| B3 | **Wächter haben Rüstung (Schaden stark gesenkt) und Lücken**: Nach bestimmten Angriffen (Klaue, Stampfer, Rammen gegen die Wand, Spiegel-Dash) ist die Rüstung für 1–2 s weg. Banner „Lücke!“. | Belohnt Lesen und Kontern statt Dauerangriff – die Mischung aus Kampf und Taktik, die die Vorgabe für Boss-Einsätze verlangt. |
| B4 | **Relais-Schild** (Turmwächter, Vorstandsmech, ECHO-Kern): Wächter ruft 2–3 Relais, solange eines steht, ist er fast unverwundbar. Fallen alle, liegt er 2,5–3 s offen. | Bringt Zielwahl und Bewegung in den Kampf; nutzt vorhandene Gegner. |
| B5 | **Phasenwechsel ohne Überspringen**: Der Schaden stoppt an der Schwelle, der Wächter ist 1,6 s unverwundbar, stößt Byte weg, das Banner nennt die neue Phase. Tod nur über die letzte Phase, mit Zeitlupe und Explosion; alle übrigen Kopien sterben mit. | Jede Phase wird gesehen, auch mit starken Klingen; klares Ende. |
| B6 | **Wächter sind immun gegen Hacken, Ausschalten und Hinrichtung**, Statuseffekte wirken verkürzt. | Sonst ließen sie sich mit einem Gadget überspringen. |
| B7 | **Endentscheidung nach dem letzten Wächter** als Funkspruch mit drei Antworten (Stille, Zwei Stimmen, Goldener Käfig). Jede Wahl schaltet ihren Erfolg frei; der letzte Einsatz kann wiederholt werden, um die anderen Enden zu sehen. Danach Abspann, dann Unterschlupf mit „Neues Spiel+“. | Drei Enden ohne dreifache Kampagne; Wiederspielwert. |
| B8 | **Neues Spiel+ fragt einmal nach** (zweiter Klick bestätigt). Ausrüstung, Stufe, Talente und Erfolge bleiben, Einsätze, Stadt und Schlüssel beginnen neu, Gegner werden stärker. | Der Schritt ist nicht umkehrbar. |
| B9 | **Endlos-Netz nutzt die Gegnermischung des erreichten Akts** (Akt + 1 in der Wellenstärke), Wellen wiederholen sich und wachsen jede Minute um 15 %. Bestenliste nach Welle und Ausschaltungen. | Immer neu, wächst mit dem Fortschritt der Kampagne. |
| B10 | **Abspann aus Code** mit Porträts, gewähltem Ende und Credits, auch vom Titel aus erreichbar. Er nennt ehrlich, wie das Spiel entstand („Entwickelt mit Claude Code“, Grafik und Klang aus Code). | Transparenz; keine fremden Namen. |
| B11 | **Ein Bildschirmwechsel schließt einen offenen Funkspruch.** | Kein Funkspruch bleibt über einem anderen Bildschirm hängen. |

## Einstellungen, Sprachen, Barrierefreiheit (Meilenstein 9)

| # | Entscheidung | Warum |
|---|---|---|
| E1 | **Einstellungen sind eine Ebene über dem aktuellen Bildschirm**, erreichbar vom Titel, über das Zahnrad in jeder Kopfleiste und aus dem Pausemenü. Jede Änderung wirkt sofort (auch mitten im Einsatz) und wird gespeichert. | Kein Neustart, kein „Übernehmen“-Knopf; Spieler sehen die Wirkung direkt. |
| E2 | **Tastatur und Maus frei belegbar** (2 Tasten je Aktion). Eine neu vergebene Taste wird bei anderen Aktionen entfernt. Esc bricht die Eingabe ab. | Keine doppelt belegten Tasten, kein Aussperren. |
| E3 | **Gamepad nutzt eine feste Standard-Belegung** (angezeigt in den Einstellungen). | Standard-Layout ist über alle Pads gleich; eine eigene Pad-Belegung wäre viel Aufwand für wenig Nutzen. Kann später ergänzt werden. |
| E4 | **Textgröße über CSS-`zoom`** auf den Inhalten der Menüs und Funksprüche (85–140 %). | Skaliert alles gleichmäßig samt Abständen, ohne jede Schriftgröße einzeln anzufassen. |
| E5 | **Farbschwäche-Hilfe**: Warnflächen orange statt rot und gestreift, Seltenheiten mit eigener Farbreihe und Symbolen. **Ruhiger Bildschirm**: weniger Blitze, Wackeln und Farbsäume. | Gefahren erkennt man an Muster und Form, nicht nur an der Farbe. |
| E6 | **Zielhilfe und Trefferstopp sind regelbar** (0–100 %), ebenso Wackeln. 0 % Zielhilfe heißt: Schläge gehen genau dorthin, wohin Byte schaut. | Geschmack und Verträglichkeit sind verschieden. |
| E7 | **Sprache „Automatisch“ folgt der Browsersprache** (Deutsch bei `de*`, sonst Englisch). Ein Sprachwechsel zeichnet den Bildschirm darunter neu. | Sinnvoller Start ohne Frage. |
| E8 | **Anziehungsmodus**: Nach 12 s ohne Eingabe auf dem Titel spielt der Bot einen zufälligen Bezirk mit zufälligen Klingen im Hintergrund (Geräusche leiser, Anzeige aus). Die erste Eingabe beendet nur die Demo, alle 75 s wechselt sie. | Zeigt das Spiel ohne Video-Datei; dieselbe Technik nimmt den Trailer auf. |
| E9 | **Abspann vom Titel erreichbar**, Schwierigkeit für den geladenen Spielstand jederzeit änderbar. | Wie in der Vorgabe; niemand bleibt an einer zu schweren Stelle hängen. |

## Feinschliff und Leistung (Meilenstein 8)

| # | Entscheidung | Warum |
|---|---|---|
| P1 | **Steuerungshinweise in den ersten 4 Einsätzen** (und beim ersten Schleich-Einsatz): kurze Zeilen unten in der Mitte, passend zu Gerät und eigener Tastenbelegung, nacheinander nach Situation (Bewegen, Dash, Kopierer, Luftkampf, Fähigkeiten, Wechsel, Gadget, Taktik). | Lernen im Spiel statt Textwand; der Trainingsraum bleibt für Details. |
| P2 | **Leistungsziel gemessen an der Logik**: 150 Gegner kosten im Schnitt ~1 ms pro Schritt (95 % unter 2,3 ms, Desktop). Ein Mittelklasse-Handy ist etwa 3–4× langsamer, das bleibt im 16-ms-Rahmen von 60 FPS. Partikel sind gedeckelt (1 400), Objekte werden wiederverwendet. | Headless-Browser rendern per Software und taugen nicht für FPS-Messungen; die Logik ist der planbare Teil. |
| P3 | **Lecktest**: 2 Minuten Stresstest mit Bot ohne Wachstum von Speicher, Szenenobjekten oder DOM. | Vorgabe „keine Lecks“. |
| P4 | **Werte aus getöteten Gegnern werden vor dem Nachspawnen gesichert.** Gegnerplätze werden sofort wiederverwendet (Pool), sonst überschreibt ein neuer Gegner die Daten des alten mitten in der Auswertung. | Behob einen Absturz beim Zerfallen von Splittern. |

## Prüfung, Balance und Veröffentlichung (Meilenstein 10)

| # | Entscheidung | Warum |
|---|---|---|
| Q1 | **Gemeinsamer Einsatzaufbau** (`src/core/session.ts`): Spiel und Balance-Simulation bauen Einsätze mit demselben Code (Startwerte, Regeln, Ende, Ergebnis). | Die Simulation misst sonst ein anderes Spiel als das, was man spielt. |
| Q2 | **Der Bot spielt alle Einsatzarten** über ein Wegefeld (Breitensuche von Ziel aus, Türen sind begehbar und werden gehackt). Gegner hinter Wänden zählen für ihn als weit weg. Er schleicht nicht bewusst. | Die Vorgabe verlangt eine Balance-Simulation über das ganze Spiel. Echtes Schleichen nachzubauen lohnt nicht; Schleich-Wertungen sind deshalb eher zu schlecht. |
| Q3 | **Balance-Ziele** in `docs/BALANCE.md`: Kampagne mit dem Bot durchspielbar (≥ 75 % der Läufe), 60–95 % der Story-Einsätze beim ersten Versuch, Wächter 0:45–6:00, keine Klinge mehr als ±35 % vom Median, höhere Schwierigkeit gewinnt nicht öfter, Endlos-Netz Welle 8+. | Messbar und automatisch prüfbar. Ziele mit ⚠️ markiert die Simulation selbst. |
| Q4 | **Wächter ab Akt 3 mit viel mehr Leben** (36 000–68 000 statt 4 200–6 800). | Byte wird über Talente, Evolutionen und Implantate pro Akt deutlich stärker; die alten Werte hielten nur 15–30 s. Gemessen im echten Kampagnenverlauf, nicht nur mit einem Muster-Spielstand. |
| Q5 | **Kurier-Leben wächst mit Akt²** und die Startklinge bekommt mehr Schaden und einen breiteren Bogen. | Verfolgungen dauerten im 4. Akt 4 s; die Startklinge lag 40 % hinter dem Median. |
| Q6 | **Behobene Fehler aus der Simulation**: befreite Geiseln blieben nur 1 s befreit (Feld wurde als Zeitgeber heruntergezählt); das Zielsymbol sprang zwischen zwei gleich weit entfernten Zielen (jetzt bleibt das Ziel, bis es erledigt ist); der Wellenzähler im Endlos-Netz begann nach 10 Wellen wieder bei 1. | Jeweils mit Unit-Test abgesichert. |
| Q7 | **Schadenszahlen zeigen höchstens das restliche Leben.** | Ausschaltungen und Ult zeigten sonst Zahlen wie 19 602, die nichts aussagen. |
| Q8 | **Browser-Tests** (Playwright, Software-WebGL) laufen in der CI: ganzer Ablauf Titel → Einsatz → Auswertung → Karte → Neuladen, Einstellungen, Bot-Arena, Stresstest mit 150 Gegnern, Handy hochkant mit Touch-Steuerung; jeder Test verlangt null Konsolenfehler. `?stress` hält dafür ständig 150 Gegner am Leben. | Vorgabe „keine Konsolenfehler“, ohne Grafikkarte prüfbar. |
| Q9 | **Doku aus dem Code**: `docs/DESIGN.md` und das Wiki (DE/EN, 46 Bilder aus der echten Grafik-Pipeline) werden erzeugt; ändert sich ein Muster im Code, bricht die Erzeugung ab statt alte Zahlen zu drucken. Die CI vergleicht das Wiki inhaltlich, Bilder nach Pixeldaten. | Werte und Doku können nicht auseinanderlaufen. |
| Q10 | **Trailer aus dem echten Spiel** Bild für Bild mit virtueller Uhr (30 Bilder/s, auch ohne Grafikkarte flüssig), Musik und Geräusche offline aus der Spiel-Audio-Engine, Schnitt mit ffmpeg. MP4 1080p plus kurze GIF und animiertes WebP für die README. | Vorgabe Trailer 60–90 s; keine fremden Aufnahmen oder Assets. |
| Q11 | **Eigene Touch-Taste ◎ zum Benutzen** (Terminals, Türen, Kerne, Geiseln). Der Hieb ⚡ löst weiter Ausschaltungen und Finisher aus. | Beim Prüfen der Anleitung aufgefallen: Auf dem Handy ließen sich Schleich-Ziele nicht bedienen, der Hinweistext versprach „⚡ am Terminal“. Ein Hieb, der auch hackt, würde am Terminal ungewollt angreifen. |
| Q12 | **GitHub-Wiki aus `wiki/` erzeugt** (`scripts/gh-wiki.mjs`): flache Seitennamen mit Sprachkürzel (DE-Katanas, EN-Katanas), Startseite mit Trailer und Spiel-Link, Seitenleiste, Linkprüfung. Die CI lädt es bei jedem Push auf `main` in den Wiki-Reiter. | Eine Quelle für Wiki-Ordner und Wiki-Reiter; das GitHub-Wiki kennt keine Unterordner. Den Reiter einschalten und die erste Seite anlegen geht nur in den Repo-Einstellungen von Hand. |
| Q13 | **Beute zählt und kommt sicher an**: Eingesammelte Credits und Fragmente werden gutgeschrieben (vorher gingen sie verloren, Credits kamen nur pauschal je Kill). Magnet 120 px, die Beute fliegt mit mindestens 240 px/s (Byte läuft 112) und bleibt dran; Einsammel-Abstand 16 px; Anzeige unter dem Leben mit kurzem Aufploppen; Liegengelassenes blinkt 5 s und verfällt nach 30 s; bei Sieg fliegt alles Übrige zu Byte, bei Niederlage bleibt das Eingesammelte. Münzen bringen 40 % der Gegner-Credits, Fragment-Chancen gesenkt (Elite 40 % auf 2), damit das Einkommen etwa gleich bleibt. | Rückmeldung: „Ich habe das Gefühl, dass ich Items nicht einsammeln kann.“ Der alte Magnet war am Rand langsamer als Byte, und das Eingesammelte hatte keine Wirkung. Die Werte halten das Einkommen nahe am alten Kill-Bonus (Messung: 1–2,5 Credits je Kill). |
| Q14 | **Funk-Porträts neu, 48×48** (Byte, Static, Oma Pixel, Halvorsen): Menschen mit Wangen, Kinn, Ohren und Hals, drei Hauttöne mit Licht von links oben, dunkler Umriss, Augen mit Weiß, Iris und Glanzpunkt, Brauen und Mund je Stimmung. Byte mit schattiertem Visierhelm, Glanzpunkt, Kapuze, Headset mit Antenne und Blitznaht; die LED-Augen zeigen die Stimmung, beim Sprechen läuft eine Wellenform durchs Visier (Byte hat keinen Mund). ECHO und das System bleiben grafisch (24er-Raster, ×2). | Rückmeldung: Die alten 24×24-Köpfe wirkten wie Spielzeugklötze; danach sollte auch Byte mithalten. |
| Q15 | **Balance-Sim: Klingen und Schwierigkeit mit voller Laufzahl** (8 statt 4); **Kurzschluss gestärkt** (Schaden 15, Schockhieb alle 4 s mit ×2,5, Klingenwelle ×2,2). | Mit 4 Läufen kippte ein einzelner Sieg die Aussage („hard gewinnt öfter als normal“). Mit 8 Läufen zeigte sich, dass die Startklinge wirklich zu langsam räumte (+50 % vom Median); danach +31 %, alle Ziele erfüllt. |
