import { describe, it, expect } from 'vitest';
import { allKeys, has } from '../../src/i18n';
import { DISTRICTS } from '../../src/data/districts';
import { MISSIONS } from '../../src/data/missions';
import { TALENTS, IMPLANTS, UPGRADES, ACHIEVEMENTS } from '../../src/data/progression';
import { KATANAS } from '../../src/data/katanas';
import { GADGETS } from '../../src/data/gadgets';
import { ENEMIES } from '../../src/data/enemies';
import { SCENES, LORE, CHOICE } from '../../src/data/story';
import { BOSSES } from '../../src/data/bosses';

describe('Texte', () => {
  it('Deutsch und Englisch haben dieselben Schlüssel', () => {
    const de = new Set(allKeys('de')), en = new Set(allKeys('en'));
    expect([...de].filter((k) => !en.has(k))).toEqual([]);
    expect([...en].filter((k) => !de.has(k))).toEqual([]);
  });
  it('jeder Inhalt hat Namen und Beschreibungen', () => {
    const need: string[] = [];
    for (const d of DISTRICTS) need.push(`d.${d.id}.name`, `d.${d.id}.desc`);
    for (const ty of ["waves", "stealth", "chase", "race", "defense", "boss", "endless", "training"]) need.push(`mt.${ty}`, `mt.${ty}.desc`);
    for (const m of MISSIONS) need.push(`m.${m.id}.name`, `mt.${m.type}`, ...m.challenges.map((c) => `ch.${c.kind}`));
    for (const x of TALENTS) need.push(`t.${x.id}.name`, `stat.${x.stat}`);
    for (const x of IMPLANTS) { need.push(`imp.${x.id}.name`); for (const k of Object.keys(x.stats)) need.push(`stat.${k}`); }
    for (const x of UPGRADES) need.push(`up.${x.id}.name`, `stat.${x.stat}`);
    for (const a of ACHIEVEMENTS) need.push(`a.${a.id}.name`, a.secret || a.kind.includes(':') || a.kind === 'nightmareWin' || a.kind === 'ng' ? `a.${a.id}.desc` : `ak.${a.kind}`);
    for (const k of KATANAS) need.push(`k.${k.id}.name`, `k.${k.id}.desc`, `pas.${k.passive.kind}`, `u.${k.ult.id}.name`, ...k.skills.map((s) => `s.${s.id}.name`));
    for (const g of GADGETS) need.push(`g.${g.id}.name`, `g.${g.id}.desc`);
    for (const e of ENEMIES) need.push(`e.${e.id}.name`, `e.${e.id}.desc`);
    for (const [sc, lines] of Object.entries(SCENES)) lines.forEach((l, i) => need.push(`st.${sc}.${i}`, `spk.${l.who}`));
    for (const b of BOSSES) need.push(`b.${b.id}.name`, `b.${b.id}.desc`, ...b.phases.slice(1).map((_, i) => `b.${b.id}.p${i + 1}`));
    for (const l of LORE) need.push(`lore.${l.id}.title`, `lore.${l.id}.text`);
    for (const c of CHOICE) need.push(`st.choice.${c.id}`);
    for (const m of MISSIONS) need.push(m.pre ?? '', m.post ?? '');
    expect(need.filter((k) => !has(k) && !(k.endsWith('.pre') || k.endsWith('.post')))).toEqual([]);
    expect(MISSIONS.filter((m) => !SCENES[m.pre ?? ''] || !SCENES[m.post ?? '']).map((m) => m.id)).toEqual([]);
  });
});
