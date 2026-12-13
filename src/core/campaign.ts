/**
 * Kampagne und Fortschritt auf dem Spielstand (rein, ohne Phaser/DOM):
 * verfügbare Einsätze, Ergebnis verbuchen (Belohnung, Herausforderungen, Infektion, Befreiung, Akt),
 * ECHO-Ausbreitung in Schüben, Werte aus Talenten/Implantaten/Upgrades, Werkstatt, Erfolge, Bestenlisten, Neues Spiel+.
 */
import type { SaveData, DifficultyId, OwnedKatana } from './save';
import { xpFor } from './save';
import type { MissionDef, ChallengeDef } from './types';
import type { KatanaRun, GadgetRun, PlayerStats } from './entities';
import { BASE_STATS } from './entities';
import { DISTRICTS, DISTRICT_ACT, districtById } from '../data/districts';
import { MISSIONS, missionById, districtOp } from '../data/missions';
import { TALENTS, TIER_NEED, IMPLANTS, UPGRADES, ACHIEVEMENTS, GADGET_COST, implantSlotsFor } from '../data/progression';
import { KATANAS } from '../data/katanas';
import { GADGETS, gadgetById } from '../data/gadgets';
import { Rng } from './rng';
import { LORE } from '../data/story';

/** Was ein Einsatz an Werten zurückgibt (aus RunScene) */
export interface RunResult {
  win: boolean; why: string; time: number; kills: number; maxCombo: number; style: number; perfects: number; finishers: number; takedowns: number;
  dmgTaken: number; alarms: number; detected: boolean; copies: number; copiesStopped: number; swaps: number; gadgets: number;
  rank: string; score: number; wave: number; dashes: number; hacks: number; launches: number; airHits: number; ults: number; useKatana: [number, number];
  /** Gegnerarten, die im Einsatz vorkamen (Kodex) */
  seen?: string[];
  /** eingesammelte Beute (Credits mit Byte-Bonus); bei Sieg samt allem, was noch lag */
  loot?: { credits: number; frags: number; keys: number };
}

export const DIFF_REWARD: Record<DifficultyId, number> = { story: 0.8, normal: 1, hard: 1.3, nightmare: 1.7 };
/** Jeder zweite Einsatz löst einen ECHO-Schub aus */
export const PUSH_EVERY = 2;

// ------------------------------------------------------------------ Grundzustand
export function ensureCampaign(s: SaveData): void {
  for (const d of DISTRICTS) if (s.infection[d.id] === undefined) s.infection[d.id] = d.startInfection;
  const slots = implantSlotsFor(s.level);
  while (s.implantSlots.length < slots) s.implantSlots.push(null);
}

export const districtOpen = (s: SaveData, id: string): boolean => (DISTRICT_ACT[id] ?? 1) <= s.act;

/** Story-Einsätze, die jetzt spielbar sind */
export function storyAvailable(s: SaveData): MissionDef[] {
  return MISSIONS.filter((m) => m.act <= s.act && !s.missions[m.id] && m.after.every((a) => s.missions[a]) && districtOpen(s, m.district));
}
/** Nächster Story-Einsatz, der Schlüssel braucht (Akt-Tor), falls zu wenige da sind */
export function lockedByKeys(s: SaveData, m: MissionDef): boolean { return m.keys > 0 && s.keys < m.keys && !s.missions[m.id]; }

/** Bezirks-Einsatz für einen Bezirk (wiederholbar, wechselt mit jedem Abschluss) */
export function opFor(s: SaveData, district: string): MissionDef {
  const n = s.flags['ops_' + district] ?? 0;
  return districtOp(district, Math.min(4, Math.max(DISTRICT_ACT[district] ?? 1, s.act)), n, s.infection[district] ?? 0);
}
export function missionFor(s: SaveData, id: string): MissionDef | undefined {
  if (id.startsWith('op_')) { const d = id.split('_')[1]; return opFor(s, d); }
  return missionById(id);
}

// ------------------------------------------------------------------ Werte
export function playerStats(s: SaveData): PlayerStats {
  const st: PlayerStats = { ...BASE_STATS };
  const add = (k: string, v: number) => { (st as unknown as Record<string, number>)[k] = ((st as unknown as Record<string, number>)[k] ?? 0) + v; };
  for (const t of TALENTS) { const r = s.talents[t.id] ?? 0; if (r) add(t.stat, t.v * r); }
  for (const u of UPGRADES) { const r = s.upgrades[u.id] ?? 0; if (r) add(u.stat, u.v * r); }
  for (const uid of s.implantSlots) {
    if (uid === null) continue;
    const own = s.implants.find((i) => i.uid === uid);
    const def = own && IMPLANTS.find((d) => d.id === own.id);
    if (def) for (const [k, v] of Object.entries(def.stats)) add(k, v);
  }
  // Befreiungs-Boni
  for (const id of s.liberated) {
    const p = districtById(id).liberate.perk;
    if (p === 'dash') add('dashDist', 10);
    if (p === 'speed') add('speed', 8);
    if (p === 'hack') add('hackSpeed', 0.3);
  }
  // Stufe: etwas mehr Leben
  add('maxHp', (s.level - 1) * 2);
  st.dashCd = Math.max(0.5, st.dashCd);
  st.crit = Math.min(0.6, st.crit);
  st.armor = Math.min(0.6, st.armor);
  return st;
}
export function katanaRuns(s: SaveData): KatanaRun[] {
  return s.equipped.filter(Boolean).map((id) => {
    const own = s.katanas.find((k) => k.id === id);
    const def = KATANAS.find((k) => k.id === id) ?? KATANAS[0];
    return { def, evo: own?.evo ?? 0, cd: [0, 0] as [number, number], use: own?.use ?? 0 };
  });
}
export function gadgetRuns(s: SaveData): GadgetRun[] {
  return s.equippedGadgets.filter(Boolean).map((id) => {
    const def = gadgetById(id);
    const level = s.gadgets.find((g) => g.id === id)?.level ?? 1;
    return { def, level, charges: def.charges[level - 1], cd: def.cd[level - 1] };
  });
}

// ------------------------------------------------------------------ Ergebnis verbuchen
export interface Report {
  win: boolean; xp: number; credits: number; frags: number; keys: number; levels: number;
  challenges: { kind: string; v: number; ok: boolean }[];
  newKatana?: string; newGadget?: string; achievements: string[]; liberated: string[];
  push: { district: string; v: number }[]; actUp: boolean; best: boolean; rank: string;
}

export function challengeOk(c: ChallengeDef, r: RunResult, m: MissionDef): boolean {
  switch (c.kind) {
    case 'noDamage': return r.dmgTaken <= 0;
    case 'rankS': return r.rank === 'S';
    case 'time': return r.time <= (c.v || m.par);
    case 'combo': return r.maxCombo >= c.v;
    case 'undetected': return !r.detected;
    case 'noAlarm': return r.alarms === 0;
    case 'noKill': return r.kills === 0;
    case 'swap': return r.swaps >= c.v;
    case 'finishers': return r.finishers >= c.v;
    case 'perfect': return r.perfects >= c.v;
    case 'noCopies': return r.copies === 0;
    case 'gadgets': return r.gadgets >= c.v;
  }
  return false;
}

export function finishMission(s: SaveData, m: MissionDef, r: RunResult, now = new Date().toISOString()): Report {
  ensureCampaign(s);
  const rep: Report = { win: r.win, xp: 0, credits: 0, frags: 0, keys: 0, levels: 0, challenges: [], achievements: [], liberated: [], push: [], actUp: false, best: false, rank: r.rank };
  const st = playerStats(s);
  const mul = DIFF_REWARD[s.difficulty] * (1 + s.ng * 0.25);
  // Lebenswerte
  const L = s.stats;
  L.kills += r.kills; L.finishers += r.finishers; L.takedowns += r.takedowns; L.perfects += r.perfects; L.maxCombo = Math.max(L.maxCombo, r.maxCombo);
  L.copiesStopped += r.copiesStopped; L.dashes += r.dashes; L.hacks += r.hacks; L.launches += r.launches; L.airHits += r.airHits; L.gadgets += r.gadgets;
  L.swaps += r.swaps; L.ultimates += r.ults; L.alarms += r.alarms; L.playTime += r.time;
  if (m.type === 'endless') L.endlessBest = Math.max(L.endlessBest, r.wave);
  for (const id of r.seen ?? []) { const list = id.startsWith('b_') ? s.codex.bosses : s.codex.enemies; if (!list.includes(id)) list.push(id); }
  // Katana-Erfahrung (Einsatzpunkte)
  s.equipped.forEach((id, i) => { const k = s.katanas.find((x) => x.id === id); if (k) k.use = Math.max(k.use, r.useKatana[i] ?? 0); });
  // auch bei Niederlage: etwas XP und Credits für Mühe
  const xpBase = r.kills * 2 + r.finishers * 5 + r.takedowns * 6 + Math.round(r.time / 6);
  if (!r.win) {
    L.deaths++;
    rep.xp = Math.round(xpBase * 0.5 * st.xpMul);
    // eingesammelte Beute bleibt (Credits enthalten den Byte-Bonus schon)
    rep.credits = r.loot ? r.loot.credits : Math.round(r.kills * 1.5 * st.credits);
    rep.frags = r.loot?.frags ?? 0;
  } else {
    L.missions++;
    if (m.type === 'stealth' && !r.detected) L.undetected++;
    if (r.rank === 'S') L.sRanks++;
    if (m.type === 'boss') L.bosses++;
    rep.xp = Math.round((xpBase + 60 + m.act * 40) * st.xpMul * mul);
    // Belohnung + Beute (ohne Beute-Angabe, z. B. alte Aufrufe: Kill-Bonus wie früher)
    rep.credits = r.loot ? Math.round((m.reward.credits * st.credits + r.loot.credits) * mul) : Math.round((m.reward.credits + r.kills) * st.credits * mul);
    rep.frags = Math.round((m.reward.frags + (r.loot?.frags ?? 0)) * mul);
    rep.keys = (m.reward.keys ?? 0) + (r.loot?.keys ?? 0);
    // Herausforderungen (Bonus je neu erfüllter)
    const prev = s.missions[m.id];
    const done = new Set(prev?.challenges ?? []);
    for (const c of m.challenges) {
      const ok = challengeOk(c, r, m);
      rep.challenges.push({ kind: c.kind, v: c.v, ok });
      const key = c.kind + ':' + c.v;
      if (ok && !done.has(key)) { done.add(key); rep.credits += 50 * m.act; rep.frags += 3 * m.act; }
    }
    const best = !prev || r.score > prev.score;
    rep.best = best;
    if (!m.id.startsWith('op_')) s.missions[m.id] = { rank: best ? r.rank : prev!.rank, time: prev ? Math.min(prev.time, r.time) : r.time, score: Math.max(prev?.score ?? 0, r.score), done: (prev?.done ?? 0) + 1, challenges: [...done] };
    else s.flags['ops_' + m.district] = (s.flags['ops_' + m.district] ?? 0) + 1;
    // neue Ausrüstung
    if (m.reward.katana && !s.katanas.some((k) => k.id === m.reward.katana)) { s.katanas.push({ id: m.reward.katana, evo: 0, use: 0 }); rep.newKatana = m.reward.katana; if (!s.equipped[1]) s.equipped[1] = m.reward.katana; }
    if (m.reward.gadget && !s.gadgets.some((g) => g.id === m.reward.gadget)) { s.gadgets.push({ id: m.reward.gadget, level: 1 }); rep.newGadget = m.reward.gadget; if (!s.equippedGadgets[1]) s.equippedGadgets[1] = m.reward.gadget; }
    for (const id of [rep.newKatana, rep.newGadget]) if (id) { const list = rep.newKatana === id ? s.codex.katanas : s.codex.gadgets; if (!list.includes(id)) list.push(id); }
    // Bezirk säubern
    const before = s.infection[m.district] ?? 0;
    s.infection[m.district] = Math.max(0, before - m.cleanse * (r.rank === 'S' ? 1.3 : 1));
    if (s.infection[m.district] <= 0 && !s.liberated.includes(m.district)) liberate(s, m.district, rep);
    // Akt geschafft?
    const actDone = MISSIONS.filter((x) => x.act === s.act).every((x) => s.missions[x.id]);
    if (actDone && s.act < 4) { s.act++; rep.actUp = true; }
    if (m.choice === 'ending') s.flags.finished = 1;
    for (const l of LORE) if (l.unlock === m.id && !s.codex.lore.includes(l.id)) s.codex.lore.push(l.id);
  }
  s.credits += rep.credits; s.frags += rep.frags; s.keys += rep.keys;
  rep.levels = addXp(s, rep.xp);
  // ECHO breitet sich aus
  s.pushTimer++;
  if (s.pushTimer >= PUSH_EVERY) { s.pushTimer = 0; rep.push = echoPush(s, new Rng(hashStr(m.id) + L.missions * 13 + L.deaths)); }
  rep.achievements = checkAchievements(s);
  s.updated = now;
  return rep;
}

function liberate(s: SaveData, id: string, rep: Report): void {
  s.liberated.push(id);
  s.stats.districts = s.liberated.length;
  const d = districtById(id);
  s.credits += d.liberate.credits; s.frags += d.liberate.frags;
  rep.liberated.push(id);
}

export function addXp(s: SaveData, xp: number): number {
  s.xp += xp;
  let ups = 0;
  while (s.xp >= xpFor(s.level) && s.level < 60) { s.xp -= xpFor(s.level); s.level++; s.talentPoints++; ups++; }
  ensureCampaign(s);
  return ups;
}

/** ECHO-Schub: die Infektion steigt in 2–3 offenen Bezirken, Befreite sind geschützt, außer ein Nachbar ist überrannt */
export function echoPush(s: SaveData, rng: Rng): { district: string; v: number }[] {
  const open = DISTRICTS.filter((d) => districtOpen(s, d.id));
  const out: { district: string; v: number }[] = [];
  const cand = open.filter((d) => {
    if (!s.liberated.includes(d.id)) return true;
    return d.neighbors.some((n) => (s.infection[n] ?? 0) >= 80);
  });
  // Bevorzugt Nachbarn stark befallener Bezirke
  const weight = (id: string) => 1 + districtById(id).neighbors.reduce((t, n) => t + (s.infection[n] ?? 0) / 50, 0);
  const n = Math.min(cand.length, 2 + (s.act >= 3 ? 1 : 0));
  const pool = cand.slice();
  for (let i = 0; i < n && pool.length; i++) {
    const total = pool.reduce((t, d) => t + weight(d.id), 0);
    let x = rng.next() * total, pick = pool[0];
    for (const d of pool) { x -= weight(d.id); if (x <= 0) { pick = d; break; } }
    pool.splice(pool.indexOf(pick), 1);
    const v = rng.int(8, 15) + s.ng * 3;
    s.infection[pick.id] = Math.min(100, (s.infection[pick.id] ?? 0) + v);
    if (s.liberated.includes(pick.id)) s.liberated.splice(s.liberated.indexOf(pick.id), 1);
    out.push({ district: pick.id, v });
  }
  return out;
}

// ------------------------------------------------------------------ Werkstatt, Händler, Talente
export const evoCost = (id: string, evo: number) => KATANAS.find((k) => k.id === id)!.evoCost[evo] as { use: number; frags: number } | undefined;
export function canEvolve(s: SaveData, k: OwnedKatana): boolean {
  if (k.evo >= 2) return false;
  const c = evoCost(k.id, k.evo)!;
  return k.use >= c.use && s.frags >= c.frags;
}
export function evolve(s: SaveData, id: string): boolean {
  const k = s.katanas.find((x) => x.id === id);
  if (!k || !canEvolve(s, k)) return false;
  s.frags -= evoCost(id, k.evo)!.frags;
  k.evo++;
  return true;
}
export function talentOpen(s: SaveData, id: string): boolean {
  const t = TALENTS.find((x) => x.id === id);
  if (!t) return false;
  const inBranch = TALENTS.filter((x) => x.branch === t.branch).reduce((n, x) => n + (s.talents[x.id] ?? 0), 0);
  if (inBranch < TIER_NEED[t.tier]) return false;
  if (t.req && !(s.talents[t.req] ?? 0)) return false;
  return (s.talents[id] ?? 0) < t.max;
}
export function learnTalent(s: SaveData, id: string): boolean {
  if (s.talentPoints <= 0 || !talentOpen(s, id)) return false;
  s.talents[id] = (s.talents[id] ?? 0) + 1;
  s.talentPoints--;
  return true;
}
/** Talente zurücksetzen gegen Credits */
export const respecCost = (s: SaveData): number => 100 + s.level * 20;
export function respec(s: SaveData): boolean {
  const spent = Object.values(s.talents).reduce((a, b) => a + b, 0);
  if (!spent || s.credits < respecCost(s)) return false;
  s.credits -= respecCost(s); s.talents = {}; s.talentPoints += spent;
  return true;
}
export function buyUpgrade(s: SaveData, id: string): boolean {
  const u = UPGRADES.find((x) => x.id === id);
  const r = s.upgrades[id] ?? 0;
  if (!u || r >= u.max || s.credits < u.cost[r]) return false;
  s.credits -= u.cost[r]; s.upgrades[id] = r + 1;
  return true;
}
export function upgradeGadget(s: SaveData, id: string): boolean {
  const g = s.gadgets.find((x) => x.id === id);
  if (!g || g.level >= 3 || s.frags < GADGET_COST[g.level]) return false;
  s.frags -= GADGET_COST[g.level]; g.level++;
  return true;
}
/** Händler: Angebot wechselt nach Einsätzen; nur in Bezirken mit Händler und Infektion < 70 */
export function traderStock(s: SaveData): string[] {
  const rng = new Rng(1 + s.stats.missions * 7 + s.ng * 101);
  const pool = IMPLANTS.filter((i) => i.rarity <= Math.min(4, s.act));
  const out: string[] = [];
  for (let i = 0; i < 4 && pool.length; i++) out.push(pool.splice(rng.int(0, pool.length - 1), 1)[0].id);
  return out;
}
export const traderOpen = (s: SaveData): boolean => DISTRICTS.some((d) => d.trader && districtOpen(s, d.id) && (s.infection[d.id] ?? 0) < 70);
export function buyImplant(s: SaveData, id: string): boolean {
  const def = IMPLANTS.find((x) => x.id === id);
  if (!def || s.credits < def.price || !traderStock(s).includes(id) || s.implants.some((i) => i.id === id)) return false;
  s.credits -= def.price;
  s.implants.push({ id, rarity: def.rarity, uid: s.nextUid++ });
  return true;
}
export function equipImplant(s: SaveData, uid: number | null, slot: number): boolean {
  ensureCampaign(s);
  if (slot < 0 || slot >= s.implantSlots.length) return false;
  if (uid !== null) { const i = s.implantSlots.indexOf(uid); if (i >= 0) s.implantSlots[i] = null; }
  s.implantSlots[slot] = uid;
  return true;
}
/** Nachtschicht (Hacker): Fragmente gegen Kern-Schlüssel und umgekehrt */
export const KEY_PRICE = 60;
export function buyKey(s: SaveData): boolean { if (s.frags < KEY_PRICE) return false; s.frags -= KEY_PRICE; s.keys++; return true; }

// ------------------------------------------------------------------ Erfolge, Bestenlisten
export function achievementValue(s: SaveData, kind: string): number {
  if (kind in s.stats) return (s.stats as unknown as Record<string, number>)[kind];
  switch (kind) {
    case 'katanas': return s.katanas.length;
    case 'evolved': return s.katanas.filter((k) => k.evo >= 2).length;
    case 'level': return s.level;
    case 'ng': return s.ng;
    case 'nightmareWin': return s.difficulty === 'nightmare' && s.flags.finished ? 1 : 0;
  }
  if (kind.startsWith('ending:')) return s.flags['ending_' + kind.slice(7)] ? 1 : 0;
  return 0;
}
export function checkAchievements(s: SaveData): string[] {
  const out: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (s.achievements.includes(a.id)) continue;
    if (achievementValue(s, a.kind) >= a.goal) { s.achievements.push(a.id); s.credits += a.reward; out.push(a.id); }
  }
  return out;
}
export function addScore(s: SaveData, key: string, score: number, rank: string, time: number, date = new Date().toISOString().slice(0, 10)): number {
  const list = (s.scores[key] ??= []);
  list.push({ score, rank, time, date });
  list.sort((a, b) => b.score - a.score);
  if (list.length > 10) list.length = 10;
  return list.findIndex((e) => e.score === score && e.date === date && e.time === time);
}

// ------------------------------------------------------------------ Ende, Neues Spiel+
export function chooseEnding(s: SaveData, id: 'delete' | 'coexist' | 'cage'): string[] {
  s.ending = id;
  s.flags['ending_' + id] = 1;
  s.flags.finished = 1;
  return checkAchievements(s);
}
/** Neues Spiel+: Ausrüstung, Stufe, Talente bleiben; Einsätze und Stadt beginnen neu, Gegner stärker */
export function startNgPlus(s: SaveData): void {
  s.ng++;
  s.act = 1; s.missions = {}; s.infection = {}; s.liberated = []; s.pushTimer = 0; s.keys = 0;
  s.flags = { ...Object.fromEntries(Object.entries(s.flags).filter(([k]) => k.startsWith('ending_') || k.startsWith('seen_'))) };
  ensureCampaign(s);
  checkAchievements(s);
}

/** Alle Gadgets, die es gibt (für die Werkstatt-Ansicht) */
export const ALL_GADGETS = GADGETS.map((g) => g.id);
function hashStr(t: string): number { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; }
