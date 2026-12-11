/**
 * Spielstand (3 Plätze) und Einstellungen (gemeinsam): versioniert, mit Migration. Rein (keine Speicher-API) –
 * lesen/schreiben macht platform/storage.ts.
 * Neues Feld: Standardwert in fresh()/freshSettings() und, falls nötig, Umzug in migrate() mit neuer Version + Test.
 */
import { DEFAULT_KEYS, type Action } from '../input/keys';

export const SAVE_VERSION = 1;
export const SETTINGS_VERSION = 1;

export type DifficultyId = 'story' | 'normal' | 'hard' | 'nightmare';
export interface Settings {
  version: number;
  music: number; sfx: number; voice: number;
  shake: number; hitstop: number;
  bloom: boolean; scanlines: boolean; chroma: boolean; calm: boolean; colorblind: boolean;
  dmgNumbers: boolean; textSize: number; lang: 'auto' | 'de' | 'en';
  keys: Record<Action, string[]>;
  touch: { size: number; opacity: number; left: boolean; offX: number; offY: number };
  vibration: boolean; showFps: boolean; rain: boolean; lights: boolean;
  /** Bevorzugte Steuerungshilfe (automatisch, Tastatur, Gamepad, Touch) */
  prompts: 'auto' | 'kb' | 'pad' | 'touch';
  /** Zielhilfe-Stärke 0..1 */
  aimAssist: number;
}
export interface OwnedKatana { id: string; evo: number; use: number; }
export interface OwnedGadget { id: string; level: number; }
export interface OwnedImplant { id: string; rarity: number; uid: number; }
export interface MissionResult { rank: string; time: number; score: number; done: number; challenges: string[]; }
export interface LifeStats {
  kills: number; finishers: number; takedowns: number; perfects: number; maxCombo: number; copiesStopped: number; dashes: number;
  missions: number; deaths: number; bosses: number; districts: number; hacks: number; launches: number; airHits: number; gadgets: number;
  swaps: number; playTime: number; endlessBest: number; ultimates: number; alarms: number; undetected: number; sRanks: number;
}
export interface Codex { enemies: string[]; katanas: string[]; gadgets: string[]; bosses: string[]; lore: string[]; }
export interface ScoreEntry { score: number; rank: string; time: number; date: string; }
export interface SaveData {
  version: number;
  slot: number;
  created: string; updated: string;
  difficulty: DifficultyId;
  /** Akt 1..4, Neues Spiel+ Stufe */
  act: number; ng: number;
  /** Erledigte Missionen und ihre Bestwerte */
  missions: Record<string, MissionResult>;
  /** Freigeschaltete, noch nicht gespielte Missionen */
  available: string[];
  /** Story-Merker (Entscheidungen, gesehene Szenen) */
  flags: Record<string, number>;
  /** Infektion je Bezirk 0..100 */
  infection: Record<string, number>;
  /** Befreite Bezirke */
  liberated: string[];
  /** Zähler: Missionen seit der letzten ECHO-Welle */
  pushTimer: number;
  credits: number; frags: number; keys: number;
  xp: number; level: number; talentPoints: number;
  talents: Record<string, number>;
  katanas: OwnedKatana[];
  equipped: [string, string];
  gadgets: OwnedGadget[];
  equippedGadgets: [string, string];
  implants: OwnedImplant[];
  implantSlots: (number | null)[];
  nextUid: number;
  upgrades: Record<string, number>;
  achievements: string[];
  codex: Codex;
  stats: LifeStats;
  scores: Record<string, ScoreEntry[]>;
  ending: string;
  tutorialDone: boolean;
}

export function freshSettings(): Settings {
  return {
    version: SETTINGS_VERSION, music: 0.7, sfx: 0.85, voice: 0.8, shake: 1, hitstop: 1,
    bloom: true, scanlines: true, chroma: true, calm: false, colorblind: false, dmgNumbers: true, textSize: 1, lang: 'auto',
    keys: structuredClone(DEFAULT_KEYS), touch: { size: 1, opacity: 0.75, left: false, offX: 0, offY: 0 },
    vibration: true, showFps: false, rain: true, lights: true, prompts: 'auto', aimAssist: 1,
  };
}
export function freshStats(): LifeStats {
  return { kills: 0, finishers: 0, takedowns: 0, perfects: 0, maxCombo: 0, copiesStopped: 0, dashes: 0, missions: 0, deaths: 0, bosses: 0, districts: 0, hacks: 0, launches: 0, airHits: 0, gadgets: 0, swaps: 0, playTime: 0, endlessBest: 0, ultimates: 0, alarms: 0, undetected: 0, sRanks: 0 };
}
export function fresh(slot = 0, difficulty: DifficultyId = 'normal'): SaveData {
  const now = new Date().toISOString();
  return {
    version: SAVE_VERSION, slot, created: now, updated: now, difficulty, act: 1, ng: 0,
    missions: {}, available: ['m1_01'], flags: {}, infection: {}, liberated: [], pushTimer: 0,
    credits: 0, frags: 0, keys: 0, xp: 0, level: 1, talentPoints: 0, talents: {},
    katanas: [{ id: 'shortcircuit', evo: 0, use: 0 }], equipped: ['shortcircuit', ''],
    gadgets: [{ id: 'emp', level: 1 }], equippedGadgets: ['emp', ''],
    implants: [], implantSlots: [null, null], nextUid: 1, upgrades: {},
    achievements: [], codex: { enemies: [], katanas: ['shortcircuit'], gadgets: ['emp'], bosses: [], lore: [] },
    stats: freshStats(), scores: {}, ending: '', tutorialDone: false,
  };
}

/** Alte Stände auf die aktuelle Version bringen; unbekannte/fehlende Felder bekommen Standardwerte. */
export function migrate(raw: unknown, slot = 0): SaveData {
  const base = fresh(slot);
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...(raw as Record<string, unknown>) };
  const v = Number(s.version ?? 1);
  // (Zukünftige Umzüge hier: if (v < 2) { … })
  void v;
  const out = { ...base, ...s, version: SAVE_VERSION, slot } as SaveData;
  out.codex = { ...base.codex, ...(s.codex as object ?? {}) } as Codex;
  out.stats = { ...base.stats, ...(s.stats as object ?? {}) } as LifeStats;
  if (!Array.isArray(out.katanas) || !out.katanas.length) out.katanas = base.katanas;
  if (!Array.isArray(out.equipped) || out.equipped.length !== 2) out.equipped = base.equipped;
  if (!Array.isArray(out.equippedGadgets) || out.equippedGadgets.length !== 2) out.equippedGadgets = base.equippedGadgets;
  return out;
}
export function migrateSettings(raw: unknown): Settings {
  const base = freshSettings();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<Settings>;
  const out = { ...base, ...s, version: SETTINGS_VERSION } as Settings;
  out.keys = { ...base.keys, ...(s.keys ?? {}) };
  out.touch = { ...base.touch, ...(s.touch ?? {}) };
  return out;
}

/** XP für die nächste Stufe */
export const xpFor = (level: number): number => Math.round(120 * Math.pow(level, 1.45));
