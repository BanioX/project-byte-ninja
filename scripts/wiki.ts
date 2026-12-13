/**
 * Spieler-Wiki aus den Spieldaten, zweisprachig: wiki/README.md (Startseite), wiki/de/*.md, wiki/en/*.md, Bilder in wiki/img/.
 * Namen und Beschreibungen kommen aus src/i18n (setLang), Zahlen aus src/data und src/core (über scripts/doclib.ts),
 * Bilder aus der echten Grafik-Pipeline (scripts/artshots.ts). Keine Zeitstempel, kein Zufall.
 *
 *   npm run wiki         wiki/ neu schreiben (alte Dateien werden entfernt)
 *   npm run wiki:check   nichts schreiben; Exit 1 und Liste der Abweichungen, wenn wiki/ nicht zum Stand passt (CI)
 *
 * --check vergleicht Markdown Zeichen für Zeichen und PNG-Bilder nach Inhalt (Kopf IHDR + entpackte Bilddaten), damit
 * eine andere zlib-Version mit anderer Kompression keinen Fehlalarm auslöst. Überzählige Dateien in wiki/ zählen auch.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { inflateSync } from 'node:zlib';
import { setLang, t, allKeys } from '../src/i18n';
import { KATANAS, EVO_DMG, skillAt } from '../src/data/katanas';
import { GADGETS } from '../src/data/gadgets';
import { ENEMIES, AFFIXES, AFFIX_IDS } from '../src/data/enemies';
import { BOSSES } from '../src/data/bosses';
import { DISTRICTS, DISTRICT_ACT } from '../src/data/districts';
import { MISSIONS, districtOp, endlessMission } from '../src/data/missions';
import { TALENTS, TIER_NEED, IMPLANTS, UPGRADES, ACHIEVEMENTS, GADGET_COST, implantSlotsFor } from '../src/data/progression';
import { type AttackStep, type SkillDef, type SkillParams, type BossAttack, type EnemyAttack, type MissionDef, type ChallengeDef, type AchievementDef, type KatanaDef, type EnemyDef } from '../src/core/types';
import { DIFFICULTIES } from '../src/core/world';
import { DIFF_REWARD, PUSH_EVERY, KEY_PRICE } from '../src/core/campaign';
import { RANKS, RANK_AT, RANK_BONUS } from '../src/core/damage';
import { OVERLOAD_MAX, SHOCK_TICK } from '../src/core/status';
import { COPY_TIME } from '../src/core/ai';
import { xpFor, fresh } from '../src/core/save';
import { DEFAULT_KEYS, keyLabel } from '../src/input/keys';
import { RARITY_SHAPES } from '../src/art/palette';
import { RULES, ROOT, num, pct, statVal, mmss, flagText, passiveRule, passiveShown, roleText, attackName, statusName, SKILL_PARAMS, gadgetPower, AFTERIMAGE, statLabel, hex6, type Lang } from './doclib';
import { wikiPictures, type Pic } from './artshots';

const CHECK = process.argv.includes('--check');
const WIKI = join(ROOT, 'wiki');
/** Pfad relativ zu wiki/ → Inhalt */
const files = new Map<string, string | Buffer>();

// ====================================================================================== Seiten
interface PageDef { id: string; file: Record<Lang, string>; title: Record<Lang, string>; build: (c: Ctx) => void }
const PAGES: PageDef[] = [];
const page = (id: string, de: [string, string], en: [string, string], build: (c: Ctx) => void) =>
  PAGES.push({ id, file: { de: de[0], en: en[0] }, title: { de: de[1], en: en[1] }, build });

/** Alles, was eine Seite zum Schreiben in einer Sprache braucht */
interface Ctx {
  lang: Lang; de: boolean;
  /** Spieltext; fehlt der Schlüssel in dieser Sprache, bricht die Erzeugung ab */
  T: (key: string, p?: Record<string, string | number>) => string;
  x: (de: string, en: string) => string;
  n: (v: number, d?: number) => string;
  p: (v: number) => string;
  L: (...s: string[]) => void;
  row: (cells: (string | number)[]) => void;
  head: (cells: string[]) => void;
  link: (id: string, text?: string) => string;
  /** Bild einbinden; scale = Anzeige-Vergrößerung (Standard: wie gespeichert), immer ganzzahlig, damit Pixel scharf bleiben */
  img: (name: string, alt: string, scale?: number) => string;
}

const PICS: Map<string, Pic> = wikiPictures();
const usedPics = new Set<string>();

function makeCtx(lang: Lang, out: string[]): Ctx {
  setLang(lang);
  const keys = new Set(allKeys(lang));
  const T = (key: string, p?: Record<string, string | number>): string => {
    if (!keys.has(key)) throw new Error(`Text fehlt in src/i18n (${lang}): ${key}`);
    return t(key, p);
  };
  const L = (...s: string[]) => { if (!s.length) out.push(''); else out.push(...s); };
  const row = (cells: (string | number)[]) => L('| ' + cells.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ') + ' |');
  return {
    lang, de: lang === 'de', T, L, row,
    x: (de, en) => (lang === 'de' ? de : en),
    n: (v, d = 2) => num(v, lang, d),
    p: (v) => pct(v, lang),
    head: (cells) => { row(cells); L('|' + cells.map(() => '---').join('|') + '|'); },
    link: (id, text) => { const pg = PAGES.find((x) => x.id === id)!; return `[${text ?? pg.title[lang]}](${pg.file[lang]}.md)`; },
    img: (name, alt, scale) => {
      const pic = PICS.get(name);
      if (!pic) throw new Error('Bild fehlt: ' + name);
      usedPics.add(name);
      const s = Math.min(scale ?? pic.scale, pic.scale);
      const w = (pic.w / pic.scale) * s, h = (pic.h / pic.scale) * s;
      return `<img src="../img/${name}.png" alt="${alt.replace(/"/g, '')}" width="${w}" height="${h}">`;
    },
  };
}

// ====================================================================================== gemeinsame Bausteine
const B = RULES.base;
const keyName = (c: Ctx, code: string): string => (code.startsWith('Mouse') || code === 'Space' ? c.T('key.' + code) : keyLabel(code));
const key1 = (c: Ctx, action: keyof typeof DEFAULT_KEYS): string => keyName(c, DEFAULT_KEYS[action][0]);
const kn = (c: Ctx, id: string) => c.T(`k.${id}.name`);
const en = (c: Ctx, id: string) => c.T(`e.${id}.name`);
const bn = (c: Ctx, id: string) => c.T(`b.${id}.name`);
const dn = (c: Ctx, id: string) => c.T(`d.${id}.name`);
const mn = (c: Ctx, id: string) => c.T(`m.${id}.name`);
const gn = (c: Ctx, id: string) => c.T(`g.${id}.name`);
const stat = (c: Ctx, k: string, v: number) => c.T('stat.' + k, { v: statVal(k, v, c.lang) });
const statLine = (c: Ctx, stats: Record<string, number>) => Object.entries(stats).map(([k, v]) => stat(c, k, v)).join(', ');
const challenge = (c: Ctx, ch: ChallengeDef, m: MissionDef) => c.T('ch.' + ch.kind, { v: ch.v, t: mmss(ch.v || m.par) });
const achText = (c: Ctx, a: AchievementDef) => (a.secret ? c.T(`a.${a.id}.desc`) : c.T('ak.' + a.kind, { n: a.goal }));
const typeText = (c: Ctx, m: MissionDef) => c.T('mt.' + m.type) + (m.goal ? ` (${c.T('goal.' + m.goal)})` : '');
/** englische Ordnungszahl: 1st, 2nd, 3rd, 4th */
const ord = (v: number): string => v + (v % 100 >= 11 && v % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][v % 10] ?? 'th');
/** Anführungszeichen je Sprache */
const q = (c: Ctx, s: string) => (c.de ? `„${s}“` : `"${s}"`);
const rarity = (c: Ctx, r: number) => `${RARITY_SHAPES[r]} ${c.T('rar.' + r)}`;

function skillParams(c: Ctx, s: SkillParams, prev?: SkillParams): string {
  const parts: string[] = [];
  for (const k of ['dmg', 'radius', 'range', 'count', 'dur', 'speed', 'pull', 'stun'] as const) {
    const v = s[k];
    if (v === undefined || (k === 'count' && v === 0)) continue;
    const label = c.de ? SKILL_PARAMS[k][0] : SKILL_PARAMS[k][1];
    const txt = `${label}${k === 'dmg' ? '' : ' '}${c.n(v)}${k === 'dur' || k === 'stun' ? ' s' : ''}`;
    parts.push(prev && prev[k] !== v ? `**${txt}**` : txt);
  }
  if (s.status) parts.push(`${statusName(s.status, c.lang)} ${c.n(s.statusT ?? 0)} s`);
  const newFlags = (s.flags ?? []).filter((f) => !(prev?.flags ?? []).includes(f));
  for (const f of s.flags ?? []) parts.push(newFlags.includes(f) && prev ? `**+ ${flagText(f, c.lang)}**` : `+ ${flagText(f, c.lang)}`);
  return parts.join(' · ');
}
function enemyAttack(c: Ctx, a: EnemyAttack): string {
  const x = [c.x(`${a.dmg} Schaden`, `${a.dmg} damage`), c.x(`Ausholen ${c.n(a.windup)} s`, `wind-up ${c.n(a.windup)} s`), c.x(`Reichweite ${a.range}`, `range ${a.range}`), c.x(`alle ${c.n(a.cd)} s`, `every ${c.n(a.cd)} s`)];
  if (a.n) x.push(c.x(`${a.n} Geschosse`, `${a.n} projectiles`));
  if (a.r) x.push(c.x(`Radius ${a.r}`, `radius ${a.r}`));
  return `${attackName(a.kind, c.lang)} (${x.join(', ')})`;
}
function bossAttack(c: Ctx, a: BossAttack): string {
  const x: string[] = [];
  if (a.dmg) x.push(c.x(`${a.dmg} Schaden`, `${a.dmg} damage`));
  x.push(c.x(`Warnung ${c.n(a.windup)} s`, `warning ${c.n(a.windup)} s`));
  if (a.summon) x.push(`${a.n ?? 1}× ${en(c, a.summon)}`);
  else if (a.n) x.push(`${a.n}×`);
  if (a.r) x.push(c.x(`Radius ${a.r}`, `radius ${a.r}`));
  if (a.expose) x.push(c.x(`danach **${c.n(a.expose)} s offen**`, `then **open for ${c.n(a.expose)} s**`));
  return `${attackName(a.kind, c.lang, true)} (${x.join(', ')})`;
}
function rewardText(c: Ctx, r: MissionDef['reward']): string {
  return [`${r.credits} ${c.T('ui.credits')}`, `${r.frags} ${c.x('Fragmente', 'fragments')}`, r.keys ? `${r.keys} ${c.T('ui.keys')}` : '',
    r.katana ? `${c.x('Katana', 'katana')} ${kn(c, r.katana)}` : '', r.gadget ? `${c.x('Gadget', 'gadget')} ${gn(c, r.gadget)}` : '',
    r.implant ? `${c.x('Implantat', 'implant')} ${c.T(`imp.${r.implant}.name`)}` : ''].filter(Boolean).join(', ');
}
function sizeText(c: Ctx, m: MissionDef): string {
  switch (m.type) {
    case 'waves': return c.x(`${m.size} Wellen`, `${m.size} waves`);
    case 'defense': return c.x(`${m.size} s halten`, `hold ${m.size} s`);
    case 'chase': return c.x(`${m.size} s Zeit`, `${m.size} s`);
    case 'race': { const cp = Math.max(RULES.raceCheckpoints[0], Math.min(RULES.raceCheckpoints[1], m.size)); return c.x(`${cp} Kontrollpunkte, ${c.n(m.par * RULES.raceLimit, 0)} s`, `${cp} checkpoints, ${c.n(m.par * RULES.raceLimit, 0)} s`); }
    case 'stealth': { const k = m.goal === 'steal' ? 1 : Math.min(m.goal === 'rescue' ? 2 : 3, m.size); return m.goal === 'steal' ? c.x('1 Kern', '1 core') : c.x(`${k} Ziele`, `${k} targets`); }
    case 'boss': return bn(c, m.boss!);
  }
  return String(m.size);
}
const katanaSource = (c: Ctx, id: string): string => {
  if (fresh().katanas.some((k) => k.id === id)) return c.x('Startklinge', 'starting blade');
  const m = MISSIONS.find((x) => x.reward.katana === id);
  return m ? `${c.x('Einsatz', 'Mission')} ${m.id} ${q(c, mn(c, m.id))}` : '–';
};
const gadgetSource = (c: Ctx, id: string): string => {
  if (fresh().gadgets.some((g) => g.id === id)) return c.x('Start-Gadget', 'starting gadget');
  const m = MISSIONS.find((x) => x.reward.gadget === id);
  return m ? `${m.id} ${q(c, mn(c, m.id))}` : '–';
};
const STEP: Record<string, [string, string]> = { heavy: ['Schwerer Hieb', 'Heavy slash'], launcher: ['Aufwärtshieb', 'Launcher'], air: ['Lufthieb', 'Air slash'], slam: ['Stampfer', 'Slam'], swap: ['Wechselhieb', 'Swap slash'] };
function stepCells(c: Ctx, s: AttackStep, air = false): (string | number)[] {
  return [`×${c.n(s.dmg)}`, c.n(s.dur), c.n(s.range, 0), s.arc >= 360 ? c.x('rundum', 'all around') : `${c.n(s.arc, 0)}°`,
    [s.launch ? (air ? c.x('hält in der Luft', 'keeps aloft') : c.x('schleudert hoch', 'launches')) : '', s.smash ? c.x('schmettert', 'smashes down') : '', s.status ? `${statusName(s.status.id, c.lang)} ${c.p(s.status.chance)}` : ''].filter(Boolean).join(', ') || '–'];
}

// ====================================================================================== Grundlagen
page('basics', ['Grundlagen', 'Grundlagen und Steuerung'], ['Basics', 'Basics and controls'], (c) => {
  const { T, L, x, n, p, head, row, link } = c;
  L(c.img('byte', 'Byte'), '');
  L(`**${T('lore.city.title')}.** ${T('lore.city.text')}`, '');
  L(`**${T('lore.echo.title')}.** ${T('lore.echo.text')}`, '');
  L(`**${T('lore.copies.title')}.** ${T('lore.copies.text')}`, '');
  L(x(`Du spielst Byte, einen Kurier mit Visierhelm und zwei elektrischen Katanas. Du befreist ${DISTRICTS.length} Bezirke in ${MISSIONS.length} Story-Einsätzen über 4 Akte, besiegst ${BOSSES.length} Wächter und kämpfst danach im Endlos-Netz.`,
    `You play Byte, a courier with a visor helmet and two electric katanas. You free ${DISTRICTS.length} districts in ${MISSIONS.length} story missions over 4 acts, defeat ${BOSSES.length} wardens and then fight on in the Endless Net.`), '');

  L(`## ${x('Steuerung', 'Controls')}`, '');
  L(x('Alle Tasten lassen sich in den Einstellungen neu belegen. Standard:', 'Every key can be rebound in the settings. Default:'), '');
  head([x('Aktion', 'Action'), x('Tasten', 'Keys')]);
  for (const [a, ks] of Object.entries(DEFAULT_KEYS)) if (a !== 'debug') row([T('ac.' + a), ks.map((k) => `\`${keyName(c, k)}\``).join(' / ')]);
  L();
  L(T('set.padInfo'), '');
  L(`### ${x('Tipps aus dem Spiel', 'In-game tips')}`, '');
  const k = (a: keyof typeof DEFAULT_KEYS) => key1(c, a);
  for (const h of [T('hint.move', { m: 'WASD', a: k('attack') }), T('hint.dash', { d: k('dash') }), T('hint.copy'), T('hint.air', { l: k('launcher'), s: k('slam') }),
    T('hint.skills', { a: k('skill1'), b: k('skill2'), u: k('ult') }), T('hint.swap', { s: k('swap') }), T('hint.gadget', { g: k('gadget1') }), T('hint.tactic', { t: k('tactic'), i: k('interact') })]) L(`- ${h}`);
  L();
  L(x('Auf dem Handy:', 'On touch screens:'), '');
  for (const h of ['move', 'dash', 'air', 'skills', 'swap', 'gadget', 'tactic']) L(`- ${T(`hint.${h}.touch`)}`);
  L();

  L(`## ${x('Kämpfen', 'Fighting')}`, '');
  L(c.img('byte_moves', x('Byte: Stand, Laufen, Hiebe, schwerer Hieb, Aufwärtshieb, Luft, Stampfer, Dash, Hacken', 'Byte: idle, run, slashes, heavy, launcher, air, slam, dash, hack')), '');
  L(x(`- **Hiebkette:** Bis zu ${KATANAS[0].chain.length} Hiebe hintereinander. Halte den Rhythmus: Nach einem Hieb bleiben dir ${n(RULES.chainGrace)} s für den nächsten.`,
    `- **Slash chain:** Up to ${KATANAS[0].chain.length} slashes in a row. Keep the rhythm: after a slash you have ${n(RULES.chainGrace)} s for the next one.`));
  L(x(`- **Schwerer Hieb:** Angriff länger als ${n(RULES.heavyHold)} s halten. Nach ${n(RULES.heavyFull)} s voll geladen (+${p(RULES.heavyChargeBonus)} Schaden). Währenddessen bringt dich kein Treffer aus dem Takt.`,
    `- **Heavy slash:** Hold attack for more than ${n(RULES.heavyHold)} s. Fully charged after ${n(RULES.heavyFull)} s (+${p(RULES.heavyChargeBonus)} damage). Hits can't interrupt you meanwhile.`));
  L(x(`- **Luftkombo:** Der Aufwärtshieb schleudert leichte Gegner hoch (Masse unter ${RULES.launchMass}, keine Flieger, keine Wächter). Greif direkt danach an, um hinterherzuspringen: bis zu ${RULES.airHitsMax} Lufthiebe, dann schmettert der Stampfer sie zu Boden.`,
    `- **Air combo:** The launcher knocks light enemies into the air (mass below ${RULES.launchMass}, no flyers, no wardens). Attack right after to jump after them: up to ${RULES.airHitsMax} air slashes, then the slam smashes them down.`));
  L(x(`- **Katana-Wechsel:** Mitten in der Kombo gibt es einen Wechselhieb und +${RULES.swapStyle} Stil.`, `- **Katana swap:** Mid-combo you get a swap slash and +${RULES.swapStyle} style.`));
  L(x(`- **Von hinten** machen Hiebe ×${n(RULES.backMul)} Schaden. Schildträger blocken von vorn (nur ×${n(RULES.blockedMul)}).`, `- **From behind** slashes deal ×${n(RULES.backMul)} damage. Shield bearers block from the front (only ×${n(RULES.blockedMul)}).`));
  L(x(`- **Kopierer stoppen:** Rosa pulsierende Gegner kopieren sich gerade (${n(COPY_TIME)} s). Jeder kräftige Treffer, Betäuben oder ein EMP bricht das ab.`,
    `- **Stop copiers:** Pink pulsing enemies are copying themselves (${n(COPY_TIME)} s). Any solid hit, a stun or an EMP cancels it.`), '');
  L(`### ${x('Dash, perfektes Ausweichen und Overclock', 'Dash, perfect dodge and overclock')}`, '');
  L(x(`- **Dash:** ${B.dashMax} Ladungen, je ${n(B.dashCd)} s Aufladung, ${B.dashDist} px weit. Du bist ${n(RULES.dashTime + RULES.dashIframesExtra)} s unverwundbar, Gegner auf dem Weg werden geschnitten und geschockt.`,
    `- **Dash:** ${B.dashMax} charges, ${n(B.dashCd)} s recharge each, ${B.dashDist} px. You are invulnerable for ${n(RULES.dashTime + RULES.dashIframesExtra)} s, enemies in your path get cut and shocked.`));
  L(x(`- **Perfektes Ausweichen:** Dashe, wenn ein Angriff gleich trifft (höchstens ${n(RULES.warn[0])} s vorher). Dann startet **Overclock**: ${n(B.overclockDur)} s läuft alles andere mit ${p(RULES.overclockEnemySpeed)} Tempo. Dazu +${RULES.perfectGain[0]} Ultimate-Ladung, +${RULES.perfectGain[1]} Stil und eine Dash-Ladung zurück.`,
    `- **Perfect dodge:** Dash just before an attack lands (at most ${n(RULES.warn[0])} s before). This starts **overclock**: for ${n(B.overclockDur)} s everything else runs at ${p(RULES.overclockEnemySpeed)} speed. Plus +${RULES.perfectGain[0]} ultimate charge, +${RULES.perfectGain[1]} style and one dash charge back.`));
  L(x(`- **Konter:** ${n(RULES.counterWindow)} s nach einem perfekten Ausweichen springt dein nächster Hieb zum Angreifer und macht ×${n(RULES.counterMul)} Schaden.`,
    `- **Counter:** For ${n(RULES.counterWindow)} s after a perfect dodge, your next slash leaps to the attacker and deals ×${n(RULES.counterMul)} damage.`), '');
  L(`### ${x('Stil, Kombo und Ultimative', 'Style, combo and ultimate')}`, '');
  L(x(`Abwechslung bringt Stil. Derselbe Zug immer wieder bringt weniger (dreimal hintereinander nur ×${n(RULES.styleRepeat[0])}). Ein Treffer an dir kostet Stil. Jeder Rang gibt +${p(RANK_BONUS)} Schaden.`,
    `Variety earns style. Repeating the same move earns less (three times in a row only ×${n(RULES.styleRepeat[0])}). Getting hit costs style. Each rank gives +${p(RANK_BONUS)} damage.`), '');
  head([x('Rang', 'Rank'), ...RANKS]);
  row([x('ab Stil', 'from style'), ...RANK_AT.map(String)]);
  row([x('Schaden', 'Damage'), ...RANKS.map((_, i) => '+' + p(RANK_BONUS * i))]);
  L();
  L(x(`Die Kombo zählt jeden Treffer und hält ${n(B.comboKeep)} s nach dem letzten. Die Ultimative ist bereit, wenn die Leiste voll ist; Hiebe, Kills (+${n(RULES.killGain[0])}) und perfektes Ausweichen laden sie.`,
    `The combo counts every hit and lasts ${n(B.comboKeep)} s after the last one. The ultimate is ready when the bar is full; slashes, kills (+${n(RULES.killGain[0])}) and perfect dodges charge it.`), '');
  L(`### ${x('Finisher und lautlose Ausschaltung', 'Finishers and silent takedowns')}`, '');
  L(x(`- **Finisher:** Gegner unter ${p(B.finisherAt)} Leben zeigen ein gelbes Dreieck. Drück Interagieren (\`${key1(c, 'interact')}\`) oder einen schweren Hieb in der Nähe: sofort besiegt, +${RULES.finisherStyle[0]} Stil.`,
    `- **Finisher:** Enemies below ${p(B.finisherAt)} health show a yellow triangle. Press interact (\`${key1(c, 'interact')}\`) or a heavy slash nearby: instantly defeated, +${RULES.finisherStyle[0]} style.`));
  L(x(`- **Lautlos ausschalten:** Von hinten an ahnungslose (oder betäubte) Gegner heran, höchstens ${RULES.takedownRange} px, nicht bei schweren Gegnern.`,
    `- **Silent takedown:** Sneak up behind unaware (or stunned) enemies, at most ${RULES.takedownRange} px, not on heavy enemies.`), '');
  L(`### ${x('Schleichen, Taktik-Modus und Hacken', 'Stealth, tactic mode and hacking')}`, '');
  L(x(`- Wachen haben Sichtkegel: gelb = ahnungslos, orange = misstrauisch, rot = Alarm. Im Dunkeln sehen sie nur ${p(RULES.darkVision)} so weit, ganz nah (unter ${RULES.hearRange} px) hören sie dich. Bei Alarm kommen alle Gegner im Umkreis von ${RULES.alarmRadius} px.`,
    `- Guards have vision cones: yellow = unaware, orange = suspicious, red = alarm. In the dark they only see ${p(RULES.darkVision)} as far, very close (under ${RULES.hearRange} px) they hear you. On alarm every enemy within ${RULES.alarmRadius} px comes.`));
  L(x(`- **Taktik-Modus** (\`${key1(c, 'tactic')}\`): Die Zeit läuft mit ${p(RULES.tactic[0])}. Plane bis zu ${B.tacticSlots} Aktionen (Dash, Hieb, Gadget, Hack), die Byte dann ausführt. Geplante Hiebe schalten ahnungslose oder halb besiegte Gegner lautlos aus.`,
    `- **Tactic mode** (\`${key1(c, 'tactic')}\`): Time runs at ${p(RULES.tactic[0])}. Plan up to ${B.tacticSlots} actions (dash, slash, gadget, hack) that Byte then performs. Planned slashes silently take down unaware or half-beaten enemies.`));
  L(x(`- **Hacken** (${n(RULES.hackTime)} s): Türen, Lichter, Terminals, Geschütztürme, Kameras und manche Gegner. Gehackte Gegner kämpfen ${RULES.hackedTime} s für dich.`,
    `- **Hacking** (${n(RULES.hackTime)} s): doors, lights, terminals, turrets, cameras and some enemies. Hacked enemies fight for you for ${RULES.hackedTime} s.`), '');
  L(`### ${x('Kamera', 'Camera')}`, '');
  L(x(`Die Stadt ist aus Voxel-Stapeln gebaut. Mit \`${key1(c, 'rotL')}\` und \`${key1(c, 'rotR')}\` drehst du die Kamera in 45°-Schritten. Byte wird aus 16 Richtungen gezeichnet, hier acht davon:`,
    `The city is built from voxel stacks. \`${key1(c, 'rotL')}\` and \`${key1(c, 'rotR')}\` turn the camera in 45° steps. Byte is drawn from 16 directions, here are eight of them:`), '');
  L(c.img('byte_turn', x('Byte aus acht Richtungen', 'Byte from eight directions')), '');
  L(x(`Weiter: ${link('katanas')}, ${link('status')}, ${link('missions')}.`, `Next: ${link('katanas')}, ${link('status')}, ${link('missions')}.`));
});

// ====================================================================================== Katanas
page('katanas', ['Katanas', 'Katanas'], ['Katanas', 'Katanas'], (c) => {
  const { L, x, n, p, head, row } = c;
  L(x(`Du trägst zwei Katanas und wechselst jederzeit (\`${key1(c, 'swap')}\`). Jede Klinge hat eigene Hiebe, ein Passiv, zwei Fähigkeiten und eine Ultimative. Im Unterschlupf entwickelst du sie zweimal weiter: Evolution kostet Einsatzpunkte (jeder Treffer mit der Klinge zählt) und Datenfragmente. Der Grundschaden steigt auf ${EVO_DMG.map((v) => '×' + n(v)).join(' / ')}, Fähigkeiten werden stärker und bekommen neue Effekte (**fett** = neu in dieser Stufe).`,
    `You carry two katanas and swap at any time (\`${key1(c, 'swap')}\`). Each blade has its own slashes, a passive, two skills and an ultimate. In the hub you evolve them twice: evolution costs usage points (every hit with the blade counts) and data fragments. Base damage rises to ${EVO_DMG.map((v) => '×' + n(v)).join(' / ')}, skills grow stronger and gain new effects (**bold** = new at this stage).`), '');
  L(x('Die Farbe der Klinge zeigt die Seltenheit; daneben steht immer ein Symbol, damit es auch ohne Farbsehen klappt.', 'The blade colour shows the rarity; a symbol always sits next to it, so it works without colour vision too.'), '');
  head(['', x('Katana', 'Katana'), x('Seltenheit', 'Rarity'), x('Schaden', 'Damage'), x('Tempo', 'Speed'), x('Reichweite', 'Reach'), x('Krit', 'Crit'), x('Herkunft', 'Source')]);
  for (const k of KATANAS) row([c.img('k_' + k.id, kn(c, k.id), 2), `**${kn(c, k.id)}**`, rarity(c, k.rarity), k.dmg, `×${n(k.speed)}`, `×${n(k.reach)}`, p(k.crit), katanaSource(c, k.id)]);
  L();
  L(x('Tempo unter 1 heißt schnellere Hiebe.', 'Speed below 1 means faster slashes.'), '');
  for (const k of KATANAS) katanaSection(c, k);
});
function katanaSection(c: Ctx, k: KatanaDef): void {
  const { T, L, x, n, head, row } = c;
  L(`## ${kn(c, k.id)}`, '');
  L(c.img('k_' + k.id, kn(c, k.id)), '');
  L(`*${rarity(c, k.rarity)}* – ${T(`k.${k.id}.desc`)}`, '');
  L(`- **${x('Passiv', 'Passive')}: ${T('pas.' + k.passive.kind, { v: passiveShown(k.passive.kind, k.passive.v[0]) })}**`);
  k.passive.v.forEach((v, i) => L(`  - ${T('evo.' + i)}: ${passiveRule(k.passive.kind, v, c.lang)}`));
  L(`- ${x('Grundschaden', 'Base damage')}: ${EVO_DMG.map((v, i) => `${T('evo.' + i)} ${n(k.dmg * v)}`).join(' · ')}`);
  L(`- ${x('Evolution', 'Evolution')}: ${k.evoCost.map((e, i) => `${T('evo.' + (i + 1))} ${x(`${e.use} Einsatzpunkte, ${e.frags} Fragmente`, `${e.use} usage points, ${e.frags} fragments`)}`).join(' · ')}`, '');
  head([x('Fähigkeit', 'Skill'), x('Abklingzeit', 'Cooldown'), T('evo.0'), T('evo.1'), T('evo.2')]);
  const sk = (s: SkillDef, ult: boolean) => {
    const st = [0, 1, 2].map((e) => skillAt(s, e));
    row([`${ult ? '★ ' : ''}**${T(ult ? `u.${s.id}.name` : `s.${s.id}.name`)}**`, ult ? x('Ult-Leiste', 'ult bar') : `${n(s.cd)} s`, skillParams(c, st[0]), skillParams(c, st[1], st[0]), skillParams(c, st[2], st[1])]);
  };
  for (const s of k.skills) sk(s, false);
  sk(k.ult, true);
  L();
  L(`<details><summary>${x('Hiebe', 'Slashes')}</summary>`, '');
  head([x('Hieb', 'Slash'), x('Schaden', 'Damage'), x('Dauer', 'Time'), x('Reichweite', 'Range'), x('Winkel', 'Arc'), x('Besonderes', 'Special')]);
  k.chain.forEach((s, i) => row([`${i + 1}`, ...stepCells(c, s)]));
  for (const key of ['heavy', 'launcher', 'air', 'slam', 'swap'] as const) row([c.x(STEP[key][0], STEP[key][1]), ...stepCells(c, k[key], key === 'air')]);
  L('', '</details>', '');
}

// ====================================================================================== Gadgets
page('gadgets', ['Gadgets', 'Gadgets'], ['Gadgets', 'Gadgets'], (c) => {
  const { L, x, n, head, row, T } = c;
  L(x(`Zwei Gadgets sind ausgerüstet (\`${key1(c, 'gadget1')}\` und \`${key1(c, 'gadget2')}\`). Jede Ladung lädt einzeln nach. Stufe 2 und 3 kosten ${GADGET_COST.slice(1).join(' und ')} Datenfragmente. ◐ = hilft beim Schleichen. Werte je Stufe 1 / 2 / 3.`,
    `Two gadgets are equipped (\`${key1(c, 'gadget1')}\` and \`${key1(c, 'gadget2')}\`). Each charge refills on its own. Levels 2 and 3 cost ${GADGET_COST.slice(1).join(' and ')} data fragments. ◐ = helps with stealth. Values per level 1 / 2 / 3.`), '');
  for (const g of GADGETS) {
    L(`## ${gn(c, g.id)}${g.stealth ? ' ◐' : ''}`, '');
    L(`${T(`g.${g.id}.desc`)}`, '');
    head([x('Wert', 'Value'), x('Stufe 1 / 2 / 3', 'Level 1 / 2 / 3')]);
    row([x('Abklingzeit', 'Cooldown'), g.cd.map((v) => n(v) + ' s').join(' / ')]);
    row([x('Ladungen', 'Charges'), g.charges.join(' / ')]);
    const pw = gadgetPower(g.id, c.lang);
    if (pw !== '–' && !pw.startsWith('(')) row([pw, g.power.map((v) => n(v)).join(' / ')]);
    if (g.radius.some((v) => v > 0)) row([x('Radius', 'Radius'), g.radius.join(' / ')]);
    if (g.dur.some((v) => v > 0)) row([x('Dauer', 'Duration'), g.dur.map((v) => n(v) + ' s').join(' / ')]);
    row([x('Herkunft', 'Source'), gadgetSource(c, g.id)]);
    L();
  }
});

// ====================================================================================== Gegner
page('enemies', ['Gegner', 'Gegner'], ['Enemies', 'Enemies'], (c) => {
  const { T, L, x, n, p, head, row, link } = c;
  L(x(`ECHO kopiert sich in alles mit Chip. Die Farben sind fest: **ECHO-Rosa** pulsiert, wenn sich ein Gegner gerade kopiert, Elite-Gegner leuchten in der Farbe ihres Affixes und haben einen orangen Lebensbalken, **rot** blinkt ein Gegner kurz vor seinem Angriff. Leben steigt mit Schwierigkeit und Neues Spiel+ (${link('missions')}).`,
    `ECHO copies itself into anything with a chip. The colours are fixed: **ECHO pink** pulses while an enemy is copying itself, elite enemies glow in the colour of their affix and have an orange health bar, **red** flashes on an enemy right before it attacks. Health grows with difficulty and New Game+ (${link('missions')}).`), '');
  L(x(`Kopierer erzeugen neue Gegner, solange du sie lässt (Zahl unter „kopiert“ = Sekunden bis zur nächsten Kopie). Rüstung senkt deinen Schaden, Standfestigkeit verhindert Taumeln.`,
    `Copiers create new enemies as long as you let them (the "copies" value = seconds until the next copy). Armor lowers your damage, poise prevents staggering.`), '');
  for (const a of [1, 2, 3, 4]) {
    L(`## ${x('Ab Akt', 'From act')} ${a}: ${T('act.' + a)}`, '');
    for (const e of ENEMIES.filter((q) => !SPECIAL_ROLES.has(q.role) && Math.min(4, Math.max(1, q.act)) === a)) enemySection(c, e);
  }
  L(`## ${x('Ziele und Sonderfiguren', 'Targets and special figures')}`, '');
  for (const e of ENEMIES.filter((q) => SPECIAL_ROLES.has(q.role))) enemySection(c, e);
  L(`## ${x('Elite-Gegner', 'Elite enemies')}`, '');
  L(x(`Elite-Gegner haben ×${n(RULES.eliteHp)} Leben, bringen ×${RULES.eliteLoot} Erfahrung und Credits und tragen ein Affix, das du an der Farbe ihres Scheins erkennst. Zurücksetzen (Passiv von ${kn(c, 'zeropoint')}) entfernt Affixe.`,
    `Elite enemies have ×${n(RULES.eliteHp)} health, give ×${RULES.eliteLoot} experience and credits and carry an affix, shown by the colour of their glow. Reset (passive of ${kn(c, 'zeropoint')}) removes affixes.`), '');
  head(['Affix', x('Schein', 'Glow'), x('Leben', 'Health'), x('Tempo', 'Speed'), x('Rüstung', 'Armor'), x('Kopieren', 'Copying')]);
  for (const a of AFFIX_IDS) { const f = AFFIXES[a]; row([`\`${a}\``, AFFIX_COLOR[a] ? `${x(AFFIX_COLOR[a][0], AFFIX_COLOR[a][1])} \`${hex6(f.color)}\`` : `\`${hex6(f.color)}\``, '×' + n(f.hp), '×' + n(f.speed), f.armor ? '+' + p(f.armor) : '–', f.copy !== 1 ? `×${n(f.copy)} ${x('Zeit', 'time')}` : '–']); }
  L();
  L(x('`exploding` explodiert beim Tod, `vampiric` heilt sich mit Treffern.', '`exploding` explodes on death, `vampiric` heals with its hits.'), '');
  L(`## ${x('Beute', 'Loot')}`, '');
  L(x(`Besiegte Gegner lassen Credits als Münzen fallen (${p(RULES.lootCredits)} ihres Credit-Werts, Elite ×${RULES.eliteLoot}), manchmal Datenfragmente (Elite: ${p(RULES.fragDrop[0])} Chance auf ${RULES.fragDrop[4]} Stück) und mit ${p(RULES.hpDrop[0])} eine Heilung (+${RULES.hpDrop[1]} Leben). Ein Magnet zieht Beute im Umkreis von ${RULES.pickup[1]} px zu Byte, schneller als Byte laufen kann. Was du einsammelst, zeigt die Anzeige unter dem Leben; es bleibt dir auch bei einer Niederlage. Liegengelassenes blinkt und verfällt nach ${RULES.pickup[4]} s, bei Sieg fliegt alles Übrige zu dir.`,
    `Defeated enemies drop credits as coins (${p(RULES.lootCredits)} of their credit value, elites ×${RULES.eliteLoot}), sometimes data fragments (elites: ${p(RULES.fragDrop[0])} chance for ${RULES.fragDrop[4]}) and with ${p(RULES.hpDrop[0])} a heal (+${RULES.hpDrop[1]} health). A magnet pulls loot within ${RULES.pickup[1]} px to Byte, faster than Byte can run. What you collect is shown below your health bar and you keep it even if you lose. Loot left lying blinks and expires after ${RULES.pickup[4]} s; on a win everything left flies to you.`));
});
/** Farbnamen der Elite-Affixe (Werte in src/data/enemies.ts) */
const AFFIX_COLOR: Record<string, [string, string]> = { fast: ['grün', 'green'], armored: ['grau', 'grey'], copying: ['rot-rosa', 'red-pink'], exploding: ['orange', 'orange'], shielded: ['blau', 'blue'], vampiric: ['violett', 'violet'] };
/** Rollen, die keine normalen Gegner sind (Übungspuppe, Geisel, Kurier, Saboteur) */
const SPECIAL_ROLES = new Set(['special', 'target']);
function enemySection(c: Ctx, e: EnemyDef): void {
  const { T, L, x, n, p } = c;
  L(`### ${en(c, e.id)}`, '');
  L(c.img('e_' + e.id, en(c, e.id)), '');
  L(`*${roleText(e.role, c.lang)}* – ${T(`e.${e.id}.desc`)}`, '');
  const facts = [`${x('Leben', 'Health')} ${e.hp}`, `${x('Tempo', 'Speed')} ${e.speed}`];
  if (e.armor) facts.push(`${x('Rüstung', 'Armor')} ${p(e.armor)}`);
  if (e.poise) facts.push(`${x('Standfestigkeit', 'Poise')} ${e.poise}`);
  if (e.copy) facts.push(`${x('kopiert alle', 'copies every')} ${n(e.copy)} s`);
  if (e.vision) facts.push(`${x('Sicht', 'Vision')} ${e.vision.range} px, ${e.vision.fov}°`);
  if (e.fly) facts.push(x('fliegt', 'flies'));
  if (e.shield) facts.push(x('Frontschild', 'front shield'));
  if (e.hackable) facts.push(x('hackbar', 'hackable'));
  if (e.splitInto) facts.push(`${x('zerfällt in', 'splits into')} ${e.splitInto.n}× ${en(c, e.splitInto.id)}`);
  if (e.xp) facts.push(`${e.xp} XP`);
  if (e.credits) facts.push(`${e.credits} ${T('ui.credits')}`);
  L(`- ${facts.join(' · ')}`);
  if (e.attacks.length) L(`- ${x('Angriffe', 'Attacks')}: ${e.attacks.map((a) => enemyAttack(c, a)).join('; ')}`);
  L();
}

// ====================================================================================== Wächter
page('wardens', ['Waechter', 'Wächter'], ['Wardens', 'Wardens'], (c) => {
  const { T, L, x, n, p } = c;
  L(x(`Wächter sind die Bosse von ECHO. Rote Flächen und Linien zeigen, wo gleich etwas einschlägt. Nach vielen Angriffen ist der Wächter kurz **offen** (Rüstung 0) – das ist dein Moment. Bei jedem Phasenwechsel ist er ${n(RULES.bossPhaseTime)} s fast unverwundbar und stößt dich weg. Stehen Relais, hat er ${p(RULES.bossRelayArmor)} Rüstung, bis du sie zerstörst. Betäubung wirkt nur zu ${p(RULES.bossStun)}.`,
    `Wardens are ECHO's bosses. Red areas and lines show where something is about to hit. After many attacks the warden is briefly **open** (armor 0) – that's your moment. On every phase change it is nearly invulnerable for ${n(RULES.bossPhaseTime)} s and pushes you away. While relays stand it has ${p(RULES.bossRelayArmor)} armor until you destroy them. Stuns work at only ${p(RULES.bossStun)}.`), '');
  for (const b of BOSSES) {
    const m = MISSIONS.find((q) => q.boss === b.id);
    L(`## ${bn(c, b.id)}`, '');
    L(c.img('b_' + b.id, bn(c, b.id)), '');
    L(`${T(`b.${b.id}.desc`)}`, '');
    L(`- ${x('Leben', 'Health')} ${b.hp}${b.armor ? ` · ${x('Rüstung', 'Armor')} ${p(b.armor)}` : ''} · ${x('Beute', 'Loot')}: ${b.credits} ${T('ui.credits')}, ${b.frags} ${x('Fragmente', 'fragments')}`);
    if (m) L(`- ${x('Einsatz', 'Mission')} ${m.id} ${q(c, mn(c, m.id))} (${dn(c, m.district)}, ${T('act.' + m.act)})`);
    b.phases.forEach((ph, i) => {
      const quote = i > 0 && allKeys(c.lang).includes(`b.${b.id}.p${i}`) ? ` – ${q(c, T(`b.${b.id}.p${i}`))}` : '';
      L(`- **${x('Phase', 'Phase')} ${i + 1}** (${ph.below >= 1 ? x('ab Start', 'from the start') : `${x('unter', 'below')} ${p(ph.below)} ${x('Leben', 'health')}`})${quote}`);
      for (const a of ph.attacks) L(`  - ${bossAttack(c, a)}`);
    });
    L();
  }
});

// ====================================================================================== Einsätze und Bezirke
page('missions', ['Einsaetze-und-Bezirke', 'Einsätze und Bezirke'], ['Missions-and-Districts', 'Missions and districts'], (c) => {
  const { T, L, x, n, head, row } = c;
  L(`## ${x('Schwierigkeitsgrade', 'Difficulties')}`, '');
  head([x('Stufe', 'Level'), x('Gegner-Leben', 'Enemy health'), x('Gegner-Schaden', 'Enemy damage'), x('Dein Schaden', 'Your damage'), x('Belohnung', 'Reward'), x('Beschreibung', 'Description')]);
  for (const d of DIFFICULTIES) row([`**${T('diff.' + d.id)}**`, '×' + n(d.enemyHp), '×' + n(d.enemyDmg), '×' + n(d.playerDmg), '×' + n(DIFF_REWARD[d.id as keyof typeof DIFF_REWARD]), T(`diff.${d.id}.desc`)]);
  L();
  L(`## ${x('Bezirke', 'Districts')}`, '');
  L(x(`Jeder Bezirk hat eine Infektion. Siege senken sie; bei 0 % ist der Bezirk befreit und du bekommst eine Belohnung. Nach jedem ${PUSH_EVERY}. Einsatz schlägt ECHO zurück: Die Infektion steigt in ${RULES.pushCount[0]} offenen Bezirken (ab Akt ${RULES.pushCount[1]} in ${RULES.pushCount[0] + 1}) um ${RULES.push[0]}–${RULES.push[1]} %, bevorzugt neben stark befallenen. Befreite Bezirke bleiben sicher, solange kein Nachbar ${RULES.pushOverrun} % erreicht.`,
    `Every district has an infection level. Victories lower it; at 0 % the district is free and you get a reward. After every ${ord(PUSH_EVERY)} mission ECHO strikes back: infection rises in ${RULES.pushCount[0]} open districts (from act ${RULES.pushCount[1]} in ${RULES.pushCount[0] + 1}) by ${RULES.push[0]}–${RULES.push[1]} %, preferring those next to heavily infected ones. Freed districts stay safe as long as no neighbour reaches ${RULES.pushOverrun} %.`), '');
  L(x(`Mehr Infektion heißt im Einsatz: Gegner kopieren sich schneller und es gibt mehr Elite. Händler handeln nur, solange ihr Bezirk unter ${RULES.traderMaxInfection} % liegt.`,
    `More infection means in a mission: enemies copy faster and more elites appear. Traders only trade while their district is below ${RULES.traderMaxInfection} %.`), '');
  head([x('Bezirk', 'District'), x('ab Akt', 'from act'), x('Start-Infektion', 'Start infection'), x('Befreiung', 'Liberation'), x('Händler', 'Trader')]);
  for (const d of DISTRICTS) row([`**${dn(c, d.id)}**`, DISTRICT_ACT[d.id] ?? 1, `${d.startInfection} %`, `${d.liberate.credits} ${T('ui.credits')}, ${d.liberate.frags} ${x('Fragmente', 'fragments')}${d.liberate.perk ? `, ${x('dauerhaft', 'permanent')} ${T('perk.' + d.liberate.perk)}` : ''}`, d.trader ? '✓' : '–']);
  L();
  for (const d of DISTRICTS) L(`- **${dn(c, d.id)}:** ${T(`d.${d.id}.desc`)}`);
  L();
  L(`## ${x('Einsatzarten', 'Mission types')}`, '');
  for (const ty of ['waves', 'stealth', 'chase', 'race', 'defense', 'boss', 'training', 'endless']) L(`- **${T('mt.' + ty)}:** ${T(`mt.${ty}.desc`)}`);
  L();
  L(`## ${x('Story-Einsätze', 'Story missions')}`, '');
  L(x(`${MISSIONS.length} Einsätze in 4 Akten. Ein Akt öffnet, wenn der vorige geschafft ist; sein erster Einsatz kostet Kern-Schlüssel. Herausforderungen geben beim ersten Mal +${RULES.challengeBonus[0]} Credits und +${RULES.challengeBonus[1]} Fragmente je Akt.`,
    `${MISSIONS.length} missions in 4 acts. An act opens once the previous one is done; its first mission costs core keys. Challenges give +${RULES.challengeBonus[0]} credits and +${RULES.challengeBonus[1]} fragments per act the first time.`), '');
  for (const a of [1, 2, 3, 4] as const) {
    L(`### ${T('ui.act', { n: a })}: ${T('act.' + a)}`, '');
    head(['#', x('Einsatz', 'Mission'), x('Bezirk', 'District'), x('Art', 'Type'), x('Umfang', 'Size'), x('Zielzeit', 'Par'), x('Belohnung', 'Reward'), x('Herausforderungen', 'Challenges')]);
    for (const m of MISSIONS.filter((q) => q.act === a)) row([m.id, `**${mn(c, m.id)}**`, dn(c, m.district), typeText(c, m), sizeText(c, m), mmss(m.par), rewardText(c, m.reward) + (m.keys ? ` · ${x('kostet', 'costs')} ${m.keys} ${T('ui.keys')}` : ''), m.challenges.map((ch) => challenge(c, ch, m)).join(' · ')]);
    L();
  }
  L(`## ${x('Wertung', 'Rating')}`, '');
  L(x(`Jeder Einsatz wird von S bis D bewertet: Zeit und wenig Schaden zählen immer, im Kampf dazu Stil und Kombo, beim Schleichen unentdeckt, ohne Alarm und lautlose Ausschaltungen. Wertung S säubert ×${n(RULES.sRankCleanse)}.`,
    `Every mission is rated S to D: time and little damage always count, in combat also style and combo, in stealth staying undetected, no alarm and silent takedowns. Rank S cleanses ×${n(RULES.sRankCleanse)}.`), '');
  head([x('Wertung', 'Rank'), 'S', 'A', 'B', 'C', 'D']);
  row([x('ab Punkten', 'from points'), ...RULES.rankAt.map(String), '0']);
  L();
  L(`## ${x('Bezirks-Einsätze', 'District operations')}`, '');
  L(x(`In jedem offenen Bezirk kannst du Einsätze wiederholen. Die Art wechselt nach jedem Abschluss, die Belohnung steigt mit der Infektion, jeder ${RULES.opKeyEvery}. bringt einen Kern-Schlüssel. Er säubert ${districtOp('markt', 1, 0, 0).cleanse} %.`,
    `You can repeat operations in every open district. The type changes after each one, the reward grows with infection, every ${ord(RULES.opKeyEvery)} gives a core key. It cleanses ${districtOp('markt', 1, 0, 0).cleanse} %.`), '');
  head([x('Akt', 'Act'), x('Credits bei 0 / 50 / 100 % Infektion', 'Credits at 0 / 50 / 100 % infection'), x('Fragmente', 'Fragments')]);
  for (const a of [1, 2, 3, 4]) { const r = [0, 50, 100].map((inf) => districtOp('markt', a, 0, inf).reward); row([a, r.map((q) => q.credits).join(' / '), r.map((q) => q.frags).join(' / ')]); }
  L();
});

// ====================================================================================== Fortschritt
page('progression', ['Fortschritt', 'Fortschritt'], ['Progression', 'Progression'], (c) => {
  const { T, L, x, n, p, head, row } = c;
  L(`## ${x('Stufen und Erfahrung', 'Levels and experience')}`, '');
  L(x(`Jede Stufe gibt +${RULES.hpPerLevel} Leben und einen Talentpunkt, Höchststufe ${RULES.levelCap}. Implantat-Plätze: ${[1, 10, 20].map((l) => `ab Stufe ${l}: ${implantSlotsFor(l)}`).join(', ')}.`,
    `Every level gives +${RULES.hpPerLevel} health and a talent point, max level ${RULES.levelCap}. Implant slots: ${[1, 10, 20].map((l) => `from level ${l}: ${implantSlotsFor(l)}`).join(', ')}.`), '');
  const lv = [1, 2, 3, 5, 10, 20, 30, 40, 50, 59];
  head([x('Stufe', 'Level'), ...lv.map(String)]);
  row([x('XP bis zur nächsten', 'XP to next'), ...lv.map((l) => xpFor(l))]);
  L();
  L(`## ${x('Grundwerte', 'Base stats')}`, '');
  head([x('Wert', 'Stat'), x('Start', 'Start')]);
  for (const [k, v] of Object.entries(B)) {
    if (!allKeys(c.lang).includes('stat.' + k)) continue;
    const shown = k === 'afterimage' ? (c.de ? AFTERIMAGE[v]?.[0] : AFTERIMAGE[v]?.[1]) ?? String(v) : ['crit', 'finisherAt'].includes(k) ? p(v) : n(v);
    row([statLabel(k, T('stat.' + k, { v: '\u0001' }), c.lang), shown]);
  }
  L();
  L(x(`Grenzen: Dash-Abklingzeit mindestens ${n(RULES.caps[0])} s, Krit-Chance höchstens ${p(RULES.caps[1])}, Panzerung höchstens ${p(RULES.caps[2])}.`, `Caps: dash cooldown at least ${n(RULES.caps[0])} s, crit chance at most ${p(RULES.caps[1])}, armor at most ${p(RULES.caps[2])}.`), '');
  L(`## ${T('hub.talents')}`, '');
  L(x(`Ein Punkt je Stufe, drei Äste. Die Stufen 1 bis 4 eines Asts öffnen ab ${TIER_NEED.slice(1).join(' / ')} Punkten im Ast. Zurücksetzen kostet ${RULES.respecBase} + ${RULES.respecPerLevel} × Stufe Credits.`,
    `One point per level, three branches. Tiers 1 to 4 of a branch open at ${TIER_NEED.slice(1).join(' / ')} points in it. A reset costs ${RULES.respecBase} + ${RULES.respecPerLevel} × level credits.`), '');
  for (const br of ['blade', 'volt', 'tech'] as const) {
    L(`### ${T('branch.' + br)}`, '', `*${T(`branch.${br}.desc`)}*`, '');
    head([x('Talent', 'Talent'), x('Stufe', 'Tier'), x('Ränge', 'Ranks'), x('je Rang', 'per rank'), x('braucht', 'requires')]);
    for (const tl of TALENTS.filter((q) => q.branch === br)) row([`**${T(`t.${tl.id}.name`)}**`, tl.tier, tl.max, stat(c, tl.stat, tl.v), tl.req ? T(`t.${tl.req}.name`) : '–']);
    L();
  }
  L(x(`Nachbilder (Talent „${T('t.v_after.name')}“): ${AFTERIMAGE.slice(1).map((a, i) => `Rang ${i + 1} ${a[0]}`).join(', ')}.`, `Afterimages (talent "${T('t.v_after.name')}"): ${AFTERIMAGE.slice(1).map((a, i) => `rank ${i + 1} ${a[1]}`).join(', ')}.`), '');
  L(`## ${x('Implantate', 'Implants')}`, '');
  L(x(`Beim ${T('hub.trader')} gegen Credits, jedes nur einmal. Das Angebot (${RULES.traderStock} Stück) wechselt nach jedem Einsatz.`, `From the ${T('hub.trader')} for credits, each only once. The stock (${RULES.traderStock} items) changes after every mission.`), '');
  head([x('Implantat', 'Implant'), x('Seltenheit', 'Rarity'), x('Werte', 'Stats'), x('Preis', 'Price')]);
  for (const i of IMPLANTS) row([`**${T(`imp.${i.id}.name`)}**`, rarity(c, i.rarity), statLine(c, i.stats), i.price]);
  L();
  L(`## ${T('hub.gear')}`, '');
  head(['Upgrade', x('je Stufe', 'per level'), x('Stufen', 'Levels'), x('Preise', 'Prices')]);
  for (const u of UPGRADES) row([`**${T(`up.${u.id}.name`)}**`, stat(c, u.stat, u.v), u.max, u.cost.join(' / ')]);
  L();
  L(`## ${x('Währungen', 'Currencies')}`, '');
  head([x('Währung', 'Currency'), x('Wofür', 'Used for'), x('Woher', 'Earned from')]);
  row([T('ui.credits'), x('Werkstatt, Implantate, Talente zurücksetzen', 'workshop, implants, talent reset'), x('Gegner, Einsätze, Herausforderungen, Befreiung, Erfolge', 'enemies, missions, challenges, liberation, achievements')]);
  row([T('ui.frags'), x('Katana-Evolution, Gadget-Stufen, Kern-Schlüssel', 'katana evolution, gadget levels, core keys'), x('Gegner (selten), Einsätze, Herausforderungen, Befreiung', 'enemies (rare), missions, challenges, liberation')]);
  row([T('ui.keys'), x('erster Einsatz eines neuen Akts', 'first mission of a new act'), x(`Wächter, jeder ${RULES.opKeyEvery}. Bezirks-Einsatz, ${T('hub.nightshift')} (${KEY_PRICE} Fragmente)`, `wardens, every ${ord(RULES.opKeyEvery)} district operation, ${T('hub.nightshift')} (${KEY_PRICE} fragments)`)]);
  L();
  L(x(`Bei einer Niederlage behältst du ${p(RULES.loss)} der Erfahrung und alles, was du eingesammelt hast.`, `When you lose you keep ${p(RULES.loss)} of the experience and everything you collected.`), '');
  L(`## ${x('Neues Spiel+', 'New Game+')}`, '');
  L(x(`Nach dem Finale startest du die Geschichte neu. Ausrüstung, Stufe, Talente und Erfolge bleiben, Stadt und Einsätze beginnen von vorn. Je NG+-Stufe: Gegner-Leben +${p(RULES.ngEnemyHp)}, Gegner-Schaden +${p(RULES.ngEnemyDmg)}, schnelleres Kopieren, stärkere ECHO-Schübe, Belohnung +${p(RULES.ngReward)}.`,
    `After the finale you restart the story. Gear, level, talents and achievements stay, the city and missions start over. Per NG+ level: enemy health +${p(RULES.ngEnemyHp)}, enemy damage +${p(RULES.ngEnemyDmg)}, faster copying, stronger ECHO surges, reward +${p(RULES.ngReward)}.`), '');
  const em = endlessMission(4, 1);
  L(`## ${T('mt.endless')}`, '');
  L(`${T('mt.endless.desc')} ${x(`${RULES.endlessWaves[0]} Wellen wiederholen sich, jede Minute kommen ${p(RULES.endlessGrowth)} mehr Gegner. Zielzeit ${mmss(em.par)}; gezählt wird die beste Welle.`, `${RULES.endlessWaves[0]} waves repeat, every minute ${p(RULES.endlessGrowth)} more enemies arrive. Par ${mmss(em.par)}; your best wave counts.`)}`);
});

// ====================================================================================== Statuseffekte
page('status', ['Statuseffekte', 'Statuseffekte'], ['Status-Effects', 'Status effects'], (c) => {
  const { L, x, n, p, head, row } = c;
  L(x(`Katanas, Fähigkeiten und Gadgets lösen Statuseffekte aus. Alle Dauern wachsen mit Statusstärke (Talente, Implantate). Wächter sind nicht hackbar und nur zu ${p(RULES.bossStun)} betäubbar.`,
    `Katanas, skills and gadgets cause status effects. All durations grow with status power (talents, implants). Wardens can't be hacked and are only ${p(RULES.bossStun)} stunnable.`), '');
  head([x('Status', 'Status'), x('Wirkung', 'Effect'), x('Erkennbar an', 'Looks like')]);
  row([statusName('stun', c.lang), x('kann nicht handeln, bricht Kopiervorgänge ab', "can't act, cancels copying"), x('gelbe Punkte über dem Kopf', 'yellow dots above the head')]);
  row([statusName('shock', c.lang), x(`alle ${n(SHOCK_TICK)} s ×${n(RULES.shockDot)} Schaden; springt auf Nachbarn über`, `×${n(RULES.shockDot)} damage every ${n(SHOCK_TICK)} s; jumps to neighbours`), x('hellblaue Blitzzacken', 'light blue lightning zigzags')]);
  row([statusName('overload', c.lang), x(`stapelt sich; bei ${OVERLOAD_MAX} Stapeln Explosion (×${n(RULES.overloadBlast[1])}, Radius ${RULES.overloadBlast[0]})`, `stacks; explodes at ${OVERLOAD_MAX} stacks (×${n(RULES.overloadBlast[1])}, radius ${RULES.overloadBlast[0]})`), x('violetter Schimmer, ein violetter Punkt je Stapel', 'violet sheen, one violet dot per stack')]);
  row([statusName('hacked', c.lang), x(`kämpft ${RULES.hackedTime} s für dich, kopiert nicht`, `fights for you for ${RULES.hackedTime} s, doesn't copy`), x('cyan', 'cyan')]);
  row([statusName('slow', c.lang), x('bewegt sich und greift langsamer an', 'moves and attacks slower'), x('blau', 'blue')]);
  row([statusName('marked', c.lang), x(`+${p(RULES.markedMul - 1)} Schaden, +${p(RULES.markedCrit)} Krit-Chance`, `+${p(RULES.markedMul - 1)} damage, +${p(RULES.markedCrit)} crit chance`), x('roter Schimmer und pulsierender roter Kreis', 'red sheen and pulsing red circle')]);
  row([statusName('reset', c.lang), x('kopiert sich nicht mehr, verliert Elite-Affixe', 'stops copying, loses elite affixes'), '–']);
  L();
  L(`## ${x('Overclock', 'Overclock')}`, '');
  L(x(`Kein Status am Gegner, sondern deiner: Nach perfektem Ausweichen laufen Gegner, Geschosse und ihre Statuseffekte ${n(B.overclockDur)} s lang mit ${p(RULES.overclockEnemySpeed)} Tempo. Das Bild bekommt dabei einen Farbsaum.`,
    `Not an enemy status but yours: after a perfect dodge, enemies, projectiles and their status effects run at ${p(RULES.overclockEnemySpeed)} speed for ${n(B.overclockDur)} s. The picture gets a colour fringe meanwhile.`));
});

// ====================================================================================== Erfolge
page('achievements', ['Erfolge', 'Erfolge'], ['Achievements', 'Achievements'], (c) => {
  const { T, L, x, head, row } = c;
  L(x('Erfolge bringen Credits. Geheime Erfolge siehst du im Spiel erst, wenn du sie hast.', "Achievements give credits. You only see secret achievements in the game once you have them."), '');
  head([x('Erfolg', 'Achievement'), x('Bedingung', 'Condition'), 'Credits']);
  for (const a of ACHIEVEMENTS) row([`**${T(`a.${a.id}.name`)}**${a.secret ? x(' (geheim)', ' (secret)') : ''}`, achText(c, a), a.reward]);
  L();
});

// ====================================================================================== zusammenbauen
const GEN = '<!-- Automatisch erzeugt mit `npm run wiki` (scripts/wiki.ts). Nicht von Hand bearbeiten. / Generated by `npm run wiki`. Do not edit by hand. -->';
for (const lang of ['de', 'en'] as Lang[]) {
  for (const pg of PAGES) {
    const out: string[] = [];
    const c = makeCtx(lang, out);
    const nav = PAGES.map((q) => (q === pg ? `**${q.title[lang]}**` : `[${q.title[lang]}](${q.file[lang]}.md)`)).join(' · ');
    const other = lang === 'de' ? `[English](../en/${pg.file.en}.md)` : `[Deutsch](../de/${pg.file.de}.md)`;
    out.push(GEN, '', `[${lang === 'de' ? 'Wiki' : 'Wiki'}](../README.md) · ${nav} · ${other}`, '', `# ${pg.title[lang]}`, '');
    pg.build(c);
    files.set(`${lang}/${pg.file[lang]}.md`, out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');
  }
}
{
  const out: string[] = [GEN, '', '# Project: Byte-Ninja – Wiki', ''];
  out.push(`<img src="img/byte.png" alt="Byte" width="${PICS.get('byte')!.w}" height="${PICS.get('byte')!.h}">`, '');
  out.push('**Deutsch** – Spieler-Wiki zu Neon-Kowloon 2099: alle Katanas, Gadgets, Gegner, Wächter, Einsätze und Werte, direkt aus den Spieldaten erzeugt.', '');
  for (const pg of PAGES) out.push(`- [${pg.title.de}](de/${pg.file.de}.md)`);
  out.push('', '**English** – Player wiki for Neon-Kowloon 2099: every katana, gadget, enemy, warden, mission and value, generated straight from the game data.', '');
  for (const pg of PAGES) out.push(`- [${pg.title.en}](en/${pg.file.en}.md)`);
  out.push('', 'Design-Werte / design values: [`docs/DESIGN.md`](../docs/DESIGN.md) · Grafik / art: [`docs/ART_SPEC.md`](../docs/ART_SPEC.md)');
  files.set('README.md', out.join('\n') + '\n');
}
for (const name of [...usedPics].sort()) files.set(`img/${name}.png`, PICS.get(name)!.png);
setLang('de');

// ====================================================================================== schreiben oder prüfen
/** PNG-Inhalt: IHDR + entpackte IDAT-Daten (unabhängig von der Kompressionsstufe) */
function pngContent(buf: Buffer): Buffer | null {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  let o = 8, ihdr: Buffer | null = null;
  const idat: Buffer[] = [];
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') ihdr = data; else if (type === 'IDAT') idat.push(data);
    o += 12 + len;
  }
  if (!ihdr) return null;
  try { return Buffer.concat([ihdr, inflateSync(Buffer.concat(idat))]); } catch { return null; }
}
function same(path: string, want: string | Buffer): boolean {
  const abs = join(WIKI, path);
  if (!existsSync(abs)) return false;
  const have = readFileSync(abs);
  if (typeof want === 'string') return have.toString('utf8') === want;
  if (have.equals(want)) return true;
  const a = pngContent(have), b = pngContent(want);
  return !!a && !!b && a.equals(b);
}
function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of readdirSync(dir)) { const p = join(dir, e); if (statSync(p).isDirectory()) out.push(...listFiles(p)); else out.push(relative(WIKI, p).split('\\').join('/')); }
  return out;
}

if (CHECK) {
  const bad: string[] = [];
  for (const [path, want] of files) if (!same(path, want)) bad.push((existsSync(join(WIKI, path)) ? 'veraltet: ' : 'fehlt: ') + 'wiki/' + path);
  for (const f of listFiles(WIKI)) if (!files.has(f)) bad.push('überzählig: wiki/' + f);
  if (bad.length) {
    console.error(`Wiki ist nicht aktuell (${bad.length} Dateien). Bitte \`npm run wiki\` ausführen und wiki/ mitcommitten:`);
    for (const b of bad.sort()) console.error('  ' + b);
    process.exit(1);
  }
  console.log(`Wiki aktuell (${files.size} Dateien, Bilder nach Inhalt geprüft).`);
} else {
  rmSync(WIKI, { recursive: true, force: true });
  let bytes = 0;
  for (const [path, data] of files) {
    const abs = join(WIKI, path);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, data);
    bytes += typeof data === 'string' ? Buffer.byteLength(data) : data.length;
  }
  console.log(`wiki/ geschrieben: ${files.size} Dateien, ${Math.round(bytes / 1024)} KB`);
}
