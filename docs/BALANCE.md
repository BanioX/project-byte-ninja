# Balance

Erzeugt mit `npm run sim -- --runs 8 --out docs/BALANCE.md`. Der Bot (Können 0.8) spielt die echte Spiellogik ohne Darstellung; Zahlen sind Spielzeit im Einsatz.

Der Bot spielt alle Einsatzarten: Er läuft über ein Wegefeld zum Einsatzziel, hackt Türen, befreit Geiseln und kämpft, wenn Gegner im Weg stehen. Er schleicht nicht bewusst, Schleich-Wertungen sind deshalb eher zu schlecht. Mit `--skip stealth,race` lassen sich Einsatzarten überspringen (Wertung C).

## Ziele

| | Ziel | Ergebnis |
|---|---|---|
| ✅ | Die Kampagne ist mit dem Bot durchspielbar | 8 von 8 Läufen bis zum Ende |
| ✅ | Story-Einsätze: 60–95 % beim ersten Versuch | 89 % |
| ✅ | Wächter: Bot gewinnt mindestens die Hälfte | 84 % |
| ✅ | Wächter dauern 0:45–6:00 | 0:47 – 1:18 |
| ✅ | Keine Klinge dominiert (Räumzeit höchstens ±35 % vom Median, jede gewinnt mindestens die Hälfte) | größte Abweichung 31 % |
| ✅ | Schwierigkeit: höhere Stufe gewinnt nicht öfter | 88 % → 25 % → 25 % → 0 % |
| ✅ | Endlos-Netz: später Spielstand erreicht Welle 8+ | Ø Welle 41.5 |

## Kampagne (Normal)

Läufe: 8 · Ø Stufe am Ende 9.0 · Ø Niederlagen 4.6 · Ø Bezirks-Einsätze 1.3 · Ø Spielzeit (Bot, nur Einsätze) 49:50

| Einsatz | Art | Akt | Stufe | 1. Versuch | Ø Versuche | Ø Zeit | Par | Ø Schaden | Wertungen |
|---|---|---|---|---|---|---|---|---|---|
| m1_01 | waves | 1 | 1 | 100 % | 1.0 | 0:45 | 2:30 | 6 | A×7 B×1 |
| m1_02 | stealth | 1 | 2 | 100 % | 1.0 | 0:33 | 2:40 | 5 | B×8 |
| m1_03 | chase | 1 | 2 | 100 % | 1.0 | 0:10 | 1:00 | 2 | B×8 |
| m1_04 | waves | 1 | 3 | 100 % | 1.0 | 1:04 | 3:20 | 8 | A×7 B×1 |
| m1_05 | defense | 1 | 3 | 88 % | 1.1 | 1:30 | 1:30 | 14 | B×8 |
| m1_06 | race | 1 | 4 | 100 % | 1.0 | 0:30 | 1:15 | 3 | B×8 |
| m1_07 | boss | 1 | 4 | 100 % | 1.0 | 0:51 | 3:00 | 39 | A×3 B×5 |
| m2_01 | waves | 2 | 4 | 100 % | 1.0 | 1:27 | 3:40 | 57 | B×7 C×1 |
| m2_02 | stealth | 2 | 4 | 100 % | 1.0 | 1:06 | 3:20 | 15 | B×8 |
| m2_03 | chase | 2 | 5 | 100 % | 1.0 | 0:30 | 1:05 | 22 | B×8 |
| m2_04 | defense | 2 | 5 | 25 % | 1.9 | 1:40 | 1:40 | 99 | B×2 C×6 |
| m2_05 | boss | 2 | 5 | 75 % | 1.4 | 1:36 | 3:20 | 105 | B×3 C×5 |
| m2_06 | race | 2 | 6 | 100 % | 1.0 | 0:27 | 1:25 | 2 | A×2 B×6 |
| m2_07 | stealth | 2 | 6 | 100 % | 1.0 | 0:52 | 3:40 | 2 | A×2 B×5 S×1 |
| m2_08 | boss | 2 | 6 | 100 % | 1.0 | 1:09 | 3:30 | 37 | A×3 B×5 |
| m3_01 | stealth | 3 | 6 | 100 % | 1.0 | 0:57 | 3:50 | 1 | A×2 B×4 S×2 |
| m3_02 | waves | 3 | 6 | 75 % | 1.3 | 1:54 | 4:20 | 24 | A×7 B×1 |
| m3_03 | chase | 3 | 7 | 100 % | 1.0 | 0:10 | 1:10 | 0 | A×2 B×6 |
| m3_04 | stealth | 3 | 7 | 100 % | 1.0 | 0:13 | 4:00 | 0 | B×4 S×4 |
| m3_05 | defense | 3 | 7 | 88 % | 1.1 | 1:50 | 1:50 | 91 | B×6 C×2 |
| m3_06 | boss | 3 | 7 | 38 % | 2.1 | 1:49 | 3:40 | 106 | A×2 B×6 |
| m3_07 | race | 3 | 7 | 100 % | 1.0 | 0:28 | 1:30 | 1 | A×2 B×6 |
| m3_08 | boss | 3 | 8 | 100 % | 1.0 | 1:09 | 4:00 | 49 | A×6 B×2 |
| m4_01 | waves | 4 | 8 | 100 % | 1.0 | 2:04 | 4:40 | 73 | A×2 B×6 |
| m4_02 | stealth | 4 | 8 | 100 % | 1.0 | 0:44 | 4:00 | 0 | A×1 B×6 S×1 |
| m4_03 | boss | 4 | 8 | 75 % | 1.4 | 1:40 | 4:00 | 102 | A×1 B×7 |
| m4_04 | defense | 4 | 8 | 88 % | 1.1 | 2:00 | 2:00 | 48 | B×8 |
| m4_05 | chase | 4 | 9 | 100 % | 1.0 | 0:07 | 1:15 | 0 | B×8 |
| m4_06 | stealth | 4 | 9 | 100 % | 1.0 | 0:37 | 4:20 | 0 | B×3 S×5 |
| m4_07 | boss | 4 | 9 | 63 % | 1.5 | 2:45 | 4:20 | 139 | B×8 |
| m4_08 | boss | 4 | 9 | 50 % | 1.8 | 1:59 | 5:00 | 89 | A×1 B×7 |

## Wächter

Spielstand passend zum Akt (Stufe, Klingen, Ausrüstung wie nach einem typischen Durchlauf).

| Wächter | Akt | Siege | Ø Zeit | Ø Schaden |
|---|---|---|---|---|
| b_crane | 1 | 4/4 | 1:09 | 50 |
| b_hydra | 2 | 1/4 | 1:11 | 112 |
| b_mirror | 2 | 3/4 | 1:18 | 97 |
| b_tower | 3 | 4/4 | 0:60 | 75 |
| b_exec | 3 | 4/4 | 0:47 | 16 |
| b_wyrm | 4 | 4/4 | 1:00 | 53 |
| b_core | 4 | 3/4 | 1:11 | 96 |
| b_avatar | 4 | 4/4 | 0:55 | 51 |

## Katanas

Jede Klinge allein auf Stufe III, Spielstand Akt 3, dieselben 5 Wellen.

| Klinge | Siege | Ø Räumzeit | Abweichung vom Median | Ø Schaden | Ø Ausschaltungen |
|---|---|---|---|---|---|
| shortcircuit | 8/8 | 1:39 | +31 % | 57 | 117 |
| eddy | 8/8 | 1:09 | -9 % | 39 | 109 |
| thunderbolt | 8/8 | 1:40 | +31 % | 67 | 121 |
| plasmasickle | 8/8 | 1:16 | +0 % | 21 | 115 |
| stormcrown | 8/8 | 1:07 | -11 % | 35 | 112 |
| chronoblade | 8/8 | 1:07 | -12 % | 25 | 108 |
| zeropoint | 8/8 | 1:22 | +8 % | 29 | 111 |

## Schwierigkeit

Einsatz m2_04 mit einem Spielstand aus Akt 2.

| Stufe | Siege | Ø Zeit | Ø Schaden |
|---|---|---|---|
| story | 7/8 | 1:40 | 78 |
| normal | 2/8 | 1:40 | 143 |
| hard | 2/8 | 1:40 | 143 |
| nightmare | 0/8 | – | 141 |

## Endlos-Netz

Spielstand Akt 4, Gegnermischung Akt 4.

| Lauf | Welle | Zeit |
|---|---|---|
| 1 | 39 | 19:30 |
| 2 | 44 | 19:18 |

Rechenzeit: siehe Konsole.
