/**
 * Erzeugt docs/DESIGN.md (Deutsch) aus den Spieldaten: Grundwerte, Kampfregeln, Statuseffekte, Katanas mit Hiebketten,
 * Fähigkeiten und Evolutionen, Gadgets, Gegner, Elite-Affixe, Wächter, Schwierigkeit, Bezirke, Einsätze, Bezirks-Einsätze,
 * Infektion, Talente, Implantate, Werkstatt, Erfolge, Währungen und Neues Spiel+.
 * Zahlen kommen aus src/data und src/core (siehe scripts/doclib.ts), Namen aus src/i18n. Keine Zeitstempel.
 * Aufruf: npm run docs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setLang, t, allKeys } from '../src/i18n';
import { KATANAS, EVO_DMG, skillAt } from '../src/data/katanas';
import { GADGETS } from '../src/data/gadgets';
import { ENEMIES, AFFIXES, AFFIX_IDS } from '../src/data/enemies';
import { BOSSES } from '../src/data/bosses';
import { DISTRICTS, DISTRICT_ACT } from '../src/data/districts';
import { MISSIONS, districtOp, endlessMission } from '../src/data/missions';
import { TALENTS, TIER_NEED, IMPLANTS, UPGRADES, ACHIEVEMENTS, GADGET_COST, implantSlotsFor } from '../src/data/progression';
import { BASE_STATS } from '../src/core/entities';
import { LORE } from '../src/data/story';
import { RARITY_IDS, type AttackStep, type SkillDef, type SkillParams, type BossAttack, type EnemyAttack, type MissionDef, type ChallengeDef, type AchievementDef } from '../src/core/types';
import { DIFFICULTIES, GRAVITY, MAX_ENEMIES } from '../src/core/world';
import { DIFF_REWARD, PUSH_EVERY, KEY_PRICE } from '../src/core/campaign';
import { RANKS, RANK_AT, RANK_BONUS, ultGain } from '../src/core/damage';
import { OVERLOAD_MAX, SHOCK_TICK, SHOCK_JUMP } from '../src/core/status';
import { COPY_TIME } from '../src/core/ai';
import { ALARM_COOLDOWN } from '../src/core/stealth';
import { buildWaves } from '../src/core/objectives';
import { xpFor, fresh } from '../src/core/save';
import { DEFAULT_KEYS } from '../src/input/keys';
import { RARITY_COLORS, RARITY_SHAPES, BLADE_COLORS } from '../src/art/palette';
import { RULES, ROOT, num, pct, statVal, mmss, hex6, flagText, passiveRule, passiveShown, roleText, attackName, statusName, SKILL_PARAMS, gadgetPower, AFTERIMAGE, statLabel } from './doclib';

setLang('de');
const KEYS = new Set(allKeys('de'));
/** Text holen; fehlt der Schlüssel, bricht die Erzeugung ab */
function T(key: string, p?: Record<string, string | number>): string {
  if (!KEYS.has(key)) throw new Error('Text fehlt in src/i18n (de): ' + key);
  return t(key, p);
}
const out: string[] = [];
const L = (...s: string[]) => { if (!s.length) out.push(''); else out.push(...s); };
const n = (v: number, d = 2) => num(v, 'de', d);
const p = (v: number) => pct(v, 'de');
const row = (cells: (string | number)[]) => L('| ' + cells.map(String).join(' | ') + ' |');
const head = (cells: string[], align?: string) => { row(cells); L('|' + (align ?? cells.map(() => '---').join('|')) + '|'); };

const kn = (id: string) => T(`k.${id}.name`);
const en = (id: string) => T(`e.${id}.name`);
const bn = (id: string) => T(`b.${id}.name`);
const dn = (id: string) => T(`d.${id}.name`);
const mn = (id: string) => T(`m.${id}.name`);
const gn = (id: string) => T(`g.${id}.name`);
const skillName = (s: SkillDef, ult = false) => T(ult ? `u.${s.id}.name` : `s.${s.id}.name`);
const challenge = (c: ChallengeDef, m: MissionDef) => T('ch.' + c.kind, { v: c.v, t: mmss(c.v || m.par) });
const achText = (a: AchievementDef) => (a.secret ? T(`a.${a.id}.desc`) : T('ak.' + a.kind, { n: a.goal }));
const statLine = (stats: Record<string, number>) => Object.entries(stats).map(([k, v]) => T('stat.' + k, { v: statVal(k, v) })).join(', ');

function params(s: SkillParams, prev?: SkillParams): string {
  const parts: string[] = [];
  for (const k of ['dmg', 'radius', 'range', 'count', 'dur', 'speed', 'pull', 'stun'] as const) {
    const v = s[k];
    if (v === undefined) continue;
    const txt = `${SKILL_PARAMS[k][0]}${k === 'dmg' ? '' : ' '}${n(v)}${k === 'dur' || k === 'stun' ? ' s' : ''}`;
    parts.push(prev && prev[k] !== v ? `**${txt}**` : txt);
  }
  if (s.status) parts.push(`${statusName(s.status, 'de')} ${n(s.statusT ?? 0)} s`);
  const newFlags = (s.flags ?? []).filter((f) => !(prev?.flags ?? []).includes(f));
  for (const f of s.flags ?? []) parts.push(newFlags.includes(f) && prev ? `**+ ${flagText(f, 'de')}**` : `+ ${flagText(f, 'de')}`);
  return parts.join(' · ');
}
const STEP_NAMES: Record<string, string> = { heavy: 'Schwerer Hieb', launcher: 'Aufwärtshieb', air: 'Lufthieb', slam: 'Stampfer', swap: 'Wechselhieb' };
function stepRow(name: string, s: AttackStep): void {
  row([name, n(s.dur), s.hits.map((h) => n(h)).join(' / '), n(s.range, 1), s.arc >= 360 ? 'rundum' : `${n(s.arc, 0)}°`, `×${n(s.dmg)}`, n(s.lunge, 0), n(s.knock, 0), n(s.stagger), n(s.stop, 3), n(s.shake, 1),
    s.chainAt !== undefined ? p(s.chainAt) : '–', [s.launch ? `hoch ${s.launch}` : '', s.smash ? 'schmettert' : '', s.status ? `${statusName(s.status.id, 'de')} ${p(s.status.chance)}` : ''].filter(Boolean).join(', ') || '–']);
}
function enemyAttack(a: EnemyAttack): string {
  const x: string[] = [`${a.dmg} Schaden`, `Ausholen ${n(a.windup)} s`, `Reichweite ${a.range}`, `alle ${n(a.cd)} s`];
  if (a.n) x.push(`${a.n} Geschosse`);
  if (a.speed) x.push(`Tempo ${a.speed}`);
  if (a.r) x.push(`Radius ${a.r}`);
  return `${attackName(a.kind, 'de')} (${x.join(', ')})`;
}
function bossAttack(a: BossAttack): string {
  const x: string[] = [];
  if (a.dmg) x.push(`${a.dmg} Schaden`);
  x.push(`Warnung ${n(a.windup)} s`);
  if (a.summon) x.push(`${a.n ?? 1}× ${en(a.summon)}`);
  else if (a.n) x.push(a.kind === 'sweep' ? `${a.n} Strahl(en)` : `${a.n}×`);
  if (a.r) x.push(`Radius ${a.r}`);
  if (a.speed) x.push(a.kind === 'sweep' ? `Drehung ${n(a.speed)} rad/s` : `Tempo ${a.speed}`);
  if (a.expose) x.push(`danach **${n(a.expose)} s Lücke**`);
  return `${attackName(a.kind, 'de', true)} (${x.join(', ')})`;
}
const rewardText = (r: MissionDef['reward']) => [`${r.credits} Credits`, `${r.frags} Fragmente`, r.keys ? `${r.keys} Schlüssel` : '', r.katana ? `Katana ${kn(r.katana)}` : '', r.gadget ? `Gadget ${gn(r.gadget)}` : '', r.implant ? `Implantat ${T(`imp.${r.implant}.name`)}` : ''].filter(Boolean).join(', ');
const typeText = (m: MissionDef) => T('mt.' + m.type) + (m.goal ? ` (${T('goal.' + m.goal)})` : '');
function sizeText(m: MissionDef): string {
  switch (m.type) {
    case 'waves': return `${m.size} Wellen`;
    case 'defense': return `${m.size} s halten`;
    case 'chase': return `${m.size} s Zeit`;
    case 'race': return `${Math.max(RULES.raceCheckpoints[0], Math.min(RULES.raceCheckpoints[1], m.size))} Kontrollpunkte, ${n(m.par * RULES.raceLimit, 0)} s`;
    case 'stealth': return m.goal === 'steal' ? '1 Kern' : `${Math.min(m.goal === 'rescue' ? 2 : 3, m.size)} Ziele`;
    case 'boss': return bn(m.boss!);
  }
  return String(m.size);
}
const katanaSource = (id: string): string => {
  if (fresh().katanas.some((k) => k.id === id)) return 'Startklinge';
  const m = MISSIONS.find((x) => x.reward.katana === id);
  return m ? `Belohnung aus ${m.id} „${mn(m.id)}“` : '–';
};
const gadgetSource = (id: string): string => {
  if (fresh().gadgets.some((g) => g.id === id)) return 'Start-Gadget';
  const m = MISSIONS.find((x) => x.reward.gadget === id);
  return m ? `${m.id} „${mn(m.id)}“` : '–';
};
const B = RULES.base;

// ====================================================================================== Kopf
L('# Project: Byte-Ninja – Design-Dokument', '');
L('> Automatisch erzeugt mit `npm run docs` (`scripts/design-doc.ts`) aus `src/data/*`, `src/core/*` und den deutschen Texten in `src/i18n`. Nicht von Hand bearbeiten: Zahlen ändern sich in den Daten, danach `npm run docs` und `npm run wiki`.', '');
L('Längen in Pixeln (1 Kachel = 16 px), Tempo in Pixeln pro Sekunde, Zeiten in Sekunden. Schadensfaktoren (×) wirken auf den Grundschaden des Katanas.', '');
L('## Inhalt', '');
for (const [a, b] of [['Idee', 'idee'], ['Grundwerte von Byte', 'grundwerte-von-byte'], ['Kampfregeln', 'kampfregeln'], ['Statuseffekte', 'statuseffekte'], ['Katanas', 'katanas'], ['Gadgets', 'gadgets'], ['Gegner', 'gegner'], ['Wächter', 'wächter'], ['Schwierigkeitsgrade', 'schwierigkeitsgrade'], ['Bezirke', 'bezirke'], ['Einsätze', 'einsätze'], ['Infektion und ECHO-Schübe', 'infektion-und-echo-schübe'], ['Talente', 'talente'], ['Implantate', 'implantate'], ['Werkstatt', 'werkstatt'], ['Währungen und Belohnungen', 'währungen-und-belohnungen'], ['Neues Spiel+ und Endlos-Netz', 'neues-spiel-und-endlos-netz'], ['Erfolge', 'erfolge']]) L(`- [${a}](#${b})`);
L();
L('## Idee', '');
L(`${T('lore.city.text')} ${T('lore.echo.text')}`, '');
L(`Byte, ein Kurier mit Visierhelm und elektrischen Katanas, schneidet sich durch ${DISTRICTS.length} Bezirke von Neon-Kowloon 2099: ${MISSIONS.length} Story-Einsätze in 4 Akten (${[1, 2, 3, 4].map((a) => `${T('act.' + a)}`).join(', ')}), wiederholbare Bezirks-Einsätze, ${BOSSES.length} Wächter und das Endlos-Netz. Kampf mit Hiebketten, Luftkombos, Dash und perfektem Ausweichen, dazu Schleich-Einsätze mit Taktik-Modus. Die Stadt reagiert: ECHO breitet sich nach jedem ${PUSH_EVERY}. Einsatz aus.`, '');

// ====================================================================================== Grundwerte
L('## Grundwerte von Byte', '');
head(['Wert', 'Schlüssel', 'Start']);
for (const [k, v] of Object.entries(B)) {
  const label = KEYS.has('stat.' + k) ? statLabel(k, T('stat.' + k, { v: '\u0001' }), 'de') : k;
  row([label, `\`${k}\``, k === 'afterimage' ? `${v} (${AFTERIMAGE[v]?.[0] ?? v})` : n(v)]);
}
L();
L(`- Grenzen nach allen Boni: Dash-Abklingzeit mindestens ${n(RULES.caps[0])} s, Krit-Chance höchstens ${p(RULES.caps[1])}, Panzerung höchstens ${p(RULES.caps[2])} (Schaden an Byte wird ohnehin bei ${p(RULES.playerArmorCap)} Panzerung gedeckelt).`);
L(`- Nachbilder (\`afterimage\`, Talent „${T('t.v_after.name')}“): ${AFTERIMAGE.map((a, i) => `${i} = ${a[0]}`).join(', ')}.`);
L(`- Jede Stufe gibt +${RULES.hpPerLevel} Leben und 1 Talentpunkt. Höchststufe ${RULES.levelCap}. Erfahrung für die nächste Stufe: \`round(${RULES.xpCurve[0]} · Stufe^${n(RULES.xpCurve[1])})\`.`);
L();
head(['Stufe', ...[1, 2, 3, 5, 10, 20, 30, 40, 50, 59].map(String)]);
row(['XP bis zur nächsten', ...[1, 2, 3, 5, 10, 20, 30, 40, 50, 59].map((l) => xpFor(l))]);
L();
L(`Implantat-Plätze: ${[1, 10, 20].map((l) => `ab Stufe ${l}: ${implantSlotsFor(l)}`).join(', ')}.`, '');
L('Standard-Tastenbelegung (frei änderbar):', '');
head(['Aktion', 'Tasten']);
for (const [a, keys] of Object.entries(DEFAULT_KEYS)) row([T('ac.' + a), keys.map((k) => '`' + k + '`').join(', ')]);
L();
L(T('set.padInfo'), '');

// ====================================================================================== Kampf
L('## Kampfregeln', '');
L(`Feste Logik-Schrittweite 1/60 s. Schwerkraft ${GRAVITY} px/s². Höchstens ${MAX_ENEMIES} Gegner gleichzeitig im Pool.`, '');
L('### Hiebkette und Sonderhiebe', '');
L(`- Die Grundkette hat ${KATANAS[0].chain.length} Hiebe; jedes Katana verändert Tempo, Reichweite und Winkel (Tabellen unter [Katanas](#katanas)). Der nächste Hieb darf ab \`chainAt\` (Anteil der Hiebdauer) folgen; nach dem Hieb bleiben ${n(RULES.chainGrace)} s, um die Kette fortzusetzen.`);
L(`- **Schwerer Hieb:** Angriff länger als ${n(RULES.heavyHold)} s halten (nicht im 5. Hieb). Voll geladen nach ${n(RULES.heavyFull)} s (+${p(RULES.heavyChargeBonus)} Schaden, Trefferstopp und Rückstoß), löst spätestens nach ${n(RULES.heavyMax)} s aus. Byte ist im schweren Hieb, Stampfer und bei Fähigkeiten unaufhaltsam (kein Taumeln bei Treffern).`);
L(`- **Aufwärtshieb** schleudert Gegner hoch (Masse unter ${RULES.launchMass}, nicht fliegend, keine Wächter); Angriff direkt danach springt hinterher. In der Luft bis zu ${RULES.airHitsMax} Lufthiebe, danach oder mit der Stampfer-Taste der **Stampfer**, der Gegner zu Boden schmettert.`);
L(`- **Katana-Wechsel** mitten in der Kombo löst den Wechselhieb aus (+${RULES.swapStyle} Stil).`);
L(`- **Kopiervorgänge** (${n(COPY_TIME)} s, rosa pulsierend) brechen bei jedem Treffer mit mehr als ${n(RULES.copyBreakStagger)} s Taumeln ab, ebenso durch Betäuben, Zurücksetzen, EMP oder Ausschalten.`);
L(`- **Kombo** zählt jeden Treffer (außer Schaden über Zeit) und hält ${n(B.comboKeep)} s nach dem letzten Treffer.`, '');
L('### Dash, perfektes Ausweichen, Overclock, Konter', '');
L(`- Dash: ${B.dashMax} Ladungen, je ${n(B.dashCd)} s Aufladung, ${B.dashDist} px in ${n(RULES.dashTime)} s, unverwundbar für ${n(RULES.dashTime + RULES.dashIframesExtra)} s. Gegner auf dem Weg nehmen ×${n(RULES.dashCut[0])} Schaden und werden ${n(RULES.dashCut[1])} s geschockt. Am Startpunkt bleibt ein Nachbild.`);
L(`- **Perfektes Ausweichen:** Dash, während ein Angriff in höchstens ${n(RULES.warn[0])} s trifft und der Angreifer näher als ${RULES.warn[1]} px ist, oder ein Treffer innerhalb der ersten ${n(B.perfectWindow)} s des Dashes. Folge: **Overclock** für ${n(B.overclockDur)} s (Gegner, Geschosse und Statuseffekte laufen mit ${p(RULES.overclockEnemySpeed)} Tempo), **Konter** für ${n(RULES.counterWindow)} s, +${RULES.perfectGain[0]} Ultimate-Ladung, +${RULES.perfectGain[1]} Stil, +1 Dash-Ladung, Trefferstopp ${n(RULES.perfectHitstop)} s.`);
L(`- **Konter:** Der nächste Hieb springt zum Angreifer, macht ×${n(RULES.counterMul)} Schaden, ignoriert Standfestigkeit und hat ${RULES.counterStopMul}× Trefferstopp.`, '');
L('### Trefferstopp (Hitstop) und Wackeln', '');
L(`- Jeder Hieb hat einen eigenen Trefferstopp (\`stop\`, Tabellen unter Katanas), +${n(RULES.multiKillStop)} s bei mehreren Kills; schwerer Hieb skaliert mit der Ladung (bis ×${n(1 + RULES.heavyChargeBonus)}).`);
L(`- Finisher ${n(RULES.finisherHitstop[0])} s, lautlose Ausschaltung ${n(RULES.finisherHitstop[1])} s, perfektes Ausweichen ${n(RULES.perfectHitstop)} s, Byte getroffen ${n(RULES.hurtHitstop)} s.`);
L('- Die Stärke ist in den Einstellungen regelbar (0–100 %), 0 % schaltet den Trefferstopp ab.', '');
L('### Schadensformel', '');
L('`Schaden = Grundschaden × Evolution × Hieb-Faktor × Spieler-Schaden × (Krit: Krit-Schaden) × (1 + Rangbonus × Rang) × Rücken × Markiert × Luft × Konter × (1 − Rüstung) × Schild × Schwierigkeit`, mindestens 1.', '');
head(['Faktor', 'Wert']);
row(['Evolutionsstufe I / II / III', EVO_DMG.map((v) => '×' + n(v)).join(' / ')]);
row(['Rangbonus je Stil-Rang', p(RANK_BONUS)]);
row(['Treffer von hinten (nur Hiebe)', '×' + n(RULES.backMul)]);
row(['Ziel markiert (Scanner, Zeitschnitt)', `×${n(RULES.markedMul)}, +${p(RULES.markedCrit)} Krit-Chance`]);
row(['Konter nach perfektem Ausweichen', '×' + n(RULES.counterMul)]);
row(['Frontschild von vorn', '×' + n(RULES.blockedMul)]);
row(['Rüstung der Gegner', `höchstens ${p(RULES.enemyArmorCap)} Abzug`]);
row(['Fähigkeiten', 'zusätzlich × Elementschaden']);
row(['Schaden an Byte', `× Schwierigkeit × (1 + ${n(RULES.ngEnemyDmg)} · NG+) × (1 − Panzerung, höchstens ${p(RULES.playerArmorCap)})`]);
L();
L('### Stil-Ränge und Ultimative', '');
head(['Rang', ...RANKS]);
row(['ab Stil', ...RANK_AT.map(String)]);
row(['Schadensbonus', ...RANKS.map((_, i) => p(RANK_BONUS * i))]);
row(['Ult-Ladung je Hieb', ...RANKS.map((_, i) => n(ultGain(i, 1)))]);
L();
L(`- Stil je Treffer hängt vom Zug ab; derselbe Zug zweimal in den letzten 4 gibt ×${n(RULES.styleRepeat[1])}, dreimal ×${n(RULES.styleRepeat[0])}, sonst ×${n(RULES.styleRepeat[2])}. Stil verfällt mit \`${RULES.styleDecay[0]} + ${n(RULES.styleDecay[1])} · Stil\` pro Sekunde; ein Treffer an Byte lässt ${p(RULES.hurtStyleKeep)} übrig.`);
L(`- Ultimative bei 100 Ladung. Fähigkeiten laden ×${n(RULES.ultSkillFactor)}, jeder Kill +${n(RULES.killGain[0])} (+${RULES.killGain[1]} Stil). Während eine Ultimative wirkt, lädt nichts.`, '');
L('### Finisher, lautlose Ausschaltung, Taktik-Modus, Hacken', '');
L(`- **Finisher:** Gegner unter ${p(B.finisherAt)} Leben (gelbes Dreieck), höchstens ${RULES.finisherRange} px entfernt; Interagieren oder schwerer Hieb. Tötet sofort (nicht Wächter), +${RULES.finisherStyle[0]} Stil, Zeitlupe.`);
L(`- **Lautlose Ausschaltung:** von hinten (oder betäubt), höchstens ${RULES.takedownRange} px, Masse unter ${RULES.takedownMass}, Gegner nicht im Alarm; in Schleich-Einsätzen, drinnen oder bei ahnungslosen Gegnern. +${RULES.finisherStyle[1]} Stil.`);
L(`- **Taktik-Modus:** Zeit läuft mit ${p(RULES.tactic[0])}, Energie reicht ${RULES.tactic[1]} s, lädt in ${RULES.tacticRegen} s voll, Start ab ${p(RULES.tacticMin)} Energie. Bis zu ${B.tacticSlots} Aktionen (Dash, Hieb, Gadget, Hack). Geplante Hiebe schalten ahnungslose oder halb besiegte Gegner (≤ ${p(RULES.planTakedownHp)} Leben) lautlos aus, sonst ×${n(RULES.planSlash)}.`);
L(`- **Hacken:** ${n(RULES.hackTime)} s / Hack-Tempo. Gehackte Gegner kämpfen ${RULES.hackedTime} s für Byte. Türen, Lichter, Terminals, Geschütztürme, Kameras.`, '');
L('### Schleichen', '');
L(`- Entdeckung steigt mit \`${n(RULES.detectRate[0])} · Sicht\` pro Sekunde (×${RULES.detectRate[1]} während Alarm), Sicht = 1 bis 3 je nach Nähe; sinkt um ${n(RULES.detectDecay)}/s. Ab voller Anzeige Alarm (${ALARM_COOLDOWN} s Nachlauf), alle Gegner im Umkreis von ${RULES.alarmRadius} px kommen.`);
L(`- Im Dunkeln (gehackte Lichter) sehen Wachen nur ${p(RULES.darkVision)} so weit; Tarnung kürzt die Sichtweite. Ganz nah (unter ${RULES.hearRange} px) hören sie Schritte. Rauch und Störsender blenden.`);
L(`- Byte läuft im Schleich-Einsatz ohne Alarm mit ${p(RULES.stealthMove)} Tempo.`, '');

// ====================================================================================== Status
L('## Statuseffekte', '');
L('Alle Dauern wachsen mit Statusstärke (Talente, Implantate). Wächter: Betäubung nur zu ' + p(RULES.bossStun) + ', nicht hackbar.', '');
head(['Status', 'Wirkung']);
row([statusName('stun', 'de'), 'kann nicht handeln; bricht Kopiervorgänge ab']);
row([statusName('shock', 'de'), `alle ${n(SHOCK_TICK)} s ×${n(RULES.shockDot)} Schaden; springt auf einen Nachbarn (bis ${SHOCK_JUMP} px) mit ${p(RULES.shockSpread[0])} der Restdauer über, solange die Ladung über ${n(RULES.shockMinCharge)} liegt (jeder Sprung ×${n(RULES.shockSpread[1])})`]);
row([statusName('overload', 'de'), `stapelt; bei ${OVERLOAD_MAX} Stapeln Explosion (Radius ${RULES.overloadBlast[0]}, ×${n(RULES.overloadBlast[1])}, nicht blockbar)`]);
row([statusName('hacked', 'de'), 'kämpft für Byte, vergisst Alarm, kopiert nicht']);
row([statusName('slow', 'de'), 'langsamer']);
row([statusName('marked', 'de'), `+${p(RULES.markedMul - 1)} Schaden, +${p(RULES.markedCrit)} Krit-Chance, Zielhilfe bevorzugt`]);
row([statusName('reset', 'de'), 'kopiert sich nicht mehr, laufende Kopie bricht ab, Elite-Affixe fallen weg']);
L();

// ====================================================================================== Katanas
L('## Katanas', '');
L(`Zwei Katanas sind ausgerüstet, Wechsel jederzeit. Evolution II und III kosten Einsatzpunkte (je Treffer +1) und Datenfragmente; der Grundschaden steigt auf ${EVO_DMG.map((v) => '×' + n(v)).join(' / ')}.`, '');
head(['Katana', 'Seltenheit', 'Schaden', 'Tempo', 'Reichweite', 'Krit', 'Klinge', 'Herkunft', 'Evolution II', 'Evolution III']);
for (const k of KATANAS) row([`**${kn(k.id)}**`, `${RARITY_SHAPES[k.rarity]} ${T('rar.' + k.rarity)}`, k.dmg, n(k.speed), n(k.reach), p(k.crit), k.blade, katanaSource(k.id), `${k.evoCost[0].use} Einsatz, ${k.evoCost[0].frags} Frag.`, `${k.evoCost[1].use} Einsatz, ${k.evoCost[1].frags} Frag.`]);
L();
L('Tempo < 1 heißt schneller. Seltenheitsfarben (normal / Farbschwäche-Hilfe) und Klingenfarbe:', '');
head(['Seltenheit', 'Kennung', 'Symbol', 'Farbe', 'Farbschwäche', 'Klingenstrom']);
RARITY_IDS.forEach((r, i) => row([T('rar.' + i), r, RARITY_SHAPES[i], `\`${hex6(RARITY_COLORS.normal[i])}\``, `\`${hex6(RARITY_COLORS.cb[i])}\``, `\`${hex6(BLADE_COLORS[i])}\``]));
L();
for (const k of KATANAS) {
  L(`### ${kn(k.id)}`, '');
  L(`${T(`k.${k.id}.desc`)}`, '');
  L(`- Passiv „${T('pas.' + k.passive.kind, { v: passiveShown(k.passive.kind, k.passive.v[0]) })}“ (\`${k.passive.kind}\`): ${k.passive.v.map((v, i) => `${T('evo.' + i)}: ${passiveRule(k.passive.kind, v, 'de')}`).join('; ')}.`);
  L(`- Grundschaden je Stufe: ${EVO_DMG.map((v) => n(k.dmg * v)).join(' / ')}.`, '');
  head(['Hieb', 'Dauer', 'Treffer bei', 'Reichweite', 'Winkel', 'Schaden', 'Vorstoß', 'Rückstoß', 'Taumeln', 'Trefferstopp', 'Wackeln', 'Weiter ab', 'Besonderes']);
  k.chain.forEach((s, i) => stepRow(`Hieb ${i + 1}`, s));
  for (const key of ['heavy', 'launcher', 'air', 'slam', 'swap'] as const) stepRow(STEP_NAMES[key], k[key]);
  L();
  head(['Fähigkeit', 'Abklingzeit', T('evo.0'), T('evo.1'), T('evo.2')]);
  const sk = (s: SkillDef, ult: boolean) => {
    const st = [0, 1, 2].map((e) => skillAt(s, e));
    row([`${ult ? '★ ' : ''}**${skillName(s, ult)}** (\`${s.kind}\`)`, ult ? 'Ult-Leiste' : `${n(s.cd)} s`, params(st[0]), params(st[1], st[0]), params(st[2], st[1])]);
  };
  for (const s of k.skills) sk(s, false);
  sk(k.ult, true);
  L();
}

// ====================================================================================== Gadgets
L('## Gadgets', '');
L(`Zwei Gadgets sind ausgerüstet. Stufe 2 und 3 kosten ${GADGET_COST.slice(1).join(' und ')} Datenfragmente (\`GADGET_COST\`). Abklingzeit lädt je eine Ladung nach (schneller mit Gadget-Abklingzeit). Gadgets mit ◐ helfen beim Schleichen.`, '');
L('> Hinweis: Die Felder `price` und `upCost` in `src/data/gadgets.ts` werden von der Kampagne derzeit nicht gelesen.', '');
head(['Gadget', 'Herkunft', 'Stärke bedeutet', 'Abklingzeit', 'Ladungen', 'Stärke', 'Radius', 'Dauer']);
for (const g of GADGETS) row([`**${gn(g.id)}**${g.stealth ? ' ◐' : ''}`, gadgetSource(g.id), gadgetPower(g.id, 'de'), g.cd.map((v) => n(v)).join(' / '), g.charges.join(' / '), g.power.map((v) => n(v)).join(' / '), g.radius.join(' / '), g.dur.map((v) => n(v)).join(' / ')]);
L();
for (const g of GADGETS) L(`- **${gn(g.id)}:** ${T(`g.${g.id}.desc`)}`);
L();

// ====================================================================================== Gegner
L('## Gegner', '');
L(`Leben × Schwierigkeit × (1 + ${n(RULES.ngEnemyHp)} · NG+); Elite × ${n(RULES.eliteHp)} Leben und ×${RULES.eliteLoot} Erfahrung und Credits. Rüstung: Schaden × (1 − Rüstung). Standfestigkeit: Treffer mit \`Taumeln · 40 + Rückstoß · 0,08\` darunter lassen den Gegner nicht taumeln. Kopieren: Sekunden bis zur nächsten Kopie (× 0,8–1,25 Zufall, schneller mit Infektion und Schwierigkeit).`, '');
head(['Gegner', 'Rolle', 'Akt', 'Leben', 'Tempo', 'Größe', 'Masse', 'Rüstung', 'Standfest', 'Kopiert alle', 'Sicht', 'XP', 'Credits', 'Besonderes']);
for (const e of ENEMIES) {
  const sp = [e.fly ? 'fliegt' : '', e.shield ? 'Frontschild' : '', e.hackable ? 'hackbar' : '', e.splitInto ? `zerfällt in ${e.splitInto.n}× ${en(e.splitInto.id)}` : ''].filter(Boolean).join(', ') || '–';
  row([`**${en(e.id)}** (\`${e.id}\`)`, roleText(e.role, 'de'), e.act, e.hp, e.speed, e.r, n(e.mass), p(e.armor), e.poise, e.copy ? `${n(e.copy)} s` : '–', e.vision ? `${e.vision.range} px, ${e.vision.fov}°` : '–', e.xp, e.credits, sp]);
}
L();
L('### Angriffe', '');
for (const e of ENEMIES.filter((x) => x.attacks.length)) L(`- **${en(e.id)}:** ${e.attacks.map(enemyAttack).join('; ')}`);
L();
L(`Beute: Datenfragment mit ${p(RULES.fragDrop[0])} (Elite, ${RULES.fragDrop[4]} Stück), ${p(RULES.fragDrop[2])} (ab ${RULES.fragDrop[1]} XP) oder ${p(RULES.fragDrop[3])}; Heilung (+${RULES.hpDrop[1]}) mit ${p(RULES.hpDrop[0])}.`, '');
L('### Elite-Affixe', '');
L(`Elite-Chance je Welle: siehe [Einsätze](#einsätze), dazu + ${p(RULES.waveInfElite)} × Infektion. Ein Elite hat ein zufälliges Affix; Farbe = Schein und Lebensbalken.`, '');
head(['Affix', 'Leben', 'Tempo', 'Rüstung', 'Kopieren', 'Farbe']);
for (const a of AFFIX_IDS) { const f = AFFIXES[a]; row([a, '×' + n(f.hp), '×' + n(f.speed), f.armor ? '+' + p(f.armor) : '–', f.copy !== 1 ? `× ${n(f.copy)} Zeit` : '–', `\`${hex6(f.color)}\``]); }
L();
L('`exploding` hinterlässt beim Tod eine Explosion, `vampiric` heilt sich. Zurücksetzen (Nullpunkt) entfernt Affixe.', '');

// ====================================================================================== Wächter
L('## Wächter', '');
L(`Jede Phase beginnt unter dem genannten Lebensanteil. Beim Phasenwechsel ist der Wächter ${n(RULES.bossPhaseTime)} s fast unverwundbar (Rüstung ${p(RULES.bossPhaseArmor)}) und stößt Byte weg. Solange Relais stehen, hat er ${p(RULES.bossRelayArmor)} Rüstung; fallen alle, liegt er ${RULES.bossShieldOpen} s (bzw. die Lücke des Angriffs) offen. Lücken setzen die Rüstung auf 0. Angriffe kommen reihum mit etwas Zufall, nie zweimal derselbe direkt hintereinander.`, '');
for (const b of BOSSES) {
  const m = MISSIONS.find((x) => x.boss === b.id);
  L(`### ${bn(b.id)} (\`${b.id}\`)`, '');
  L(`${T(`b.${b.id}.desc`)}`, '');
  L(`- ${b.hp} Leben, Größe ${b.r}, Grundrüstung ${p(b.armor)}, Wunschabstand ${b.range ? b.range + ' px' : 'steht still'}, Arena \`${b.arena}\`, Musik \`${b.music}\`.`);
  L(`- Beute: ${b.credits} Credits, ${b.frags} Fragmente${m ? `; Einsatz ${m.id} „${mn(m.id)}“ (${dn(m.district)})` : ''}.`);
  b.phases.forEach((ph, i) => {
    L(`- **Phase ${i + 1}** (unter ${p(ph.below)} Leben${i > 0 && KEYS.has(`b.${b.id}.p${i}`) ? `, „${T(`b.${b.id}.p${i}`)}“` : ''}): Tempo ${ph.speed}, Pause ${n(ph.pause)} s`);
    for (const a of ph.attacks) L(`  - ${bossAttack(a)}`);
  });
  L();
}

// ====================================================================================== Schwierigkeit
L('## Schwierigkeitsgrade', '');
head(['Stufe', 'Gegner-Leben', 'Gegner-Schaden', 'Byte-Schaden', 'Kopieren', 'Angriffstempo', 'Belohnung', 'Beschreibung']);
for (const d of DIFFICULTIES) row([`**${T('diff.' + d.id)}**`, '×' + n(d.enemyHp), '×' + n(d.enemyDmg), '×' + n(d.playerDmg), '×' + n(d.copy), '×' + n(d.aggression), '×' + n(DIFF_REWARD[d.id as keyof typeof DIFF_REWARD]), T(`diff.${d.id}.desc`)]);
L();

// ====================================================================================== Bezirke
L('## Bezirke', '');
head(['Bezirk', 'ab Akt', 'Thema', 'Start-Infektion', 'Nachbarn', 'Befreiung', 'Händler']);
for (const d of DISTRICTS) {
  const perk = d.liberate.perk ? `, dauerhaft ${T('perk.' + d.liberate.perk)}` : '';
  row([`**${dn(d.id)}** (\`${d.id}\`)`, DISTRICT_ACT[d.id] ?? 1, d.theme, `${d.startInfection} %`, d.neighbors.map(dn).join(', '), `${d.liberate.credits} Credits, ${d.liberate.frags} Fragmente${perk}`, d.trader ? 'ja' : '–']);
}
L();
for (const d of DISTRICTS) L(`- **${dn(d.id)}:** ${T(`d.${d.id}.desc`)}`);
L();

// ====================================================================================== Einsätze
L('## Einsätze', '');
L(`${MISSIONS.length} Story-Einsätze in 4 Akten. Ein Akt öffnet, wenn alle Einsätze des vorigen erledigt sind; der erste Einsatz eines Akts braucht Kern-Schlüssel. Jede Herausforderung gibt beim ersten Erfüllen +${RULES.challengeBonus[0]} Credits und +${RULES.challengeBonus[1]} Fragmente je Akt. Sieg senkt die Infektion des Bezirks um den Säuberungswert (Wertung S: ×${n(RULES.sRankCleanse)}).`, '');
for (const a of [1, 2, 3, 4] as const) {
  L(`### Akt ${a}: ${T('act.' + a)}`, '');
  head(['#', 'Einsatz', 'Bezirk', 'Art', 'Umfang', 'Zielzeit', 'Schlüssel', 'Belohnung', 'Säubert', 'Herausforderungen']);
  for (const m of MISSIONS.filter((x) => x.act === a)) row([m.id, `**${mn(m.id)}**`, dn(m.district), typeText(m), sizeText(m), mmss(m.par), m.keys || '–', rewardText(m.reward), m.cleanse, m.challenges.map((c) => challenge(c, m)).join(' · ')]);
  L();
  const mix = MISSIONS.find((x) => x.act === a && x.type === 'waves')!.mix;
  const smix = MISSIONS.find((x) => x.act === a && x.type === 'stealth')!.mix;
  L(`Kampf-Mischung (Gewichte): ${mix.map(([id, w]) => `${en(id)} ${w}`).join(', ')}.`, '');
  L(`Schleich-Mischung: ${smix.map(([id, w]) => `${en(id)} ${w}`).join(', ')}.`, '');
}
L('### Wellen', '');
L(`Säuberungen bauen ihre Wellen aus der Mischung: Größe \`round(${RULES.waveSize[0]} + ${n(RULES.waveSize[1])} · Welle + ${n(RULES.waveSize[2])} · Akt)\` (Welle ab 0), Elite-Chance \`min(${p(RULES.waveElite[0])}, ${p(RULES.waveElite[1])} · Welle + ${p(RULES.waveElite[2])} · (Akt − 1))\`. Die nächste Welle kommt, wenn alle Gegner besiegt sind oder nach ${RULES.waveDelay} s. Verteidigung, Verfolgung und Wettlauf schicken Wellen ohne Ende (Verfolgung alle ${RULES.chaseDelay} s, Wettlauf alle ${RULES.raceDelay} s).`, '');
head(['Einsatz', 'Wellengrößen (Elite-Chance)']);
for (const m of MISSIONS.filter((x) => x.type === 'waves')) row([`${m.id} ${mn(m.id)}`, buildWaves(m.mix, m.size, m.act, 1).map((w) => `${w.groups.reduce((s, [, c]) => s + c, 0)} (${p(w.elite ?? 0)})`).join(', ')]);
L();
L('### Einsatzarten', '');
for (const ty of ['waves', 'stealth', 'chase', 'race', 'defense', 'boss', 'training', 'endless']) L(`- **${T('mt.' + ty)}:** ${T(`mt.${ty}.desc`)}`);
L(`- Verfolgung: Der Kurier hat sein Grundleben × (1 + ${n(RULES.courierHp)} · Akt²). Wettlauf: ${RULES.raceCheckpoints[0]}–${RULES.raceCheckpoints[1]} Kontrollpunkte, Zeit = Zielzeit × ${n(RULES.raceLimit)}.`, '');
L('### Wertung', '');
L(`Punkte bis ${RULES.score.time + RULES.score.noDamage + RULES.score.style + RULES.score.combo}: Zeit (bis ${RULES.score.time}, Zielzeit / Zeit, höchstens ×1,2), wenig Schaden (bis ${RULES.score.noDamage}); Kampf: Stil (bis ${RULES.score.style}) und Kombo (bis ${RULES.score.combo}); Schleichen: unentdeckt (${RULES.score.undetected}), ohne Alarm (bis ${RULES.score.noAlarm}), Takedowns (bis ${RULES.score.takedowns}).`, '');
head(['Wertung', 'S', 'A', 'B', 'C', 'D']);
row(['ab Punkten', ...RULES.rankAt.map(String), '0']);
L();
L('### Bezirks-Einsätze', '');
L(`Wiederholbar in jedem offenen Bezirk. Die Art wechselt mit jedem Abschluss; Stärke nach Akt (mindestens der Akt des Bezirks), Belohnung steigt mit der Infektion (\`× (1 + Infektion/100)\`). Jeder ${RULES.opKeyEvery}. gibt einen Kern-Schlüssel. Säubert ${districtOp('markt', 1, 0, 0).cleanse}.`, '');
head(['Nr.', 'Art', 'Schlüssel']);
for (let i = 0; i < 6; i++) { const o = districtOp('markt', 1, i, 0); row([i + 1, typeText(o), o.reward.keys ? 'ja' : '–']); }
L();
head(['Akt', 'Credits bei 0 % / 50 % / 100 %', 'Fragmente bei 0 % / 50 % / 100 %', 'Säuberung: Wellen', 'Verteidigung', 'Wettlauf']);
for (const a of [1, 2, 3, 4]) {
  const r = [0, 50, 100].map((inf) => districtOp('markt', a, 0, inf).reward);
  row([a, r.map((x) => x.credits).join(' / '), r.map((x) => x.frags).join(' / '), districtOp('markt', a, 0, 0).size, `${districtOp('markt', a, 1, 0).size} s`, `${districtOp('markt', a, 4, 0).size} Punkte, ${mmss(districtOp('markt', a, 4, 0).par)}`]);
}
L();

// ====================================================================================== Infektion
L('## Infektion und ECHO-Schübe', '');
L(`- Jeder Bezirk startet mit seiner Infektion (siehe [Bezirke](#bezirke)), offen ab dem genannten Akt. Bei 0 % ist er befreit: einmalige Belohnung, dazu der Dauerbonus (${Object.entries(RULES.perks).map(([d, st]) => `${dn(d)}: ${statLine(st)}`).join('; ')}).`);
L(`- Nach jedem ${PUSH_EVERY}. Einsatz (auch bei Niederlage) steigt die Infektion in ${RULES.pushCount[0]} offenen Bezirken (ab Akt ${RULES.pushCount[1]}: ${RULES.pushCount[0] + 1}) um ${RULES.push[0]}–${RULES.push[1]} % (+${RULES.push[2]} je NG+). Nachbarn stark befallener Bezirke werden bevorzugt (Gewicht 1 + Summe Nachbar-Infektion / ${RULES.pushWeight}).`);
L(`- Befreite Bezirke sind geschützt, solange kein Nachbar ${RULES.pushOverrun} % oder mehr hat; trifft sie ein Schub, sind sie nicht mehr befreit.`);
L(`- Infektion im Einsatz: Kopieren × (1 + ${n(RULES.copyRate[0])} · Infektion), Elite-Chance + ${p(RULES.waveInfElite)} · Infektion.`);
L(`- Händler: nur solange ein Händler-Bezirk unter ${RULES.traderMaxInfection} % liegt; ${RULES.traderStock} Implantate im Angebot (Seltenheit bis zum aktuellen Akt), wechselt nach jedem Einsatz.`, '');

// ====================================================================================== Talente
L('## Talente', '');
L(`Ein Punkt je Stufe. Stufe 1–4 eines Asts öffnen ab ${TIER_NEED.slice(1).join(' / ')} Punkten im Ast. Zurücksetzen kostet ${RULES.respecBase} + ${RULES.respecPerLevel} · Stufe Credits.`, '');
for (const br of ['blade', 'volt', 'tech'] as const) {
  L(`### ${T('branch.' + br)} – ${T(`branch.${br}.desc`)}`, '');
  head(['Talent', 'Stufe', 'Ränge', 'je Rang', 'Voraussetzung']);
  for (const tl of TALENTS.filter((x) => x.branch === br)) row([`**${T(`t.${tl.id}.name`)}**`, tl.tier, tl.max, T('stat.' + tl.stat, { v: statVal(tl.stat, tl.v) }), tl.req ? T(`t.${tl.req}.name`) : '–']);
  L();
}

// ====================================================================================== Implantate, Werkstatt
L('## Implantate', '');
L('Beim Händler gegen Credits; jedes Implantat nur einmal.', '');
head(['Implantat', 'Seltenheit', 'Werte', 'Preis']);
for (const i of IMPLANTS) row([`**${T(`imp.${i.id}.name`)}**`, T('rar.' + i.rarity), statLine(i.stats), i.price]);
L();
L('## Werkstatt', '');
head(['Upgrade', 'je Stufe', 'Stufen', 'Preise', 'Summe']);
for (const u of UPGRADES) row([`**${T(`up.${u.id}.name`)}**`, T('stat.' + u.stat, { v: statVal(u.stat, u.v) }), u.max, u.cost.join(' / '), u.cost.reduce((a, b) => a + b, 0)]);
L();

// ====================================================================================== Währungen
L('## Währungen und Belohnungen', '');
head(['Währung', 'Wofür', 'Woher']);
row([T('ui.credits'), 'Werkstatt, Implantate, Talente zurücksetzen', 'Gegner, Einsätze, Herausforderungen, Befreiung, Erfolge']);
row([T('ui.frags'), 'Katana-Evolution, Gadget-Stufen, Kern-Schlüssel', 'Gegner (selten), Einsätze, Herausforderungen, Befreiung']);
row([T('ui.keys'), 'Erster Einsatz eines neuen Akts', `Wächter, jeder 4. Bezirks-Einsatz, Nachtschicht (${KEY_PRICE} Fragmente)`]);
L();
L(`- Beute: Jeder besiegte Gegner lässt ${p(RULES.lootCredits)} seiner Credits als Münzen fallen (Elite ×${RULES.eliteLoot}), dazu Fragmente und Heilung (siehe [Kampfregeln](#kampfregeln)). Ab ${n(RULES.pickup[0])} s nach dem Fallen zieht ein Magnet im Umkreis von ${RULES.pickup[1]} px die Beute an; sie fliegt mit mindestens ${RULES.pickup[2]} px/s (Byte läuft ${BASE_STATS.speed}) und bleibt dran, bis Byte sie hat (Abstand ${RULES.pickup[3]} px). Liegengelassene Beute blinkt und verfällt nach ${RULES.pickup[4]} s. Bei Sieg fliegt alles, was noch liegt, zu Byte.`);
L(`- Sieg: Erfahrung \`(${RULES.xpBase[0]} · Kills + ${RULES.xpBase[1]} · Finisher + ${RULES.xpBase[2]} · Takedowns + Zeit/${RULES.xpBase[3]} + ${RULES.winXp[0]} + ${RULES.winXp[1]} · Akt) × Erfahrung × Belohnung\`, Credits \`(Einsatz-Credits × Credits-Bonus + Beute-Credits) × Belohnung\` (Beute-Credits enthalten den Credits-Bonus schon), Fragmente \`(Einsatz-Fragmente + Beute-Fragmente) × Belohnung\`.`);
L(`- Belohnung = Schwierigkeit × (1 + ${n(RULES.ngReward)} · NG+).`);
L(`- Niederlage: ${p(RULES.loss)} der Erfahrung ohne Bonus; eingesammelte Beute (Credits, Fragmente) bleibt.`);
L(`- Akten (Lore): ${LORE.length}, freigeschaltet durch Story-Einsätze.`, '');

// ====================================================================================== NG+ und Endlos
L('## Neues Spiel+ und Endlos-Netz', '');
L(`- **Neues Spiel+:** Ausrüstung, Stufe, Talente, Erfolge bleiben; Einsätze, Stadt, Infektion und Schlüssel beginnen neu. Je NG+-Stufe: Gegner-Leben +${p(RULES.ngEnemyHp)}, Gegner-Schaden +${p(RULES.ngEnemyDmg)}, Kopieren +${p(RULES.copyRate[1])}, ECHO-Schübe +${RULES.push[2]} %, Belohnung +${p(RULES.ngReward)}.`);
const em = endlessMission(4, 1);
L(`- **Endlos-Netz:** ${RULES.endlessWaves[0]} Wellen aus der Mischung des erreichten Akts (Wellenstärke wie Akt + ${RULES.endlessWaves[1]}), die sich wiederholen; jede Minute ${p(RULES.endlessGrowth)} mehr Gegner. Zielzeit ${mmss(em.par)}, keine Einsatz-Belohnung außer der Beute; Bestenliste nach Welle.`, '');

// ====================================================================================== Erfolge
L('## Erfolge', '');
head(['Erfolg', 'Bedingung', 'Credits', 'Geheim']);
for (const a of ACHIEVEMENTS) row([`**${T(`a.${a.id}.name`)}**`, achText(a), a.reward, a.secret ? 'ja' : '–']);
L();

writeFileSync(join(ROOT, 'docs/DESIGN.md'), out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');
console.log(`docs/DESIGN.md geschrieben (${out.length} Zeilen)`);
