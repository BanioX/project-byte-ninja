import { describe, expect, it } from 'vitest';
import { fresh, migrate, migrateSettings, freshSettings, SAVE_VERSION, xpFor } from '../../src/core/save';

describe('Spielstand', () => {
  it('neuer Stand hat Startwerte', () => {
    const s = fresh(1, 'hard');
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.slot).toBe(1);
    expect(s.difficulty).toBe('hard');
    expect(s.katanas.length).toBeGreaterThan(0);
    expect(s.equipped.length).toBe(2);
  });
  it('Müll und leere Eingaben ergeben einen frischen Stand', () => {
    expect(migrate(null).version).toBe(SAVE_VERSION);
    expect(migrate('kaputt').katanas.length).toBeGreaterThan(0);
  });
  it('alter Stand ohne neue Felder wird ergänzt, Fortschritt bleibt', () => {
    const old = { version: 1, credits: 1234, level: 7, codex: { enemies: ['swarm'] }, stats: { kills: 50 } };
    const m = migrate(old, 2);
    expect(m.credits).toBe(1234);
    expect(m.level).toBe(7);
    expect(m.slot).toBe(2);
    expect(m.codex.enemies).toEqual(['swarm']);
    expect(Array.isArray(m.codex.bosses)).toBe(true);
    expect(m.stats.kills).toBe(50);
    expect(m.equippedGadgets.length).toBe(2);
  });
  it('Einstellungen: fehlende Tasten werden ergänzt', () => {
    const s = migrateSettings({ music: 0.2, keys: { attack: ['KeyK'] } });
    expect(s.music).toBe(0.2);
    expect(s.keys.attack).toEqual(['KeyK']);
    expect(s.keys.dash).toEqual(freshSettings().keys.dash);
  });
  it('XP-Kurve steigt', () => {
    for (let l = 1; l < 50; l++) expect(xpFor(l + 1)).toBeGreaterThan(xpFor(l));
  });
});
