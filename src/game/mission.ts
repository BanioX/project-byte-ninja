/**
 * Aus Spielstand + Einsatz eine RunConfig bauen: Bezirks-Thema, Ebenen-Art, Regeln, Ausrüstung, Werte, Schwierigkeit.
 */
import type { SaveData, Settings } from '../core/save';
import type { MissionDef } from '../core/types';
import type { RunConfig } from './run';
import type { Track } from '../audio/api';
import { missionSetup } from '../core/session';
import { renderSettingsFrom } from '../render/renderer';

const MUSIC: Record<string, Track> = { waves: 'action', endless: 'action', defense: 'action', chase: 'action', race: 'action', boss: 'boss', stealth: 'stealth', training: 'hub' };

export function runConfigFor(s: SaveData, m: MissionDef, settings: Settings, extra: Partial<RunConfig> = {}): RunConfig {
  const su = missionSetup(s, m);
  return {
    seed: su.seed,
    level: su.level,
    mode: su.mode,
    difficulty: su.difficulty,
    katanas: su.world.katanas,
    gadgets: su.world.gadgets ?? [],
    stats: su.world.stats,
    rules: su.rules,
    infection: su.world.infection,
    ng: su.world.ng,
    music: su.final ? 'finale' : MUSIC[m.type] ?? 'action',
    render: renderSettingsFrom(settings),
    ...extra,
  };
}
