# Balance

Erzeugt mit `npm run sim -- --runs 8 --out docs/BALANCE.md`. Der Bot (Können 0.8) spielt die echte Spiellogik ohne Darstellung; Zahlen sind Spielzeit im Einsatz.

Der Bot spielt alle Einsatzarten: Er läuft über ein Wegefeld zum Einsatzziel, hackt Türen, befreit Geiseln und kämpft, wenn Gegner im Weg stehen. Er schleicht nicht bewusst, Schleich-Wertungen sind deshalb eher zu schlecht. Mit `--skip stealth,race` lassen sich Einsatzarten überspringen (Wertung C).

## Ziele

| | Ziel | Ergebnis |
|---|---|---|
| ✅ | Die Kampagne ist mit dem Bot durchspielbar | 7 von 8 Läufen bis zum Ende |
| ✅ | Story-Einsätze: 60–95 % beim ersten Versuch | 90 % |
| ✅ | Wächter: Bot gewinnt mindestens die Hälfte | 84 % |
| ✅ | Wächter dauern 0:45–6:00 | 0:47 – 1:29 |
| ✅ | Keine Klinge dominiert (Räumzeit höchstens ±35 % vom Median, jede gewinnt mindestens die Hälfte) | größte Abweichung 27 % |
| ✅ | Schwierigkeit: höhere Stufe gewinnt nicht öfter | 100 % → 25 % → 25 % → 0 % |
| ✅ | Endlos-Netz: später Spielstand erreicht Welle 8+ | Ø Welle 37.5 |

## Kampagne (Normal)

Läufe: 8 · Ø Stufe am Ende 9.4 · Ø Niederlagen 6.1 · Ø Bezirks-Einsätze 3.0 · Ø Spielzeit (Bot, nur Einsätze) 60:02

| Einsatz | Art | Akt | Stufe | 1. Versuch | Ø Versuche | Ø Zeit | Par | Ø Schaden | Wertungen |
|---|---|---|---|---|---|---|---|---|---|
| m1_01 | waves | 1 | 1 | 100 % | 1.0 | 0:46 | 2:30 | 2 | A×8 |
| m1_02 | stealth | 1 | 2 | 100 % | 1.0 | 0:35 | 2:40 | 11 | B×8 |
| m1_03 | chase | 1 | 2 | 100 % | 1.0 | 0:13 | 1:00 | 1 | B×8 |
| m1_04 | waves | 1 | 3 | 100 % | 1.0 | 1:11 | 3:20 | 9 | A×7 B×1 |
| m1_05 | defense | 1 | 3 | 100 % | 1.0 | 1:30 | 1:30 | 12 | A×1 B×7 |
| m1_06 | race | 1 | 4 | 100 % | 1.0 | 0:31 | 1:15 | 6 | A×1 B×7 |
| m1_07 | boss | 1 | 4 | 100 % | 1.0 | 0:53 | 3:00 | 23 | A×5 B×3 |
| m2_01 | waves | 2 | 4 | 100 % | 1.0 | 1:21 | 3:40 | 52 | A×3 B×5 |
| m2_02 | stealth | 2 | 4 | 100 % | 1.0 | 1:05 | 3:20 | 10 | B×8 |
| m2_03 | chase | 2 | 5 | 100 % | 1.0 | 0:21 | 1:05 | 20 | A×1 B×6 C×1 |
| m2_04 | defense | 2 | 5 | 38 % | 1.8 | 1:40 | 1:40 | 91 | B×3 C×5 |
| m2_05 | boss | 2 | 5 | 75 % | 1.6 | 1:38 | 3:20 | 101 | B×4 C×4 |
| m2_06 | race | 2 | 6 | 100 % | 1.0 | 0:30 | 1:25 | 24 | A×1 B×7 |
| m2_07 | stealth | 2 | 6 | 100 % | 1.0 | 0:54 | 3:40 | 3 | A×3 B×5 |
| m2_08 | boss | 2 | 6 | 100 % | 1.0 | 0:55 | 3:30 | 23 | A×5 B×3 |
| m3_01 | stealth | 3 | 6 | 100 % | 1.0 | 0:56 | 3:50 | 0 | A×3 B×4 S×1 |
| m3_02 | waves | 3 | 6 | 75 % | 1.3 | 1:56 | 4:20 | 27 | A×7 B×1 |
| m3_03 | chase | 3 | 7 | 100 % | 1.0 | 0:13 | 1:10 | 0 | A×1 B×7 |
| m3_04 | stealth | 3 | 7 | 100 % | 1.0 | 0:13 | 4:00 | 0 | B×3 S×5 |
| m3_05 | defense | 3 | 7 | 88 % | 1.1 | 1:50 | 1:50 | 76 | B×5 C×3 |
| m3_06 | boss | 3 | 7 | 63 % | 2.0 | 2:16 | 3:40 | 115 | A×1 B×7 |
| m3_07 | race | 3 | 8 | 100 % | 1.0 | 0:29 | 1:30 | 0 | A×4 B×4 |
| m3_08 | boss | 3 | 8 | 100 % | 1.0 | 1:16 | 4:00 | 53 | A×4 B×4 |
| m4_01 | waves | 4 | 8 | 75 % | 1.3 | 2:16 | 4:40 | 72 | A×3 B×5 |
| m4_02 | stealth | 4 | 8 | 100 % | 1.0 | 0:44 | 4:00 | 2 | A×2 B×5 S×1 |
| m4_03 | boss | 4 | 8 | 75 % | 1.4 | 1:35 | 4:00 | 98 | A×1 B×7 |
| m4_04 | defense | 4 | 8 | 100 % | 1.0 | 2:00 | 2:00 | 68 | B×7 C×1 |
| m4_05 | chase | 4 | 9 | 100 % | 1.0 | 0:09 | 1:15 | 1 | B×8 |
| m4_06 | stealth | 4 | 9 | 100 % | 1.0 | 0:36 | 4:20 | 0 | A×3 B×3 S×2 |
| m4_07 | boss | 4 | 9 | 63 % | 2.1 | 2:24 | 4:20 | 123 | A×1 B×7 |
| m4_08 | boss | 4 | 9 | 38 % | 2.5 | 2:21 | 5:00 | 119 | A×1 B×6 ✗×1 |

## Wächter

Spielstand passend zum Akt (Stufe, Klingen, Ausrüstung wie nach einem typischen Durchlauf).

| Wächter | Akt | Siege | Ø Zeit | Ø Schaden |
|---|---|---|---|---|
| b_crane | 1 | 3/4 | 1:20 | 76 |
| b_hydra | 2 | 1/4 | 1:29 | 126 |
| b_mirror | 2 | 3/4 | 1:20 | 102 |
| b_tower | 3 | 4/4 | 1:01 | 70 |
| b_exec | 3 | 4/4 | 0:47 | 16 |
| b_wyrm | 4 | 4/4 | 0:60 | 51 |
| b_core | 4 | 4/4 | 1:08 | 63 |
| b_avatar | 4 | 4/4 | 0:55 | 46 |

## Katanas

Jede Klinge allein auf Stufe III, Spielstand Akt 3, dieselben 5 Wellen.

| Klinge | Siege | Ø Räumzeit | Abweichung vom Median | Ø Schaden | Ø Ausschaltungen |
|---|---|---|---|---|---|
| shortcircuit | 4/4 | 1:56 | +27 % | 67 | 117 |
| eddy | 4/4 | 1:19 | -14 % | 30 | 108 |
| thunderbolt | 4/4 | 1:54 | +25 % | 101 | 125 |
| plasmasickle | 4/4 | 1:40 | +9 % | 32 | 116 |
| stormcrown | 4/4 | 1:20 | -13 % | 39 | 113 |
| chronoblade | 4/4 | 1:15 | -18 % | 41 | 107 |
| zeropoint | 4/4 | 1:32 | +0 % | 33 | 113 |

## Schwierigkeit

Einsatz m2_04 mit einem Spielstand aus Akt 2.

| Stufe | Siege | Ø Zeit | Ø Schaden |
|---|---|---|---|
| story | 4/4 | 1:40 | 76 |
| normal | 1/4 | 1:40 | 139 |
| hard | 1/4 | 1:40 | 144 |
| nightmare | 0/4 | – | 162 |

## Endlos-Netz

Spielstand Akt 4, Gegnermischung Akt 4.

| Lauf | Welle | Zeit |
|---|---|---|
| 1 | 41 | 19:26 |
| 2 | 34 | 13:34 |

Rechenzeit: siehe Konsole.
