/**
 * Aus Spielstand + Einsatz eine RunConfig bauen: Bezirks-Thema, Ebenen-Art, Regeln, Ausrüstung, Werte, Schwierigkeit.
 */
import type { SaveData, Settings } from '../core/save';
import type { MissionDef } from '../core/types';
import type { RunConfig } from './run';
import type { Track } from '../audio/api';
import type { GenOpts } from '../core/levelgen';
import { playerStats, katanaRuns, gadgetRuns } from '../core/campaign';
import { districtById } from '../data/districts';
import { ENEMIES } from '../data/enemies';
import { renderSettingsFrom } from '../render/renderer';

const LAYOUT: Record<string, GenOpts['layout']> = { waves: 'arena', endless: 'arena', defense: 'arena', chase: 'arena', race: 'arena', boss: 'boss', stealth: 'stealth', training: 'training' };
const MUSIC: Record<string, Track> = { waves: 'action', endless: 'action', defense: 'action', chase: 'action', race: 'action', boss: 'boss', stealth: 'stealth', training: 'hub' };

export function runConfigFor(s: SaveData, m: MissionDef, settings: Settings, extra: Partial<RunConfig> = {}): RunConfig {
  const d = m.district ? districtById(m.district) : null;
  const theme = (m.type === 'stealth' ? (d?.theme === 'server' || d?.theme === 'core' ? d.theme : 'corp') : d?.theme ?? 'market') as GenOpts['theme'];
  // Wächter ohne eigene Daten (kommen mit Meilenstein 7) fallen auf einen großen Gegner zurück
  const boss = m.boss && ENEMIES.some((e) => e.id === m.boss) ? m.boss : m.boss ? 'golem' : undefined;
  const isFinal = m.id === 'm4_07' || m.id === 'm4_08';
  return {
    seed: m.seed + (s.missions[m.id]?.done ?? 0) * 17 + s.ng * 1000,
    level: { seed: m.seed, theme: m.type === 'training' ? 'hub' as GenOpts['theme'] : theme, layout: LAYOUT[m.type] ?? 'arena' },
    mode: m.type,
    difficulty: s.difficulty,
    katanas: katanaRuns(s),
    gadgets: gadgetRuns(s),
    stats: playerStats(s),
    rules: { type: m.type, goal: m.goal, size: m.size, mix: m.mix, boss, par: m.par, act: m.act },
    infection: m.district ? (s.infection[m.district] ?? 0) / 100 : 0,
    ng: s.ng,
    music: isFinal ? 'finale' : MUSIC[m.type] ?? 'action',
    render: renderSettingsFrom(settings),
    ...extra,
  };
}
