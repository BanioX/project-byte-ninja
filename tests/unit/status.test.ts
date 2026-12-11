import { describe, expect, it } from 'vitest';
import { applyStatus, OVERLOAD_MAX } from '../../src/core/status';
import { COPY_TIME } from '../../src/core/ai';
import { mkWorld, run } from './helpers';

describe('Status und Kopien', () => {
  it('Betäubung bricht das Kopieren ab', () => {
    const w = mkWorld();
    const e = w.spawnEnemy('homebot', w.player.x + 200, w.player.y, { spawnT: 0 })!;
    e.state = 'copying'; e.st = 0.5;
    applyStatus(w, e, 'stun', 1);
    expect(e.state).toBe('idle');
    expect(w.copiesStopped).toBe(1);
    expect(e.stun).toBeGreaterThan(0);
  });
  it('Überladung explodiert bei voller Ladung', () => {
    const w = mkWorld();
    const e = w.spawnEnemy('homebot', w.player.x + 200, w.player.y, { spawnT: 0 })!;
    for (let k = 0; k < OVERLOAD_MAX - 1; k++) applyStatus(w, e, 'overload', 0, 1);
    expect(e.overload).toBe(OVERLOAD_MAX - 1);
    applyStatus(w, e, 'overload', 0, 1);
    expect(e.overload).toBe(0);
  });
  it('Neustart entfernt Elite-Affixe', () => {
    const w = mkWorld();
    const e = w.spawnEnemy('homebot', w.player.x + 200, w.player.y, { spawnT: 0, affixes: ['armored'], elite: true })!;
    applyStatus(w, e, 'reset', 5);
    expect(e.affixes.length).toBe(0);
    expect(e.elite).toBe(false);
  });
  it('Echos kopieren sich nach Ablauf ihres Kopier-Timers', () => {
    const w = mkWorld();
    const e = w.spawnEnemy('homebot', w.player.x + 260, w.player.y, { spawnT: 0 })!;
    e.copyT = 0.01;
    const before = w.alive;
    run(w, Math.ceil(60 * (COPY_TIME + 0.6)));
    expect(w.copiesMade).toBeGreaterThanOrEqual(1);
    expect(w.alive).toBeGreaterThan(before);
  });
});
