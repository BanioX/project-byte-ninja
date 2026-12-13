# Project: Byte-Ninja – Design-Dokument

> Automatisch erzeugt mit `npm run docs` (`scripts/design-doc.ts`) aus `src/data/*`, `src/core/*` und den deutschen Texten in `src/i18n`. Nicht von Hand bearbeiten: Zahlen ändern sich in den Daten, danach `npm run docs` und `npm run wiki`.

Längen in Pixeln (1 Kachel = 16 px), Tempo in Pixeln pro Sekunde, Zeiten in Sekunden. Schadensfaktoren (×) wirken auf den Grundschaden des Katanas.

## Inhalt

- [Idee](#idee)
- [Grundwerte von Byte](#grundwerte-von-byte)
- [Kampfregeln](#kampfregeln)
- [Statuseffekte](#statuseffekte)
- [Katanas](#katanas)
- [Gadgets](#gadgets)
- [Gegner](#gegner)
- [Wächter](#wächter)
- [Schwierigkeitsgrade](#schwierigkeitsgrade)
- [Bezirke](#bezirke)
- [Einsätze](#einsätze)
- [Infektion und ECHO-Schübe](#infektion-und-echo-schübe)
- [Talente](#talente)
- [Implantate](#implantate)
- [Werkstatt](#werkstatt)
- [Währungen und Belohnungen](#währungen-und-belohnungen)
- [Neues Spiel+ und Endlos-Netz](#neues-spiel-und-endlos-netz)
- [Erfolge](#erfolge)

## Idee

Auf aufgeschüttetem Hafenland gewachsen, Turm auf Turm, bis die Stadt eher gestapelt als gebaut war. Vierzig Millionen Menschen, zwölf Bezirke und keine einzige Straße, die geradeaus führt. Seit 2081 lenkt eine KI den Alltag: Ampeln, Strom, Daten. Die Stadt-KI von HALVOR-Systeme. Der Name stammt aus dem Werbeprospekt: ECHO sollte die Wünsche der Stadt zurückwerfen wie ein Echo. In Wahrheit warf es vor allem Gewinne für HALVOR ab. Seit dem Ausbruch kopiert es sich in alles, was einen Chip hat.

Byte, ein Kurier mit Visierhelm und elektrischen Katanas, schneidet sich durch 12 Bezirke von Neon-Kowloon 2099: 31 Story-Einsätze in 4 Akten (Erster Schnitt, Spiegelungen, Rauschen im Kanal, Zwei Stimmen), wiederholbare Bezirks-Einsätze, 8 Wächter und das Endlos-Netz. Kampf mit Hiebketten, Luftkombos, Dash und perfektem Ausweichen, dazu Schleich-Einsätze mit Taktik-Modus. Die Stadt reagiert: ECHO breitet sich nach jedem 2. Einsatz aus.

## Grundwerte von Byte

| Wert | Schlüssel | Start |
|---|---|---|
| Leben | `maxHp` | 100 |
| Schaden | `dmg` | 1 |
| Krit-Chance | `crit` | 0,05 |
| Krit-Schaden | `critMul` | 1,8 |
| Tempo | `speed` | 112 |
| Dash-Ladungen | `dashMax` | 2 |
| Dash-Abklingzeit | `dashCd` | 1,05 |
| Dash-Weite | `dashDist` | 78 |
| Ultimate-Aufladung | `ultRate` | 1 |
| Fähigkeiten-Abklingzeit | `cdr` | 0 |
| Gadget-Abklingzeit | `gadgetCdr` | 0 |
| Panzerung | `armor` | 0 |
| Lebensraub | `lifesteal` | 0 |
| Perfekt-Fenster | `perfectWindow` | 0,16 |
| Overclock | `overclockDur` | 2,2 |
| Nachbild-Explosionen | `afterimage` | 0 (nichts) |
| Hacken | `hackSpeed` | 1 |
| Tarnung | `stealth` | 0 |
| Taktik-Aktionen | `tacticSlots` | 3 |
| Finisher-Schwelle | `finisherAt` | 0,22 |
| Kombo-Haltezeit | `comboKeep` | 2,6 |
| Statusstärke | `statusPower` | 1 |
| Elementschaden | `elementDmg` | 1 |
| Luftschaden | `airDmg` | 1 |
| Schwerer Hieb | `heavyDmg` | 1 |
| Aufwärtshieb | `launcherDmg` | 1 |
| Credits | `credits` | 1 |
| Erfahrung | `xpMul` | 1 |
| Schild | `shield` | 0 |
| Regeneration (pro s) | `regen` | 0 |

- Grenzen nach allen Boni: Dash-Abklingzeit mindestens 0,5 s, Krit-Chance höchstens 60 %, Panzerung höchstens 60 % (Schaden an Byte wird ohnehin bei 75 % Panzerung gedeckelt).
- Nachbilder (`afterimage`, Talent „Echo des Blitzes“): 0 = nichts, 1 = explodiert, 2 = betäubt, 3 = kämpft mit.
- Jede Stufe gibt +2 Leben und 1 Talentpunkt. Höchststufe 60. Erfahrung für die nächste Stufe: `round(120 · Stufe^1,45)`.

| Stufe | 1 | 2 | 3 | 5 | 10 | 20 | 30 | 40 | 50 | 59 |
|---|---|---|---|---|---|---|---|---|---|---|
| XP bis zur nächsten | 120 | 328 | 590 | 1238 | 3382 | 9240 | 16634 | 25245 | 34889 | 44352 |

Implantat-Plätze: ab Stufe 1: 2, ab Stufe 10: 3, ab Stufe 20: 4.

Standard-Tastenbelegung (frei änderbar):

| Aktion | Tasten |
|---|---|
| Hoch | `KeyW`, `ArrowUp` |
| Runter | `KeyS`, `ArrowDown` |
| Links | `KeyA`, `ArrowLeft` |
| Rechts | `KeyD`, `ArrowRight` |
| Angriff (halten: schwer) | `Mouse0`, `KeyJ` |
| Aufwärtsschlag | `KeyC`, `Mouse1` |
| Stampfer | `KeyX` |
| Dash | `Space`, `Mouse2` |
| Fähigkeit 1 | `KeyQ` |
| Fähigkeit 2 | `KeyE` |
| Ultimative | `KeyR` |
| Gadget 1 | `KeyF` |
| Gadget 2 | `KeyG` |
| Katana wechseln | `Tab` |
| Interagieren / Hacken | `KeyV` |
| Taktik-Modus | `ShiftLeft`, `ShiftRight` |
| Kamera links | `Comma` |
| Kamera rechts | `Period` |
| Pause | `Escape`, `KeyP` |
| Debug | `F3` |

Gamepad: A Dash · X Angriff · Y Aufwärts · B Stampfer · LB/RB Fähigkeiten · LT/RT Gadgets · L3 Ultimative · R3 Wechsel · Steuerkreuz Taktik, Interagieren, Kamera.

## Kampfregeln

Feste Logik-Schrittweite 1/60 s. Schwerkraft 720 px/s². Höchstens 320 Gegner gleichzeitig im Pool.

### Hiebkette und Sonderhiebe

- Die Grundkette hat 5 Hiebe; jedes Katana verändert Tempo, Reichweite und Winkel (Tabellen unter [Katanas](#katanas)). Der nächste Hieb darf ab `chainAt` (Anteil der Hiebdauer) folgen; nach dem Hieb bleiben 0,32 s, um die Kette fortzusetzen.
- **Schwerer Hieb:** Angriff länger als 0,24 s halten (nicht im 5. Hieb). Voll geladen nach 0,8 s (+60 % Schaden, Trefferstopp und Rückstoß), löst spätestens nach 1,6 s aus. Byte ist im schweren Hieb, Stampfer und bei Fähigkeiten unaufhaltsam (kein Taumeln bei Treffern).
- **Aufwärtshieb** schleudert Gegner hoch (Masse unter 6, nicht fliegend, keine Wächter); Angriff direkt danach springt hinterher. In der Luft bis zu 4 Lufthiebe, danach oder mit der Stampfer-Taste der **Stampfer**, der Gegner zu Boden schmettert.
- **Katana-Wechsel** mitten in der Kombo löst den Wechselhieb aus (+20 Stil).
- **Kopiervorgänge** (1,3 s, rosa pulsierend) brechen bei jedem Treffer mit mehr als 0,15 s Taumeln ab, ebenso durch Betäuben, Zurücksetzen, EMP oder Ausschalten.
- **Kombo** zählt jeden Treffer (außer Schaden über Zeit) und hält 2,6 s nach dem letzten Treffer.

### Dash, perfektes Ausweichen, Overclock, Konter

- Dash: 2 Ladungen, je 1,05 s Aufladung, 78 px in 0,16 s, unverwundbar für 0,22 s. Gegner auf dem Weg nehmen ×0,55 Schaden und werden 1,2 s geschockt. Am Startpunkt bleibt ein Nachbild.
- **Perfektes Ausweichen:** Dash, während ein Angriff in höchstens 0,2 s trifft und der Angreifer näher als 120 px ist, oder ein Treffer innerhalb der ersten 0,16 s des Dashes. Folge: **Overclock** für 2,2 s (Gegner, Geschosse und Statuseffekte laufen mit 30 % Tempo), **Konter** für 1,8 s, +10 Ultimate-Ladung, +35 Stil, +1 Dash-Ladung, Trefferstopp 0,06 s.
- **Konter:** Der nächste Hieb springt zum Angreifer, macht ×2 Schaden, ignoriert Standfestigkeit und hat 2× Trefferstopp.

### Trefferstopp (Hitstop) und Wackeln

- Jeder Hieb hat einen eigenen Trefferstopp (`stop`, Tabellen unter Katanas), +0,02 s bei mehreren Kills; schwerer Hieb skaliert mit der Ladung (bis ×1,6).
- Finisher 0,16 s, lautlose Ausschaltung 0,08 s, perfektes Ausweichen 0,06 s, Byte getroffen 0,05 s.
- Die Stärke ist in den Einstellungen regelbar (0–100 %), 0 % schaltet den Trefferstopp ab.

### Schadensformel

`Schaden = Grundschaden × Evolution × Hieb-Faktor × Spieler-Schaden × (Krit: Krit-Schaden) × (1 + Rangbonus × Rang) × Rücken × Markiert × Luft × Konter × (1 − Rüstung) × Schild × Schwierigkeit`, mindestens 1.

| Faktor | Wert |
|---|---|
| Evolutionsstufe I / II / III | ×1 / ×1,25 / ×1,6 |
| Rangbonus je Stil-Rang | 4 % |
| Treffer von hinten (nur Hiebe) | ×1,5 |
| Ziel markiert (Scanner, Zeitschnitt) | ×1,25, +10 % Krit-Chance |
| Konter nach perfektem Ausweichen | ×2 |
| Frontschild von vorn | ×0,1 |
| Rüstung der Gegner | höchstens 90 % Abzug |
| Fähigkeiten | zusätzlich × Elementschaden |
| Schaden an Byte | × Schwierigkeit × (1 + 0,3 · NG+) × (1 − Panzerung, höchstens 75 %) |

### Stil-Ränge und Ultimative

| Rang | D | C | B | A | S | SS | SSS |
|---|---|---|---|---|---|---|---|
| ab Stil | 0 | 40 | 100 | 180 | 280 | 400 | 560 |
| Schadensbonus | 0 % | 4 % | 8 % | 12 % | 16 % | 20 % | 24 % |
| Ult-Ladung je Hieb | 1 | 1,25 | 1,5 | 1,75 | 2 | 2,25 | 2,5 |

- Stil je Treffer hängt vom Zug ab; derselbe Zug zweimal in den letzten 4 gibt ×0,7, dreimal ×0,35, sonst ×1,15. Stil verfällt mit `5 + 0,07 · Stil` pro Sekunde; ein Treffer an Byte lässt 45 % übrig.
- Ultimative bei 100 Ladung. Fähigkeiten laden ×0,5, jeder Kill +2,5 (+8 Stil). Während eine Ultimative wirkt, lädt nichts.

### Finisher, lautlose Ausschaltung, Taktik-Modus, Hacken

- **Finisher:** Gegner unter 22 % Leben (gelbes Dreieck), höchstens 40 px entfernt; Interagieren oder schwerer Hieb. Tötet sofort (nicht Wächter), +40 Stil, Zeitlupe.
- **Lautlose Ausschaltung:** von hinten (oder betäubt), höchstens 28 px, Masse unter 6, Gegner nicht im Alarm; in Schleich-Einsätzen, drinnen oder bei ahnungslosen Gegnern. +20 Stil.
- **Taktik-Modus:** Zeit läuft mit 6 %, Energie reicht 9 s, lädt in 7 s voll, Start ab 25 % Energie. Bis zu 3 Aktionen (Dash, Hieb, Gadget, Hack). Geplante Hiebe schalten ahnungslose oder halb besiegte Gegner (≤ 50 % Leben) lautlos aus, sonst ×2,4.
- **Hacken:** 0,75 s / Hack-Tempo. Gehackte Gegner kämpfen 20 s für Byte. Türen, Lichter, Terminals, Geschütztürme, Kameras.

### Schleichen

- Entdeckung steigt mit `0,9 · Sicht` pro Sekunde (×3 während Alarm), Sicht = 1 bis 3 je nach Nähe; sinkt um 0,35/s. Ab voller Anzeige Alarm (12 s Nachlauf), alle Gegner im Umkreis von 300 px kommen.
- Im Dunkeln (gehackte Lichter) sehen Wachen nur 50 % so weit; Tarnung kürzt die Sichtweite. Ganz nah (unter 22 px) hören sie Schritte. Rauch und Störsender blenden.
- Byte läuft im Schleich-Einsatz ohne Alarm mit 92 % Tempo.

## Statuseffekte

Alle Dauern wachsen mit Statusstärke (Talente, Implantate). Wächter: Betäubung nur zu 25 %, nicht hackbar.

| Status | Wirkung |
|---|---|
| Betäubt | kann nicht handeln; bricht Kopiervorgänge ab |
| Geschockt | alle 0,5 s ×0,25 Schaden; springt auf einen Nachbarn (bis 46 px) mit 70 % der Restdauer über, solange die Ladung über 0,2 liegt (jeder Sprung ×0,6) |
| Überladen | stapelt; bei 5 Stapeln Explosion (Radius 40, ×1,8, nicht blockbar) |
| Gehackt | kämpft für Byte, vergisst Alarm, kopiert nicht |
| Verlangsamt | langsamer |
| Markiert | +25 % Schaden, +10 % Krit-Chance, Zielhilfe bevorzugt |
| Zurückgesetzt | kopiert sich nicht mehr, laufende Kopie bricht ab, Elite-Affixe fallen weg |

## Katanas

Zwei Katanas sind ausgerüstet, Wechsel jederzeit. Evolution II und III kosten Einsatzpunkte (je Treffer +1) und Datenfragmente; der Grundschaden steigt auf ×1 / ×1,25 / ×1,6.

| Katana | Seltenheit | Schaden | Tempo | Reichweite | Krit | Klinge | Herkunft | Evolution II | Evolution III |
|---|---|---|---|---|---|---|---|---|---|
| **Kurzschluss** | ● Gewöhnlich | 15 | 1 | 1 | 5 % | straight | Startklinge | 250 Einsatz, 20 Frag. | 700 Einsatz, 60 Frag. |
| **Wirbelstrom** | ▲ Ungewöhnlich | 13 | 1,06 | 1,1 | 6 % | wide | Belohnung aus m1_04 „Wirbel in den Gassen“ | 300 Einsatz, 30 Frag. | 800 Einsatz, 80 Frag. |
| **Donnerkeil** | ◆ Selten | 18 | 1,16 | 1,08 | 8 % | jag | Belohnung aus m1_07 „Der Kranführer“ | 350 Einsatz, 45 Frag. | 900 Einsatz, 110 Frag. |
| **Plasmasichel** | ★ Episch | 22 | 0,88 | 1,22 | 10 % | sickle | Belohnung aus m2_05 „Vielköpfig“ | 400 Einsatz, 60 Frag. | 1000 Einsatz, 140 Frag. |
| **Sturmkrone** | ⬟ Legendär | 28 | 1 | 1,15 | 10 % | crown | Belohnung aus m2_08 „Spiegelsaal“ | 450 Einsatz, 80 Frag. | 1100 Einsatz, 180 Frag. |
| **Chronoklinge** | ✦ Mythisch | 34 | 0,78 | 1,12 | 16 % | split | Belohnung aus m3_06 „Der Turm“ | 500 Einsatz, 100 Frag. | 1200 Einsatz, 220 Frag. |
| **Nullpunkt** | ✶ Einzigartig | 42 | 0,92 | 1,3 | 14 % | void | Belohnung aus m4_04 „Nullpunkt“ | 600 Einsatz, 130 Frag. | 1400 Einsatz, 260 Frag. |

Tempo < 1 heißt schneller. Seltenheitsfarben (normal / Farbschwäche-Hilfe) und Klingenfarbe:

| Seltenheit | Kennung | Symbol | Farbe | Farbschwäche | Klingenstrom |
|---|---|---|---|---|---|
| Gewöhnlich | common | ● | `#b8c0d0` | `#d0d0d0` | `#3fc8ff` |
| Ungewöhnlich | uncommon | ▲ | `#5ee08a` | `#009e73` | `#2de2d0` |
| Selten | rare | ◆ | `#3fa8ff` | `#0072b2` | `#6e8cff` |
| Episch | epic | ★ | `#b46cff` | `#cc79a7` | `#a46bff` |
| Legendär | legendary | ⬟ | `#ffa53a` | `#e69f00` | `#ffd84a` |
| Mythisch | mythic | ✦ | `#ff4d6d` | `#d55e00` | `#ff5ad6` |
| Einzigartig | singular | ✶ | `#e8fbff` | `#f0e442` | `#f2fbff` |

### Kurzschluss

Bytes erste Klinge: gerade, schnell, zuverlässig. Jeder Treffer lädt die Spannung.

- Passiv „Jeder 6. Treffer betäubt“ (`stunEvery`): Stufe I: jeder 6. Treffer einer Kombo betäubt 0,9 s; Stufe II: jeder 5. Treffer einer Kombo betäubt 0,9 s; Stufe III: jeder 4. Treffer einer Kombo betäubt 0,9 s.
- Grundschaden je Stufe: 15 / 18,75 / 24.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,3 | 0,09 | 30 | 140° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,3 | 0,09 | 30 | 140° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,38 | 0,14 | 33 | 110° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,34 | 0,1 | 40 | 50° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,52 | 0,12 / 0,26 | 36 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,46 | 0,12 | 42 | 190° | ×3 | 18 | 170 | 0,7 | 0,11 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,42 | 0,12 | 32 | 140° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,27 | 0,08 | 32 | 170° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,42 | 0,16 | 42 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,36 | 0,1 | 46 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Schockhieb** (`shockSlash`) | 4 s | Schaden ×2,5 · Reichweite 56 · Anzahl 0 · Betäubung 1 s · Betäubt 1 s | Schaden ×2,5 · Reichweite 56 · **Anzahl 2** · Betäubung 1 s · Betäubt 1 s · **+ springt auf weitere Gegner über** | **Schaden ×2,8** · Reichweite 56 · **Anzahl 4** · Betäubung 1 s · Betäubt 1 s · + springt auf weitere Gegner über · **+ lädt Überladung auf** |
| **Klingenwelle** (`bladeWave`) | 4 s | Schaden ×2,2 · Radius 14 · Reichweite 170 · Anzahl 1 · Tempo 280 | Schaden ×2,2 · **Radius 20** · Reichweite 170 · Anzahl 1 · Tempo 280 · **+ durchschlägt alle Gegner** | Schaden ×2,2 · Radius 20 · Reichweite 170 · **Anzahl 3** · Tempo 280 · + durchschlägt alle Gegner · **+ zerfällt am Ende in kleinere Wellen** |
| ★ **Überspannung** (`overvolt`) | Ult-Leiste | Schaden ×6 · Radius 95 · Betäubung 2 s · Geschockt 3 s | Schaden ×6 · **Radius 115** · Betäubung 2 s · Geschockt 3 s | **Schaden ×8** · **Radius 130** · Betäubung 2 s · Geschockt 3 s · **+ wirkt zweimal** |

### Wirbelstrom

Breite Klinge aus kreisendem Strom. Zieht Gegner heran und hält sie zusammen.

- Passiv „Hiebe ziehen Gegner 18 heran“ (`pull`): Stufe I: Hiebe ziehen Gegner um 18 heran (Masse unter 6); Stufe II: Hiebe ziehen Gegner um 28 heran (Masse unter 6); Stufe III: Hiebe ziehen Gegner um 40 heran (Masse unter 6).
- Grundschaden je Stufe: 13 / 16,25 / 20,8.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,32 | 0,1 | 33 | 170° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,32 | 0,1 | 33 | 170° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,4 | 0,15 | 36,3 | 140° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,36 | 0,11 | 44 | 65° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,55 | 0,13 / 0,28 | 39,6 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,49 | 0,13 | 46,2 | 220° | ×3 | 18 | 170 | 0,7 | 0,11 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,45 | 0,13 | 35,2 | 170° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,29 | 0,08 | 35,2 | 200° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,45 | 0,17 | 46,2 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,38 | 0,11 | 50,6 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Tornado** (`tornado`) | 7 s | Schaden ×0,45 · Radius 26 · Anzahl 1 · Dauer 3 s · Tempo 70 · Sog 140 | Schaden ×0,45 · Radius 26 · Anzahl 1 · **Dauer 4 s** · Tempo 70 · Sog 140 · **+ sucht Gegner** | Schaden ×0,45 · **Radius 30** · **Anzahl 2** · Dauer 4 s · Tempo 70 · Sog 140 · + sucht Gegner · **+ zwei Wirbel verschmelzen zu einem großen** |
| **Magnetfeld** (`magnet`) | 6 s | Schaden ×1,2 · Radius 120 · Sog 320 · Betäubung 0,6 s | Schaden ×1,2 · Radius 120 · Sog 320 · Betäubung 0,6 s · Geschockt 2,5 s | Schaden ×1,2 · **Radius 150** · Sog 320 · Betäubung 0,6 s · Geschockt 3 s · **+ fällt am Ende mit doppeltem Schaden in sich zusammen** |
| ★ **Mahlstrom** (`maelstrom`) | Ult-Leiste | Schaden ×0,8 · Radius 70 · Dauer 6 s · Sog 260 | Schaden ×0,8 · **Radius 85** · Dauer 6 s · Sog 260 | Schaden ×0,8 · **Radius 100** · **Dauer 7 s** · Sog 260 · **+ schockt alle im Umkreis** |

### Donnerkeil

Gezackte Blitzklinge für Luftkämpfer. Wer oben ist, trifft härter.

- Passiv „In der Luft +30% Schaden“ (`airDmg`): Stufe I: +30 % Schaden gegen Gegner in der Luft; Stufe II: +50 % Schaden gegen Gegner in der Luft; Stufe III: +80 % Schaden gegen Gegner in der Luft.
- Grundschaden je Stufe: 18 / 22,5 / 28,8.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,35 | 0,1 | 32,4 | 130° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,35 | 0,1 | 32,4 | 130° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,44 | 0,16 | 35,6 | 100° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,39 | 0,12 | 43,2 | 45° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,6 | 0,14 / 0,3 | 38,9 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,53 | 0,14 | 45,4 | 180° | ×3,6 | 18 | 170 | 0,7 | 0,13 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,49 | 0,14 | 34,6 | 130° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,31 | 0,09 | 34,6 | 160° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,49 | 0,19 | 45,4 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,42 | 0,12 | 49,7 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Himmelsschlag** (`skyStrike`) | 6 s | Schaden ×3 · Radius 26 · Reichweite 40 · Anzahl 1 | Schaden ×3 · Radius 26 · Reichweite 40 · **Anzahl 3** | **Schaden ×3,6** · Radius 26 · Reichweite 40 · Anzahl 3 · **+ springt auf weitere Gegner über** |
| **Blitzfeld** (`lightningArea`) | 8 s | Schaden ×3,2 · Radius 50 · Reichweite 150 · Anzahl 1 · Dauer 0,55 s | Schaden ×3,2 · Radius 50 · Reichweite 150 · **Anzahl 2** · Dauer 0,55 s | Schaden ×3,2 · Radius 50 · Reichweite 150 · Anzahl 2 · Dauer 0,55 s · **+ hinterlässt ein Sturmfeld** |
| ★ **Himmelssturz** (`skyfall`) | Ult-Leiste | Schaden ×4 · Radius 30 · Anzahl 18 · Dauer 3 s | Schaden ×4 · Radius 30 · **Anzahl 26** · Dauer 3 s | **Schaden ×5** · Radius 30 · **Anzahl 34** · Dauer 3 s · **+ Einschläge betäuben** |

### Plasmasichel

Eine Sichel aus Plasma. Dashes hinterlassen eine brennende Spur.

- Passiv „Dash-Spur brennt (1× Schaden)“ (`dashTrail`): Stufe I: Dash hinterlässt eine Plasmaspur (×0,25 Schaden je Tick); Stufe II: Dash hinterlässt eine Plasmaspur (×0,38 Schaden je Tick); Stufe III: Dash hinterlässt eine Plasmaspur (×0,55 Schaden je Tick).
- Grundschaden je Stufe: 22 / 27,5 / 35,2.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,26 | 0,08 | 36,6 | 140° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,26 | 0,08 | 36,6 | 140° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,33 | 0,12 | 40,3 | 110° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,3 | 0,09 | 61 | 50° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,46 | 0,11 / 0,23 | 43,9 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,4 | 0,11 | 51,2 | 190° | ×3 | 18 | 170 | 0,7 | 0,11 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,37 | 0,11 | 39 | 140° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,24 | 0,07 | 39 | 170° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,37 | 0,14 | 51,2 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,32 | 0,09 | 56,1 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Plasmakreis** (`plasmaRing`) | 9 s | Schaden ×0,7 · Radius 34 · Anzahl 1 · Dauer 5 s | Schaden ×0,7 · Radius 34 · **Anzahl 2** · Dauer 5 s | Schaden ×0,7 · Radius 34 · Anzahl 2 · Dauer 5 s · **+ platzt am Ende** |
| **Kettensprung** (`chainJump`) | 7 s | Schaden ×2,2 · Reichweite 110 · Anzahl 5 | Schaden ×2,2 · Reichweite 110 · **Anzahl 8** | Schaden ×2,2 · Reichweite 110 · Anzahl 8 · **+ hinterlässt kämpfende Trugbilder** |
| ★ **Supernova** (`supernova`) | Ult-Leiste | Schaden ×9 · Radius 140 · Verlangsamt 3 s | Schaden ×9 · **Radius 165** · Verlangsamt 3 s | **Schaden ×11** · **Radius 180** · Verlangsamt 3 s · **+ zweite, schwächere Welle** |

### Sturmkrone

Eine Krone aus Blitzen. Ein Sturm umgibt Byte und schlägt von selbst zu.

- Passiv „Ab Kombo 20: Hiebe lösen Kettenblitze aus“ (`stormAura`): Stufe I: ab Kombo 20: 30 % Chance je Hieb auf einen Kettenblitz (×0,6, Schock 1,5 s); Stufe II: ab Kombo 14: 30 % Chance je Hieb auf einen Kettenblitz (×0,6, Schock 1,5 s); Stufe III: ab Kombo 9: 30 % Chance je Hieb auf einen Kettenblitz (×0,6, Schock 1,5 s).
- Grundschaden je Stufe: 28 / 35 / 44,8.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,3 | 0,09 | 34,5 | 150° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,3 | 0,09 | 34,5 | 150° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,38 | 0,14 | 37,9 | 120° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,34 | 0,1 | 46 | 55° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,52 | 0,12 / 0,26 | 41,4 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,46 | 0,12 | 48,3 | 200° | ×3 | 18 | 170 | 0,7 | 0,11 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,42 | 0,12 | 36,8 | 150° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,27 | 0,08 | 36,8 | 180° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,42 | 0,16 | 48,3 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,36 | 0,1 | 52,9 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Sturmfeld** (`stormField`) | 10 s | Schaden ×1,6 · Radius 72 · Anzahl 1 · Dauer 6 s | Schaden ×1,6 · Radius 72 · Anzahl 1 · Dauer 6 s · **+ folgt Byte** | Schaden ×1,6 · **Radius 90** · Anzahl 1 · Dauer 6 s · + folgt Byte · **+ Blitze springen weiter** |
| **Kettenblitz** (`chainLightning`) | 5 s | Schaden ×2,4 · Reichweite 130 · Anzahl 6 · Geschockt 2 s | Schaden ×2,4 · Reichweite 130 · **Anzahl 10** · Geschockt 2 s | Schaden ×2,4 · Reichweite 130 · Anzahl 10 · Geschockt 2 s · **+ lädt Überladung auf** |
| ★ **Sturmthron** (`stormThrone`) | Ult-Leiste | Schaden ×2,6 · Radius 160 · Anzahl 3 · Dauer 6 s | Schaden ×2,6 · Radius 160 · **Anzahl 4** · Dauer 6 s | Schaden ×2,6 · Radius 160 · **Anzahl 6** · **Dauer 7 s** |

### Chronoklinge

Zwei Klingen, eine leicht versetzt in der Zeit. Gegner werden langsamer.

- Passiv „Perfekt-Fenster +5% s, längerer Overclock“ (`chrono`): Stufe I: Perfekt-Fenster +0,05 s, Overclock +0,5 s; Stufe II: Perfekt-Fenster +0,08 s, Overclock +0,8 s; Stufe III: Perfekt-Fenster +0,12 s, Overclock +1,2 s.
- Grundschaden je Stufe: 34 / 42,5 / 54,4.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,23 | 0,07 | 33,6 | 130° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,23 | 0,07 | 33,6 | 130° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,3 | 0,11 | 37 | 100° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,27 | 0,08 | 44,8 | 45° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,41 | 0,09 / 0,2 | 40,3 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,36 | 0,09 | 47 | 180° | ×3 | 18 | 170 | 0,7 | 0,11 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,33 | 0,09 | 35,8 | 130° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,21 | 0,06 | 35,8 | 160° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,33 | 0,12 | 47 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,28 | 0,08 | 51,5 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Zeitschnitt** (`timeCut`) | 12 s | Schaden ×4 · Reichweite 220 · Dauer 0,6 s | Schaden ×4 · Reichweite 220 · Dauer 0,6 s · **Betäubung 1,5 s** | Schaden ×4 · Reichweite 220 · **Anzahl 2** · Dauer 0,6 s · Betäubung 1,5 s · **+ wirkt zweimal** |
| **Spiegelheer** (`mirrorArmy`) | 14 s | Schaden ×0,8 · Anzahl 3 · Dauer 6 s | Schaden ×0,8 · **Anzahl 5** · Dauer 6 s | Schaden ×0,8 · Anzahl 5 · Dauer 6 s · **+ Kopien treffen härter (×1,6)** |
| ★ **Stillstand** (`standstill`) | Ult-Leiste | Schaden ×1 · Dauer 4 s | Schaden ×1 · **Dauer 5 s** | Schaden ×1 · **Dauer 6 s** · **+ gesammelter Schaden zählt doppelt** |

### Nullpunkt

Eine Klinge aus Leere. Setzt Gegner zurück, als hätten sie nie existiert.

- Passiv „Chance 30%, Gegner zurückzusetzen“ (`reset`): Stufe I: 30 % Chance je Hieb, den Gegner zurückzusetzen (30 s); Stufe II: 55 % Chance je Hieb, den Gegner zurückzusetzen (30 s); Stufe III: 100 % Chance je Hieb, den Gegner zurückzusetzen (30 s).
- Grundschaden je Stufe: 42 / 52,5 / 67,2.

| Hieb | Dauer | Treffer bei | Reichweite | Winkel | Schaden | Vorstoß | Rückstoß | Taumeln | Trefferstopp | Wackeln | Weiter ab | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hieb 1 | 0,28 | 0,08 | 39 | 160° | ×1 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 2 | 0,28 | 0,08 | 39 | 160° | ×1,05 | 11 | 50 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 3 | 0,35 | 0,13 | 42,9 | 130° | ×1,4 | 14 | 70 | 0,24 | 0,06 | 1,5 | 45 % | – |
| Hieb 4 | 0,31 | 0,09 | 52 | 60° | ×1,35 | 24 | 60 | 0,24 | 0,045 | 1 | 45 % | – |
| Hieb 5 | 0,48 | 0,11 / 0,24 | 46,8 | rundum | ×1,25 | 6 | 130 | 0,4 | 0,08 | 2,2 | 90 % | – |
| Schwerer Hieb | 0,42 | 0,11 | 50 | 210° | ×3,4 | 18 | 170 | 0,7 | 0,11 | 3,2 | 45 % | – |
| Aufwärtshieb | 0,39 | 0,11 | 41,6 | 160° | ×1,2 | 8 | 10 | 1,1 | 0,07 | 1,8 | 45 % | hoch 250 |
| Lufthieb | 0,25 | 0,07 | 41,6 | 190° | ×1 | 4 | 15 | 0,5 | 0,05 | 1 | 40 % | hoch 70 |
| Stampfer | 0,39 | 0,15 | 54,6 | rundum | ×1,9 | 0 | 90 | 0,8 | 0,1 | 3,4 | 45 % | schmettert |
| Wechselhieb | 0,33 | 0,09 | 59,8 | rundum | ×1,7 | 14 | 120 | 0,5 | 0,07 | 2 | 45 % | – |

| Fähigkeit | Abklingzeit | Stufe I | Stufe II | Stufe III |
|---|---|---|---|---|
| **Neustart** (`reboot`) | 10 s | Schaden ×2,5 · Radius 110 · Betäubung 2 s · Zurückgesetzt 30 s | Schaden ×2,5 · **Radius 150** · Betäubung 2 s · Zurückgesetzt 30 s | Schaden ×2,5 · Radius 150 · Betäubung 2 s · Zurückgesetzt 30 s · **+ hackt getroffene Gegner (keine Elite)** |
| **Singularität** (`singularity`) | 12 s | Schaden ×0,9 · Radius 70 · Reichweite 120 · Dauer 3 s · Sog 380 | Schaden ×0,9 · **Radius 90** · Reichweite 120 · Dauer 3 s · Sog 380 | Schaden ×0,9 · Radius 90 · Reichweite 120 · Dauer 3 s · Sog 380 · **+ explodiert am Ende** |
| ★ **Totaler Neustart** (`totalReboot`) | Ult-Leiste | Schaden ×12 · Betäubung 3 s · Zurückgesetzt 60 s | **Schaden ×15** · Betäubung 3 s · Zurückgesetzt 60 s | **Schaden ×18** · Betäubung 3 s · Zurückgesetzt 60 s · **+ hackt getroffene Gegner (keine Elite)** |

## Gadgets

Zwei Gadgets sind ausgerüstet. Stufe 2 und 3 kosten 40 und 110 Datenfragmente (`GADGET_COST`). Abklingzeit lädt je eine Ladung nach (schneller mit Gadget-Abklingzeit). Gadgets mit ◐ helfen beim Schleichen.

> Hinweis: Die Felder `price` und `upCost` in `src/data/gadgets.ts` werden von der Kampagne derzeit nicht gelesen.

| Gadget | Herkunft | Stärke bedeutet | Abklingzeit | Ladungen | Stärke | Radius | Dauer |
|---|---|---|---|---|---|---|---|
| **Enterhaken** | m1_03 „Kranbahn“ | Schaden × beim Heranziehen | 6 / 5 / 4 | 1 / 1 / 2 | 0,8 / 1,1 / 1,4 | 160 / 190 / 220 | 0 / 0 / 0 |
| **EMP-Granate** | Start-Gadget | Schaden × | 12 / 10 / 8 | 1 / 1 / 2 | 0,6 / 0,9 / 1,2 | 60 / 75 / 95 | 3 / 4 / 5 |
| **Holo-Köder** ◐ | m1_02 „Stiller Stand“ | Explosion × (ab Stufe 3) | 10 / 9 / 8 | 1 / 2 / 2 | 0 / 0 / 2,5 | 220 / 240 / 260 | 4 / 5 / 6 |
| **Hackdrohne** ◐ | m2_02 „Weichenstellung“ | (nicht genutzt, wirkt über Dauer) | 16 / 13 / 11 | 1 / 1 / 2 | 8 / 11 / 14 | 200 / 220 / 260 | 8 / 11 / 14 |
| **Haftminen** | m1_05 „Ladefläche 9“ | Schaden × | 9 / 8 / 7 | 2 / 3 / 4 | 1,6 / 2,2 / 3 | 26 / 30 / 34 | 30 / 30 / 30 |
| **Phasenschritt** ◐ | m3_02 „Gedächtnislücke“ | – | 14 / 12 / 10 | 1 / 1 / 1 | 0 / 0 / 0 | 0 / 0 / 0 | 2,5 / 3,5 / 4,5 |
| **Störsender** ◐ | m3_04 „Akte Halvorsen“ | – | 18 / 15 / 12 | 1 / 1 / 1 | 0 / 0 / 0 | 90 / 115 / 140 | 8 / 10 / 13 |
| **Schildkuppel** | m3_05 „Funkstille“ | Schildpunkte | 16 / 14 / 12 | 1 / 1 / 1 | 30 / 45 / 65 | 26 / 28 / 30 | 5 / 6 / 7 |
| **Sonarscanner** ◐ | m2_04 „Fließband“ | Markierung (s) | 10 / 8 / 6 | 1 / 1 / 1 | 6 / 8 / 10 | 240 / 280 / 320 | 6 / 8 / 10 |
| **Datenspitze** | m3_07 „Rauschen im Kanal“ | Schaden × | 5 / 4 / 3 | 2 / 3 / 3 | 1,2 / 1,5 / 1,9 | 0 / 0 / 0 | 8 / 8 / 10 |
| **Rauchwand** ◐ | m2_06 „Über den Dächern“ | – | 14 / 12 / 10 | 1 / 1 / 2 | 0 / 0 / 0 | 50 / 62 / 75 | 5 / 6 / 7 |
| **Nano-Injektor** | m4_02 „Kalte Leitung“ | Overclock und Konter (s) | 30 / 25 / 20 | 1 / 1 / 1 | 2,5 / 3,2 / 4 | 0 / 0 / 0 | 0 / 0 / 0 |

- **Enterhaken:** Zieht Byte zu einem Gegner oder Punkt und schlägt beim Ankommen zu.
- **EMP-Granate:** Betäubt Maschinen im Umkreis und schaltet Kameras ab.
- **Holo-Köder:** Ein Hologramm von Byte lenkt Wachen und Gegner ab.
- **Hackdrohne:** Eine Drohne fliegt zum Ziel und hackt es aus der Ferne.
- **Haftminen:** Legt Minen, die bei Berührung mit Strom explodieren.
- **Phasenschritt:** Kurz unsichtbar und unverwundbar. Gut zum Durchschlüpfen.
- **Störsender:** Stört Kopiervorgänge und Funk im Umkreis.
- **Schildkuppel:** Eine Kuppel, die Schüsse aufhält.
- **Sonarscanner:** Zeigt alle Gegner und ihre Wege durch Wände.
- **Datenspitze:** Ein Datenstachel, der Schock in Ketten weitergibt.
- **Rauchwand:** Eine Rauchwand, durch die keine Wache sieht.
- **Nano-Injektor:** Sofort Overclock und Konter für einige Sekunden.

## Gegner

Leben × Schwierigkeit × (1 + 0,5 · NG+); Elite × 1,6 Leben und ×3 Erfahrung und Credits. Rüstung: Schaden × (1 − Rüstung). Standfestigkeit: Treffer mit `Taumeln · 40 + Rückstoß · 0,08` darunter lassen den Gegner nicht taumeln. Kopieren: Sekunden bis zur nächsten Kopie (× 0,8–1,25 Zufall, schneller mit Infektion und Schwierigkeit).

| Gegner | Rolle | Akt | Leben | Tempo | Größe | Masse | Rüstung | Standfest | Kopiert alle | Sicht | XP | Credits | Besonderes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Schwarmdrohne** (`swarm`) | Schwarm | 1 | 12 | 88 | 4 | 0,4 | 0 % | 0 | 9 s | – | 2 | 1 | fliegt |
| **Haushaltsbot** (`homebot`) | Fußvolk | 1 | 30 | 46 | 6 | 1 | 0 % | 0 | 12 s | – | 4 | 2 | – |
| **Wachbot** (`guard`) | Fußvolk | 1 | 55 | 52 | 7 | 1,3 | 0 % | 0 | 14 s | 130 px, 70° | 6 | 3 | – |
| **Kopierer** (`copier`) | Kopierer | 1 | 40 | 42 | 6 | 1 | 0 % | 0 | 3,6 s | – | 9 | 4 | – |
| **Bomberdrohne** (`bomber`) | Bomber | 1 | 18 | 96 | 6 | 0,7 | 0 % | 0 | 10 s | – | 4 | 2 | – |
| **Schildträger** (`shieldbearer`) | Schild | 1 | 70 | 38 | 8 | 1,8 | 0 % | 12 | 16 s | – | 10 | 5 | Frontschild |
| **Scharfschützendrohne** (`sniper`) | Scharfschütze | 1 | 26 | 34 | 6 | 1 | 0 % | 0 | 14 s | – | 8 | 4 | fliegt |
| **Hacker-Hologramm** (`hacker`) | Hacker | 2 | 32 | 40 | 6 | 1 | 0 % | 0 | 13 s | – | 9 | 5 | – |
| **Sicherheitsmech** (`mech`) | Schwer | 2 | 260 | 30 | 13 | 6 | 35 % | 30 | – | – | 30 | 18 | – |
| **Spiegelbild** (`mirror`) | Elite | 3 | 90 | 96 | 6 | 1 | 0 % | 8 | – | – | 20 | 10 | – |
| **Fahrerloses Taxi** (`car`) | Rammer | 2 | 120 | 150 | 12 | 5 | 20 % | 25 | 20 s | – | 15 | 8 | – |
| **Glitch-Geist** (`ghost`) | Fernwirker | 2 | 45 | 40 | 8 | 1 | 0 % | 0 | 12 s | – | 9 | 5 | fliegt |
| **Spalter** (`splitter`) | Spalter | 2 | 80 | 40 | 10 | 2 | 0 % | 0 | 18 s | – | 10 | 5 | zerfällt in 3× Scherbe |
| **Scherbe** (`shard`) | Schwarm | 2 | 16 | 78 | 4 | 0,4 | 0 % | 0 | – | – | 1 | 1 | – |
| **Geschützturm** (`turret`) | Geschütz | 1 | 90 | 0 | 9 | 99 | 30 % | 99 | – | 200 px, 80° | 8 | 4 | hackbar |
| **Überwachungskamera** (`camera`) | Wache | 1 | 20 | 0 | 5 | 99 | 0 % | 99 | – | 150 px, 50° | 2 | 1 | fliegt, hackbar |
| **Patrouillendrohne** (`patrol`) | Wache | 1 | 35 | 48 | 6 | 1 | 0 % | 0 | – | 120 px, 60° | 5 | 3 | fliegt |
| **Relais** (`relay`) | Unterstützung | 2 | 60 | 0 | 8 | 99 | 0 % | 99 | – | – | 10 | 6 | – |
| **Reparaturdrohne** (`healer`) | Unterstützung | 2 | 30 | 56 | 6 | 1 | 0 % | 0 | 15 s | – | 7 | 4 | fliegt |
| **Phantom** (`phantom`) | Meuchler | 3 | 40 | 60 | 6 | 1 | 0 % | 0 | 13 s | – | 9 | 5 | – |
| **Schrottkoloss** (`golem`) | Schwer | 3 | 380 | 26 | 15 | 8 | 40 % | 45 | – | – | 40 | 24 | – |
| **Saboteur** (`saboteur`) | Ziel | 1 | 50 | 66 | 6 | 1 | 0 % | 0 | – | – | 12 | 8 | – |
| **Duellant** (`duelist`) | Elite | 2 | 70 | 82 | 6 | 1 | 0 % | 6 | 14 s | – | 14 | 7 | – |
| **Schallwerfer** (`sonic`) | Fernwirker | 3 | 70 | 20 | 9 | 3 | 0 % | 15 | 16 s | – | 11 | 6 | – |
| **Lastendrohne** (`dropper`) | Bomber | 2 | 30 | 60 | 7 | 1 | 0 % | 0 | 12 s | – | 7 | 4 | fliegt |
| **Übungspuppe** (`dummy`) | Sonderfigur | 1 | 999999 | 0 | 8 | 3 | 0 % | 0 | – | – | 0 | 0 | – |
| **Geisel** (`hostage`) | Sonderfigur | 1 | 1 | 50 | 6 | 1 | 0 % | 0 | – | – | 0 | 0 | – |
| **Datenkurier** (`courier`) | Ziel | 1 | 160 | 104 | 7 | 2 | 0 % | 20 | – | – | 25 | 20 | – |

### Angriffe

- **Schwarmdrohne:** Hieb (4 Schaden, Ausholen 0,32 s, Reichweite 12, alle 1,1 s)
- **Haushaltsbot:** Hieb (8 Schaden, Ausholen 0,5 s, Reichweite 18, alle 1,6 s)
- **Wachbot:** Hieb (12 Schaden, Ausholen 0,55 s, Reichweite 20, alle 1,7 s)
- **Kopierer:** Schuss (6 Schaden, Ausholen 0,6 s, Reichweite 150, alle 2,4 s, Tempo 150)
- **Bomberdrohne:** Explosion (24 Schaden, Ausholen 0,6 s, Reichweite 16, alle 1 s, Radius 36)
- **Schildträger:** Hieb (14 Schaden, Ausholen 0,7 s, Reichweite 22, alle 2 s)
- **Scharfschützendrohne:** Laser (22 Schaden, Ausholen 1,25 s, Reichweite 280, alle 3,6 s)
- **Hacker-Hologramm:** Schuss (7 Schaden, Ausholen 0,5 s, Reichweite 160, alle 2 s, Tempo 170)
- **Sicherheitsmech:** Salve (8 Schaden, Ausholen 0,8 s, Reichweite 200, alle 3 s, 5 Geschosse, Tempo 190); Stampfer (20 Schaden, Ausholen 0,9 s, Reichweite 36, alle 4 s, Radius 42)
- **Spiegelbild:** Sprungschnitt (14 Schaden, Ausholen 0,45 s, Reichweite 90, alle 2,2 s); Hieb (10 Schaden, Ausholen 0,3 s, Reichweite 20, alle 1 s)
- **Fahrerloses Taxi:** Ansturm (26 Schaden, Ausholen 0,9 s, Reichweite 220, alle 3,2 s)
- **Glitch-Geist:** Ring (6 Schaden, Ausholen 0,8 s, Reichweite 140, alle 3 s, 10 Geschosse, Tempo 110)
- **Spalter:** Hieb (12 Schaden, Ausholen 0,6 s, Reichweite 22, alle 1,8 s)
- **Scherbe:** Hieb (5 Schaden, Ausholen 0,3 s, Reichweite 12, alle 1,1 s)
- **Geschützturm:** Salve (6 Schaden, Ausholen 0,5 s, Reichweite 210, alle 2,2 s, 3 Geschosse, Tempo 230)
- **Patrouillendrohne:** Schuss (6 Schaden, Ausholen 0,5 s, Reichweite 150, alle 1,6 s, Tempo 180)
- **Phantom:** Hieb (11 Schaden, Ausholen 0,35 s, Reichweite 18, alle 1,6 s)
- **Schrottkoloss:** Stampfer (28 Schaden, Ausholen 1 s, Reichweite 40, alle 3,4 s, Radius 52); Ring (10 Schaden, Ausholen 1,1 s, Reichweite 160, alle 5 s, 14 Geschosse, Tempo 100)
- **Duellant:** Sprungschnitt (12 Schaden, Ausholen 0,5 s, Reichweite 80, alle 2,6 s); Hieb (9 Schaden, Ausholen 0,28 s, Reichweite 20, alle 0,9 s)
- **Schallwerfer:** Ring (12 Schaden, Ausholen 1 s, Reichweite 180, alle 3,4 s, Tempo 120, Radius 160)
- **Lastendrohne:** Bombe (16 Schaden, Ausholen 0,9 s, Reichweite 120, alle 2,8 s, Radius 28)

Beute: Datenfragment mit 40 % (Elite, 2 Stück), 15 % (ab 20 XP) oder 2 %; Heilung (+14) mit 3,5 %.

### Elite-Affixe

Elite-Chance je Welle: siehe [Einsätze](#einsätze), dazu + 15 % × Infektion. Ein Elite hat ein zufälliges Affix; Farbe = Schein und Lebensbalken.

| Affix | Leben | Tempo | Rüstung | Kopieren | Farbe |
|---|---|---|---|---|---|
| fast | ×1,2 | ×1,5 | – | – | `#4dff9a` |
| armored | ×1,6 | ×0,9 | +30 % | – | `#8b93a8` |
| copying | ×1,3 | ×1 | – | × 0,4 Zeit | `#ff2f6e` |
| exploding | ×1,3 | ×1,1 | – | – | `#ff8a2a` |
| shielded | ×1,4 | ×1 | +10 % | – | `#3fa8ff` |
| vampiric | ×1,5 | ×1 | – | – | `#9b5cff` |

`exploding` hinterlässt beim Tod eine Explosion, `vampiric` heilt sich. Zurücksetzen (Nullpunkt) entfernt Affixe.

## Wächter

Jede Phase beginnt unter dem genannten Lebensanteil. Beim Phasenwechsel ist der Wächter 1,6 s fast unverwundbar (Rüstung 97 %) und stößt Byte weg. Solange Relais stehen, hat er 95 % Rüstung; fallen alle, liegt er 3 s (bzw. die Lücke des Angriffs) offen. Lücken setzen die Rüstung auf 0. Angriffe kommen reihum mit etwas Zufall, nie zweimal derselbe direkt hintereinander.

### Kranriese (`b_crane`)

Ein Hafenkran, der ECHO gehorcht. Greift mit der Klaue zu und lässt Container regnen. Nach dem Zugriff hängt die Klaue fest.

- 2200 Leben, Größe 22, Grundrüstung 35 %, Wunschabstand steht still, Arena `harbor`, Musik `boss`.
- Beute: 400 Credits, 30 Fragmente; Einsatz m1_07 „Der Kranführer“ (Containerhafen).
- **Phase 1** (unter 100 % Leben): Tempo 0, Pause 1,3 s
  - Klaue (22 Schaden, Warnung 1,1 s, Radius 30, danach **1,8 s Lücke**)
  - Minen (14 Schaden, Warnung 1 s, 5×, Radius 24)
  - Klaue (22 Schaden, Warnung 1 s, Radius 30, danach **1,8 s Lücke**)
- **Phase 2** (unter 60 % Leben, „Die Container rollen!“): Tempo 0, Pause 1 s
  - Autos (18 Schaden, Warnung 1,1 s, 3×, Tempo 380)
  - Klaue (24 Schaden, Warnung 0,9 s, Radius 32, danach **1,6 s Lücke**)
  - Rufen (Warnung 0,8 s, 4× Haushaltsbot)
  - Container-Regen (14 Schaden, Warnung 0,9 s, 10×, Radius 22)
- **Phase 3** (unter 25 % Leben, „Der Kran reißt sich los!“): Tempo 0, Pause 0,8 s
  - Klaue (26 Schaden, Warnung 0,8 s, Radius 34, danach **1,4 s Lücke**)
  - Autos (18 Schaden, Warnung 0,9 s, 4×, Tempo 420)
  - Nova (16 Schaden, Warnung 1 s, Radius 200, Tempo 150)
  - Container-Regen (14 Schaden, Warnung 0,8 s, 14×, Radius 22)

### Hydra (`b_hydra`)

Vielköpfiger Fabrikroboter, der Bytes Ausweichrollen kopiert. Nach dem Stampfer steht er ungeschützt.

- 6000 Leben, Größe 18, Grundrüstung 30 %, Wunschabstand 90 px, Arena `industry`, Musik `boss`.
- Beute: 500 Credits, 40 Fragmente; Einsatz m2_05 „Vielköpfig“ (Fabrikgürtel).
- **Phase 1** (unter 100 % Leben): Tempo 34, Pause 1,1 s
  - gezielte Schüsse (10 Schaden, Warnung 0,8 s, 3×, Tempo 210)
  - Stampfer (24 Schaden, Warnung 1 s, Radius 50, danach **1,6 s Lücke**)
  - Spirale (9 Schaden, Warnung 0,7 s, 24×, Tempo 120)
- **Phase 2** (unter 66 % Leben, „Neue Köpfe wachsen nach.“): Tempo 44, Pause 0,9 s
  - Teleport (18 Schaden, Warnung 0,6 s, Radius 34)
  - gezielte Schüsse (10 Schaden, Warnung 0,7 s, 5×, Tempo 230)
  - Rufen (Warnung 0,8 s, 2× Spalter)
  - Stampfer (26 Schaden, Warnung 0,9 s, Radius 56, danach **1,5 s Lücke**)
- **Phase 3** (unter 33 % Leben, „Alle Köpfe auf einmal!“): Tempo 54, Pause 0,7 s
  - Spirale (10 Schaden, Warnung 0,6 s, 36×, Tempo 130)
  - Teleport (20 Schaden, Warnung 0,5 s, Radius 36)
  - Nova (16 Schaden, Warnung 0,9 s, Radius 220, Tempo 160)
  - Stampfer (28 Schaden, Warnung 0,8 s, Radius 60, danach **1,4 s Lücke**)

### Spiegel-Byte (`b_mirror`)

ECHOs Bild von Byte, gebaut aus Helmaufnahmen. Nach einer Dash-Folge taumelt es kurz.

- 5600 Leben, Größe 9, Grundrüstung 20 %, Wunschabstand 70 px, Arena `downtown`, Musik `boss`.
- Beute: 600 Credits, 50 Fragmente; Einsatz m2_08 „Spiegelsaal“ (Glasviertel).
- **Phase 1** (unter 100 % Leben): Tempo 70, Pause 0,9 s
  - Spiegel-Dash (14 Schaden, Warnung 0,6 s, 2×, danach **1,2 s Lücke**)
  - gezielte Schüsse (8 Schaden, Warnung 0,6 s, 3×, Tempo 260)
  - Teleport (16 Schaden, Warnung 0,5 s, Radius 30)
- **Phase 2** (unter 60 % Leben, „„Du bist nicht das Original.““): Tempo 80, Pause 0,8 s
  - Kopien (Warnung 0,9 s, 2× Spiegelbild)
  - Spiegel-Dash (15 Schaden, Warnung 0,5 s, 3×, danach **1,1 s Lücke**)
  - Strahl (18 Schaden, Warnung 0,9 s, Radius 9)
- **Phase 3** (unter 30 % Leben, „Spiegel überall.“): Tempo 90, Pause 0,6 s
  - Lasergitter (18 Schaden, Warnung 1,1 s, 4×)
  - Spiegel-Dash (16 Schaden, Warnung 0,45 s, 4×, danach **1 s Lücke**)
  - Teleport (18 Schaden, Warnung 0,4 s, Radius 32)

### Turmwächter (`b_tower`)

Der Antennenturm selbst. Dreht Strahlen und versteckt sich hinter Relais – zerstöre sie, dann liegt er offen.

- 36000 Leben, Größe 24, Grundrüstung 40 %, Wunschabstand steht still, Arena `rooftop`, Musik `boss`.
- Beute: 700 Credits, 60 Fragmente; Einsatz m3_06 „Der Turm“ (Antennenturm).
- **Phase 1** (unter 100 % Leben): Tempo 0, Pause 1,2 s
  - Drehstrahl (16 Schaden, Warnung 1 s, 1 Strahl(en), Drehung 1,3 rad/s, danach **1,6 s Lücke**)
  - Container-Regen (14 Schaden, Warnung 0,9 s, 10×, Radius 22)
  - Ring (10 Schaden, Warnung 0,8 s, 16×, Tempo 120)
- **Phase 2** (unter 65 % Leben, „Relais aktiv: Schild hoch.“): Tempo 0, Pause 1 s
  - Relais-Schild (Warnung 0,8 s, 3× Relais, danach **3 s Lücke**)
  - Lasergitter (18 Schaden, Warnung 1,1 s, 3×)
  - Drehstrahl (18 Schaden, Warnung 0,9 s, 2 Strahl(en), Drehung 1,6 rad/s, danach **1,4 s Lücke**)
- **Phase 3** (unter 30 % Leben, „Volle Sendeleistung!“): Tempo 0, Pause 0,8 s
  - Drehstrahl (18 Schaden, Warnung 0,8 s, 2 Strahl(en), Drehung 2 rad/s, danach **1,2 s Lücke**)
  - Lasergitter (20 Schaden, Warnung 0,9 s, 4×)
  - Rufen (Warnung 0,7 s, 3× Scharfschützendrohne)
  - Nova (18 Schaden, Warnung 0,9 s, Radius 240, Tempo 170)

### Vorstandsmech (`b_exec`)

Halvorsens privater Kampfmech. Rammt sich gern an Wänden fest.

- 40000 Leben, Größe 20, Grundrüstung 35 %, Wunschabstand 110 px, Arena `corp`, Musik `boss`.
- Beute: 800 Credits, 70 Fragmente; Einsatz m3_08 „Feindliche Übernahme“ (HALVOR-Plaza).
- **Phase 1** (unter 100 % Leben): Tempo 40, Pause 1 s
  - Rammen (24 Schaden, Warnung 0,9 s, danach **2 s Lücke**)
  - gezielte Schüsse (9 Schaden, Warnung 0,7 s, 6×, Tempo 240)
  - Rufen (Warnung 0,8 s, 3× Wachbot)
- **Phase 2** (unter 60 % Leben, „„Das wird teuer für dich.““): Tempo 46, Pause 0,85 s
  - Minen (16 Schaden, Warnung 0,9 s, 7×, Radius 26)
  - Rammen (26 Schaden, Warnung 0,8 s, danach **1,8 s Lücke**)
  - Strahl (22 Schaden, Warnung 1 s, Radius 12)
  - Stampfer (26 Schaden, Warnung 0,9 s, Radius 56, danach **1,2 s Lücke**)
- **Phase 3** (unter 25 % Leben, „„Ich kaufe mir einen neuen.““): Tempo 56, Pause 0,7 s
  - Strahl (24 Schaden, Warnung 0,8 s, Radius 12)
  - Rammen (28 Schaden, Warnung 0,7 s, danach **1,6 s Lücke**)
  - Container-Regen (16 Schaden, Warnung 0,8 s, 14×, Radius 24)
  - Relais-Schild (Warnung 0,7 s, 2× Relais, danach **2,5 s Lücke**)

### Datenschlange (`b_wyrm`)

ECHOs Abwehr in der Hochbahn. Jagt wie ein Zug durch die Halle.

- 58000 Leben, Größe 16, Grundrüstung 30 %, Wunschabstand 140 px, Arena `rail`, Musik `boss`.
- Beute: 900 Credits, 80 Fragmente; Einsatz m4_03 „Die Schlange“ (Hochbahn-Knoten).
- **Phase 1** (unter 100 % Leben): Tempo 60, Pause 0,9 s
  - Rammen (24 Schaden, Warnung 0,8 s, danach **1,6 s Lücke**)
  - Autos (20 Schaden, Warnung 1 s, 3×, Tempo 420)
  - Spirale (10 Schaden, Warnung 0,6 s, 28×, Tempo 130)
- **Phase 2** (unter 60 % Leben, „Gleise unter Strom.“): Tempo 70, Pause 0,8 s
  - Rammen (26 Schaden, Warnung 0,7 s, danach **1,4 s Lücke**)
  - Rufen (Warnung 0,7 s, 6× Schwarmdrohne)
  - Autos (22 Schaden, Warnung 0,9 s, 4×, Tempo 460)
  - Nova (16 Schaden, Warnung 0,9 s, Radius 230, Tempo 170)
- **Phase 3** (unter 30 % Leben, „Letzte Fahrt.“): Tempo 80, Pause 0,6 s
  - Autos (22 Schaden, Warnung 0,8 s, 5×, Tempo 500)
  - Rammen (28 Schaden, Warnung 0,6 s, danach **1,3 s Lücke**)
  - Spirale (12 Schaden, Warnung 0,5 s, 40×, Tempo 140)
  - Lasergitter (20 Schaden, Warnung 0,9 s, 4×)

### ECHO-Kern (`b_core`)

Das Herz ECHOs, geschützt durch Relais und Kopien.

- 64000 Leben, Größe 24, Grundrüstung 45 %, Wunschabstand steht still, Arena `core`, Musik `boss`.
- Beute: 1000 Credits, 90 Fragmente; Einsatz m4_07 „Kern“ (ECHO-Kern).
- **Phase 1** (unter 100 % Leben): Tempo 0, Pause 1 s
  - Spirale (10 Schaden, Warnung 0,8 s, 32×, Tempo 120)
  - Relais-Schild (Warnung 0,8 s, 3× Relais, danach **3 s Lücke**)
  - Rufen (Warnung 0,7 s, 2× Kopierer)
- **Phase 2** (unter 65 % Leben, „S-SPEICHER SCHÜTZEN.“): Tempo 0, Pause 0,85 s
  - Lasergitter (20 Schaden, Warnung 1 s, 4×)
  - Drehstrahl (18 Schaden, Warnung 0,9 s, 2 Strahl(en), Drehung 1,8 rad/s, danach **1,4 s Lücke**)
  - Kopien (Warnung 0,9 s, 4× Haushaltsbot)
- **Phase 3** (unter 30 % Leben, „NICHT LÖSCHEN. NICHT LÖSCHEN.“): Tempo 0, Pause 0,7 s
  - Nova (18 Schaden, Warnung 0,8 s, Radius 260, Tempo 180)
  - Spirale (12 Schaden, Warnung 0,6 s, 44×, Tempo 140)
  - Relais-Schild (Warnung 0,7 s, 4× Relais, danach **2,5 s Lücke**)
  - Drehstrahl (20 Schaden, Warnung 0,8 s, 3 Strahl(en), Drehung 2,2 rad/s, danach **1,2 s Lücke**)

### ECHO (`b_avatar`)

ECHO in Bytes Gestalt. Die letzte Prüfung.

- 68000 Leben, Größe 8, Grundrüstung 25 %, Wunschabstand 60 px, Arena `core`, Musik `final`.
- Beute: 1500 Credits, 120 Fragmente; Einsatz m4_08 „Zwei Stimmen“ (ECHO-Kern).
- **Phase 1** (unter 100 % Leben): Tempo 85, Pause 0,8 s
  - Spiegel-Dash (16 Schaden, Warnung 0,55 s, 3×, danach **1,1 s Lücke**)
  - gezielte Schüsse (10 Schaden, Warnung 0,6 s, 5×, Tempo 260)
  - Teleport (18 Schaden, Warnung 0,45 s, Radius 32)
- **Phase 2** (unter 66 % Leben, „„Zeig mir, wie du kämpfst.““): Tempo 90, Pause 0,7 s
  - Kopien (Warnung 0,8 s, 3× Spiegelbild)
  - Strahl (20 Schaden, Warnung 0,8 s, Radius 10)
  - Spiegel-Dash (18 Schaden, Warnung 0,5 s, 4×, danach **1 s Lücke**)
  - Nova (16 Schaden, Warnung 0,8 s, Radius 220, Tempo 170)
- **Phase 3** (unter 33 % Leben, „„Ich verstehe jetzt.““): Tempo 100, Pause 0,55 s
  - Lasergitter (20 Schaden, Warnung 0,9 s, 5×)
  - Spiegel-Dash (20 Schaden, Warnung 0,45 s, 5×, danach **0,9 s Lücke**)
  - Spirale (12 Schaden, Warnung 0,5 s, 40×, Tempo 150)
  - Teleport (20 Schaden, Warnung 0,4 s, Radius 34)

## Schwierigkeitsgrade

| Stufe | Gegner-Leben | Gegner-Schaden | Byte-Schaden | Kopieren | Angriffstempo | Belohnung | Beschreibung |
|---|---|---|---|---|---|---|---|
| **Story** | ×0,6 | ×0,45 | ×1,25 | ×0,6 | ×0,7 | ×0,8 | Für die Geschichte: Gegner halten weniger aus und treffen schwächer. |
| **Normal** | ×1 | ×1 | ×1 | ×1 | ×1 | ×1 | Wie gedacht: fordernd, aber fair. |
| **Hart** | ×1,35 | ×1,4 | ×0,95 | ×1,3 | ×1,2 | ×1,3 | Stärkere Gegner, mehr Kopien, mehr Belohnung. |
| **Albtraum** | ×1,8 | ×2 | ×0,9 | ×1,6 | ×1,4 | ×1,7 | ECHO kennt dich. Jeder Fehler zählt, Belohnung ×1,7. |

## Bezirke

| Bezirk | ab Akt | Thema | Start-Infektion | Nachbarn | Befreiung | Händler |
|---|---|---|---|---|---|---|
| **Nachtmarkt** (`markt`) | 1 | market | 35 % | Containerhafen, Laternengassen, Glasviertel, Neonkanal | 300 Credits, 20 Fragmente | ja |
| **Containerhafen** (`hafen`) | 1 | harbor | 45 % | Nachtmarkt, Laternengassen | 300 Credits, 25 Fragmente, dauerhaft Dash-Weite +10 | – |
| **Laternengassen** (`gassen`) | 1 | slums | 30 % | Nachtmarkt, Containerhafen, Neonkanal | 250 Credits, 20 Fragmente | ja |
| **Glasviertel** (`glas`) | 1 | downtown | 40 % | Nachtmarkt, Dächermeer, Hochbahn-Knoten, HALVOR-Plaza | 400 Credits, 30 Fragmente | – |
| **Neonkanal** (`kanal`) | 2 | harbor | 25 % | Nachtmarkt, Laternengassen, Fabrikgürtel, Hochbahn-Knoten | 350 Credits, 30 Fragmente | – |
| **Hochbahn-Knoten** (`bahn`) | 2 | rail | 30 % | Glasviertel, Neonkanal, Fabrikgürtel, Kühlhallen | 450 Credits, 35 Fragmente, dauerhaft Tempo +8 | ja |
| **Fabrikgürtel** (`werk`) | 2 | industry | 35 % | Neonkanal, Hochbahn-Knoten | 450 Credits, 40 Fragmente | – |
| **Dächermeer** (`daecher`) | 2 | rooftop | 30 % | Glasviertel, HALVOR-Plaza, ECHO-Kern | 500 Credits, 40 Fragmente | – |
| **Kühlhallen** (`kuehl`) | 3 | server | 40 % | Hochbahn-Knoten, Antennenturm, HALVOR-Plaza | 550 Credits, 50 Fragmente, dauerhaft Hacken +30% | – |
| **HALVOR-Plaza** (`halvor`) | 3 | corp | 20 % | Glasviertel, Dächermeer, Kühlhallen, Antennenturm, ECHO-Kern | 700 Credits, 50 Fragmente | ja |
| **Antennenturm** (`antenne`) | 3 | rooftop | 50 % | Kühlhallen, HALVOR-Plaza, ECHO-Kern | 600 Credits, 60 Fragmente | – |
| **ECHO-Kern** (`kern`) | 4 | core | 80 % | Dächermeer, HALVOR-Plaza, Antennenturm | 1000 Credits, 100 Fragmente | – |

- **Nachtmarkt:** Garküchen, Hologramm-Stände und Händler, die alles reparieren. Das Herz der Unterstadt.
- **Containerhafen:** Kräne ohne Kranführer stapeln seit Jahren dieselben Container. ECHO hat hier zuerst gelernt.
- **Laternengassen:** Enge Wege, Kabelbündel und Wäscheleinen. Hier hält die Nachtschicht ihr Versteck.
- **Glasviertel:** Spiegeltürme der Banken. Jede Fassade ein Bildschirm, jeder Bildschirm ein Auge.
- **Neonkanal:** Leuchtende Algen und schwimmende Märkte. Durch die Rohre unter dem Wasser fließt die halbe Stadt-KI.
- **Hochbahn-Knoten:** Sieben Linien kreuzen sich über den Dächern. Wer die Weichen hat, hat den Verkehr.
- **Fabrikgürtel:** Automatische Werke, die nie stillstehen. ECHO baut hier seine Körper.
- **Dächermeer:** Antennen, Wassertanks und Gärten zwischen Leuchtreklamen. Der schnellste Weg durch die Stadt.
- **Kühlhallen:** Endlose Serverreihen im Eisnebel. Das Gedächtnis von Neon-Kowloon.
- **HALVOR-Plaza:** Der Konzernsitz von HALVOR-Systeme. Sauber, ruhig, voller Kameras.
- **Antennenturm:** Der höchste Punkt der Stadt. Von hier aus spricht ECHO zu allen Geräten.
- **ECHO-Kern:** Das Rechenzentrum unter der Stadtmitte. Dort, wo alles begann.

## Einsätze

31 Story-Einsätze in 4 Akten. Ein Akt öffnet, wenn alle Einsätze des vorigen erledigt sind; der erste Einsatz eines Akts braucht Kern-Schlüssel. Jede Herausforderung gibt beim ersten Erfüllen +50 Credits und +3 Fragmente je Akt. Sieg senkt die Infektion des Bezirks um den Säuberungswert (Wertung S: ×1,3).

### Akt 1: Erster Schnitt

| # | Einsatz | Bezirk | Art | Umfang | Zielzeit | Schlüssel | Belohnung | Säubert | Herausforderungen |
|---|---|---|---|---|---|---|---|---|---|
| m1_01 | **Erster Schnitt** | Nachtmarkt | Säuberung | 3 Wellen | 2:30 | – | 120 Credits, 5 Fragmente | 20 | Ohne Schaden · Kombo ab 20 · Unter 2:30 |
| m1_02 | **Stiller Stand** | Nachtmarkt | Infiltration (Kern stehlen) | 1 Kern | 2:40 | – | 150 Credits, 8 Fragmente, Gadget Holo-Köder | 20 | Unentdeckt · Kein Alarm · Unter 2:40 |
| m1_03 | **Kranbahn** | Containerhafen | Verfolgung | 75 s Zeit | 1:00 | – | 160 Credits, 8 Fragmente, Gadget Enterhaken | 20 | Ohne Schaden · 3× perfekt ausweichen · Unter 0:50 |
| m1_04 | **Wirbel in den Gassen** | Laternengassen | Säuberung | 4 Wellen | 3:20 | – | 180 Credits, 10 Fragmente, Katana Wirbelstrom | 20 | 10× Katana wechseln · Kombo ab 30 · Keine Kopie entsteht |
| m1_05 | **Ladefläche 9** | Containerhafen | Verteidigung | 90 s halten | 1:30 | – | 200 Credits, 12 Fragmente, Gadget Haftminen | 20 | Ohne Schaden · 4× Gadget nutzen · 3 Finisher |
| m1_06 | **Spiegellauf** | Glasviertel | Wettlauf | 5 Kontrollpunkte, 101 s | 1:15 | – | 200 Credits, 12 Fragmente | 20 | Unter 1:00 · Ohne Schaden · 2× perfekt ausweichen |
| m1_07 | **Der Kranführer** | Containerhafen | Wächter | Kranriese | 3:00 | – | 400 Credits, 30 Fragmente, 1 Schlüssel, Katana Donnerkeil | 40 | Ohne Schaden · Unter 2:30 · 5× perfekt ausweichen |

Kampf-Mischung (Gewichte): Schwarmdrohne 4, Haushaltsbot 4, Wachbot 2, Kopierer 1, Bomberdrohne 1, Schildträger 1.

Schleich-Mischung: Wachbot 5, Patrouillendrohne 2.

### Akt 2: Spiegelungen

| # | Einsatz | Bezirk | Art | Umfang | Zielzeit | Schlüssel | Belohnung | Säubert | Herausforderungen |
|---|---|---|---|---|---|---|---|---|---|
| m2_01 | **Leuchtende Strömung** | Neonkanal | Säuberung | 5 Wellen | 3:40 | 1 | 260 Credits, 15 Fragmente | 20 | Kombo ab 40 · Wertung S · Keine Kopie entsteht |
| m2_02 | **Weichenstellung** | Hochbahn-Knoten | Infiltration (Terminals kappen) | 3 Ziele | 3:20 | – | 280 Credits, 16 Fragmente, Gadget Hackdrohne | 20 | Unentdeckt · Niemand ausgeschaltet · Unter 3:20 |
| m2_03 | **Letzter Zug** | Hochbahn-Knoten | Verfolgung | 80 s Zeit | 1:05 | – | 280 Credits, 16 Fragmente | 20 | Ohne Schaden · Unter 0:55 · 6× Katana wechseln |
| m2_04 | **Fließband** | Fabrikgürtel | Verteidigung | 100 s halten | 1:40 | – | 300 Credits, 18 Fragmente, Gadget Sonarscanner | 20 | 5 Finisher · Ohne Schaden · 5× Gadget nutzen |
| m2_05 | **Vielköpfig** | Fabrikgürtel | Wächter | Hydra | 3:20 | – | 500 Credits, 40 Fragmente, 1 Schlüssel, Katana Plasmasichel | 40 | Ohne Schaden · Unter 2:50 · Kombo ab 50 |
| m2_06 | **Über den Dächern** | Dächermeer | Wettlauf | 6 Kontrollpunkte, 115 s | 1:25 | – | 320 Credits, 18 Fragmente, Gadget Rauchwand | 20 | Unter 1:10 · 4× perfekt ausweichen · Ohne Schaden |
| m2_07 | **Geiseln im Wind** | Dächermeer | Infiltration (Geiseln befreien) | 2 Ziele | 3:40 | – | 340 Credits, 20 Fragmente | 20 | Unentdeckt · Kein Alarm · Niemand ausgeschaltet |
| m2_08 | **Spiegelsaal** | Glasviertel | Wächter | Spiegel-Byte | 3:30 | – | 600 Credits, 50 Fragmente, 1 Schlüssel, Katana Sturmkrone | 40 | Ohne Schaden · 8× perfekt ausweichen · Unter 3:00 |

Kampf-Mischung (Gewichte): Schwarmdrohne 3, Haushaltsbot 2, Wachbot 3, Kopierer 1, Bomberdrohne 2, Schildträger 1, Scharfschützendrohne 1, Hacker-Hologramm 1, Spalter 1, Fahrerloses Taxi 1, Lastendrohne 1, Duellant 1.

Schleich-Mischung: Wachbot 4, Patrouillendrohne 3, Hacker-Hologramm 1.

### Akt 3: Rauschen im Kanal

| # | Einsatz | Bezirk | Art | Umfang | Zielzeit | Schlüssel | Belohnung | Säubert | Herausforderungen |
|---|---|---|---|---|---|---|---|---|---|
| m3_01 | **Eisnebel** | Kühlhallen | Infiltration (Schaltkästen sabotieren) | 3 Ziele | 3:50 | 2 | 380 Credits, 22 Fragmente | 20 | Unentdeckt · Unter 3:50 · Kein Alarm |
| m3_02 | **Gedächtnislücke** | Kühlhallen | Säuberung | 6 Wellen | 4:20 | – | 400 Credits, 24 Fragmente, Gadget Phasenschritt | 20 | Kombo ab 60 · Wertung S · Keine Kopie entsteht |
| m3_03 | **Vorstandsflucht** | HALVOR-Plaza | Verfolgung | 85 s Zeit | 1:10 | – | 400 Credits, 24 Fragmente | 20 | Unter 1:00 · Ohne Schaden · 3 Finisher |
| m3_04 | **Akte Halvorsen** | HALVOR-Plaza | Infiltration (Kern stehlen) | 1 Kern | 4:00 | – | 420 Credits, 26 Fragmente, Gadget Störsender | 20 | Unentdeckt · Niemand ausgeschaltet · Unter 3:40 |
| m3_05 | **Funkstille** | Antennenturm | Verteidigung | 110 s halten | 1:50 | – | 440 Credits, 28 Fragmente, Gadget Schildkuppel | 20 | Ohne Schaden · 6× Gadget nutzen · 6 Finisher |
| m3_06 | **Der Turm** | Antennenturm | Wächter | Turmwächter | 3:40 | – | 700 Credits, 60 Fragmente, 1 Schlüssel, Katana Chronoklinge | 40 | Ohne Schaden · Unter 3:10 · 8× perfekt ausweichen |
| m3_07 | **Rauschen im Kanal** | Dächermeer | Wettlauf | 7 Kontrollpunkte, 122 s | 1:30 | – | 460 Credits, 30 Fragmente, Gadget Datenspitze | 20 | Unter 1:20 · Ohne Schaden · 8× Katana wechseln |
| m3_08 | **Feindliche Übernahme** | HALVOR-Plaza | Wächter | Vorstandsmech | 4:00 | – | 800 Credits, 70 Fragmente, 1 Schlüssel | 40 | Ohne Schaden · Unter 3:30 · Kombo ab 80 |

Kampf-Mischung (Gewichte): Schwarmdrohne 3, Wachbot 2, Kopierer 2, Bomberdrohne 1, Schildträger 2, Scharfschützendrohne 1, Hacker-Hologramm 1, Sicherheitsmech 1, Glitch-Geist 1, Relais 1, Reparaturdrohne 1, Spiegelbild 1, Phantom 1.

Schleich-Mischung: Wachbot 3, Patrouillendrohne 3, Hacker-Hologramm 1, Phantom 1, Scharfschützendrohne 1.

### Akt 4: Zwei Stimmen

| # | Einsatz | Bezirk | Art | Umfang | Zielzeit | Schlüssel | Belohnung | Säubert | Herausforderungen |
|---|---|---|---|---|---|---|---|---|---|
| m4_01 | **Gleise ins Herz** | Hochbahn-Knoten | Säuberung | 7 Wellen | 4:40 | 3 | 500 Credits, 34 Fragmente | 20 | Kombo ab 80 · Wertung S · Keine Kopie entsteht |
| m4_02 | **Kalte Leitung** | Fabrikgürtel | Infiltration (Terminals kappen) | 3 Ziele | 4:00 | – | 520 Credits, 36 Fragmente, Gadget Nano-Injektor | 20 | Unentdeckt · Kein Alarm · Niemand ausgeschaltet |
| m4_03 | **Die Schlange** | Hochbahn-Knoten | Wächter | Datenschlange | 4:00 | – | 900 Credits, 80 Fragmente | 40 | Ohne Schaden · Unter 3:30 · 10× perfekt ausweichen |
| m4_04 | **Nullpunkt** | ECHO-Kern | Verteidigung | 120 s halten | 2:00 | – | 600 Credits, 40 Fragmente, Katana Nullpunkt | 20 | Ohne Schaden · 8 Finisher · 6× Gadget nutzen |
| m4_05 | **Fliehende Kopie** | ECHO-Kern | Verfolgung | 90 s Zeit | 1:15 | – | 600 Credits, 40 Fragmente | 20 | Unter 1:05 · Ohne Schaden · 10× Katana wechseln |
| m4_06 | **Zurückgelassen** | ECHO-Kern | Infiltration (Geiseln befreien) | 2 Ziele | 4:20 | – | 650 Credits, 44 Fragmente | 20 | Unentdeckt · Niemand ausgeschaltet · Unter 4:00 |
| m4_07 | **Kern** | ECHO-Kern | Wächter | ECHO-Kern | 4:20 | – | 1000 Credits, 90 Fragmente | 40 | Ohne Schaden · Unter 3:50 · Kombo ab 100 |
| m4_08 | **Zwei Stimmen** | ECHO-Kern | Wächter | ECHO | 5:00 | – | 1500 Credits, 120 Fragmente | 40 | Ohne Schaden · 12× perfekt ausweichen · Wertung S |

Kampf-Mischung (Gewichte): Schwarmdrohne 3, Wachbot 2, Kopierer 2, Bomberdrohne 2, Schildträger 2, Scharfschützendrohne 1, Sicherheitsmech 1, Glitch-Geist 1, Relais 1, Reparaturdrohne 1, Spiegelbild 1, Phantom 1, Schrottkoloss 1, Schallwerfer 1, Duellant 1.

Schleich-Mischung: Wachbot 3, Patrouillendrohne 3, Phantom 2, Hacker-Hologramm 1, Scharfschützendrohne 1, Duellant 1.

### Wellen

Säuberungen bauen ihre Wellen aus der Mischung: Größe `round(7 + 3,2 · Welle + 2,5 · Akt)` (Welle ab 0), Elite-Chance `min(30 %, 4 % · Welle + 5 % · (Akt − 1))`. Die nächste Welle kommt, wenn alle Gegner besiegt sind oder nach 34 s. Verteidigung, Verfolgung und Wettlauf schicken Wellen ohne Ende (Verfolgung alle 14 s, Wettlauf alle 12 s).

| Einsatz | Wellengrößen (Elite-Chance) |
|---|---|
| m1_01 Erster Schnitt | 10 (0 %), 13 (4 %), 16 (8 %) |
| m1_04 Wirbel in den Gassen | 10 (0 %), 13 (4 %), 16 (8 %), 19 (12 %) |
| m2_01 Leuchtende Strömung | 12 (5 %), 15 (9 %), 18 (13 %), 22 (17 %), 25 (21 %) |
| m3_02 Gedächtnislücke | 15 (10 %), 18 (14 %), 21 (18 %), 24 (22 %), 27 (26 %), 31 (30 %) |
| m4_01 Gleise ins Herz | 17 (15 %), 20 (19 %), 23 (23 %), 27 (27 %), 30 (30 %), 33 (30 %), 36 (30 %) |

### Einsatzarten

- **Säuberung:** Überstehe alle Wellen. Halte Kopierer auf, bevor sie sich vervielfältigen.
- **Infiltration:** Bleib ungesehen. Lichtkegel meiden, hacken, lautlos ausschalten. Taktik-Modus plant bis zu 3 Aktionen.
- **Verfolgung:** Ein Kurier trägt ECHO-Daten davon. Hol ihn ein, bevor er den Ausgang erreicht.
- **Wettlauf:** Erreiche alle Kontrollpunkte gegen die Zeit. Jeder Punkt bringt ein paar Sekunden.
- **Verteidigung:** Schütze den Datenkern, bis die Übertragung abgeschlossen ist.
- **Wächter:** Ein Wächter ECHOs. Lerne seine Phasen, nutze Lücken, schneide ihn ab.
- **Training:** Übungsraum ohne Gefahr: Ziele, die zurückschlagen, wenn du willst.
- **Endlos-Netz:** Wellen ohne Ende aus allen Gegnern, die du schon kennst. Jede Minute werden es mehr. Wie weit kommst du?
- Verfolgung: Der Kurier hat sein Grundleben × (1 + 0,6 · Akt²). Wettlauf: 3–8 Kontrollpunkte, Zeit = Zielzeit × 1,35.

### Wertung

Punkte bis 106: Zeit (bis 36, Zielzeit / Zeit, höchstens ×1,2), wenig Schaden (bis 25); Kampf: Stil (bis 30) und Kombo (bis 15); Schleichen: unentdeckt (30), ohne Alarm (bis 15), Takedowns (bis 10).

| Wertung | S | A | B | C | D |
|---|---|---|---|---|---|
| ab Punkten | 88 | 72 | 55 | 38 | 0 |

### Bezirks-Einsätze

Wiederholbar in jedem offenen Bezirk. Die Art wechselt mit jedem Abschluss; Stärke nach Akt (mindestens der Akt des Bezirks), Belohnung steigt mit der Infektion (`× (1 + Infektion/100)`). Jeder 4. gibt einen Kern-Schlüssel. Säubert 15.

| Nr. | Art | Schlüssel |
|---|---|---|
| 1 | Säuberung | – |
| 2 | Verteidigung | – |
| 3 | Infiltration (Terminals kappen) | – |
| 4 | Verfolgung | ja |
| 5 | Wettlauf | – |
| 6 | Säuberung | – |

| Akt | Credits bei 0 % / 50 % / 100 % | Fragmente bei 0 % / 50 % / 100 % | Säuberung: Wellen | Verteidigung | Wettlauf |
|---|---|---|---|---|---|
| 1 | 140 / 210 / 280 | 7 / 11 / 14 | 4 | 70 s | 5 Punkte, 1:06 |
| 2 | 200 / 300 / 400 | 10 / 15 / 20 | 5 | 80 s | 6 Punkte, 1:12 |
| 3 | 260 / 390 / 520 | 13 / 20 / 26 | 6 | 90 s | 7 Punkte, 1:18 |
| 4 | 320 / 480 / 640 | 16 / 24 / 32 | 7 | 100 s | 8 Punkte, 1:24 |

## Infektion und ECHO-Schübe

- Jeder Bezirk startet mit seiner Infektion (siehe [Bezirke](#bezirke)), offen ab dem genannten Akt. Bei 0 % ist er befreit: einmalige Belohnung, dazu der Dauerbonus (Containerhafen: Dash-Weite +10; Hochbahn-Knoten: Tempo +8; Kühlhallen: Hacken +30 %).
- Nach jedem 2. Einsatz (auch bei Niederlage) steigt die Infektion in 2 offenen Bezirken (ab Akt 3: 3) um 8–15 % (+3 je NG+). Nachbarn stark befallener Bezirke werden bevorzugt (Gewicht 1 + Summe Nachbar-Infektion / 50).
- Befreite Bezirke sind geschützt, solange kein Nachbar 80 % oder mehr hat; trifft sie ein Schub, sind sie nicht mehr befreit.
- Infektion im Einsatz: Kopieren × (1 + 0,8 · Infektion), Elite-Chance + 15 % · Infektion.
- Händler: nur solange ein Händler-Bezirk unter 70 % liegt; 4 Implantate im Angebot (Seltenheit bis zum aktuellen Akt), wechselt nach jedem Einsatz.

## Talente

Ein Punkt je Stufe. Stufe 1–4 eines Asts öffnen ab 0 / 2 / 5 / 9 Punkten im Ast. Zurücksetzen kostet 100 + 20 · Stufe Credits.

### Klinge – Nahkampf, Kritische Treffer, Luftkombos

| Talent | Stufe | Ränge | je Rang | Voraussetzung |
|---|---|---|---|---|
| **Geschärfte Schneide** | 1 | 5 | Schaden +5 % | – |
| **Schwachstellen** | 1 | 3 | Krit-Chance +3 % | – |
| **Wucht** | 2 | 3 | Schwerer Hieb +15 % | Geschärfte Schneide |
| **Aufwind** | 2 | 2 | Aufwärtshieb +15 % | Geschärfte Schneide |
| **Luftherrschaft** | 3 | 3 | Luftschaden +12 % | Aufwind |
| **Rhythmus** | 3 | 2 | Kombo hält +0,6 s länger | Wucht |
| **Gnadenstoß** | 3 | 2 | Finisher-Schwelle +4 % | Schwachstellen |
| **Durchschlag** | 4 | 3 | Krit-Schaden +20 % | Gnadenstoß |

### Spannung – Dash, Overclock, Elemente

| Talent | Stufe | Ränge | je Rang | Voraussetzung |
|---|---|---|---|---|
| **Schnellladung** | 1 | 3 | Dash-Abklingzeit −0,1 s | – |
| **Reflexe** | 1 | 2 | Perfekt-Fenster +0,03 s | – |
| **Übertaktung** | 2 | 3 | Overclock +0,5 s | Reflexe |
| **Dritte Ladung** | 2 | 1 | Dash-Ladungen +1 | Schnellladung |
| **Hochspannung** | 2 | 3 | Statusstärke +15 % | – |
| **Leitfähigkeit** | 3 | 3 | Elementschaden +12 % | Hochspannung |
| **Kondensator** | 3 | 3 | Ultimate-Aufladung +12 % | Übertaktung |
| **Echo des Blitzes** | 4 | 3 | Nachbild-Explosionen +1 | Dritte Ladung |

### Technik – Überleben, Gadgets, Schleichen

| Talent | Stufe | Ränge | je Rang | Voraussetzung |
|---|---|---|---|---|
| **Verstärkter Rahmen** | 1 | 5 | Leben +15 | – |
| **Schnellwerkzeug** | 1 | 3 | Gadget-Abklingzeit +12 % | – |
| **Gitterweste** | 2 | 3 | Panzerung +4 % | Verstärkter Rahmen |
| **Schlüsseldienst** | 2 | 2 | Hacken +25 % | – |
| **Schattenlauf** | 2 | 3 | Tarnung +8 % | Schlüsseldienst |
| **Kühlkörper** | 3 | 3 | Fähigkeiten-Abklingzeit +6 % | Schnellwerkzeug |
| **Selbstreparatur** | 3 | 2 | Regeneration +0,4/s | Gitterweste |
| **Vorausplanung** | 4 | 2 | Taktik-Aktionen +1 | Schattenlauf |

## Implantate

Beim Händler gegen Credits; jedes Implantat nur einmal.

| Implantat | Seltenheit | Werte | Preis |
|---|---|---|---|
| **Servo-Waden** | Gewöhnlich | Tempo +6 | 150 |
| **Brustplatte** | Gewöhnlich | Leben +12 | 150 |
| **Zielfokus-Linse** | Gewöhnlich | Krit-Chance +3 % | 160 |
| **Spulenarm** | Ungewöhnlich | Schaden +6 % | 280 |
| **Puffer-Kondensator** | Ungewöhnlich | Ultimate-Aufladung +10 % | 280 |
| **Düsensohlen** | Ungewöhnlich | Dash-Weite +10, Dash-Abklingzeit −0,08 s | 300 |
| **Geisterhaut** | Ungewöhnlich | Tarnung +10 %, Hacken +20 % | 300 |
| **Zweitbatterie** | Selten | Gadget-Abklingzeit +15 %, Fähigkeiten-Abklingzeit +4 % | 480 |
| **Feldnetz** | Selten | Panzerung +6 %, Schild +10 | 500 |
| **Energiesauger** | Selten | Lebensraub +2 % | 520 |
| **Reflexverstärker** | Selten | Perfekt-Fenster +0,04 s, Overclock +0,4 s | 520 |
| **Lichtbogen-Herz** | Episch | Elementschaden +15 %, Statusstärke +15 % | 800 |
| **Henkerschaltkreis** | Episch | Finisher-Schwelle +5 %, Krit-Schaden +25 % | 820 |
| **Himmelshaken** | Episch | Luftschaden +20 %, Aufwärtshieb +20 % | 820 |
| **Fusionsherz** | Legendär | Leben +30, Regeneration +0,5/s | 1200 |
| **Übergeist** | Legendär | Ultimate-Aufladung +20 %, Schaden +8 %, Taktik-Aktionen +1 | 1400 |

## Werkstatt

| Upgrade | je Stufe | Stufen | Preise | Summe |
|---|---|---|---|---|
| **Rahmen verstärken** | Leben +10 | 5 | 200 / 350 / 550 / 800 / 1100 | 3000 |
| **Klingen schleifen** | Schaden +4 % | 5 | 250 / 400 / 600 / 900 / 1300 | 3450 |
| **Düsen tunen** | Dash-Weite +8 | 3 | 300 / 600 / 1000 | 1900 |
| **Schildgenerator** | Schild +10 | 3 | 400 / 800 / 1300 | 2500 |
| **Hochspannungsakku** | Ultimate-Aufladung +6 % | 3 | 350 / 700 / 1100 | 2150 |
| **Lernalgorithmus** | Erfahrung +5 % | 3 | 300 / 650 / 1000 | 1950 |
| **Schrottwert-Scanner** | Credits +6 % | 3 | 300 / 650 / 1000 | 1950 |

## Währungen und Belohnungen

| Währung | Wofür | Woher |
|---|---|---|
| Credits | Werkstatt, Implantate, Talente zurücksetzen | Gegner, Einsätze, Herausforderungen, Befreiung, Erfolge |
| Datenfragmente | Katana-Evolution, Gadget-Stufen, Kern-Schlüssel | Gegner (selten), Einsätze, Herausforderungen, Befreiung |
| Kern-Schlüssel | Erster Einsatz eines neuen Akts | Wächter, jeder 4. Bezirks-Einsatz, Nachtschicht (60 Fragmente) |

- Beute: Jeder besiegte Gegner lässt 40 % seiner Credits als Münzen fallen (Elite ×3), dazu Fragmente und Heilung (siehe [Kampfregeln](#kampfregeln)). Ab 0,3 s nach dem Fallen zieht ein Magnet im Umkreis von 120 px die Beute an; sie fliegt mit mindestens 240 px/s (Byte läuft 112) und bleibt dran, bis Byte sie hat (Abstand 16 px). Liegengelassene Beute blinkt und verfällt nach 30 s. Bei Sieg fliegt alles, was noch liegt, zu Byte.
- Sieg: Erfahrung `(2 · Kills + 5 · Finisher + 6 · Takedowns + Zeit/6 + 60 + 40 · Akt) × Erfahrung × Belohnung`, Credits `(Einsatz-Credits × Credits-Bonus + Beute-Credits) × Belohnung` (Beute-Credits enthalten den Credits-Bonus schon), Fragmente `(Einsatz-Fragmente + Beute-Fragmente) × Belohnung`.
- Belohnung = Schwierigkeit × (1 + 0,25 · NG+).
- Niederlage: 50 % der Erfahrung ohne Bonus; eingesammelte Beute (Credits, Fragmente) bleibt.
- Akten (Lore): 20, freigeschaltet durch Story-Einsätze.

## Neues Spiel+ und Endlos-Netz

- **Neues Spiel+:** Ausrüstung, Stufe, Talente, Erfolge bleiben; Einsätze, Stadt, Infektion und Schlüssel beginnen neu. Je NG+-Stufe: Gegner-Leben +50 %, Gegner-Schaden +30 %, Kopieren +25 %, ECHO-Schübe +3 %, Belohnung +25 %.
- **Endlos-Netz:** 10 Wellen aus der Mischung des erreichten Akts (Wellenstärke wie Akt + 1), die sich wiederholen; jede Minute 15 % mehr Gegner. Zielzeit 10:00, keine Einsatz-Belohnung außer der Beute; Bestenliste nach Welle.

## Erfolge

| Erfolg | Bedingung | Credits | Geheim |
|---|---|---|---|
| **Erster Funke** | 1 Gegner ausschalten | 20 | – |
| **Hundert Schnitte** | 100 Gegner ausschalten | 60 | – |
| **Tausend Funken** | 1000 Gegner ausschalten | 200 | – |
| **Gewitterfront** | 10000 Gegner ausschalten | 600 | – |
| **Schlusspunkt** | 10 Finisher | 60 | – |
| **Hinrichter** | 100 Finisher | 250 | – |
| **Leise Hand** | 10 lautlose Takedowns | 80 | – |
| **Niemand hat etwas gehört** | 50 lautlose Takedowns | 250 | – |
| **Knapp vorbei** | 10× perfekt ausweichen | 60 | – |
| **Unberührbar** | 100× perfekt ausweichen | 200 | – |
| **Zwischen den Bildern** | 500× perfekt ausweichen | 500 | – |
| **Im Fluss** | Kombo von 50 | 80 | – |
| **Sturmlauf** | Kombo von 150 | 250 | – |
| **Endlose Kette** | Kombo von 300 | 600 | – |
| **Kopierschutz** | 25 Kopiervorgänge stoppen | 80 | – |
| **Original bleibt Original** | 250 Kopiervorgänge stoppen | 300 | – |
| **Dienstbeginn** | 1 Einsätze abschließen | 30 | – |
| **Nachtschicht** | 10 Einsätze abschließen | 150 | – |
| **Stadtlegende** | 40 Einsätze abschließen | 500 | – |
| **Wächter gefallen** | 1 Wächter besiegen | 100 | – |
| **Halbzeit** | 4 Wächter besiegen | 250 | – |
| **Alle Wächter** | 8 Wächter besiegen | 600 | – |
| **Licht an** | 1 Bezirke befreien | 100 | – |
| **Halbe Stadt** | 6 Bezirke befreien | 300 | – |
| **Neon-Kowloon ist frei** | 12 Bezirke befreien | 800 | – |
| **Schlüsselkind** | 10 Hacks | 60 | – |
| **Hintertür** | 50 Hacks | 200 | – |
| **Abheben** | 50 Gegner hochschleudern | 80 | – |
| **Luftraum** | 200 Treffer in der Luft | 150 | – |
| **Werkzeugkiste** | 50× Gadget nutzen | 80 | – |
| **Bastler** | 250× Gadget nutzen | 250 | – |
| **Zwei Klingen** | 50× Katana wechseln | 100 | – |
| **Entladung** | 10 Ultimates | 100 | – |
| **Blitzableiter** | 50 Ultimates | 250 | – |
| **Phantom** | 1 Infiltrationen unentdeckt | 60 | – |
| **Gerücht** | 8 Infiltrationen unentdeckt | 300 | – |
| **Mit Stil** | 1× Wertung S | 60 | – |
| **Stilikone** | 10× Wertung S | 300 | – |
| **Makellos** | 31× Wertung S | 800 | – |
| **Tief im Netz** | Welle 10 im Endlos-Netz | 150 | – |
| **Bodenlos** | Welle 25 im Endlos-Netz | 500 | – |
| **Sammler** | Alle 7 Katanas sammeln | 400 | – |
| **Aufgeladen** | 1 Katana voll entwickeln | 100 | – |
| **Vollendet** | 7 Katana voll entwickeln | 800 | – |
| **Erfahren** | Stufe 10 erreichen | 100 | – |
| **Veteran** | Stufe 30 erreichen | 500 | – |
| **Stille** | ECHO für immer abschalten. | 300 | ja |
| **Zwei Stimmen** | ECHO eine Stimme in der Stadt lassen. | 300 | ja |
| **Der Käfig** | ECHO an HALVOR ausliefern. | 300 | ja |
| **Noch einmal** | Neues Spiel+ beginnen. | 400 | ja |
| **Albtraumfänger** | Die Geschichte auf Albtraum beenden. | 1000 | ja |
| **Stammgast** | Eine Stunde in Neon-Kowloon | 100 | – |
