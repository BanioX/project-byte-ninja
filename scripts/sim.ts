/**
 * Balance-Simulation: der Bot spielt die echte Spiellogik ohne Darstellung.
 *   npm run sim -- --runs 8 --out docs/BALANCE.md [--skill 0.8] [--jobs 4]
 *
 * Teile:
 *  1. Kampagne: neue Spielstände spielen alle Story-Einsätze in Reihenfolge (Normal), geben Punkte automatisch aus.
 *  2. Wächter: jeder Wächter mit einem passenden Spielstand des Akts.
 *  3. Katanas: jede Klinge allein (Stufe III) gegen dieselben Wellen.
 *  4. Schwierigkeit: ein Einsatz aus Akt 2 auf allen vier Stufen.
 *  5. Endlos-Netz: später Spielstand, wie weit kommt der Bot.
 * Rechnet parallel in Kindprozessen; Ergebnis ist bei gleichen Parametern gleich.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, DIFFICULTIES } from '../src/core/world';
import { generateLevel } from '../src/core/levelgen';
import { MissionRules } from '../src/core/objectives';
import { Bot } from '../src/core/bot';
import { missionSetup, sessionEnded, sessionResult } from '../src/core/session';
import { fresh, type SaveData, type DifficultyId } from '../src/core/save';
import { finishMission, storyAvailable, lockedByKeys, opFor, districtOpen, learnTalent, canEvolve, evolve, buyUpgrade, upgradeGadget, buyKey, addXp, type RunResult } from '../src/core/campaign';
import { MISSIONS, missionById, endlessMission } from '../src/data/missions';
import { KATANAS } from '../src/data/katanas';
import { TALENTS, UPGRADES } from '../src/data/progression';
import { BOSSES } from '../src/data/bosses';
import { DISTRICTS } from '../src/data/districts';
import type { MissionDef } from '../src/core/types';

const STEP = 1 / 60;
const TRACE = process.env.SIM_TRACE ?? '';
const args = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const RUNS = Number(arg('runs', '8'));
const SKILL = Number(arg('skill', '0.8'));
const JOBS = Number(arg('jobs', '4'));
const OUT = arg('out', '');
/** Einsatzarten, die der Kampf-Bot nicht spielen kann (Ziele, Wege): werden in der Kampagne übersprungen */
const SKIP = new Set<string>(arg('skip', '').split(',').filter(Boolean));

// ================================================================== Einsatz spielen
interface Played { r: RunResult; simT: number }
function play(s: SaveData, m: MissionDef, seed: number, skill = SKILL, maxT = 0): Played {
  const su = missionSetup(s, m);
  const level = generateLevel(su.level);
  const diff = DIFFICULTIES.find((d) => d.id === su.difficulty) ?? DIFFICULTIES[1];
  const w = new World(level, { seed: su.seed + seed * 7919, diff, mode: su.mode, ...su.world });
  const ru = new MissionRules(w, su.rules);
  ru.setup();
  const bot = new Bot(skill, seed * 31 + 7);
  const limit = maxT || Math.max(600, m.par * 4);
  let t = 0;
  for (;;) {
    bot.goal = ru.target();
    w.step(STEP, bot.think(w, STEP));
    ru.update(STEP * w.slow);
    t += STEP;
    if (TRACE === m.id && Math.round(t * 60) % 300 === 0) { const g = ru.target(); console.error(Math.round(t), ru.view().key, JSON.stringify(ru.view().vars), 'Byte', Math.round(w.player.x), Math.round(w.player.y), 'HP', Math.round(w.player.hp), 'Ziel', g ? Math.round(g.x) + ',' + Math.round(g.y) : '-', 'Gegner', w.alive); }
    const end = sessionEnded(w, ru);
    if (end) return { r: sessionResult(w, ru, end === 'win'), simT: t };
    if (t > limit) { ru.lose = true; ru.loseWhy = 'sim.timeout'; return { r: sessionResult(w, ru, false), simT: t }; }
  }
}
const skipped = (m: MissionDef): RunResult => ({ win: true, why: '', time: m.par, kills: 0, maxCombo: 0, style: 0, perfects: 0, finishers: 0, takedowns: 0, dmgTaken: 0, alarms: 0, detected: false, copies: 0, copiesStopped: 0, swaps: 0, gadgets: 0, rank: 'C', score: 0, wave: 0, dashes: 0, hacks: 0, launches: 0, airHits: 0, ults: 0, useKatana: [0, 0], seen: [] });

// ================================================================== Punkte automatisch ausgeben
function spend(s: SaveData): void {
  for (let guard = 0; guard < 40 && s.talentPoints > 0; guard++) if (!TALENTS.some((tl) => learnTalent(s, tl.id))) break;
  for (const k of s.katanas) while (canEvolve(s, k)) if (!evolve(s, k.id)) break;
  for (let guard = 0; guard < 20; guard++) {
    const cheapest = UPGRADES.map((u) => ({ u, r: s.upgrades[u.id] ?? 0 })).filter(({ u, r }) => r < u.max && s.credits >= u.cost[r]).sort((a, b) => a.u.cost[a.r] - b.u.cost[b.r])[0];
    if (!cheapest || !buyUpgrade(s, cheapest.u.id)) break;
  }
  for (const g of s.gadgets) upgradeGadget(s, g.id);
  // beste zwei Klingen (höchste Seltenheit, dann Stufe), beste zwei Gadgets
  const ks = [...s.katanas].sort((a, b) => KATANAS.findIndex((k) => k.id === b.id) - KATANAS.findIndex((k) => k.id === a.id) || b.evo - a.evo);
  s.equipped = [ks[0]?.id ?? 'shortcircuit', ks[1]?.id ?? ''];
  const gs = [...s.gadgets].sort((a, b) => b.level - a.level);
  s.equippedGadgets = [gs[0]?.id ?? 'emp', gs[1]?.id ?? ''];
}

// ================================================================== 1. Kampagne
interface MRec { id: string; type: string; act: number; tries: number; first: boolean; time: number; par: number; dmg: number; rank: string; skip: boolean; level: number }
interface CampaignOut { missions: MRec[]; ops: number; simTime: number; finished: boolean; level: number; deaths: number }
function campaign(run: number): CampaignOut {
  const s = fresh(0, 'normal');
  const out: CampaignOut = { missions: [], ops: 0, simTime: 0, finished: false, level: 1, deaths: 0 };
  for (let n = 0; n < 160 && !s.flags.finished; n++) {
    const avail = storyAvailable(s).filter((m) => !lockedByKeys(s, m));
    let m: MissionDef | undefined = avail.sort((a, b) => a.act - b.act || MISSIONS.indexOf(a) - MISSIONS.indexOf(b))[0];
    if (!m) {
      if (buyKey(s)) continue;
      const d = DISTRICTS.find((x) => districtOpen(s, x.id) && !SKIP.has(opFor(s, x.id).type));
      if (!d) break;
      m = opFor(s, d.id); out.ops++;
      const p = play(s, m, run * 1000 + n);
      out.simTime += p.simT;
      finishMission(s, m, p.r, '2099-01-01T00:00:00.000Z');
      spend(s);
      continue;
    }
    const rec: MRec = { id: m.id, type: m.type, act: m.act, tries: 0, first: false, time: 0, par: m.par, dmg: 0, rank: 'D', skip: SKIP.has(m.type), level: s.level };
    if (rec.skip) {
      finishMission(s, m, skipped(m), '2099-01-01T00:00:00.000Z');
      rec.tries = 1; rec.first = true; rec.rank = '–';
    } else {
      for (let tr = 0; tr < 6; tr++) {
        rec.tries++;
        const p = play(s, m, run * 1000 + n * 10 + tr);
        out.simTime += p.simT;
        finishMission(s, m, p.r, '2099-01-01T00:00:00.000Z');
        spend(s);
        if (process.env.SIM_DEBUG) console.error(m.id, 'Versuch', tr + 1, p.r.win ? 'gewonnen' : p.r.why, Math.round(p.simT) + ' s', 'HP-Verlust', Math.round(p.r.dmgTaken));
        if (p.r.win) { rec.first = tr === 0; rec.time = p.r.time; rec.dmg = p.r.dmgTaken; rec.rank = p.r.rank; break; }
        out.deaths++;
        // nach zwei Niederlagen: ein Bezirks-Einsatz zum Aufrüsten
        if (tr >= 1) {
          const d = DISTRICTS.find((x) => districtOpen(s, x.id) && !SKIP.has(opFor(s, x.id).type));
          if (d) { const op = opFor(s, d.id); const q = play(s, op, run * 1000 + n * 10 + tr + 5); out.simTime += q.simT; out.ops++; finishMission(s, op, q.r, '2099-01-01T00:00:00.000Z'); spend(s); }
        }
      }
      if (!s.missions[m.id]) { rec.rank = '✗'; out.missions.push(rec); break; }
    }
    out.missions.push(rec);
    spend(s);
  }
  out.finished = !!s.flags.finished || out.missions.length === MISSIONS.length && out.missions.every((r) => r.rank !== '✗');
  out.level = s.level;
  return out;
}

/** Spielstand für einen Akt: Stufe, Klingen und Ausrüstung wie nach einem typischen Durchlauf bis dorthin */
function saveForAct(act: number, diff: DifficultyId = 'normal'): SaveData {
  const s = fresh(0, diff);
  s.act = act;
  addXp(s, [0, 900, 3200, 7000][act - 1] ?? 0);
  for (const m of MISSIONS) {
    if (m.act >= act) continue;
    s.missions[m.id] = { rank: 'B', time: m.par, score: 0, done: 1, challenges: [] };
    const rk = m.reward.katana, rg = m.reward.gadget;
    if (rk && !s.katanas.some((k) => k.id === rk)) s.katanas.push({ id: rk, evo: 0, use: 0 });
    if (rg && !s.gadgets.some((g) => g.id === rg)) s.gadgets.push({ id: rg, level: 1 });
  }
  for (const k of s.katanas) { k.evo = Math.min(2, act - 1); k.use = 0; }
  for (const g of s.gadgets) g.level = Math.min(3, act);
  s.credits = [0, 900, 2400, 5000][act - 1] ?? 0; s.frags = 0;
  spend(s);
  return s;
}

// ================================================================== 2. Wächter
interface BossOut { id: string; act: number; win: number; time: number; dmg: number; n: number }
function boss(id: string, runs: number): BossOut {
  const m = MISSIONS.find((x) => x.boss === id)!;
  const s = saveForAct(m.act);
  const o: BossOut = { id, act: m.act, win: 0, time: 0, dmg: 0, n: runs };
  for (let r = 0; r < runs; r++) {
    const p = play(s, m, 500 + r, SKILL, 900);
    if (p.r.win) { o.win++; o.time += p.r.time; }
    o.dmg += p.r.dmgTaken;
  }
  return o;
}

// ================================================================== 3. Katanas
interface KatOut { id: string; win: number; time: number; dmg: number; kills: number; n: number }
function katana(idx: number, runs: number): KatOut {
  const def = KATANAS[idx];
  const s = saveForAct(3);
  s.katanas = [{ id: def.id, evo: 2, use: 0 }]; s.equipped = [def.id, ''];
  const m: MissionDef = { ...missionById('m2_04')!, id: 'kat_' + def.id, type: 'waves', size: 5, mix: [['swarm', 3], ['guard', 3], ['bomber', 2], ['shieldbearer', 2], ['sniper', 1], ['mech', 1], ['copier', 1]], par: 200, act: 3, boss: undefined, district: 'markt' };
  const o: KatOut = { id: def.id, win: 0, time: 0, dmg: 0, kills: 0, n: runs };
  for (let r = 0; r < runs; r++) {
    const p = play(s, m, 900 + r, SKILL, 700);
    if (p.r.win) { o.win++; o.time += p.r.time; }
    o.dmg += p.r.dmgTaken; o.kills += p.r.kills;
  }
  return o;
}

// ================================================================== 4. Schwierigkeit
interface DiffOut { id: string; win: number; time: number; dmg: number; n: number }
function difficulty(id: DifficultyId, runs: number): DiffOut {
  const s = saveForAct(2, id);
  const m = missionById('m2_04')!;
  const o: DiffOut = { id, win: 0, time: 0, dmg: 0, n: runs };
  for (let r = 0; r < runs; r++) {
    const p = play(s, m, 1300 + r);
    if (p.r.win) { o.win++; o.time += p.r.time; }
    o.dmg += p.r.dmgTaken;
  }
  return o;
}

// ================================================================== 5. Endlos-Netz
interface EndOut { waves: number[]; times: number[] }
function endless(runs: number): EndOut {
  const s = saveForAct(4);
  const o: EndOut = { waves: [], times: [] };
  for (let r = 0; r < runs; r++) {
    const p = play(s, endlessMission(4, 4242 + r), 1700 + r, SKILL, 1200);
    o.waves.push(p.r.wave); o.times.push(p.r.time);
  }
  return o;
}

// ================================================================== Aufteilen auf Kindprozesse
type Job = { k: 'campaign'; run: number } | { k: 'boss'; id: string } | { k: 'katana'; idx: number } | { k: 'diff'; id: DifficultyId } | { k: 'endless' };
function runJob(j: Job): unknown {
  const per = Math.max(2, Math.ceil(RUNS / 2));
  switch (j.k) {
    case 'campaign': return campaign(j.run);
    case 'boss': return boss(j.id, per);
    // Klingen und Schwierigkeit mit voller Laufzahl: bei 4 Läufen kippt ein einzelner Sieg die Aussage
    case 'katana': return katana(j.idx, RUNS);
    case 'diff': return difficulty(j.id, RUNS);
    case 'endless': return endless(Math.max(2, Math.ceil(RUNS / 4)));
  }
}
if (arg('job', '')) {
  process.stdout.write(JSON.stringify(runJob(JSON.parse(arg('job', '')) as Job)));
  process.exit(0);
}

async function pool(jobs: Job[]): Promise<unknown[]> {
  const res: unknown[] = new Array(jobs.length);
  let next = 0, done = 0;
  const self = fileURLToPath(import.meta.url);
  const t0 = Date.now();
  await new Promise<void>((resolve, reject) => {
    const start = () => {
      if (next >= jobs.length) return;
      const i = next++;
      const ch = spawn(process.execPath, [...process.execArgv, self, '--job', JSON.stringify(jobs[i]), '--runs', String(RUNS), '--skill', String(SKILL)], { stdio: ['ignore', 'pipe', 'inherit'] });
      let buf = '';
      ch.stdout.on('data', (d) => (buf += d));
      ch.on('close', (code) => {
        if (code !== 0) { reject(new Error('Job fehlgeschlagen: ' + JSON.stringify(jobs[i]))); return; }
        res[i] = JSON.parse(buf);
        done++;
        process.stderr.write(`  ${done}/${jobs.length} ${JSON.stringify(jobs[i])} (${((Date.now() - t0) / 1000).toFixed(0)} s)\n`);
        if (done === jobs.length) resolve(); else start();
      });
    };
    for (let k = 0; k < Math.min(JOBS, jobs.length); k++) start();
  });
  return res;
}

// ================================================================== Bericht
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0) + ' %';
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const ok = (b: boolean) => (b ? '✅' : '⚠️');
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

async function main(): Promise<void> {
  const camp: Job[] = Array.from({ length: RUNS }, (_, run) => ({ k: 'campaign', run }));
  const rest: Job[] = [
    ...BOSSES.map((b) => ({ k: 'boss', id: b.id }) as Job),
    ...KATANAS.map((_, idx) => ({ k: 'katana', idx }) as Job),
    ...(['story', 'normal', 'hard', 'nightmare'] as const).map((id) => ({ k: 'diff', id }) as Job),
    { k: 'endless' },
  ];
  process.stderr.write(`Simulation: ${RUNS} Läufe, Bot-Können ${SKILL}, ${JOBS} Prozesse\n`);
  const t0 = Date.now();
  const all = await pool([...camp, ...rest]);
  const C = all.slice(0, RUNS) as CampaignOut[];
  const B = all.slice(RUNS, RUNS + BOSSES.length) as BossOut[];
  const K = all.slice(RUNS + BOSSES.length, RUNS + BOSSES.length + KATANAS.length) as KatOut[];
  const D = all.slice(RUNS + BOSSES.length + KATANAS.length, RUNS + BOSSES.length + KATANAS.length + 4) as DiffOut[];
  const E = all[all.length - 1] as EndOut;

  const L: string[] = [];
  L.push('# Balance', '');
  L.push('Erzeugt mit `npm run sim -- --runs ' + RUNS + ' --out docs/BALANCE.md`. Der Bot (Können ' + SKILL + ') spielt die echte Spiellogik ohne Darstellung; Zahlen sind Spielzeit im Einsatz.', '');
  L.push('Der Bot spielt alle Einsatzarten: Er läuft über ein Wegefeld zum Einsatzziel, hackt Türen, befreit Geiseln und kämpft, wenn Gegner im Weg stehen. Er schleicht nicht bewusst, Schleich-Wertungen sind deshalb eher zu schlecht. Mit `--skip stealth,race` lassen sich Einsatzarten überspringen (Wertung C).', '');

  // ---- Ziele
  const missionsPerRun = C.map((c) => c.missions.filter((m) => !m.skip));
  const firstRate = avg(missionsPerRun.map((ms) => ms.filter((m) => m.first).length / Math.max(1, ms.length)));
  const finished = C.filter((c) => c.finished).length;
  const bossWin = avg(B.map((b) => b.win / b.n));
  const bossT = B.filter((b) => b.win).map((b) => b.time / b.win);
  const katT = K.filter((k) => k.win).map((k) => k.time / k.win);
  const katMed = [...katT].sort((a, b) => a - b)[Math.floor(katT.length / 2)] ?? 0;
  const katSpread = katT.length ? Math.max(...katT.map((x) => Math.abs(x - katMed) / katMed)) : 1;
  const katWin = Math.min(...K.map((k) => k.win / k.n));
  const diffWins = D.map((d) => d.win / d.n);
  const diffMono = diffWins.every((v, i) => i === 0 || v <= diffWins[i - 1] + 0.15);
  const endWave = avg(E.waves);
  const goals: [boolean, string, string][] = [
    [finished >= Math.ceil(RUNS * 0.75), 'Die Kampagne ist mit dem Bot durchspielbar', `${finished} von ${RUNS} Läufen bis zum Ende`],
    [firstRate >= 0.6 && firstRate <= 0.95, 'Story-Einsätze: 60–95 % beim ersten Versuch', pct(firstRate * 100, 100).replace(' %', '') + ' %'],
    [bossWin >= 0.5, 'Wächter: Bot gewinnt mindestens die Hälfte', pct(bossWin * 100, 100).replace(' %', '') + ' %'],
    [bossT.length > 0 && Math.min(...bossT) >= 45 && Math.max(...bossT) <= 360, 'Wächter dauern 0:45–6:00', bossT.length ? `${mmss(Math.min(...bossT))} – ${mmss(Math.max(...bossT))}` : '–'],
    [katSpread <= 0.35 && katWin >= 0.5, 'Keine Klinge dominiert (Räumzeit höchstens ±35 % vom Median, jede gewinnt mindestens die Hälfte)', `größte Abweichung ${Math.round(katSpread * 100)} %`],
    [diffMono, 'Schwierigkeit: höhere Stufe gewinnt nicht öfter', diffWins.map((v) => Math.round(v * 100) + ' %').join(' → ')],
    [endWave >= 8, 'Endlos-Netz: später Spielstand erreicht Welle 8+', 'Ø Welle ' + endWave.toFixed(1)],
  ];
  L.push('## Ziele', '', '| | Ziel | Ergebnis |', '|---|---|---|');
  for (const [b, g, r] of goals) L.push(`| ${ok(b)} | ${g} | ${r} |`);
  L.push('');

  // ---- Kampagne
  L.push('## Kampagne (Normal)', '');
  L.push(`Läufe: ${RUNS} · Ø Stufe am Ende ${avg(C.map((c) => c.level)).toFixed(1)} · Ø Niederlagen ${avg(C.map((c) => c.deaths)).toFixed(1)} · Ø Bezirks-Einsätze ${avg(C.map((c) => c.ops)).toFixed(1)} · Ø Spielzeit (Bot, nur Einsätze) ${mmss(avg(C.map((c) => c.simTime)))}`, '');
  L.push('| Einsatz | Art | Akt | Stufe | 1. Versuch | Ø Versuche | Ø Zeit | Par | Ø Schaden | Wertungen |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const m of MISSIONS) {
    const recs = C.map((c) => c.missions.find((x) => x.id === m.id)).filter((x): x is MRec => !!x);
    if (!recs.length) { L.push(`| ${m.id} | ${m.type} | ${m.act} | – | nicht erreicht | | | ${mmss(m.par)} | | |`); continue; }
    if (recs[0].skip) { L.push(`| ${m.id} | ${m.type} | ${m.act} | ${avg(recs.map((r) => r.level)).toFixed(0)} | übersprungen | | | ${mmss(m.par)} | | |`); continue; }
    const won = recs.filter((r) => r.rank !== '✗');
    const ranks: Record<string, number> = {};
    for (const r of recs) ranks[r.rank] = (ranks[r.rank] ?? 0) + 1;
    L.push(`| ${m.id} | ${m.type} | ${m.act} | ${avg(recs.map((r) => r.level)).toFixed(0)} | ${pct(recs.filter((r) => r.first).length, recs.length)} | ${avg(recs.map((r) => r.tries)).toFixed(1)} | ${won.length ? mmss(avg(won.map((r) => r.time))) : '–'} | ${mmss(m.par)} | ${won.length ? Math.round(avg(won.map((r) => r.dmg))) : '–'} | ${Object.entries(ranks).sort().map(([k, v]) => `${k}×${v}`).join(' ')} |`);
  }
  L.push('');

  // ---- Wächter
  L.push('## Wächter', '', 'Spielstand passend zum Akt (Stufe, Klingen, Ausrüstung wie nach einem typischen Durchlauf).', '');
  L.push('| Wächter | Akt | Siege | Ø Zeit | Ø Schaden |', '|---|---|---|---|---|');
  for (const b of B) L.push(`| ${b.id} | ${b.act} | ${b.win}/${b.n} | ${b.win ? mmss(b.time / b.win) : '–'} | ${Math.round(b.dmg / b.n)} |`);
  L.push('');

  // ---- Katanas
  L.push('## Katanas', '', 'Jede Klinge allein auf Stufe III, Spielstand Akt 3, dieselben 5 Wellen.', '');
  L.push('| Klinge | Siege | Ø Räumzeit | Abweichung vom Median | Ø Schaden | Ø Ausschaltungen |', '|---|---|---|---|---|---|');
  for (const k of K) { const t = k.win ? k.time / k.win : 0; L.push(`| ${k.id} | ${k.win}/${k.n} | ${t ? mmss(t) : '–'} | ${t && katMed ? (t >= katMed ? '+' : '') + Math.round(((t - katMed) / katMed) * 100) + ' %' : '–'} | ${Math.round(k.dmg / k.n)} | ${Math.round(k.kills / k.n)} |`); }
  L.push('');

  // ---- Schwierigkeit
  L.push('## Schwierigkeit', '', 'Einsatz m2_04 mit einem Spielstand aus Akt 2.', '');
  L.push('| Stufe | Siege | Ø Zeit | Ø Schaden |', '|---|---|---|---|');
  for (const d of D) L.push(`| ${d.id} | ${d.win}/${d.n} | ${d.win ? mmss(d.time / d.win) : '–'} | ${Math.round(d.dmg / d.n)} |`);
  L.push('');

  // ---- Endlos
  L.push('## Endlos-Netz', '', 'Spielstand Akt 4, Gegnermischung Akt 4.', '');
  L.push('| Lauf | Welle | Zeit |', '|---|---|---|');
  E.waves.forEach((v, i) => L.push(`| ${i + 1} | ${v} | ${mmss(E.times[i])} |`));
  L.push('');
  L.push(`Rechenzeit: ${Math.round((Date.now() - t0) / 1000)} s.`, '');
  const md = L.join('\n').replace(/Rechenzeit: \d+ s\./, 'Rechenzeit: siehe Konsole.');
  process.stderr.write(`Fertig in ${Math.round((Date.now() - t0) / 1000)} s\n`);
  if (OUT) { writeFileSync(OUT, md); process.stderr.write('→ ' + OUT + '\n'); } else process.stdout.write(md);
}
void main();
