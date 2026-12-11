import { describe, expect, it } from 'vitest';
import { mkWorld, run, dummyAhead } from './helpers';

describe('Kampf: Kette, Abbruch, Dash', () => {
  it('fünf Tipper ergeben die volle Kette', () => {
    const w = mkWorld();
    const e = dummyAhead(w);
    const seen = new Set<number>();
    for (let k = 0; k < 5; k++) {
      run(w, 1, { attackP: true, ax: 1 });
      for (let f = 0; f < 30; f++) { run(w, 1, { ax: 1 }); seen.add(w.player.chainIdx); }
    }
    expect([0, 1, 2, 3, 4].every((i) => seen.has(i))).toBe(true);
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(w.player.combo).toBeGreaterThan(0);
  });
  it('Gepuffertes Tippen während des Hiebs führt den nächsten Hieb aus', () => {
    const w = mkWorld();
    dummyAhead(w);
    run(w, 1, { attackP: true, ax: 1 });
    run(w, 4);
    run(w, 1, { attackP: true, ax: 1 }); // früh gedrückt → gepuffert
    run(w, 40);
    expect(w.player.chainIdx).toBeGreaterThanOrEqual(1);
  });
  it('Dash bricht einen Hieb ab und macht unverwundbar', () => {
    const w = mkWorld();
    run(w, 1, { attackP: true, ax: 1 });
    run(w, 4);
    expect(w.player.state).toBe('attack');
    run(w, 1, { dash: true, mx: 0, my: 1 });
    expect(w.player.state).toBe('dash');
    const hp = w.player.hp;
    expect(w.hitPlayer(30, w.player.x + 10, w.player.y, -1)).toBe(false);
    expect(w.player.hp).toBe(hp);
  });
  it('Dash verbraucht Ladungen, die sich wieder aufladen', () => {
    const w = mkWorld();
    const max = w.player.stats.dashMax;
    run(w, 1, { dash: true, mx: 1 });
    expect(w.player.dashCharges).toBe(max - 1);
    run(w, Math.ceil(60 * (w.player.stats.dashCd + 0.5)));
    expect(w.player.dashCharges).toBe(max);
  });
  it('Perfektes Ausweichen gibt Overclock', () => {
    const w = mkWorld();
    run(w, 1, { dash: true, mx: 1 });
    expect(w.player.state).toBe('dash');
    w.hitPlayer(20, w.player.x + 10, w.player.y, -1);
    expect(w.player.overclock).toBeGreaterThan(0);
    expect(w.player.perfects).toBe(1);
  });
  it('Treffer ohne Dash verletzt Byte und senkt den Stil', () => {
    const w = mkWorld();
    run(w, 60); // Startschutz abwarten
    w.player.style = 200;
    expect(w.hitPlayer(20, w.player.x + 10, w.player.y, -1)).toBe(true);
    expect(w.player.hp).toBeLessThan(w.player.maxHp);
    expect(w.player.style).toBeLessThan(200);
  });
  it('Halten lädt den schweren Hieb', () => {
    const w = mkWorld();
    dummyAhead(w);
    run(w, 1, { attackP: true, attack: true, ax: 1 });
    let charged = false;
    for (let k = 0; k < 60; k++) { run(w, 1, { attack: true, ax: 1 }); if (w.player.state === 'heavyCharge') charged = true; }
    expect(charged).toBe(true);
    run(w, 1, { attackR: true, ax: 1 });
    run(w, 30);
    expect(['heavy', 'move', 'attack']).toContain(w.player.state);
  });
  it('Katana-Wechsel tauscht die aktive Klinge', () => {
    const w = mkWorld();
    const first = w.player.kat.def.id;
    run(w, 1, { swap: true });
    run(w, 30);
    expect(w.player.kat.def.id).not.toBe(first);
  });
});
