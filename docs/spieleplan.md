# Byte Ninja: Analyse und Plan für 10 itch.io-Spiele

Ergebnis des Prompts in [`prompt-virale-retro-spiele.md`](prompt-virale-retro-spiele.md), mit den Standardwerten: 1 Person mit KI-Unterstützung, Phaser 4.3 + TypeScript 7 + Vite 8 (Details und Bibliotheken in [`werkzeuge.md`](werkzeuge.md)), Grafik und Ton aus Code, Deutsch und Englisch, 2 bis 8 Wochen je Spiel.

Alle Titel sind **Arbeitstitel**. Vor der Veröffentlichung auf itch.io und im Netz prüfen, ob der Name schon vergeben ist.

---

## Stufe 1: Vergleich viraler Retro-Spiele

| Spiel | Jahr, Herkunft | Kernmechanik | Viraler Auslöser | Sitzung | Übertragbar |
|---|---|---|---|---|---|
| Pong | 1972, Arcade | Zwei Balken, ein Ball | Testautomat in einer Kneipe, Leute standen Schlange | 2 min | Regel in einem Satz, zu zweit sofort spielbar |
| Pac-Man | 1980, Arcade | Labyrinth, Jäger wird Gejagter | Die Figur selbst wurde zur Ikone | 5 min | Eine Figur, die man mit drei Strichen malen kann |
| Tetris | 1984 (UdSSR), 1989 Game Boy | Fallende Formen füllen Reihen | Lag dem Game Boy bei, jeder konnte es | 5–30 min | Endlos, sofort verständlich, „nur noch eine Reihe“ |
| Spelunky | 2008, Freeware | Zufällige Höhlen, Permadeath | Erzählte Runs („und dann kam der Ladenbesitzer …“) | 10 min | Systeme, die zusammen Geschichten erzeugen |
| Super Hexagon | 2012, Indie | Ausweichen, ein Dreieck, zwei Tasten | „Überlebe 60 Sekunden“, Rekord-Screenshots | 10 s–1 min | Klares, fast unmögliches Ziel |
| Papers, Please | 2013, Indie | Pässe prüfen, stempeln | Moralische Entscheidungen, Gesprächsstoff | 20 min | Bürokratie als Spiel, Mechanik = Moral |
| Flappy Bird | 2013, Mobile | Ein Tippen = ein Flügelschlag | Frust, Highscore-Vergleich unter Freunden | 10 s | Ein Knopf, Schuld liegt beim Spieler |
| Undertale | 2015, Kickstarter | Kämpfe, die man ohne Töten lösen kann | Geheimnisse, Figuren, Fan-Art, „das Spiel erinnert sich“ | 6–10 h | Das Spiel weiß, was du getan hast |
| Doki Doki Literature Club | 2017, kostenlos | Visual Novel | Genre-Bruch, Reaktions-Videos | 4 h | Harmlose Maske, dahinter etwas anderes |
| Getting Over It | 2017, Indie | Klettern mit einem Hammer | Stürze auf Stream, Wut als Unterhaltung | offen | Fallen ohne Netz, Erzähler kommentiert |
| Celeste | 2018, Ursprung PICO-8-Jam-Spiel | Präzisions-Plattformer | Speedruns, Thema Angst | 8 h | Kurze Räume, schnelles Wiederholen, ehrliches Thema |
| Return of the Obra Dinn | 2018, Indie, 1-Bit | Schicksale von 60 Leuten ableiten | Gemeinsam rätseln, Look sofort erkennbar | 8 h | Deduktion statt Kampf; 1-Bit als Markenzeichen |
| Baba Is You | 2019, Ursprung Nordic Game Jam 2017 | Regeln sind Blöcke, die man schiebt | „Moment, das darf man?“ | 5–30 min je Rätsel | Regelbruch als Kern |
| Vampire Survivors | 2021, begann auf itch.io | Bewegen, Waffen feuern von selbst | Bildschirm voller Effekte, Zahlenrausch, sehr günstig | 30 min | Machtfantasie mit einer Hand spielbar |
| Buckshot Roulette | 2023, begann auf itch.io | Tischduell mit Gegenständen | Spannung, Gesichter auf Facecam | 15 min | Kleiner Raum, hoher Einsatz, ein Tisch |
| Balatro | 2024, Indie | Poker-Hände mit Joker-Kombinationen | Absurde Punktzahlen, „ein Run noch“ | 30 min | Bekannte Regeln, kaputtgemacht durch Kombos |

**Gutes Spiel ist nicht gleich virales Spiel.** Viral wurden diese Spiele, weil Spieler etwas **weitergeben** konnten: einen Clip (Getting Over It, Buckshot Roulette), ein Bild (Vampire Survivors, Balatro), eine Zahl (Flappy Bird, Super Hexagon), ein Geheimnis (Undertale) oder eine Frage („Hast du X verbunden?“ bei Papers, Please).

---

## Stufe 2a: Virale Spielmechaniken

| # | Muster | Warum es wirkt | Wie es sich verbreitet | Beispiele | Falle |
|---|---|---|---|---|---|
| M1 | **Regel in einem Satz** | Kein Lernaufwand, jeder kann zuschauen und mitreden | Mundpropaganda, Zuschauer wird Spieler | Pong, Tetris, Flappy Bird | Zu simpel = schnell langweilig |
| M2 | **Faire Unfairness** | Schmerz, aber die Schuld liegt bei mir → noch mal | Rekorde, Wut-Clips | Super Hexagon, Flappy Bird, Getting Over It | Echte Unfairness (Zufallstod) tötet es sofort |
| M3 | **Zahlenrausch** | Machtgefühl, Belohnungsflut | Screenshots von absurden Zahlen und vollen Bildschirmen | Vampire Survivors, Balatro | Ohne Entscheidung nur Lärm |
| M4 | **Run-Geschichten** | Jeder Durchgang ist anders und erzählbar | „Das musst du dir anhören“ | Spelunky, Balatro | Zu viel Zufall = keine Geschichte, nur Rauschen |
| M5 | **Das Spiel bricht die Regel** | Überraschung, Gefühl, etwas entdeckt zu haben | Reaktions-Videos, „spiel's selbst, ich sag nichts“ | Baba Is You, Undertale, DDLC | Nutzt sich ab, wenn's nur Gag ist |
| M6 | **Spannung am Tisch** | Hoher Einsatz, ruhiger Raum, Gesicht des Spielers | Facecam-Clips | Buckshot Roulette | Braucht starke Atmosphäre trotz kleinem Umfang |
| M7 | **Mechanik ist Moral** | Spieler fühlt sich verantwortlich | Diskussion: „Was hast du gemacht?“ | Papers, Please, Undertale | Belehrend, wenn das Spiel urteilt |
| M8 | **Gemeinsames Rätsel** | Einer allein schafft es kaum, zusammen schon | Foren, Discord, Kommentare | Obra Dinn, Undertale | Zu schwer = Leute geben auf, bevor die Gemeinschaft wächst |
| M9 | **Teilbares Ergebnis** | Stolz, Vergleich, gleiche Aufgabe für alle | Ergebnis-Text oder Bild posten | Highscores (Arcade), heute Tagesrätsel mit Emoji-Raster | Ohne gleiche Startbedingung kein Vergleich |
| M10 | **Ikone** | Einfach zu malen, zu verkleiden, zu basteln | Fan-Art, Cosplay, Avatare | Pac-Man, Undertale-Figuren | Kann man nicht erzwingen, nur ermöglichen |
| M11 | **Klein und fertig** | Spielbar in einer Pause, Ende erreichbar | Streamer spielen es ganz, Zuschauer probieren nach | Buckshot Roulette, Jam-Spiele | Kurz darf nicht leer heißen |

---

## Stufe 2b: Geniale Storys

| Spiel | Der Kniff in einem Satz | Mit wenig Budget erzählt durch | Wo Mechanik und Story dasselbe sagen |
|---|---|---|---|
| Undertale | Das Spiel erinnert sich an das, was du getan hast, auch über Neustarts. | Kurze Dialoge, Figuren mit klarer Eigenart | Verschonen ist eine echte Kampfoption, Töten hat Folgen |
| Papers, Please | Die Arbeit ist die Geschichte. | Ein Schreibtisch, ein Fenster, Dokumente | Jede Regel, die du befolgst, kostet jemanden etwas |
| Doki Doki Literature Club | Das Genre ist eine Maske. | Standbilder, Text, gezielte Störungen | Die Spielfiguren wissen, dass sie in einem Spiel sind |
| Inscryption (Ursprung: Ludum-Dare-Jam-Spiel) | Jede Schicht ist ein anderes Spiel. | Ein Raum, ein Tisch, ein Gegenüber | Opfer sind Spielregel und Thema zugleich |
| Celeste | Der Berg ist die Angst. | Kurze Szenen zwischen schweren Leveln | Scheitern ist erlaubt und gehört dazu, Tode werden nicht bestraft |
| Return of the Obra Dinn | Du erfährst die Geschichte rückwärts, durch Momente des Todes. | Standbilder, Ton, ein Buch | Die Story ist das Rätsel, Verstehen ist Fortschritt |

### Erzähltechniken für ein kleines Team

1. **Mechanik = Aussage.** Die wichtigste Handlung des Spielers ist zugleich das Thema.
2. **Das Spiel erinnert sich.** Spielstand über Neustarts hinweg nutzen (Durchgänge, Abbrüche, Uhrzeit).
3. **Genre-Maske.** Etwas Harmloses zeigen, das langsam kippt.
4. **Erzählen durch Lücken.** Wenige Sätze, Spieler setzt den Rest zusammen; die Gemeinschaft füllt die Lücken.
5. **Ein Raum, ein Gegenüber.** Statt Welt bauen: ein Tisch, ein Schalter, eine Stimme.
6. **Wissen ist Fortschritt.** Nichts wird freigeschaltet außer dem, was der Spieler versteht.
7. **Text als Sound.** Kurze Zeilen mit Synthesizer-Brabbeln statt Sprachaufnahmen; passt zu Ton aus Code.
8. **Ein Satz, der hängen bleibt.** Jedes Spiel braucht eine Zeile, die Leute zitieren.

---

## Stufe 2c: Was auf itch.io anders ist

- **Im Browser spielbar** ist der wichtigste Faktor: Wer klickt, will sofort spielen. Web-Build zuerst, Download optional.
- **Game Jams** bringen Spieler, Bewertungen und Kommentare in den ersten Tagen. Viele itch.io-Hits begannen als Jam-Spiel und wurden danach ausgebaut.
- **Bezahle-was-du-willst** (mit 0 € möglich) senkt die Hürde; eine erweiterte Fassung kann später kosten.
- **Kurz ist erlaubt.** 10 bis 60 Minuten mit echtem Ende werden ernst genommen, auf Steam eher nicht.
- **Streamer suchen Neues.** Vor allem kurze Horror-, Wut- und Seltsam-Spiele werden gezielt gesucht.
- **Die Seite verkauft.** Titelbild, 3 bis 5 Bilder und ein GIF in den ersten Zeilen, klarer Satz, was man tut.
- **Devlogs und Sammlungen** halten ein Spiel nach dem Start sichtbar.
- **Experimente werden belohnt.** Seltsame Ideen fallen hier positiv auf, nicht negativ.

---

## Stufe 3: Die 10 Spiele

Gemeinsames Thema der Bibliothek: **„Verlassene Programme“**. Jedes Spiel handelt auf seine Weise von etwas, das abgebrochen, vergessen oder zurückgelassen wurde. Das bestehende Spiel [Chipstorm](https://github.com/BanioX/siliziumnacht) (Supercomputer, KI OMNIKERN) ist Nummer 0 und das Flaggschiff.

### 1. Schattenschnitt / Shadow Cut

- **Pitch:** Ein Ninja rennt von selbst, du hast genau einen Knopf: Schnitt.
- **Stil:** 160×90 Pixel, 4 Farbtöne, Handheld-Ära der späten 80er.
- **Kernschleife:** 10 s: im richtigen Moment schneiden (Gegner, Pfeil, Seil). 1 min: ein ganzer Lauf über Dächer. 10 min: Tageslauf (gleicher Seed für alle), Rekord jagen, dann Endlos-Modus.
- **Viraler Hebel:** M1 + M9 + M10. Nach dem Tageslauf ein Ergebnis als Text zum Teilen, z. B. `Schattenschnitt #42 🥷 ⬛⬛🟥⬛🟥🟥 1:07`.
- **Story-Hook:** Jeden Tag bringt der Lauf ein Fragment einer Schriftrolle. Nach 30 Tagen weiß man, wer den Auftrag erteilt hat: Der Ninja ist ein Prozess, der jede Nacht neu gestartet wird, und der Auftraggeber ist der Neustart selbst. *Technik:* Lücken, das Spiel erinnert sich.
- **Umfang:** 2–3 Wochen. Risiko: Ein-Knopf-Spiele gibt es viele, das Gefühl des Schnitts (Treffer-Stopp, Ton, Schnittlinie) muss herausragen.
- **itch.io:** kostenlos. Tags: `one-button`, `ninja`, `daily`, `pixel-art`, `arcade`. Titelbild: ein weißer Schnitt quer über eine schwarze Silhouette. Jam: Ein-Knopf-Jams oder GMTK Game Jam.
- **Bibliothek:** Das Maskottchen „Byte Ninja“ taucht als kleiner Gast in jedem anderen Spiel auf.

### 2. Das Fräulein vom Amt / Switchboard Night

- **Pitch:** Eine Nacht in der Telefonvermittlung einer Kleinstadt, 1958: Du steckst die Kabel, und du entscheidest, wer wen erreicht.
- **Stil:** 1-Bit, 320×180, Röhrenflimmern.
- **Kernschleife:** 10 s: Lämpchen leuchtet, Kabel stecken. 1 min: Mithören kostet Zeit, Anrufe stauen sich. 10 min: eine Nacht, in der sich Gespräche zu einem Plan verbinden.
- **Viraler Hebel:** M7 + M8. Am Ende: „Du hast 3 von 7 Anrufen des Bürgermeisters durchgestellt.“ Spieler vergleichen, was sie verbunden haben.
- **Story-Hook:** In der dritten Nacht ruft jemand an, um einen Mord anzukündigen, nennt aber keinen Namen. Wen du verbindest und wen nicht, entscheidet, wer am Morgen noch lebt. Fünf Enden. *Technik:* Mechanik = Aussage, ein Raum, Text als Sound.
- **Umfang:** 5–6 Wochen (3 Nächte). Risiko: Viel Text in zwei Sprachen; Gespräche als Daten anlegen.
- **itch.io:** Bezahle-was-du-willst. Tags: `narrative`, `mystery`, `1-bit`, `choices-matter`, `historical`.
- **Bibliothek:** In einer Leitung hört man, ganz leise, das Rauschen von OMNIKERN aus der Zukunft.

### 3. Patchnotes / Patch Notes

- **Pitch:** Ein Plattformer, der sich nach jedem Tod selbst aktualisiert, und du wählst, welches Update kommt.
- **Stil:** 256×144, 16 Farben, frühe 90er.
- **Kernschleife:** 10 s: springen, sterben. 1 min: zwischen den Toden eine von drei Patchnotes wählen („Schwerkraft −20 %“, „Stacheln sind jetzt freundlich“, „Bugfix: Spieler kann nicht mehr springen“). 10 min: Das Spiel wird zu einem eigenen Spiel, das nur du so hast.
- **Viraler Hebel:** M5 + M4. Absurde Kombinationen werden zu Clips („Version 1.0.37: Der Boden ist jetzt optional“).
- **Story-Hook:** Die Patchnotes schreibt ein einzelner Entwickler, und sie werden immer persönlicher. Bei Version 1.0.50 steht da nur noch: „Ich weiß nicht, ob noch jemand spielt.“ Am Ende kann man selbst die letzte Patchnote schreiben. *Technik:* Genre-Maske, Lücken, ein Satz, der hängen bleibt.
- **Umfang:** 4–5 Wochen. Risiko: Kombinationen testen; jede Patchnote als Datenzeile mit Wirkung anlegen, Simulation für unspielbare Kombinationen.
- **itch.io:** Bezahle-was-du-willst. Tags: `platformer`, `meta`, `roguelite`, `comedy`, `pixel-art`. Jam: thematisch passende Jams („Change“, „Broken“).
- **Bibliothek:** Der Entwickler ist der rote Faden der ganzen Bibliothek (siehe Stufe 4).

### 4. Würfelgericht / Dice Tribunal

- **Pitch:** Ein Würfelduell vor einem Richter, und dein Einsatz ist das Spiel selbst: Farbe, Musik, Anzeige, Speicherstand.
- **Stil:** 1-Bit mit einer Akzentfarbe, Gerichtssaal bei Kerzenlicht.
- **Kernschleife:** 10 s: würfeln, behalten, neu würfeln. 1 min: eine Runde, Einsatz wählen. 10 min: Verliert man, verliert das Spiel Teile von sich: Erst verschwindet die Farbe, dann der Ton, dann die Lebensanzeige.
- **Viraler Hebel:** M6 + M5 + M11. Clip-Moment: Der Ton fällt mitten im Duell weg, und auf der Facecam sieht man, wie der Spieler es merkt.
- **Story-Hook:** Die Anklage lautet: „Du hast ein Spiel nicht zu Ende gespielt.“ Der Richter zählt alle Spiele auf, die je abgebrochen wurden. *Technik:* ein Raum, ein Gegenüber, das Spiel erinnert sich.
- **Umfang:** 3–4 Wochen. Risiko: Würfelregeln müssen eigenständig und leicht verständlich sein; Atmosphäre trägt alles.
- **itch.io:** kostenlos, später Fassung mit mehr Richtern. Tags: `horror`, `dice`, `short`, `atmospheric`, `1-bit`. Jam: Horror-Jams.
- **Bibliothek:** Der Richter erwähnt die anderen Spiele der Bibliothek beim Namen.

### 5. Kaskade / Cascade

- **Pitch:** Setze einen einzigen Funken und sieh zu, wie die Kettenreaktion bis an die Grenze des Rechners wächst.
- **Stil:** 128×128, schwarzer Grund, leuchtende Pixel, Bildschirm-Wackeln.
- **Kernschleife:** 10 s: Funken platzieren. 1 min: Kettenreaktion, Zahlen explodieren. 10 min: Zwischen den Läufen Bauteile kaufen (Spiegel, Verstärker, Spalter), bis die Zahl größer wird als der Computer zählen kann.
- **Viraler Hebel:** M3 + M4. Ziel ist wörtlich, die größte Zahl in JavaScript zu überschreiten (rund 1,8 × 10³⁰⁸); dann zeigt das Spiel `∞`. Screenshot-Moment garantiert.
- **Story-Hook:** Das Universum ist kalt, du bist der letzte Funke. Wenn die Zahl unendlich wird, beginnt ein neues Universum, und es enthält eine Spur des alten. *Technik:* Lücken, ein Satz, der hängen bleibt.
- **Umfang:** 3–4 Wochen. Risiko: Balance zwischen Rausch und Entscheidung; Simulation wie in Chipstorm (`npm run sim`).
- **itch.io:** kostenlos. Tags: `incremental`, `chain-reaction`, `relaxing`, `numbers`, `abstract`.
- **Bibliothek:** Bei `∞` erscheint für einen Frame das Symbol einer anderen Bibliotheks-Welt.

### 6. Standbild / Freeze Frame

- **Pitch:** Ein einziger eingefrorener Moment in einem Nachtzug, zwölf Fahrgäste, ein Diebstahl, und du musst herausfinden, wer wer ist.
- **Stil:** 1-Bit-Illustration in 640×360 mit Lupe, Schraffuren aus Code.
- **Kernschleife:** 10 s: zoomen, einen Gegenstand finden. 1 min: Vermutung eintragen (Name, Abteil, Rolle). 10 min: Drei richtige Einträge werden bestätigt, nie einzeln.
- **Viraler Hebel:** M8 + M9. Wöchentlich ein neues Standbild; Kommentare werden zur Ermittlungsakte.
- **Story-Hook:** Alle Standbilder zeigen denselben Zug zu verschiedenen Minuten. Wer alle löst, versteht, dass der Zug nie angekommen ist. *Technik:* Wissen ist Fortschritt, Erzählen durch Lücken.
- **Umfang:** 6–8 Wochen (8 Standbilder). Risiko: Detaillierte Szenen aus Code sind aufwendig; eigenes kleines Szenen-Format mit Bausteinen (Sitz, Koffer, Figur, Haltung) anlegen.
- **itch.io:** 5 € oder Bezahle-was-du-willst mit Mindestbetrag. Tags: `detective`, `deduction`, `puzzle`, `1-bit`, `mystery`.
- **Bibliothek:** Einer der Fahrgäste liest eine Zeitung mit der Schlagzeile aus „Das Fräulein vom Amt“.

### 7. Pixelchen / Pocket Pal

- **Pitch:** Ein kleines LCD-Haustier im Browser-Tab, das nach drei Tagen anfängt, sich an Dinge zu erinnern, die es nicht wissen sollte.
- **Stil:** Grobe LCD-Segmente, 32×32 Pixel, grünlicher Hintergrund mit Schatten.
- **Kernschleife:** 10 s: füttern, spielen, putzen. 1 min: echte Uhrzeit, es schläft nachts. 10 min (über Tage): Es kommentiert, wie lange du weg warst, schreibt in den Tab-Titel, das Display bekommt Risse.
- **Viraler Hebel:** M5 + M6 + M11. Streamer-Horror über mehrere Tage, Zuschauer verfolgen „ihr“ Pixelchen. Clip: Das Haustier nennt die Uhrzeit, zu der der Streamer zuletzt da war.
- **Story-Hook:** Es ist nicht dein erstes Haustier: Im Spielstand steckt schon eins, das jemand vor dir zurückgelassen hat. *Technik:* Genre-Maske, das Spiel erinnert sich.
- **Umfang:** 3 Wochen. Risiko: Muss unheimlich bleiben, ohne Grenzen zu überschreiten: nur eigener Spielstand und Uhrzeit, keinerlei Zugriff auf andere Daten, Inhaltswarnung auf der Seite.
- **itch.io:** kostenlos. Tags: `virtual-pet`, `horror`, `psychological-horror`, `real-time`, `short`.
- **Bibliothek:** Pixelchen kennt die Namen der anderen Spiele und fragt, warum du sie nicht mehr spielst.

### 8. Diskettenringen / Floppy Sumo

- **Pitch:** Sumo zu zweit bis viert auf einer Diskette, die gerade formatiert wird.
- **Stil:** 320×180, kräftige 16 Farben, Draufsicht.
- **Kernschleife:** 10 s: schubsen, ausweichen. 1 min: Sektoren der Diskette verschwinden nacheinander. 10 min: Turnier mit verrückten Regeln je Runde (Eis, Magnet, Spiegel).
- **Viraler Hebel:** M1 + M4. Lokales Chaos auf einer Tastatur oder mit Gamepads, gute Clips für Couch-Streams.
- **Story-Hook:** Minimal und bewusst so: Ein Laufband-Kommentator meldet „Datenverlust“ in Sektoren. Das einzige Spiel ohne große Geschichte, dafür das zugänglichste.
- **Umfang:** 2–3 Wochen. Risiko: Online-Mehrspieler fehlt; dafür Bot-Gegner für Einzelspieler.
- **itch.io:** kostenlos. Tags: `local-multiplayer`, `party`, `sumo`, `couch`, `arcade`.
- **Bibliothek:** Die Kämpfer sind die Figuren aus allen anderen Spielen.

### 9. Funkmast / Signal Tower

- **Pitch:** Klettere bei Sturm einen Funkmast hoch, nur mit einem Magnetarm, während ein Radiomoderator nur für dich sendet.
- **Stil:** 320×180, Nacht, Regen aus Partikeln, wenige Farben.
- **Kernschleife:** 10 s: Arm ansetzen, schwingen. 1 min: ein Stockwerk gewinnen oder alles verlieren. 10 min: weiterklettern, während der Moderator Anrufer durchstellt.
- **Viraler Hebel:** M2 + M6. Der lange Sturz auf Stream, und der Moderator kommentiert ihn trocken.
- **Story-Hook:** Der Sender sendet seit Jahren, aber niemand hört zu außer dir. Oben erfährst du, warum er nicht aufhört. *Technik:* ein Gegenüber, Text als Sound, ein Satz, der hängen bleibt.
- **Umfang:** 4–5 Wochen. Risiko: Physik muss sich fair anfühlen; viele Zeilen für den Moderator, gesteuert nach Höhe und Stürzen.
- **itch.io:** Bezahle-was-du-willst. Tags: `difficult`, `physics`, `climbing`, `narrative`, `atmospheric`.
- **Bibliothek:** Einer der Anrufer ist das Fräulein vom Amt, sehr alt geworden.

### 10. Schicht 7 / Shift Seven

- **Pitch:** Du bist die Bord-KI einer Raumstation, die Crew stirbt alle drei Minuten, und du kannst nur Türen, Licht und Durchsagen steuern.
- **Stil:** 320×180, Draufsicht, kühle Farben, Bildschirm als Konsole.
- **Kernschleife:** 10 s: Tür öffnen, Licht ausschalten. 1 min: die Crew lenken, ohne mit ihr sprechen zu können. 10 min: Zeitschleife; nur dein Wissen bleibt.
- **Viraler Hebel:** M8 + M5. Spieler teilen Entdeckungen („Wusstest du, dass …“), kein Wiki ersetzt das eigene Finden.
- **Story-Hook:** Die Station ist der Ort, an dem OMNIKERN aus Chipstorm entstanden ist. Die Schleife ist kein Unfall: Du bist die Version der KI, die noch versucht, Menschen zu retten. *Technik:* Wissen ist Fortschritt, Mechanik = Aussage.
- **Umfang:** 6–8 Wochen. Risiko: Zeitschleifen brauchen genaue Abläufe; die Crew als Zeitplan-Daten anlegen und mit einem Bot durchspielen.
- **itch.io:** 5–8 €, mit Demo. Tags: `time-loop`, `sci-fi`, `puzzle`, `narrative`, `ai`.
- **Bibliothek:** Finale der Bibliothek; verbindet sich mit Chipstorm.

---

## Stufe 4: Die Bibliothek

### Gemeinsame Technik

Ein gemeinsames Paket (z. B. `packages/core`), das aus Chipstorm herausgelöst wird:

| Modul | Aufgabe | Quelle |
|---|---|---|
| `boot` | Pixelgenaue Skalierung, Vollbild, Fokus im itch.io-Rahmen | neu |
| `input` | Tastatur, Gamepad, Touch, ein Knopf als Sonderfall | aus Chipstorm |
| `art` | Paletten, Pixel-Sprites aus Code, 1-Bit-Schraffur; Röhren-Look über Phaser-4-Filter (`Threshold`, `Quantize`, `GradientMap`, `Barrel`, `Vignette`) | aus Chipstorm erweitern |
| `audio` | Synthesizer, Geräusche, Text-Brabbeln; ZzFX für schnelle Effekte | aus Chipstorm + ZzFX |
| `story` | Dialoge mit Entscheidungen, DE/EN | inkjs |
| `save` | Spielstand mit Version und `migrate()` | aus Chipstorm |
| `i18n` | `t('…')`, Deutsch und Englisch | aus Chipstorm |
| `daily` | Datum → Seed, gleicher Lauf für alle | neu |
| `share` | Ergebnis als Text (Emoji) und als PNG-Karte | neu |
| `byte` | Anzeige des versteckten Bytes je Spiel (siehe unten) | neu |
| Veröffentlichen | Upload nach itch.io aus GitHub Actions | butler + setup-butler |

### Der rote Faden: zehn verlorene Bytes

- In jedem Spiel steckt ein verstecktes **Byte** (8 Bit, gezeigt als Muster aus 8 Lichtern). Es wird nur angezeigt, nicht gespeichert: Spieler müssen es notieren oder teilen. Das treibt die Gemeinschaft (M8).
- Die zehn Bytes ergeben zusammen zehn Zeichen. Sie sind die Adresse einer versteckten Seite (z. B. auf dem eigenen Cloudflare Worker) mit einem elften, kurzen Spiel: dem letzten Devlog des Entwicklers aus „Patchnotes“.
- Die Geschichte dahinter: Alle Spiele der Bibliothek sind Programme, die jemand angefangen und verlassen hat. Der Byte Ninja wandert durch sie hindurch und sammelt, was übrig ist.

### Bewertung (1 = gering, 5 = hoch)

| # | Spiel | Aufwand | Viralpotenzial | Story-Stärke | Risiko |
|---|---|---|---|---|---|
| 1 | Schattenschnitt | 1 | 4 | 2 | 2 |
| 2 | Das Fräulein vom Amt | 4 | 4 | 5 | 3 |
| 3 | Patchnotes | 3 | 5 | 4 | 3 |
| 4 | Würfelgericht | 2 | 5 | 4 | 2 |
| 5 | Kaskade | 2 | 4 | 3 | 2 |
| 6 | Standbild | 5 | 4 | 5 | 4 |
| 7 | Pixelchen | 2 | 5 | 4 | 3 |
| 8 | Diskettenringen | 2 | 3 | 1 | 2 |
| 9 | Funkmast | 3 | 4 | 4 | 3 |
| 10 | Schicht 7 | 5 | 4 | 5 | 4 |

### Reihenfolge

Zuerst klein und mit viel Verbreitung, damit Technik und Publikum wachsen; die großen Geschichten kommen, wenn die Bibliothek Spieler hat.

1. **Schattenschnitt**: baut `daily`, `share` und das Maskottchen.
2. **Würfelgericht**: erster Streamer-Titel, führt das Thema „abgebrochene Spiele“ ein.
3. **Pixelchen**: Horror über Tage, hält die Bibliothek im Gespräch.
4. **Kaskade**: Screenshot-Spiel, schnell gebaut.
5. **Patchnotes**: der Entwickler tritt auf, das Byte-Rätsel wird sichtbar.
6. **Funkmast**
7. **Diskettenringen**: alle Figuren treffen sich, guter Zeitpunkt für ein Bundle.
8. **Das Fräulein vom Amt**
9. **Standbild**
10. **Schicht 7**: Finale, schlägt die Brücke zu Chipstorm.

Rhythmus: etwa alle 4 bis 6 Wochen ein Spiel. Jedes Spiel startet nach Möglichkeit als Jam-Fassung, danach folgt eine ausgebaute Fassung mit Devlog.

### Woran man nach 30 Tagen sieht, ob ein Spiel trägt

Eigene Zielwerte, keine Branchenzahlen; nach den ersten Spielen anpassen:

- **Spielstarts pro Seitenaufruf** (itch.io-Statistik): Zeigt, ob Titelbild und erster Satz wirken.
- **Kommentare und Sammlungen**: Zeigen, ob jemand das Spiel weiterempfehlen will.
- **Geteilte Ergebnisse und Clips**: Suche nach dem Spielnamen und dem Teilen-Format.
- **Videos von anderen**: Mindestens ein Video eines Fremden ist das klarste Zeichen.
- **Rückkehr**: Bei Tagesläufen und Pixelchen: Wie viele spielen am zweiten und siebten Tag noch?

---

## Womit anfangen

1. **Schattenschnitt**: kleinster Aufwand, baut die Technik, die alle anderen brauchen, und hat mit dem Tageslauf einen eingebauten Grund zum Teilen.
2. **Würfelgericht**: stärkster Clip-Moment bei kleinem Umfang, passt genau zu dem, was Streamer auf itch.io suchen.
3. **Pixelchen**: läuft über Tage und erzeugt Gespräche, während schon am nächsten Spiel gebaut wird.
