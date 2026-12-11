/**
 * Unterschlupf: Werkstatt (Katanas mit drehender Stack-Ansicht, Evolution), Ausrüstung (Gadgets, Upgrades),
 * Talente (3 Äste), Händler (Implantate), Nachtschicht (Kern-Schlüssel), Training (Trainingsraum, Endlos-Netz),
 * Trophäen (Erfolge, Bestenlisten, Werte, Neues Spiel+), Archiv (Kodex).
 */
import type { App } from '../app';
import type { SaveData } from '../../core/save';
import type { MissionDef } from '../../core/types';
import { h, spinner, sprite, hasFrame, fmtNum, fmtStat, fmtTime, toast } from '../dom';
import { glyph } from '../glyphs';
import { t } from '../../i18n';
import { audio } from '../../audio/audio';
import { topBar } from './common';
import { katanaSlot, gadgetSlot } from './briefing';
import { KATANAS, EVO_DMG } from '../../data/katanas';
import { GADGETS } from '../../data/gadgets';
import { ENEMIES } from '../../data/enemies';
import { BOSSES } from '../../data/bosses';
import { TALENTS, TIER_NEED, IMPLANTS, UPGRADES, ACHIEVEMENTS, GADGET_COST } from '../../data/progression';
import { LORE } from '../../data/story';
import { MISSIONS, endlessMission } from '../../data/missions';
import { RARITY_COLORS, RARITY_SHAPES, hex } from '../../art/palette';
import {
  canEvolve, evolve, evoCost, talentOpen, learnTalent, respec, respecCost, buyUpgrade, upgradeGadget,
  traderStock, traderOpen, buyImplant, equipImplant, buyKey, KEY_PRICE, achievementValue, startNgPlus, playerStats,
} from '../../core/campaign';
import { getMeta } from '../../render/meta';
import { radio } from '../radio';

export type HubTab = 'workshop' | 'gear' | 'talents' | 'trader' | 'nightshift' | 'training' | 'trophies' | 'archive';
const TABS: HubTab[] = ['workshop', 'gear', 'talents', 'trader', 'nightshift', 'training', 'trophies', 'archive'];
let selKatana = '';
let ngConfirm = false;
let codexTab: 'enemies' | 'bosses' | 'katanas' | 'gadgets' | 'lore' = 'enemies';

export function hubScreen(app: App, tab: HubTab): void {
  const s = app.save!;
  const go = (tb: HubTab) => hubScreen(app, tb);
  const onTab = (d: number) => { audio.sfx('click'); go(TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length]); };
  const scope = { onBack: () => app.map(), onTab };
  const redraw = () => app.refresh(build, scope);
  const build = () => h('div.hub-screen',
    topBar(app, t('ui.hub'), () => app.map()),
    h('nav.tabs', ...TABS.map((tb) => h('button.tab' + (tb === tab ? '.on' : ''), { 'data-key': 'tab-' + tb, onclick: () => go(tb) }, t('hub.' + tb),
      tb === 'talents' && s.talentPoints ? h('em', String(s.talentPoints)) : null))),
    h('div.hub-body.scroll', ...PANES[tab](app, redraw)),
  );
  app.show(build(), scope, 'hub');
  if (!s.flags.seen_hub_first) { s.flags.seen_hub_first = 1; app.persist(); radio(app, 'hub.first', () => undefined); }
}

const PANES: Record<HubTab, (app: App, redraw: () => void) => (HTMLElement | null)[]> = {
  // ------------------------------------------------------------ Werkstatt: Katanas
  workshop(app, redraw) {
    const s = app.save!;
    if (!selKatana || !s.katanas.some((k) => k.id === selKatana)) selKatana = s.equipped[0];
    const list = h('div.klist', ...KATANAS.map((k) => {
      const own = s.katanas.find((x) => x.id === k.id);
      return h('button.kitem' + (k.id === selKatana ? '.sel' : '') + (own ? '' : '.unknown'), { 'data-key': 'k-' + k.id, disabled: !own, onclick: () => { selKatana = k.id; redraw(); } },
        h('span.sym', { style: `color:${hex(RARITY_COLORS.normal[k.rarity])}` }, RARITY_SHAPES[k.rarity]),
        h('span', own ? t('k.' + k.id + '.name') : t('codex.unknown')),
        own ? h('small', 'I'.repeat(own.evo + 1)) : null,
        s.equipped.includes(k.id) ? h('i.eq', '●') : null,
      );
    }));
    const k = KATANAS.find((x) => x.id === selKatana)!;
    const own = s.katanas.find((x) => x.id === k.id)!;
    const cost = evoCost(k.id, own.evo);
    const col = hex(RARITY_COLORS.normal[k.rarity]);
    const detail = h('div.kdetail',
      h('div.kview', spinner('katana' + k.rarity, 32, 220, 8), h('div.evo-pips', ...[0, 1, 2].map((i) => h('i' + (i <= own.evo ? '.on' : ''))))),
      h('div.kinfo',
        h('h2', { style: `color:${col}` }, RARITY_SHAPES[k.rarity], ' ', t('k.' + k.id + '.name')),
        h('p.dim', t('rar.' + k.rarity), ' · ', t('evo.' + own.evo)),
        h('p', t('k.' + k.id + '.desc')),
        h('div.kstats',
          h('span', t('ui.kDmg'), h('b', String(Math.round(k.dmg * EVO_DMG[own.evo])))),
          h('span', t('ui.kSpeed'), h('b', (1 / k.speed).toFixed(2) + '×')),
          h('span', t('ui.kReach'), h('b', k.reach.toFixed(2) + '×')),
          h('span', t('ui.kCrit'), h('b', Math.round(k.crit * 100) + '%')),
        ),
        h('p', h('b.cy', t('ui.passive'), ': '), t('pas.' + k.passive.kind, { v: passiveVal(k.passive.kind, k.passive.v[own.evo]) })),
        h('p', h('b', t('ui.skills'), ': '), t('s.' + k.skills[0].id + '.name'), ' · ', t('s.' + k.skills[1].id + '.name')),
        h('p', h('b.gold', t('ui.ult'), ': '), t('u.' + k.ult.id + '.name')),
        cost ? h('div.evo-box',
          h('p', t('ui.evoNext', { n: t('evo.' + (own.evo + 1)) })),
          h('div.prog', h('span', t('ui.use')), h('span.bar', h('i', { style: `width:${Math.min(100, (own.use / cost.use) * 100)}%` })), h('b', `${fmtNum(own.use)} / ${fmtNum(cost.use)}`)),
          h('button.btn.buy', { disabled: !canEvolve(s, own), onclick: () => { if (evolve(s, k.id)) { audio.sfx('evolve'); toast(t('ui.evolved', { n: t('k.' + k.id + '.name') }), 'gold'); app.persist(); redraw(); } } },
            t('ui.evolve'), ' ', glyph('frags', 18), String(cost.frags)),
          h('p.dim.small', t('ui.useHint')),
        ) : h('p.gold', '★ ', t('ui.maxEvo')),
      ),
    );
    return [
      h('div.workshop', list, detail),
      h('h3', t('ui.loadout')),
      h('div.lo-row', ...[0, 1].map((i) => katanaSlot(app, i, redraw))),
    ];
  },
  // ------------------------------------------------------------ Ausrüstung: Gadgets und Upgrades
  gear(app, redraw) {
    const s = app.save!;
    const gadgets = h('div.ggrid', ...GADGETS.map((g) => {
      const own = s.gadgets.find((x) => x.id === g.id);
      const up = own && own.level < 3 ? GADGET_COST[own.level] : 0;
      return h('div.gcard' + (own ? '' : '.unknown'),
        glyph(own ? g.id : 'lock', 45),
        h('div',
          h('b', own ? t('g.' + g.id + '.name') : t('codex.unknown')),
          own ? h('small', t('ui.lv', { n: own.level }), ' · ', t('ui.cd'), ' ', g.cd[own.level - 1] + ' s', ' · ', t('ui.charges'), ' ', g.charges[own.level - 1]) : h('small.dim', t('ui.findInMissions')),
          own ? h('p.small', t('g.' + g.id + '.desc')) : null,
          own && up ? h('button.btn.small.buy', { 'data-key': 'gu-' + g.id, disabled: s.frags < up, onclick: () => { if (upgradeGadget(s, g.id)) { audio.sfx('levelup'); app.persist(); redraw(); } } }, t('ui.upgrade'), ' ', glyph('frags', 18), String(up)) : own ? h('small.gold', '★ ' + t('ui.maxLevel')) : null,
        ),
      );
    }));
    const ups = h('div.uplist', ...UPGRADES.map((u) => {
      const r = s.upgrades[u.id] ?? 0;
      return h('div.uprow',
        h('div', h('b', t('up.' + u.id + '.name')), h('small', t('stat.' + u.stat, { v: fmtStat(u.stat, u.v) }), ' / ', t('ui.rankShort'))),
        h('span.pips', ...Array.from({ length: u.max }, (_, i) => h('i' + (i < r ? '.on' : '')))),
        r < u.max ? h('button.btn.small.buy', { 'data-key': 'up-' + u.id, disabled: s.credits < u.cost[r], onclick: () => { if (buyUpgrade(s, u.id)) { audio.sfx('levelup'); app.persist(); redraw(); } } }, glyph('credits', 18), fmtNum(u.cost[r])) : h('small.gold', '★'),
      );
    }));
    return [h('h3', t('ui.loadout')), h('div.lo-row', ...[0, 1].map((i) => gadgetSlot(app, i, redraw))), h('h3', t('codex.gadgets')), gadgets, h('h3', t('ui.upgrades')), ups, statSheet(s)];
  },
  // ------------------------------------------------------------ Talente
  talents(app, redraw) {
    const s = app.save!;
    const branches = (['blade', 'volt', 'tech'] as const).map((b) => {
      const spent = TALENTS.filter((x) => x.branch === b).reduce((n, x) => n + (s.talents[x.id] ?? 0), 0);
      const tiers = [1, 2, 3, 4].map((tier) => h('div.tier' + (spent >= TIER_NEED[tier] ? '' : '.closed'),
        h('small.tneed', spent >= TIER_NEED[tier] ? '' : t('ui.tierNeed', { n: TIER_NEED[tier] })),
        ...TALENTS.filter((x) => x.branch === b && x.tier === tier).map((tl) => {
          const r = s.talents[tl.id] ?? 0;
          const open = talentOpen(s, tl.id);
          return h('button.talent' + (r ? '.has' : '') + (r >= tl.max ? '.max' : ''), { 'data-key': 'tl-' + tl.id, disabled: !open && r < tl.max && !r, title: tl.req ? t('ui.requires', { n: t('t.' + tl.req + '.name') }) : '',
            onclick: () => { if (learnTalent(s, tl.id)) { audio.sfx('confirm'); app.persist(); redraw(); } else audio.sfx('error'); } },
            h('b', t('t.' + tl.id + '.name')),
            h('small', t('stat.' + tl.stat, { v: fmtStat(tl.stat, tl.v) })),
            h('span.pips', ...Array.from({ length: tl.max }, (_, i) => h('i' + (i < r ? '.on' : '')))),
          );
        })));
      return h('div.branch.' + b, h('div.bhead', glyph(b, 36), h('div', h('b', t('branch.' + b)), h('small', t('branch.' + b + '.desc')))), ...tiers);
    });
    return [
      h('div.tl-head', h('span', t('ui.talentPoints', { n: s.talentPoints })),
        h('button.btn.small', { disabled: s.credits < respecCost(s) || !Object.keys(s.talents).length, onclick: () => { if (respec(s)) { app.persist(); redraw(); } } }, t('ui.respec'), ' ', glyph('credits', 18), fmtNum(respecCost(s)))),
      h('div.tree', ...branches),
    ];
  },
  // ------------------------------------------------------------ Händler: Implantate
  trader(app, redraw) {
    const s = app.save!;
    const open = traderOpen(s);
    const stock = traderStock(s);
    const card = (id: string, buy: boolean) => {
      const d = IMPLANTS.find((x) => x.id === id)!;
      const own = s.implants.find((x) => x.id === id);
      const slot = own ? s.implantSlots.indexOf(own.uid) : -1;
      return h('div.imp.r' + d.rarity,
        h('b', { style: `color:${hex(RARITY_COLORS.normal[d.rarity])}` }, RARITY_SHAPES[d.rarity], ' ', t('imp.' + id + '.name')),
        h('small', t('rar.' + d.rarity)),
        h('ul', ...Object.entries(d.stats).map(([k, v]) => h('li', t('stat.' + k, { v: fmtStat(k, v) })))),
        buy ? (own ? h('small.good', '✔ ' + t('ui.owned')) : h('button.btn.small.buy', { 'data-key': 'buy-' + id, disabled: s.credits < d.price, onclick: () => { if (buyImplant(s, id)) { app.persist(); redraw(); } } }, glyph('credits', 18), fmtNum(d.price)))
          : h('div.row', ...s.implantSlots.map((_, i) => h('button.btn.small' + (slot === i ? '.on' : ''), { 'data-key': `eq-${id}-${i}`, onclick: () => { equipImplant(s, slot === i ? null : own!.uid, i); if (slot === i) s.implantSlots[i] = null; app.persist(); redraw(); } }, t('ui.slotN', { n: i + 1 })))),
      );
    };
    return [
      h('p', open ? t('ui.traderHi') : h('span.warn', t('ui.traderClosed'))),
      h('h3', t('ui.stock')),
      open ? h('div.imps', ...stock.map((id) => card(id, true))) : null,
      h('h3', t('ui.implants'), ' ', h('small.dim', t('ui.slotsFree', { n: s.implantSlots.filter((x) => x === null).length, m: s.implantSlots.length }))),
      s.implants.length ? h('div.imps', ...s.implants.map((i) => card(i.id, false))) : h('p.dim', t('ui.noImplants')),
    ];
  },
  // ------------------------------------------------------------ Nachtschicht: Schlüssel
  nightshift(app, redraw) {
    const s = app.save!;
    const gate = MISSIONS.find((m) => m.keys > 0 && !s.missions[m.id] && m.act <= s.act + 1);
    return [
      h('div.ns',
        h('p', t('ui.nsHi')),
        h('div.ns-trade', glyph('frags', 45), h('b', '→'), glyph('keys', 45)),
        h('button.btn.buy', { 'data-autofocus': true, disabled: s.frags < KEY_PRICE, onclick: () => { if (buyKey(s)) { audio.sfx('key'); app.persist(); redraw(); } } }, t('ui.buyKey'), ' ', glyph('frags', 18), String(KEY_PRICE)),
        gate ? h('p.dim', t('ui.gateInfo', { n: gate.keys, a: gate.act })) : null,
      ),
    ];
  },
  // ------------------------------------------------------------ Training und Endlos-Netz
  training(app) {
    const s = app.save!;
    const train: MissionDef = { id: 'training', act: 1, district: '', type: 'training', size: 1, mix: [], after: [], keys: 0, par: 0, reward: { credits: 0, frags: 0 }, cleanse: 0, pre: '', post: '', challenges: [], seed: 77 };
    const endless = endlessMission(s.act, 4242 + s.stats.missions);
    const best = s.scores.endless?.[0];
    return [
      h('div.modes',
        h('button.mode', { 'data-autofocus': true, onclick: () => app.play(train) }, glyph('training', 45), h('b', t('m.training.name')), h('p', t('ui.trainingDesc'))),
        h('button.mode', { onclick: () => app.briefing(endless) }, glyph('endless', 45), h('b', t('m.endless.name')), h('p', t('ui.endlessDesc')), best ? h('small', t('ui.bestWave', { n: s.stats.endlessBest })) : null),
      ),
    ];
  },
  // ------------------------------------------------------------ Trophäen
  trophies(app, redraw) {
    const s = app.save!;
    const got = new Set(s.achievements);
    const ach = h('div.achs', ...ACHIEVEMENTS.map((a) => {
      const has = got.has(a.id);
      const hidden = a.secret && !has;
      const v = Math.min(a.goal, achievementValue(s, a.kind));
      return h('div.ach' + (has ? '.got' : ''),
        glyph(has ? 'star' : 'lock', 27),
        h('div', h('b', hidden ? t('a.secret') : t('a.' + a.id + '.name')),
          h('small', hidden ? '???' : a.secret || a.kind.includes(':') || a.kind === 'nightmareWin' || a.kind === 'ng' ? t('a.' + a.id + '.desc') : t('ak.' + a.kind, { n: a.kind === 'playTime' ? a.goal / 3600 : a.goal })),
          !has && !hidden && a.goal > 1 ? h('span.bar', h('i', { style: `width:${(v / a.goal) * 100}%` })) : null),
        h('small.gold', '+' + a.reward));
    }));
    const boards = h('div.boards', ...[...MISSIONS.filter((m) => s.scores[m.id]?.length).map((m) => m.id), ...(s.scores.endless ? ['endless'] : []), ...(s.scores.ops ? ['ops'] : [])].map((id) =>
      h('div.board', h('b', id === 'endless' ? t('m.endless.name') : id === 'ops' ? t('ui.op') : t('m.' + id + '.name')),
        h('ol', ...s.scores[id].slice(0, 5).map((e) => h('li', h('span.rank.r' + e.rank, e.rank), ' ', fmtNum(e.score), h('small', ' ', fmtTime(e.time), ' · ', e.date)))))));
    return [
      s.flags.finished ? h('div.ngp', h('p.gold', t('ui.finished', { e: s.ending ? t('a.end_' + s.ending + '.name') : '—' })),
        h('button.btn.buy', { 'data-key': 'ngp', onclick: () => { if (!ngConfirm) { ngConfirm = true; redraw(); return; } ngConfirm = false; startNgPlus(s); app.persist(); toast(t('ui.ngStarted', { n: s.ng }), 'gold'); radio(app, 'ngplus', () => app.map()); } }, ngConfirm ? t('ui.confirmNg') : t('ui.startNg', { n: s.ng + 1 }))) : null,
      h('h3', t('ui.achievements'), ' ', h('small.dim', `${got.size} / ${ACHIEVEMENTS.length}`)), ach,
      h('h3', t('ui.leaderboards')), boards.childElementCount ? boards : h('p.dim', t('ui.noScores')),
      h('h3', t('ui.lifeStats')),
      h('div.stats', ...(['kills', 'finishers', 'takedowns', 'perfects', 'maxCombo', 'copiesStopped', 'missions', 'bosses', 'districts', 'deaths'] as const).map((k) => h('div.st', h('small', t('ls.' + k)), h('b', fmtNum(s.stats[k])))),
        h('div.st', h('small', t('ui.playTime')), h('b', fmtTime(s.stats.playTime)))),
    ];
  },
  // ------------------------------------------------------------ Archiv (Kodex)
  archive(app, redraw) {
    const s = app.save!;
    const tabs = h('div.subtabs', ...(['enemies', 'bosses', 'katanas', 'gadgets', 'lore'] as const).map((c) => h('button.tab' + (c === codexTab ? '.on' : ''), { 'data-key': 'cx-' + c, onclick: () => { codexTab = c; redraw(); } }, t('codex.' + c))));
    let items: HTMLElement[] = [];
    if (codexTab === 'enemies') items = ENEMIES.filter((e, i, a) => a.findIndex((x) => x.id === e.id) === i && e.id !== 'dummy').map((e) => {
      const seen = s.codex.enemies.includes(e.id);
      return h('div.cx' + (seen ? '' : '.unknown'), h('div.cx-img', seen ? artOf(e.art, 72) : glyph('lock', 36)), h('div', h('b', seen ? t('e.' + e.id + '.name') : t('codex.unknown')), seen ? h('p.small', t('e.' + e.id + '.desc')) : null));
    });
    if (codexTab === 'bosses') items = BOSSES.map((b) => {
      const seen = s.codex.bosses.includes(b.id);
      return h('div.cx' + (seen ? '' : '.unknown'), h('div.cx-img', seen ? artOf(b.art, 72) : glyph('boss', 36)), h('div', h('b', seen ? t('b.' + b.id + '.name') : t('codex.unknown')), seen ? h('p.small', t('b.' + b.id + '.desc')) : null));
    });
    if (codexTab === 'katanas') items = KATANAS.map((k) => {
      const seen = s.codex.katanas.includes(k.id);
      return h('div.cx' + (seen ? '' : '.unknown'), h('div.cx-img', seen ? spinner('katana' + k.rarity, 32, 72, 10) : glyph('lock', 36)), h('div', h('b', seen ? t('k.' + k.id + '.name') : t('codex.unknown')), seen ? h('p.small', t('k.' + k.id + '.desc')) : null));
    });
    if (codexTab === 'gadgets') items = GADGETS.map((g) => {
      const seen = s.codex.gadgets.includes(g.id);
      return h('div.cx' + (seen ? '' : '.unknown'), h('div.cx-img', glyph(seen ? g.id : 'lock', 45)), h('div', h('b', seen ? t('g.' + g.id + '.name') : t('codex.unknown')), seen ? h('p.small', t('g.' + g.id + '.desc')) : null));
    });
    if (codexTab === 'lore') items = LORE.map((l) => {
      const seen = s.codex.lore.includes(l.id);
      return h('div.cx.lore' + (seen ? '' : '.unknown'), h('div', h('b', seen ? t('lore.' + l.id + '.title') : t('codex.unknown')), seen ? h('p.small', t('lore.' + l.id + '.text')) : null));
    });
    return [tabs, h('div.cxgrid', ...items)];
  },
};

function artOf(art: string, box: number): HTMLElement {
  const meta = getMeta();
  if (meta.anims[art]) {
    const frame = `${art}/idle/0/1`;
    if (hasFrame(frame)) { const el = sprite(frame, 1); fit(el, frame, box); return el; }
  }
  if (meta.stackAngles[art]) return spinner(art, meta.stackAngles[art], box, 8);
  return glyph('lock', 36);
}
function fit(el: HTMLElement, _frame: string, box: number): void {
  const w = parseFloat(el.style.width), hh = parseFloat(el.style.height);
  const sc = Math.min(3, box / Math.max(w, hh));
  el.style.transform = `scale(${sc})`;
}
function passiveVal(kind: string, v: number): string {
  if (kind === 'airDmg' || kind === 'chrono' || kind === 'reset') return Math.round(v * 100) + '%';
  return String(v);
}
function statSheet(s: SaveData): HTMLElement {
  const st = playerStats(s) as unknown as Record<string, number>;
  const keys = ['maxHp', 'dmg', 'crit', 'critMul', 'armor', 'speed', 'dashDist', 'dashCd', 'dashMax', 'shield', 'ultRate', 'cdr', 'gadgetCdr', 'stealth', 'hackSpeed', 'regen'];
  return h('div', h('h3', t('ui.yourStats')), h('div.stats.compact', ...keys.filter((k) => k in st).map((k) => h('div.st', h('small', t('stat.' + k, { v: '' }).replace(/[\s:]+$/, '')), h('b', ['dmg', 'crit', 'critMul', 'armor', 'ultRate', 'cdr', 'gadgetCdr', 'stealth', 'hackSpeed'].includes(k) ? Math.round(st[k] * 100) + '%' : String(Math.round(st[k] * 100) / 100))))));
}
