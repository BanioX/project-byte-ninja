/**
 * Fortschritt: Talentbaum (3 Äste), Implantate, Werkstatt-Upgrades, Erfolge.
 * Texte: t.<id>.name, imp.<id>.name, up.<id>.name, a.<id>.name / .desc in src/i18n.
 */
import type { AchievementDef, ImplantDef, TalentDef, UpgradeDef } from '../core/types';

/** Talentbaum: Klinge (Nahkampf), Spannung (Dash/Overclock/Elemente), Technik (Überleben/Gadgets/Schleichen) */
export const TALENTS: TalentDef[] = [
  { id: 'b_edge', branch: 'blade', tier: 1, max: 5, stat: 'dmg', v: 0.05 },
  { id: 'b_crit', branch: 'blade', tier: 1, max: 3, stat: 'crit', v: 0.03 },
  { id: 'b_heavy', branch: 'blade', tier: 2, max: 3, stat: 'heavyDmg', v: 0.15, req: 'b_edge' },
  { id: 'b_launch', branch: 'blade', tier: 2, max: 2, stat: 'launcherDmg', v: 0.15, req: 'b_edge' },
  { id: 'b_air', branch: 'blade', tier: 3, max: 3, stat: 'airDmg', v: 0.12, req: 'b_launch' },
  { id: 'b_combo', branch: 'blade', tier: 3, max: 2, stat: 'comboKeep', v: 0.6, req: 'b_heavy' },
  { id: 'b_finish', branch: 'blade', tier: 3, max: 2, stat: 'finisherAt', v: 0.04, req: 'b_crit' },
  { id: 'b_critmul', branch: 'blade', tier: 4, max: 3, stat: 'critMul', v: 0.2, req: 'b_finish' },
  { id: 'v_dashcd', branch: 'volt', tier: 1, max: 3, stat: 'dashCd', v: -0.1 },
  { id: 'v_perfect', branch: 'volt', tier: 1, max: 2, stat: 'perfectWindow', v: 0.03 },
  { id: 'v_oc', branch: 'volt', tier: 2, max: 3, stat: 'overclockDur', v: 0.5, req: 'v_perfect' },
  { id: 'v_dash', branch: 'volt', tier: 2, max: 1, stat: 'dashMax', v: 1, req: 'v_dashcd' },
  { id: 'v_status', branch: 'volt', tier: 2, max: 3, stat: 'statusPower', v: 0.15 },
  { id: 'v_elem', branch: 'volt', tier: 3, max: 3, stat: 'elementDmg', v: 0.12, req: 'v_status' },
  { id: 'v_ult', branch: 'volt', tier: 3, max: 3, stat: 'ultRate', v: 0.12, req: 'v_oc' },
  { id: 'v_after', branch: 'volt', tier: 4, max: 3, stat: 'afterimage', v: 1, req: 'v_dash' },
  { id: 't_hp', branch: 'tech', tier: 1, max: 5, stat: 'maxHp', v: 15 },
  { id: 't_gadget', branch: 'tech', tier: 1, max: 3, stat: 'gadgetCdr', v: 0.12 },
  { id: 't_armor', branch: 'tech', tier: 2, max: 3, stat: 'armor', v: 0.04, req: 't_hp' },
  { id: 't_hack', branch: 'tech', tier: 2, max: 2, stat: 'hackSpeed', v: 0.25 },
  { id: 't_stealth', branch: 'tech', tier: 2, max: 3, stat: 'stealth', v: 0.08, req: 't_hack' },
  { id: 't_cdr', branch: 'tech', tier: 3, max: 3, stat: 'cdr', v: 0.06, req: 't_gadget' },
  { id: 't_regen', branch: 'tech', tier: 3, max: 2, stat: 'regen', v: 0.4, req: 't_armor' },
  { id: 't_tactic', branch: 'tech', tier: 4, max: 2, stat: 'tacticSlots', v: 1, req: 't_stealth' },
];
/** Punkte, die im Ast liegen müssen, bevor eine Stufe öffnet */
export const TIER_NEED = [0, 0, 2, 5, 9];

/** Implantate: kleine Werte, gelegentlich ein Effekt. Seltenheit 0..4 */
export const IMPLANTS: ImplantDef[] = [
  { id: 'i_servo', rarity: 0, stats: { speed: 6 }, price: 150 },
  { id: 'i_plate', rarity: 0, stats: { maxHp: 12 }, price: 150 },
  { id: 'i_lens', rarity: 0, stats: { crit: 0.03 }, price: 160 },
  { id: 'i_coil', rarity: 1, stats: { dmg: 0.06 }, price: 280 },
  { id: 'i_capacitor', rarity: 1, stats: { ultRate: 0.1 }, price: 280 },
  { id: 'i_sole', rarity: 1, stats: { dashDist: 10, dashCd: -0.08 }, price: 300 },
  { id: 'i_ghost', rarity: 1, stats: { stealth: 0.1, hackSpeed: 0.2 }, price: 300 },
  { id: 'i_battery', rarity: 2, stats: { gadgetCdr: 0.15, cdr: 0.04 }, price: 480 },
  { id: 'i_mesh', rarity: 2, stats: { armor: 0.06, shield: 10 }, price: 500 },
  { id: 'i_leech', rarity: 2, stats: { lifesteal: 0.02 }, price: 520 },
  { id: 'i_reflex', rarity: 2, stats: { perfectWindow: 0.04, overclockDur: 0.4 }, price: 520 },
  { id: 'i_arc', rarity: 3, stats: { elementDmg: 0.15, statusPower: 0.15 }, price: 800 },
  { id: 'i_executioner', rarity: 3, stats: { finisherAt: 0.05, critMul: 0.25 }, price: 820 },
  { id: 'i_skyhook', rarity: 3, stats: { airDmg: 0.2, launcherDmg: 0.2 }, price: 820 },
  { id: 'i_heart', rarity: 4, stats: { maxHp: 30, regen: 0.5 }, price: 1200 },
  { id: 'i_overmind', rarity: 4, stats: { ultRate: 0.2, dmg: 0.08, tacticSlots: 1 }, price: 1400 },
];
/** Freie Implantat-Plätze nach Stufe */
export const implantSlotsFor = (level: number): number => 2 + (level >= 10 ? 1 : 0) + (level >= 20 ? 1 : 0);

/** Werkstatt: dauerhafte Verbesserungen gegen Credits */
export const UPGRADES: UpgradeDef[] = [
  { id: 'up_hp', stat: 'maxHp', v: 10, max: 5, cost: [200, 350, 550, 800, 1100] },
  { id: 'up_dmg', stat: 'dmg', v: 0.04, max: 5, cost: [250, 400, 600, 900, 1300] },
  { id: 'up_dash', stat: 'dashDist', v: 8, max: 3, cost: [300, 600, 1000] },
  { id: 'up_shield', stat: 'shield', v: 10, max: 3, cost: [400, 800, 1300] },
  { id: 'up_ult', stat: 'ultRate', v: 0.06, max: 3, cost: [350, 700, 1100] },
  { id: 'up_xp', stat: 'xpMul', v: 0.05, max: 3, cost: [300, 650, 1000] },
  { id: 'up_credits', stat: 'credits', v: 0.06, max: 3, cost: [300, 650, 1000] },
];
/** Gadget-Stufen in der Werkstatt (Fragmente) */
export const GADGET_COST = [0, 40, 110];

const A = (id: string, kind: string, goal: number, reward: number, secret = false): AchievementDef => ({ id, kind, goal, reward, secret });
/** Erfolge: kind = Lebenswert (stats.*), Spielstand-Wert oder Ereignis. reward = Credits */
export const ACHIEVEMENTS: AchievementDef[] = [
  A('first_cut', 'kills', 1, 20), A('hundred', 'kills', 100, 60), A('thousand', 'kills', 1000, 200), A('ten_thousand', 'kills', 10000, 600),
  A('finisher10', 'finishers', 10, 60), A('finisher100', 'finishers', 100, 250),
  A('silent10', 'takedowns', 10, 80), A('silent50', 'takedowns', 50, 250),
  A('perfect10', 'perfects', 10, 60), A('perfect100', 'perfects', 100, 200), A('perfect500', 'perfects', 500, 500),
  A('combo50', 'maxCombo', 50, 80), A('combo150', 'maxCombo', 150, 250), A('combo300', 'maxCombo', 300, 600),
  A('stopper25', 'copiesStopped', 25, 80), A('stopper250', 'copiesStopped', 250, 300),
  A('mission1', 'missions', 1, 30), A('mission10', 'missions', 10, 150), A('mission40', 'missions', 40, 500),
  A('boss1', 'bosses', 1, 100), A('boss4', 'bosses', 4, 250), A('boss8', 'bosses', 8, 600),
  A('liberate1', 'districts', 1, 100), A('liberate6', 'districts', 6, 300), A('liberate12', 'districts', 12, 800),
  A('hacker10', 'hacks', 10, 60), A('hacker50', 'hacks', 50, 200),
  A('launch50', 'launches', 50, 80), A('air200', 'airHits', 200, 150),
  A('gadget50', 'gadgets', 50, 80), A('gadget250', 'gadgets', 250, 250),
  A('swap50', 'swaps', 50, 100), A('ult10', 'ultimates', 10, 100), A('ult50', 'ultimates', 50, 250),
  A('ghost1', 'undetected', 1, 60), A('ghost8', 'undetected', 8, 300),
  A('srank1', 'sRanks', 1, 60), A('srank10', 'sRanks', 10, 300), A('srank31', 'sRanks', 31, 800),
  A('endless10', 'endlessBest', 10, 150), A('endless25', 'endlessBest', 25, 500),
  A('collector', 'katanas', 7, 400), A('evolved', 'evolved', 1, 100), A('ascended', 'evolved', 7, 800),
  A('level10', 'level', 10, 100), A('level30', 'level', 30, 500),
  A('end_delete', 'ending:delete', 1, 300, true), A('end_coexist', 'ending:coexist', 1, 300, true), A('end_cage', 'ending:cage', 1, 300, true),
  A('ngplus', 'ng', 1, 400, true), A('nightmare', 'nightmareWin', 1, 1000, true), A('hour', 'playTime', 3600, 100),
];
