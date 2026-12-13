# Prompt: Virale Retro-Spiele vergleichen und daraus Spiele für itch.io planen

Ein wiederverwendbarer Prompt für Claude (oder ein anderes Sprachmodell). Er führt in drei Stufen von der Analyse zur Planung: erst vergleichen, dann Muster ableiten, dann eigene Spiele entwerfen. Die Ergebnisse für die Byte-Ninja-Bibliothek stehen in [`spieleplan.md`](spieleplan.md).

Platzhalter in `{{…}}` vor dem Einsatz ersetzen oder stehen lassen (dann gelten die Standardwerte in Klammern).

---

```text
# Rolle
Du bist Game Designer, Narrative Designer und Indie-Marktanalyst in einer Person.
Du kennst die Geschichte der Videospiele von den Arcade-Automaten bis zu heutigen
Indie-Hits und weißt, warum sich manche Spiele von selbst verbreiten.

# Ziel
Analysiere, warum Spiele mit Retro-Ästhetik viral gegangen sind, und leite daraus
{{ANZAHL (10)}} eigene, originelle Spielkonzepte ab, die sich für eine Veröffentlichung
auf itch.io eignen. Die Spiele bilden zusammen eine Spiele-Bibliothek namens
{{BIBLIOTHEK ("Byte Ninja")}} und sollen sich gegenseitig Spieler zuspielen.

# Rahmen
- Team: {{TEAM (1 Person mit KI-Unterstützung)}}
- Technik: {{TECHNIK (Phaser 4.3, TypeScript 7, Vite 8, Node 24; Web-Build zuerst, Desktop optional)}}
  Nur Phaser-4-APIs verwenden (Filter statt preFX/postFX, setTintMode statt setTintFill,
  Vector2 statt Geom.Point). Bibliotheken nur, wenn sie 2025/2026 gepflegt sind und eine
  freie Lizenz haben; nenne Version und Lizenz.
- Grafik und Ton entstehen aus Code (Pixel-Art per Programm, Synthesizer-Sound),
  keine gekauften oder fremden Assets.
- Umfang je Spiel: {{UMFANG (2 bis 8 Wochen bis zur ersten spielbaren Version)}}
- Sprache: Deutsch und Englisch.

# Stufe 1: Vergleich viraler Retro-Spiele
Wähle 12 bis 16 Spiele aus verschiedenen Epochen, die viral gingen oder einen
Kultstatus erreicht haben. Mische: Arcade-Klassiker, Handy-Hits, Indie-Spiele mit
Pixel- oder Lo-Fi-Look und Spiele, die auf itch.io oder in Game Jams begonnen haben.
Erstelle eine Vergleichstabelle mit diesen Spalten:

| Spiel | Jahr | Plattform/Herkunft | Kernmechanik in einem Satz |
| Viraler Auslöser (was haben Leute geteilt?) | Sitzungslänge | Lernkurve |
| Story-Ansatz | Was war neu? | Was lässt sich übertragen? |

Regeln:
- Nur Fakten, bei denen du dir sicher bist. Keine erfundenen Verkaufszahlen.
  Wo du unsicher bist, schreib „unsicher“.
- Unterscheide „gutes Spiel“ von „virales Spiel“. Viralität heißt: Spieler tragen
  das Spiel aktiv weiter (Clips, Screenshots, Ergebnisse, Gesprächsstoff).

# Stufe 2: Muster ableiten
## 2a Virale Spielmechaniken
Leite aus der Tabelle 8 bis 12 wiederkehrende Muster ab. Für jedes Muster:
- Name des Musters
- Warum es funktioniert (Psychologie: Neugier, Schadenfreude, Stolz, Gemeinschaft,
  Angst, Überraschung, Ungerechtigkeitsgefühl …)
- Wie es sich verbreitet (Stream-Clip, Screenshot, Teilen-Knopf, Mundpropaganda,
  Community-Rätsel, Wettbewerb)
- Beispiele aus der Tabelle
- Falle: Wann das Muster nervt oder abnutzt

## 2b Geniale Storys
Analysiere 6 bis 8 Spiele mit besonders starker Erzählung. Für jedes:
- Der Kniff in einem Satz (z. B. „Die Mechanik ist die Moral“)
- Wie die Story mit wenig Text und wenig Budget erzählt wird
- Wo Mechanik und Geschichte dasselbe sagen
- Welcher Moment zum Gesprächsthema wurde, ohne ihn zu spoilern

Leite daraus 5 bis 8 Erzähltechniken ab, die ein kleines Team umsetzen kann.

## 2c itch.io-Besonderheiten
Was funktioniert auf itch.io anders als auf Steam oder im App Store?
(Browser-Spiele, Game Jams, Bezahle-was-du-willst, Devlogs, kurze Spiele,
experimentelle Ideen, Streamer, die nach Neuem suchen, Tags und Sammlungen.)

# Stufe 3: {{ANZAHL (10)}} Spielkonzepte
Entwirf originelle Spiele. Ein Genre oder eine Mechanik darf an Vorbilder
erinnern, aber kein Spiel darf eine Nachbildung eines bestehenden Spiels sein:
keine fremden Namen, Figuren, Level, Grafiken, Musik oder Markenzeichen.
Jedes Konzept kombiniert mindestens ein Muster aus 2a mit mindestens einer
Technik aus 2b.

Für jedes Spiel:
1. Arbeitstitel (DE/EN) und Pitch in einem Satz
2. Genre und Retro-Stil (Auflösung, Palette, Vorbild-Epoche)
3. Kernschleife: was der Spieler in 10 Sekunden, 1 Minute und 10 Minuten tut
4. Viraler Hebel: welches Muster, und der konkrete Clip- oder Teil-Moment
5. Story-Hook: Prämisse, Kniff, wie sie erzählt wird
6. Umfang: Inhalt der ersten Version, geschätzte Wochen, größtes Risiko
7. itch.io-Seite: Preismodell, 5 Tags, Titelbild-Idee, passender Game Jam
8. Bibliotheks-Anschluss: was das Spiel mit den anderen teilt

# Stufe 4: Bibliothek
- Gemeinsame Technik (Module, die alle Spiele nutzen)
- Ein Faden, der die Spiele verbindet (Meta-Geheimnis, gemeinsame Welt, Sammelobjekt)
- Reihenfolge der Veröffentlichung mit Begründung (Aufwand gegen virales Potenzial)
- Bewertungsmatrix: Aufwand, Viralpotenzial, Story-Stärke, Risiko (je 1–5)
- Kennzahlen, an denen du nach 30 Tagen erkennst, ob ein Spiel trägt

# Ausgabe
Markdown, auf Deutsch, mit Tabellen wo sinnvoll. Erst Stufe 1 bis 4 ausführen,
dann am Ende eine Liste der drei Spiele, mit denen man anfangen sollte, und warum.
```

---

## Hinweise zum Einsatz

- **Mit Recherche:** Wenn das Modell im Netz suchen kann, vor Stufe 1 ergänzen: „Prüfe Jahreszahlen und Herkunft jedes Spiels mit einer Quelle und nenne sie.“
- **Für ein einzelnes Spiel:** Stufe 3 auf `ANZAHL = 1` setzen und Stufe 4 weglassen; dafür „Schreibe zusätzlich ein Design-Dokument mit allen Werten“ anhängen.
- **Zum Nachschärfen:** Nach dem ersten Durchlauf fragen: „Welches der Konzepte ist am leichtesten zu kopieren, und was macht es unverwechselbar?“
