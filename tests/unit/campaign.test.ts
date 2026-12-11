import { describe, expect, it } from 'vitest';
import { fresh } from '../../src/core/save';
import { ensureCampaign, storyAvailable, finishMission, playerStats, learnTalent, talentOpen, buyUpgrade, evolve, echoPush, checkAchievements, addScore, startNgPlus, chooseEnding, opFor, missionFor, type RunResult } from '../../src/core/campaign';
import { MISSIONS, missionById } from '../../src/data/missions';
import { DISTRICTS } from '../../src/data/districts';
import { ACHIEVEMENTS, TALENTS } from '../../src/data/progression';
import { Rng } from '../../src/core/rng';
import { BASE_STATS } from '../../src/core/entities';

const win = (o: Partial<RunResult> = {}): RunResult => ({ win: true, why: '', time: 100, kills: 40, maxCombo: 30, style: 5000, perfects: 3, finishers: 2, takedowns: 0, dmgTaken: 10, alarms: 0, detected: false, copies: 0, copiesStopped: 2, swaps: 5, gadgets: 2, rank: 'A', score: 75, wave: 3, dashes: 20, hacks: 0, launches: 4, airHits: 10, ults: 1, useKatana: [300, 0], ...o });

describe('Kampagne', () => {
  it('Inhalt: 12 Bezirke, mind. 30 Einsätze in 4 Akten, 8 Bosse, 40+ Erfolge', () => {
    expect(DISTRICTS.length).toBe(12);
    expect(MISSIONS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(MISSIONS.map((m) => m.act)).size).toBe(4);
    expect(new Set(MISSIONS.filter((m) => m.boss).map((m) => m.boss)).size).toBe(8);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(40);
    for (const m of MISSIONS) for (const a of m.after) expect(missionById(a), `${m.id} braucht ${a}`).toBeTruthy();
    for (const d of DISTRICTS) for (const n of d.neighbors) expect(DISTRICTS.find((x) => x.id === n)?.neighbors, `${d.id}↔${n}`).toContain(d.id);
  });
  it('Start: nur der erste Einsatz, Infektion gesetzt', () => {
    const s = fresh();
    ensureCampaign(s);
    expect(storyAvailable(s).map((m) => m.id)).toEqual(['m1_01']);
    expect(s.infection.markt).toBeGreaterThan(0);
  });
  it('Sieg: Belohnung, Säuberung, nächster Einsatz frei, Herausforderungen', () => {
    const s = fresh(); ensureCampaign(s);
    const before = s.infection.markt;
    const rep = finishMission(s, missionById('m1_01')!, win({ dmgTaken: 0, maxCombo: 25 }));
    expect(rep.credits).toBeGreaterThan(0);
    expect(rep.xp).toBeGreaterThan(0);
    expect(s.infection.markt).toBeLessThan(before);
    expect(storyAvailable(s).map((m) => m.id)).toContain('m1_02');
    expect(rep.challenges.find((c) => c.kind === 'noDamage')?.ok).toBe(true);
    expect(s.missions.m1_01.challenges).toContain('noDamage:0');
  });
  it('Niederlage: kein Fortschritt, aber etwas XP', () => {
    const s = fresh(); ensureCampaign(s);
    const rep = finishMission(s, missionById('m1_01')!, win({ win: false, rank: 'D' }));
    expect(s.missions.m1_01).toBeUndefined();
    expect(rep.xp).toBeGreaterThan(0);
    expect(s.stats.deaths).toBe(1);
  });
  it('Belohnungen: Katana und Gadget', () => {
    const s = fresh(); ensureCampaign(s);
    for (const id of ['m1_01', 'm1_02', 'm1_03', 'm1_04']) finishMission(s, missionById(id)!, win());
    expect(s.katanas.map((k) => k.id)).toContain('eddy');
    expect(s.gadgets.map((g) => g.id)).toEqual(expect.arrayContaining(['decoy', 'grapple']));
    expect(s.equipped[1]).toBe('eddy');
  });
  it('Akt 1 komplett → Akt 2; Akt-Tor braucht Schlüssel', () => {
    const s = fresh(); ensureCampaign(s);
    for (const m of MISSIONS.filter((x) => x.act === 1)) finishMission(s, m, win());
    expect(s.act).toBe(2);
    expect(s.keys).toBeGreaterThanOrEqual(1);
    expect(storyAvailable(s).map((m) => m.id)).toContain('m2_01');
  });
  it('ECHO-Schub erhöht die Infektion, befreite Bezirke sind geschützt', () => {
    const s = fresh(); ensureCampaign(s);
    s.liberated = ['markt']; s.infection.markt = 0;
    const sum0 = Object.values(s.infection).reduce((a, b) => a + b, 0);
    const out = echoPush(s, new Rng(3));
    expect(out.length).toBeGreaterThanOrEqual(2);
    expect(out.some((o) => o.district === 'markt')).toBe(false);
    expect(Object.values(s.infection).reduce((a, b) => a + b, 0)).toBeGreaterThan(sum0);
    for (const o of out) expect(['markt', 'hafen', 'gassen', 'glas']).toContain(o.district);
  });
  it('Befreiung bei Infektion 0', () => {
    const s = fresh(); ensureCampaign(s);
    s.infection.markt = 5;
    const rep = finishMission(s, missionById('m1_01')!, win());
    expect(rep.liberated).toContain('markt');
    expect(s.liberated).toContain('markt');
  });
  it('Bezirks-Einsätze wechseln die Art und zählen weiter', () => {
    const s = fresh(); ensureCampaign(s);
    const a = opFor(s, 'hafen');
    finishMission(s, a, win());
    const b = opFor(s, 'hafen');
    expect(b.id).not.toBe(a.id);
    expect(missionFor(s, b.id)?.type).toBe(b.type);
  });
  it('Talente: Punkte, Voraussetzungen, Stufen; wirken auf Werte', () => {
    const s = fresh(); s.talentPoints = 10;
    expect(talentOpen(s, 'b_heavy')).toBe(false);
    expect(learnTalent(s, 'b_edge')).toBe(true);
    learnTalent(s, 'b_edge');
    expect(talentOpen(s, 'b_heavy')).toBe(true);
    expect(playerStats(s).dmg).toBeCloseTo(BASE_STATS.dmg + 0.1);
    for (const t of TALENTS) expect(t.req ? TALENTS.some((x) => x.id === t.req) : true).toBe(true);
  });
  it('Werkstatt: Upgrade kostet Credits, Evolution braucht Einsatz und Fragmente', () => {
    const s = fresh(); s.credits = 300;
    expect(buyUpgrade(s, 'up_hp')).toBe(true);
    expect(playerStats(s).maxHp).toBe(BASE_STATS.maxHp + 10);
    expect(evolve(s, 'shortcircuit')).toBe(false);
    s.katanas[0].use = 999; s.frags = 999;
    expect(evolve(s, 'shortcircuit')).toBe(true);
    expect(s.katanas[0].evo).toBe(1);
  });
  it('Erfolge und Bestenliste', () => {
    const s = fresh(); s.stats.kills = 150;
    const got = checkAchievements(s);
    expect(got).toEqual(expect.arrayContaining(['first_cut', 'hundred']));
    expect(checkAchievements(s)).toEqual([]);
    for (let i = 0; i < 12; i++) addScore(s, 'endless', i * 10, 'A', 60);
    expect(s.scores.endless.length).toBe(10);
    expect(s.scores.endless[0].score).toBe(110);
  });
  it('Ende und Neues Spiel+', () => {
    const s = fresh(); ensureCampaign(s);
    s.katanas.push({ id: 'eddy', evo: 1, use: 0 }); s.level = 12; s.missions = { m1_01: { rank: 'S', time: 1, score: 1, done: 1, challenges: [] } }; s.act = 4;
    const a = chooseEnding(s, 'coexist');
    expect(a).toContain('end_coexist');
    startNgPlus(s);
    expect(s.ng).toBe(1);
    expect(s.act).toBe(1);
    expect(Object.keys(s.missions).length).toBe(0);
    expect(s.katanas.length).toBe(2);
    expect(s.level).toBe(12);
    expect(s.achievements).toContain('ngplus');
  });
});
