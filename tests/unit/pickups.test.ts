import { describe, expect, it } from 'vitest';
import { mkWorld, run } from './helpers';
import { PICKUP_MAGNET, PICKUP_LIFE } from '../../src/core/world';
import { finishMission } from '../../src/core/campaign';
import type { RunResult } from '../../src/core/campaign';
import { fresh } from '../../src/core/save';
import { missionById } from '../../src/data/missions';

const res = (o: Partial<RunResult> = {}): RunResult => ({ win: true, why: '', time: 100, kills: 40, maxCombo: 0, style: 0, perfects: 0, finishers: 0, takedowns: 0, dmgTaken: 0, alarms: 0, detected: false, copies: 0, copiesStopped: 0, swaps: 0, gadgets: 0, rank: 'B', score: 50, wave: 0, dashes: 0, hacks: 0, launches: 0, airHits: 0, ults: 0, useKatana: [0, 0], ...o });

describe('Beute einsammeln', () => {
  it('Magnet holt Beute ein, auch wenn Byte davonläuft', () => {
    const w = mkWorld();
    const p = w.player;
    w.drop('credits', p.x + PICKUP_MAGNET / 2, p.y, 5);
    run(w, 30); // Sperrzeit abwarten, Magnet greift
    // Byte läuft volle Pulle weg: die Münze muss trotzdem ankommen
    for (let i = 0; i < 240 && w.creditsGot === 0; i++) run(w, 1, { mx: -1 });
    expect(w.creditsGot).toBeGreaterThanOrEqual(5);
    expect(w.pickups.some((q) => q.alive)).toBe(false);
  });
  it('Fragmente und Heilung werden gutgeschrieben', () => {
    const w = mkWorld();
    const p = w.player;
    p.hp = p.maxHp - 20;
    w.drop('frag', p.x + 20, p.y, 2);
    w.drop('hp', p.x - 20, p.y, 14);
    run(w, 90);
    expect(w.fragsGot).toBe(2);
    expect(p.hp).toBe(p.maxHp - 6);
  });
  it('Liegengelassene Beute verfällt, bei Sieg zählt sie trotzdem', () => {
    const w = mkWorld();
    const p = w.player;
    w.drop('credits', p.x + 600, p.y + 600, 7);
    expect(w.loot(false).credits).toBe(0);
    expect(w.loot(true).credits).toBe(Math.round(7 * p.stats.credits));
    run(w, Math.ceil((PICKUP_LIFE + 1) * 60));
    expect(w.pickups.some((q) => q.alive)).toBe(false);
    expect(w.loot(true).credits).toBe(0);
  });
  it('Kampagne verbucht die Beute bei Sieg und Niederlage', () => {
    const m = missionById('m1_01')!;
    const a = fresh(), b = fresh();
    const none = finishMission(a, m, res({ loot: { credits: 0, frags: 0, keys: 0 } }));
    const some = finishMission(b, m, res({ loot: { credits: 80, frags: 3, keys: 0 } }));
    expect(some.credits - none.credits).toBe(80);
    expect(some.frags - none.frags).toBe(3);
    const lost = finishMission(fresh(), m, res({ win: false, rank: 'D', loot: { credits: 33, frags: 1, keys: 0 } }));
    expect(lost.credits).toBe(33);
    expect(lost.frags).toBe(1);
  });
});
