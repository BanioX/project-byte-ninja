/**
 * Einsatz ohne Darstellung: aus Spielstand + Einsatz die Welt-Einstellungen bauen, einen Schritt rechnen,
 * das Ergebnis auswerten. Gemeinsam genutzt von RunScene (Spiel) und scripts/sim.ts (Balance).
 */
import type { SaveData } from './save';
import type { MissionDef, MissionType } from './types';
import type { GenOpts } from './levelgen';
import type { RulesSpec } from './objectives';
import type { RunResult } from './campaign';
import type { World, WorldOpts } from './world';
import type { MissionRules } from './objectives';
import { rateMission } from './objectives';
import { playerStats, katanaRuns, gadgetRuns } from './campaign';
import { districtById } from '../data/districts';
import { ENEMIES } from '../data/enemies';
import { bossById } from '../data/bosses';

export const LAYOUT: Record<string, GenOpts['layout']> = { waves: 'arena', endless: 'arena', defense: 'arena', chase: 'arena', race: 'arena', boss: 'boss', stealth: 'stealth', training: 'training' };

export interface MissionSetup {
  seed: number;
  level: GenOpts;
  mode: MissionType;
  difficulty: string;
  world: Omit<WorldOpts, 'seed' | 'diff' | 'mode'>;
  rules: RulesSpec;
  /** letzter Wächter (eigene Musik) */
  final: boolean;
}

export function missionSetup(s: SaveData, m: MissionDef): MissionSetup {
  const d = m.district ? districtById(m.district) : null;
  const theme = (m.type === 'stealth' ? (d?.theme === 'server' || d?.theme === 'core' ? d.theme : 'corp') : d?.theme ?? 'market') as GenOpts['theme'];
  const boss = m.boss && (bossById(m.boss) || ENEMIES.some((e) => e.id === m.boss)) ? m.boss : m.boss ? 'golem' : undefined;
  return {
    seed: m.seed + (s.missions[m.id]?.done ?? 0) * 17 + s.ng * 1000,
    level: { seed: m.seed, theme: m.type === 'training' ? 'hub' : theme, layout: LAYOUT[m.type] ?? 'arena' },
    mode: m.type,
    difficulty: s.difficulty,
    world: { katanas: katanaRuns(s), gadgets: gadgetRuns(s), stats: playerStats(s), infection: m.district ? (s.infection[m.district] ?? 0) / 100 : 0, ng: s.ng },
    rules: { type: m.type, goal: m.goal, size: m.size, mix: m.mix, boss, par: m.par, act: m.act },
    final: m.boss ? bossById(m.boss)?.music === 'final' : false,
  };
}

/** Ende erreicht? Verloren zählt erst, wenn Byte am Boden liegt (kurze Sterbe-Animation). */
export function sessionEnded(w: World, ru: MissionRules): 'win' | 'lose' | null {
  const p = w.player;
  if (ru.win) return 'win';
  if (ru.lose && (p.state !== 'dead' || p.st > 1.6)) return 'lose';
  return null;
}

export function sessionResult(w: World, ru: MissionRules, win: boolean): RunResult {
  const p = w.player;
  const loot = w.loot(win);
  const rate = rateMission({ type: ru.spec.type, time: ru.timer, par: ru.spec.par, dmgTaken: p.dmgTaken, maxHp: p.maxHp, style: p.styleTotal, maxCombo: p.maxCombo, alarms: w.alarms, detected: w.detected, takedowns: p.takedowns, kills: w.kills });
  return {
    win, why: ru.loseWhy, time: ru.timer, kills: w.kills, maxCombo: p.maxCombo, style: p.styleTotal, perfects: p.perfects, finishers: p.finishers, takedowns: p.takedowns,
    dmgTaken: p.dmgTaken, alarms: w.alarms, detected: w.detected, copies: w.copiesMade, copiesStopped: w.copiesStopped, swaps: p.swaps, gadgets: p.gadgetUses,
    rank: win ? rate.rank : 'D', score: win ? rate.score : 0, wave: ru.done, dashes: p.dashes, hacks: p.hacks, launches: p.launches, airHits: p.airHitsTotal, ults: p.ults,
    useKatana: [p.katanas[0]?.use ?? 0, p.katanas[1]?.use ?? 0], loot, seen: [...new Set(w.enemies.filter((e) => e.def).map((e) => e.def.id))],
  };
}
