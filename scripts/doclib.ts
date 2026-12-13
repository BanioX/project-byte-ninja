/**
 * Gemeinsame Bausteine für docs/DESIGN.md (scripts/design-doc.ts) und das Wiki (scripts/wiki.ts):
 * Regelwerte direkt aus dem Code, Erklärungen zu Kennungen (Flags, Angriffsarten, Rollen), Zahlenformat.
 *
 * Werte, die der Code exportiert, werden importiert. Werte, die als Zahl mitten in der Logik stehen, liest `probe()`
 * aus dem Quelltext; findet das Muster nichts mehr, bricht die Erzeugung mit einer klaren Meldung ab, statt eine
 * veraltete Zahl zu drucken. Einige Faktoren (Rücken, Markierung, Konter …) werden durch Aufruf der echten Formeln gemessen.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calcDamage, calcPlayerDamage, type DamageInput } from '../src/core/damage';
import { rateMission, type RateInput } from '../src/core/objectives';
import { BASE_STATS } from '../src/core/entities';
import { fresh } from '../src/core/save';
import { playerStats, respecCost } from '../src/core/campaign';
import { DISTRICTS } from '../src/data/districts';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ------------------------------------------------------------------ Werte aus dem Quelltext
const srcCache = new Map<string, string>();
/** Zahlen aus einem Quelltext-Muster (Fanggruppen). Bricht ab, wenn das Muster nicht mehr passt. */
export function probe(file: string, re: RegExp): number[] {
  let s = srcCache.get(file);
  if (s === undefined) { s = readFileSync(join(ROOT, file), 'utf8'); srcCache.set(file, s); }
  const m = s.match(re);
  if (!m) throw new Error(`Wert in ${file} nicht gefunden (${re}). Der Code hat sich geändert: Muster in scripts/doclib.ts anpassen.`);
  const out = m.slice(1).map(Number);
  if (out.some((v) => !Number.isFinite(v))) throw new Error(`Kein Zahlenwert in ${file} für ${re}`);
  return out;
}
const one = (file: string, re: RegExp): number => probe(file, re)[0];

const WORLD = 'src/core/world.ts', STATUS_SRC = 'src/core/status.ts', BOSS = 'src/core/boss.ts', WAVES = 'src/core/waves.ts';
const OBJ = 'src/core/objectives.ts', CAMP = 'src/core/campaign.ts', STEALTH = 'src/core/stealth.ts';

// ------------------------------------------------------------------ gemessene Faktoren (echte Formeln aufrufen)
const D0: DamageInput = { base: 100, mult: 1, power: 1, crit: false, critMul: 1.8, rank: 0, armor: 0, pierce: 0, back: false, blocked: false, marked: false, airborne: false, airBonus: 0, overclock: false, diff: 1 };
const dmgF = (o: Partial<DamageInput>): number => calcDamage({ ...D0, base: 10000, ...o }) / 10000;
const R0: RateInput = { type: 'waves', time: 1e9, par: 1, dmgTaken: 1e9, maxHp: 1, style: 0, maxCombo: 0, alarms: 99, detected: true, takedowns: 0, kills: 0 };
const rate = (o: Partial<RateInput>): number => rateMission({ ...R0, ...o }).score;
const perkOf = (id: string): Record<string, number> => {
  const base = playerStats(fresh()) as unknown as Record<string, number>;
  const s = fresh(); s.liberated = [id];
  const st = playerStats(s) as unknown as Record<string, number>;
  const out: Record<string, number> = {};
  for (const k of Object.keys(st)) if (Math.abs(st[k] - base[k]) > 1e-9) out[k] = Math.round((st[k] - base[k]) * 1000) / 1000;
  return out;
};
const lvl2 = fresh(); lvl2.level = 2;

export const RULES = {
  // Bewegung, Dash, Ausweichen
  dashTime: one(WORLD, /const DASH_TIME = ([\d.]+)/),
  dashIframesExtra: one(WORLD, /p\.iframes = w\.real \+ DASH_TIME \+ ([\d.]+)/),
  dashCut: probe(WORLD, /kind: 'dash', mult: ([\d.]+),[^}]*?statusT: ([\d.]+)/) as [number, number],
  warn: probe(WORLD, /if \(t <= ([\d.]+) && dist2\(p\.x, p\.y, e\.x, e\.y\) < (\d+) \*/) as [number, number],
  overclockEnemySpeed: one(WORLD, /p\.overclock > 0 \? ([\d.]+) : 1/),
  counterWindow: one(WORLD, /p\.counter = ([\d.]+);/),
  perfectGain: probe(WORLD, /p\.ult = Math\.min\(100, p\.ult \+ (\d+) \* p\.stats\.ultRate\);\s*p\.style \+= (\d+);/) as [number, number],
  perfectHitstop: one(WORLD, /w\.hitstop = Math\.max\(w\.hitstop, ([\d.]+)\);\s*w\.zoomPunch = 1;/),
  chronoOcMul: one(WORLD, /chronoBonus\(p\) \* (\d+)/),
  counterStopMul: one(WORLD, /\(counter \? (\d+) : 1\)/),
  stealthMove: one(WORLD, /w\.mode === 'stealth' && !w\.alarm \? ([\d.]+) : 1/),
  // Getroffen werden
  hurtIframes: one(WORLD, /p\.iframes = this\.real \+ ([\d.]+);/),
  hurtHitstop: one(WORLD, /this\.shake = Math\.max\(this\.shake, 3\);\s*this\.hitstop = Math\.max\(this\.hitstop, ([\d.]+)\)/),
  hurtStyleKeep: one(WORLD, /p\.style \*= ([\d.]+)/),
  // Kette, schwerer Hieb, Luft
  chainGrace: one(WORLD, /p\.chainGrace = s === 'attack' && p\.chainIdx < 4 \? ([\d.]+) : 0/),
  heavyHold: one(WORLD, /p\.heavyHold > ([\d.]+)/),
  heavyFull: one(WORLD, /clamp\(p\.st \/ ([\d.]+), 0, 1\)/),
  heavyMax: one(WORLD, /p\.st > ([\d.]+)\) \{\s*const charge/),
  heavyChargeBonus: one(WORLD, /heavyDmg \* \(1 \+ charge \* ([\d.]+)\)/),
  airHitsMax: one(WORLD, /p\.airHits < (\d+)/),
  swapStyle: one(WORLD, /startStep\(w, 'swap', p\.kat\.def\.swap\);\s*p\.style \+= (\d+)/),
  copyBreakStagger: one(WORLD, /e\.state === 'copying' && \(h\.stagger \?\? 0\) > ([\d.]+)\)/),
  // Stil und Ultimative
  styleDecay: probe(WORLD, /dt \* \((\d+) \+ p\.style \* ([\d.]+)\)/) as [number, number],
  styleRepeat: probe(WORLD, /repeats >= 3 \? ([\d.]+) : repeats === 2 \? ([\d.]+) : ([\d.]+)/) as [number, number, number],
  ultSkillFactor: one(WORLD, /\(h\.kind === 'skill' \? ([\d.]+) : 1\)\);/),
  killGain: probe(WORLD, /p\.ult \+ ([\d.]+) \* p\.stats\.ultRate\);\s*p\.style \+= (\d+);/) as [number, number],
  // Finisher, Takedown, Taktik, Hacken
  finisherRange: one(STEALTH, /w\.nearest\(p\.x, p\.y, (\d+), \(e\) => w\.targetable\(e\) && !e\.boss && e\.hp > 0/),
  takedownRange: one(STEALTH, /w\.nearest\(p\.x, p\.y, (\d+), \(e\) => w\.targetable\(e\) && !e\.boss && e\.alert < 2/),
  takedownMass: one(STEALTH, /e\.alert < 2 && e\.def\.mass < (\d+)/),
  finisherHitstop: probe(WORLD, /w\.hitstop = Math\.max\(w\.hitstop, s === 'finisher' \? ([\d.]+) : ([\d.]+)\)/) as [number, number],
  finisherStyle: probe(WORLD, /style: s === 'finisher' \? (\d+) : (\d+)/) as [number, number],
  planTakedownHp: one(WORLD, /t\.hp <= t\.maxHp \* ([\d.]+)/),
  planSlash: one(WORLD, /kind: 'slash', mult: ([\d.]+), dir, x: p\.x, y: p\.y, knock: 80/),
  tactic: probe(WORLD, /sdt \*= ([\d.]+);\s*this\.tacticEnergy -= dt \/ (\d+);/) as [number, number],
  tacticRegen: one(WORLD, /this\.tacticEnergy \+ dt \/ (\d+)/),
  tacticMin: one(WORLD, /this\.tacticEnergy > ([\d.]+)/),
  hackTime: one(WORLD, /const need = ([\d.]+) \/ p\.stats\.hackSpeed/),
  hackedTime: one(WORLD, /applyStatus\(w, e, 'hacked', (\d+)\)/),
  // Schleichen
  detectRate: probe(STEALTH, /e\.detect \+ dt \* ([\d.]+) \* s \* \(w\.alarm \? (\d+) : 1\)/) as [number, number],
  detectDecay: one(STEALTH, /e\.detect - dt \* ([\d.]+)/),
  alarmRadius: one(STEALTH, /dist2\(o\.x, o\.y, by\.x, by\.y\) < (\d+) \*/),
  hearRange: one(STEALTH, /d2 < (\d+) \* \d+ \? 0\.5 : 0/),
  darkVision: one(STEALTH, /isDark\(p\.x, p\.y\)\) range \*= ([\d.]+)/),
  // Gegner, Elite, Beute
  eliteHp: one(WORLD, /if \(e\.elite\) hp \*= ([\d.]+)/),
  eliteLoot: one(WORLD, /e\.def\.xp \* \(e\.elite \? (\d+) : 1\)/),
  ngEnemyHp: one(WORLD, /\(1 \+ this\.ng \* ([\d.]+)\), speed = 1/),
  ngEnemyDmg: one(WORLD, /enemyDmg \* \(1 \+ this\.ng \* ([\d.]+)\)/),
  copyRate: probe(WORLD, /this\.diff\.copy \* \(1 \+ this\.infection \* ([\d.]+)\) \* \(1 \+ this\.ng \* ([\d.]+)\)/) as [number, number],
  fragDrop: probe(WORLD, /chance\(e\.elite \? ([\d.]+) : e\.def\.xp >= (\d+) \? ([\d.]+) : ([\d.]+)\)\) this\.drop\('frag', e\.x, e\.y, e\.elite \? (\d+) : 1\)/) as [number, number, number, number, number],
  lootCredits: one(WORLD, /LOOT_CREDITS = ([\d.]+)/),
  pickup: probe(WORLD, /PICKUP_DELAY = ([\d.]+), PICKUP_MAGNET = (\d+), PICKUP_PULL = (\d+), PICKUP_REACH = (\d+), PICKUP_LIFE = (\d+)/) as [number, number, number, number, number],
  hpDrop: probe(WORLD, /chance\(([\d.]+)\)\) this\.drop\('hp', e\.x, e\.y, (\d+)\)/) as [number, number],
  // Statuseffekte
  bossStun: one(STATUS_SRC, /if \(boss\) \{ e\.stun = Math\.max\(e\.stun, t \* ([\d.]+) \* pw\)/),
  shockDot: one(STATUS_SRC, /kind: 'dot', mult: ([\d.]+) \* w\.player/),
  shockSpread: probe(STATUS_SRC, /o\.shock = Math\.max\(o\.shock, e\.shock \* ([\d.]+)\);\s*o\.c = e\.c \* ([\d.]+);/) as [number, number],
  shockMinCharge: one(STATUS_SRC, /e\.alive && e\.c > ([\d.]+)\)/),
  overloadBlast: probe(STATUS_SRC, /w\.near\(e\.x, e\.y, (\d+), \(o\) => \{[\s\S]*?mult: ([\d.]+)/) as [number, number],
  // Wächter
  bossPhaseTime: one(BOSS, /e\.state === 'phase'\) \{ if \(e\.st > ([\d.]+)\)/),
  bossPhaseArmor: one(BOSS, /e\.state = 'phase'; e\.st = 0; e\.armor = ([\d.]+)/),
  bossRelayArmor: one(BOSS, /e\.armor = s\.relays\.length \? ([\d.]+) : def\.armor/),
  bossShieldOpen: one(BOSS, /s\.shieldOpen \|\| (\d+)/),
  // Wellen, Einsatzarten
  endlessGrowth: one(WAVES, /Math\.floor\(w\.time \/ 60\) \* ([\d.]+)/),
  waveInfElite: one(WAVES, /w\.infection \* ([\d.]+)\) \}\)/),
  endlessWaves: probe(OBJ, /case 'endless':\s*this\.director = new WaveDirector\(s\.waves \?\? buildWaves\(s\.mix, (\d+), act \+ (\d+)/) as [number, number],
  courierHp: one(OBJ, /e\.maxHp \* \(1 \+ act \* act \* ([\d.]+)\)/),
  raceLimit: one(OBJ, /this\.limit = s\.par \* ([\d.]+)/),
  raceCheckpoints: probe(OBJ, /Math\.max\((\d+), Math\.min\((\d+), s\.size\)\)/) as [number, number],
  rankAt: probe(OBJ, /s >= (\d+) \? 'S' : s >= (\d+) \? 'A' : s >= (\d+) \? 'B' : s >= (\d+) \? 'C'/) as [number, number, number, number],
  // Kampagne
  challengeBonus: probe(CAMP, /rep\.credits \+= (\d+) \* m\.act; rep\.frags \+= (\d+) \* m\.act/) as [number, number],
  sRankCleanse: one(CAMP, /r\.rank === 'S' \? ([\d.]+) : 1/),
  push: probe(CAMP, /rng\.int\((\d+), (\d+)\) \+ s\.ng \* (\d+)/) as [number, number, number],
  pushCount: probe(CAMP, /cand\.length, (\d+) \+ \(s\.act >= (\d+) \? 1 : 0\)/) as [number, number],
  pushOverrun: one(CAMP, /neighbors\.some\(\(n\) => \(s\.infection\[n\] \?\? 0\) >= (\d+)\)/),
  levelCap: one(CAMP, /s\.level < (\d+)\)/),
  caps: probe(CAMP, /st\.dashCd = Math\.max\(([\d.]+), st\.dashCd\);\s*st\.crit = Math\.min\(([\d.]+), st\.crit\);\s*st\.armor = Math\.min\(([\d.]+), st\.armor\)/) as [number, number, number],
  ngReward: one(CAMP, /\(1 \+ s\.ng \* ([\d.]+)\)/),
  xpBase: probe(CAMP, /r\.kills \* (\d+) \+ r\.finishers \* (\d+) \+ r\.takedowns \* (\d+) \+ Math\.round\(r\.time \/ (\d+)\)/) as [number, number, number, number],
  winXp: probe(CAMP, /\(xpBase \+ (\d+) \+ m\.act \* (\d+)\)/) as [number, number],
  loss: one(CAMP, /xpBase \* ([\d.]+) \* st\.xpMul\);/),
  traderMaxInfection: one(CAMP, /\(s\.infection\[d\.id\] \?\? 0\) < (\d+)\)/),
  traderStock: one(CAMP, /for \(let i = 0; i < (\d+) && pool\.length; i\+\+\) out\.push/),
  waveSize: probe(OBJ, /Math\.round\((\d+) \+ i \* ([\d.]+) \+ act \* ([\d.]+)\)/) as [number, number, number],
  waveElite: probe(OBJ, /Math\.min\(([\d.]+), i \* ([\d.]+) \+ \(act - 1\) \* ([\d.]+)\)/) as [number, number, number],
  waveDelay: one(OBJ, /delay: (\d+) \}\);\s*\}\s*return out;/),
  chaseDelay: one(OBJ, /delay: (\d+) \}\)\), true\);\s*this\.limit = s\.size;/),
  raceDelay: one(OBJ, /delay: (\d+) \}\)\), true\);\s*break;/),
  opKeyEvery: one('src/data/missions.ts', /n % (\d+) === \d+ \? 1 : 0/),
  pushWeight: one(CAMP, /\(s\.infection\[n\] \?\? 0\) \/ (\d+)/),
  xpCurve: probe('src/core/save.ts', /Math\.round\((\d+) \* Math\.pow\(level, ([\d.]+)\)\)/) as [number, number],
  launchMass: one(WORLD, /e\.def\.mass < (\d+) && !e\.boss\) \{ e\.vz/),
  multiKillStop: one(WORLD, /kills > 1 \? ([\d.]+) : 0/),
  markedCrit: one(WORLD, /e\.marked > 0 \? ([\d.]+) : 0/),
  // Passive der Katanas
  pasStun: one(WORLD, /\(p\.combo \+ 1\) % pv === 0\) applyStatus\(this, e, 'stun', ([\d.]+)\)/),
  pasPullMass: one(WORLD, /pk === 'pull' && e\.def\.mass < (\d+)/),
  pasReset: one(WORLD, /pk === 'reset' && this\.rng\.chance\(pv\)\) applyStatus\(this, e, 'reset', (\d+)\)/),
  pasStorm: probe(WORLD, /p\.combo >= pv && this\.rng\.chance\(([\d.]+)\)[\s\S]*?kind: 'skill', mult: ([\d.]+), dir: 0, x: e\.x, y: e\.y, status: 'shock', statusT: ([\d.]+)/) as [number, number, number],
  pasTrail: one(WORLD, /w\.area\('trail', p\.x, p\.y, \d+, [\d.]+, ([\d.]+) \* p\.kat/),
  mimic: one('src/core/skills.ts', /has\(s, 'mimic'\) \? ([\d.]+) : 1/),
  // gemessen
  hpPerLevel: playerStats(lvl2).maxHp - playerStats(fresh()).maxHp,
  respecBase: respecCost(fresh()) - (respecCost(lvl2) - respecCost(fresh())),
  respecPerLevel: respecCost(lvl2) - respecCost(fresh()),
  perks: Object.fromEntries(DISTRICTS.filter((d) => d.liberate.perk).map((d) => [d.id, perkOf(d.id)])) as Record<string, Record<string, number>>,
  backMul: dmgF({ back: true }),
  markedMul: dmgF({ marked: true }),
  counterMul: dmgF({ overclock: true }),
  blockedMul: dmgF({ blocked: true }),
  enemyArmorCap: 1 - dmgF({ armor: 5 }),
  playerArmorCap: 1 - calcPlayerDamage(10000, 5, 1) / 10000,
  score: {
    time: rate({ time: 1, par: 1e9 }), noDamage: rate({ dmgTaken: 0 }), style: rate({ style: 1e12 }), combo: rate({ maxCombo: 1e9 }),
    undetected: rate({ type: 'stealth', detected: false }), noAlarm: rate({ type: 'stealth', alarms: 0 }), takedowns: rate({ type: 'stealth', takedowns: 1e9 }),
  },
  base: BASE_STATS,
};

// ------------------------------------------------------------------ Zahlen
export type Lang = 'de' | 'en';
/** Zahl mit höchstens `d` Nachkommastellen, deutsch mit Komma */
export const num = (v: number, lang: Lang = 'de', d = 2): string => {
  const r = Math.round(v * 10 ** d) / 10 ** d;
  const s = String(Object.is(r, -0) ? 0 : r);
  return lang === 'de' ? s.replace('.', ',') : s;
};
export const pct = (v: number, lang: Lang = 'de', sign = false): string => `${sign && v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v) * 100, lang, 1)}${lang === 'de' ? ' %' : '%'}`;
export const signed = (v: number, lang: Lang = 'de'): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), lang)}`;
export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const hex6 = (c: number): string => '#' + c.toString(16).padStart(6, '0');

/** Werte, die als Anteil gezeigt werden (0,05 → 5 %) */
export const PCT_STATS = new Set(['dmg', 'crit', 'critMul', 'heavyDmg', 'launcherDmg', 'airDmg', 'finisherAt', 'statusPower', 'elementDmg', 'ultRate', 'gadgetCdr', 'armor', 'hackSpeed', 'stealth', 'cdr', 'lifesteal', 'xpMul', 'credits']);
export const statVal = (k: string, v: number, lang: Lang = 'de'): string => (PCT_STATS.has(k) ? pct(v, lang, true) : signed(v, lang));

// ------------------------------------------------------------------ Erklärungen zu Kennungen (keine Spieltexte)
type Two = [string, string];
const pick = (t: Two, lang: Lang): string => (lang === 'de' ? t[0] : t[1]);

/** Sonderverhalten der Fähigkeiten ab Evolution (flags in src/data/katanas.ts, Wirkung in src/core/skills.ts) */
export const FLAGS: Record<string, Two> = {
  chain: ['springt auf weitere Gegner über', 'jumps to further enemies'],
  overload: ['lädt Überladung auf', 'builds up overload'],
  pierce: ['durchschlägt alle Gegner', 'pierces every enemy'],
  split: ['zerfällt am Ende in kleinere Wellen', 'splits into smaller waves at the end'],
  seek: ['sucht Gegner', 'seeks enemies'],
  merge: ['zwei Wirbel verschmelzen zu einem großen', 'two whirls merge into a big one'],
  implode: ['fällt am Ende mit doppeltem Schaden in sich zusammen', 'implodes at the end for double damage'],
  shock: ['schockt alle im Umkreis', 'shocks everything nearby'],
  field: ['hinterlässt ein Sturmfeld', 'leaves a storm field'],
  stun: ['Einschläge betäuben', 'strikes stun'],
  burst: ['platzt am Ende', 'bursts at the end'],
  ghosts: ['hinterlässt kämpfende Trugbilder', 'leaves fighting afterimages'],
  echo: ['zweite, schwächere Welle', 'second, weaker wave'],
  follow: ['folgt Byte', 'follows Byte'],
  spread: ['Blitze springen weiter', 'bolts spread further'],
  twice: ['wirkt zweimal', 'triggers twice'],
  mimic: ['Kopien treffen härter', 'copies hit harder'],
  double: ['gesammelter Schaden zählt doppelt', 'stored damage counts double'],
  hack: ['hackt getroffene Gegner (keine Elite)', 'hacks enemies hit (not elites)'],
  nova: ['explodiert am Ende', 'explodes at the end'],
};
export const flagText = (f: string, lang: Lang): string => (FLAGS[f] ? pick(FLAGS[f], lang) : f) + (f === 'mimic' ? ` (×${num(RULES.mimic, lang)})` : '');

/** Passive der Katanas: was der Code genau macht (Wert v je Evolutionsstufe) */
export function passiveRule(kind: string, v: number, lang: Lang): string {
  const n = (x: number) => num(x, lang);
  const de = lang === 'de';
  switch (kind) {
    case 'stunEvery': return de ? `jeder ${v}. Treffer einer Kombo betäubt ${n(RULES.pasStun)} s` : `every ${v}th hit of a combo stuns for ${n(RULES.pasStun)} s`;
    case 'pull': return de ? `Hiebe ziehen Gegner um ${n(v)} heran (Masse unter ${RULES.pasPullMass})` : `slashes pull enemies in by ${n(v)} (mass below ${RULES.pasPullMass})`;
    case 'airDmg': return de ? `+${pct(v, lang)} Schaden gegen Gegner in der Luft` : `+${pct(v, lang)} damage against airborne enemies`;
    case 'dashTrail': return de ? `Dash hinterlässt eine Plasmaspur (×${n(RULES.pasTrail * v)} Schaden je Tick)` : `dashes leave a plasma trail (×${n(RULES.pasTrail * v)} damage per tick)`;
    case 'stormAura': return de ? `ab Kombo ${v}: ${pct(RULES.pasStorm[0], lang)} Chance je Hieb auf einen Kettenblitz (×${n(RULES.pasStorm[1])}, Schock ${n(RULES.pasStorm[2])} s)` : `from combo ${v}: ${pct(RULES.pasStorm[0], lang)} chance per slash for a chain bolt (×${n(RULES.pasStorm[1])}, shock ${n(RULES.pasStorm[2])} s)`;
    case 'chrono': return de ? `Perfekt-Fenster +${n(v)} s, Overclock +${n(v * RULES.chronoOcMul)} s` : `perfect window +${n(v)} s, overclock +${n(v * RULES.chronoOcMul)} s`;
    case 'reset': return de ? `${pct(v, lang)} Chance je Hieb, den Gegner zurückzusetzen (${RULES.pasReset} s)` : `${pct(v, lang)} chance per slash to reset the enemy (${RULES.pasReset} s)`;
  }
  return kind;
}
/** Anzeige-Wert der Passive wie im Spiel (src/ui/screens/hub.ts) */
export const passiveShown = (kind: string, v: number): string => (kind === 'airDmg' || kind === 'chrono' || kind === 'reset' ? Math.round(v * 100) + '%' : String(v));

export const ROLES: Record<string, Two> = {
  swarm: ['Schwarm', 'swarm'], grunt: ['Fußvolk', 'grunt'], copier: ['Kopierer', 'copier'], bomber: ['Bomber', 'bomber'], shield: ['Schild', 'shield'],
  sniper: ['Scharfschütze', 'sniper'], hacker: ['Hacker', 'hacker'], heavy: ['Schwer', 'heavy'], elite: ['Elite', 'elite'], charger: ['Rammer', 'charger'],
  caster: ['Fernwirker', 'caster'], splitter: ['Spalter', 'splitter'], turret: ['Geschütz', 'turret'], stealth: ['Wache', 'sentry'], support: ['Unterstützung', 'support'],
  assassin: ['Meuchler', 'assassin'], target: ['Ziel', 'target'], special: ['Sonderfigur', 'special'],
};
export const roleText = (r: string, lang: Lang): string => (ROLES[r] ? pick(ROLES[r], lang) : r);

export const ENEMY_ATTACKS: Record<string, Two> = {
  melee: ['Hieb', 'melee'], shot: ['Schuss', 'shot'], burst: ['Salve', 'burst'], laser: ['Laser', 'laser'], charge: ['Ansturm', 'charge'],
  explode: ['Explosion', 'explosion'], slam: ['Stampfer', 'slam'], ring: ['Ring', 'ring'], bomb: ['Bombe', 'bomb'], dashcut: ['Sprungschnitt', 'dash cut'],
};
export const BOSS_ATTACKS: Record<string, Two> = {
  sweep: ['Drehstrahl', 'sweeping beam'], ring: ['Ring', 'ring'], spiral: ['Spirale', 'spiral'], aimed: ['gezielte Schüsse', 'aimed shots'],
  charge: ['Rammen', 'charge'], slam: ['Stampfer', 'slam'], summon: ['Rufen', 'summon'], beam: ['Strahl', 'beam'], mines: ['Minen', 'mines'],
  teleport: ['Teleport', 'teleport'], rain: ['Container-Regen', 'container rain'], mirrorDash: ['Spiegel-Dash', 'mirror dash'], cars: ['Autos', 'cars'],
  grab: ['Klaue', 'claw'], nova: ['Nova', 'nova'], laserGrid: ['Lasergitter', 'laser grid'], copyBurst: ['Kopien', 'copies'], shieldUp: ['Relais-Schild', 'relay shield'],
};
export const attackName = (k: string, lang: Lang, boss = false): string => { const m = boss ? BOSS_ATTACKS : ENEMY_ATTACKS; return m[k] ? pick(m[k], lang) : k; };

export const STATUS: Record<string, Two> = {
  stun: ['Betäubt', 'Stunned'], shock: ['Geschockt', 'Shocked'], overload: ['Überladen', 'Overloaded'], hacked: ['Gehackt', 'Hacked'],
  slow: ['Verlangsamt', 'Slowed'], marked: ['Markiert', 'Marked'], reset: ['Zurückgesetzt', 'Reset'],
};
export const statusName = (id: string, lang: Lang): string => (STATUS[id] ? pick(STATUS[id], lang) : id);

export const SKILL_PARAMS: Record<string, Two> = {
  dmg: ['Schaden ×', 'damage ×'], radius: ['Radius', 'radius'], range: ['Reichweite', 'range'], count: ['Anzahl', 'count'], dur: ['Dauer', 'duration'],
  speed: ['Tempo', 'speed'], pull: ['Sog', 'pull'], stun: ['Betäubung', 'stun'],
};

/** Gadget-Stärke: was „power“ im Code bedeutet (src/core/gadgets.ts) */
export const GADGET_POWER: Record<string, Two> = {
  grapple: ['Schaden × beim Heranziehen', 'damage × when pulling'], emp: ['Schaden ×', 'damage ×'], decoy: ['Explosion × (ab Stufe 3)', 'explosion × (from level 3)'],
  hackdrone: ['(nicht genutzt, wirkt über Dauer)', '(unused, works via duration)'], mines: ['Schaden ×', 'damage ×'], phase: ['–', '–'], jammer: ['–', '–'], shield: ['Schildpunkte', 'shield points'],
  scanner: ['Markierung (s)', 'mark (s)'], spike: ['Schaden ×', 'damage ×'], smoke: ['–', '–'], injector: ['Overclock und Konter (s)', 'overclock and counter (s)'],
};
export const gadgetPower = (id: string, lang: Lang): string => (GADGET_POWER[id] ? pick(GADGET_POWER[id], lang) : '');

export const AFTERIMAGE: Two[] = [['nichts', 'nothing'], ['explodiert', 'explodes'], ['betäubt', 'stuns'], ['kämpft mit', 'fights along']];

/** Name eines Werts ohne Zahl, aus dem Spieltext `stat.<k>` (der übergebene Text ist t('stat.k', { v: '\u0001' })) */
const STAT_LABEL: Record<string, Two> = { comboKeep: ['Kombo-Haltezeit', 'Combo duration'], regen: ['Regeneration (pro s)', 'Regeneration (per s)'] };
export function statLabel(k: string, text: string, lang: Lang): string {
  if (STAT_LABEL[k]) return pick(STAT_LABEL[k], lang);
  return text.replace(/\s*\u0001\s*(s|\/s)?/, ' ').replace(/[\s:]+$/, '').replace(/\s{2,}/g, ' ').trim();
}
