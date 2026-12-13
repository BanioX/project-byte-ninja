/**
 * Kampf-HUD als DOM-Schicht über dem Spiel: Leben, Dash-Ladungen, Katanas mit Fähigkeiten und Abklingzeiten,
 * Ultimative, Gadgets, Kombo-Zähler mit Stil-Rang, Ziel- und Wellenanzeige, Taktik-Energie, Boss-Leiste.
 * Schreibt ins DOM nur, wenn sich ein Wert ändert.
 */
import type { World } from '../../core/world';
import { RANKS } from '../../core/damage';
import { BLADE_COLORS, RARITY_COLORS, RARITY_SHAPES, hex } from '../../art/palette';
import { KATANAS } from '../../data/katanas';
import { DEFAULT_KEYS, keyLabel } from '../../input/keys';
import { t } from '../../i18n';
import type { Device } from '../../input/input';
import { glyph } from '../glyphs';

const el = (cls: string, parent: HTMLElement, tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };

export class Hud {
  readonly root: HTMLElement;
  private hpFill: HTMLElement; private hpLag: HTMLElement; private hpText: HTMLElement; private shield: HTMLElement;
  private dashes: HTMLElement; private ocBar: HTMLElement;
  private lootCr: HTMLElement; private lootFr: HTMLElement;
  private comboBox: HTMLElement; private comboN: HTMLElement; private rankL: HTMLElement; private rankBar: HTMLElement;
  private katBox: HTMLElement; private katName: HTMLElement; private skills: { box: HTMLElement; cd: HTMLElement; key: HTMLElement; name: HTMLElement }[] = [];
  private ult: HTMLElement; private ultFill: HTMLElement; private alt: HTMLElement;
  private gadgets: { box: HTMLElement; cd: HTMLElement; n: HTMLElement; key: HTMLElement }[] = [];
  private obj: HTMLElement; private tactic: HTMLElement; private tacticFill: HTMLElement; private boss: HTMLElement; private bossFill: HTMLElement; private bossName: HTMLElement;
  private banner: HTMLElement;
  private cache: Record<string, string | number | boolean> = {};
  private lagHp = 1;
  private bannerT = 0;
  colorblind = false;
  private hint: HTMLElement; private hintT = 0;
  /** Tastenbelegung für die Hinweise */
  keys: Record<string, string[]> = DEFAULT_KEYS;
  device: Device = 'kb';
  constructor(parent: HTMLElement) {
    const r = this.root = el('hud', parent);
    // Leben
    const life = el('h-life', r);
    const bar = el('h-hp', life);
    this.hpLag = el('lag', bar); this.hpFill = el('fill', bar); this.shield = el('shield', bar); this.hpText = el('txt', bar);
    this.dashes = el('h-dash', life);
    this.ocBar = el('h-oc', life);
    // Eingesammelte Beute
    const loot = el('h-loot', life);
    const cr = el('lt', loot); cr.title = t('ui.credits'); cr.append(glyph('credits', 14)); this.lootCr = el('n', cr, 'b');
    const fr = el('lt fr', loot); fr.append(glyph('frags', 14)); this.lootFr = el('n', fr, 'b');
    // Kombo
    this.comboBox = el('h-combo', r);
    this.comboN = el('n', this.comboBox); el('l', this.comboBox).textContent = t('hud.hits');
    this.rankL = el('rank', this.comboBox);
    const rb = el('rbar', this.comboBox); this.rankBar = el('f', rb);
    // Katanas & Fähigkeiten
    this.katBox = el('h-kat', r);
    this.katName = el('name', this.katBox);
    const sk = el('skills', this.katBox);
    for (let i = 0; i < 2; i++) {
      const box = el('sk', sk); const cd = el('cd', box); const name = el('nm', box); const key = el('key', box);
      this.skills.push({ box, cd, key, name });
    }
    this.ult = el('sk ult', sk); this.ultFill = el('cd', this.ult); el('nm', this.ult).textContent = '★'; el('key', this.ult).textContent = 'R';
    this.alt = el('alt', this.katBox);
    const gd = el('gadgets', this.katBox);
    for (let i = 0; i < 2; i++) { const box = el('gd', gd); const cd = el('cd', box); const n = el('n', box); const key = el('key', box); this.gadgets.push({ box, cd, n, key }); }
    // Ziel, Taktik, Boss
    this.obj = el('h-obj', r);
    this.tactic = el('h-tac', r); this.tacticFill = el('f', this.tactic);
    this.boss = el('h-boss', r); this.bossName = el('nm', this.boss); const bb = el('bb', this.boss); this.bossFill = el('bf', bb);
    this.banner = el('h-banner', r);
    this.hint = el('h-hint', r);
  }
  private set(key: string, v: string | number | boolean, fn: () => void): void { if (this.cache[key] !== v) { this.cache[key] = v; fn(); } }
  showBanner(text: string, sub = '', ms = 1600): void {
    this.banner.innerHTML = `<b>${text}</b>${sub ? `<i>${sub}</i>` : ''}`;
    this.banner.classList.remove('on'); void this.banner.offsetWidth; this.banner.classList.add('on');
    this.bannerT = performance.now() + ms;
  }
  /** Steuerungshinweis unten in der Mitte (erste Einsätze) */
  showHint(text: string, ms = 6000): void {
    this.hint.textContent = text;
    this.hint.classList.add('on');
    this.hintT = performance.now() + ms;
  }
  setObjective(text: string): void { this.set('obj', text, () => { this.obj.textContent = text; this.obj.style.display = text ? '' : 'none'; }); }

  update(w: World, dt: number): void {
    const p = w.player;
    // Echtzeit statt Spielzeit: das Banner verschwindet auch bei Zeitlupe oder niedriger Bildrate pünktlich
    if (this.bannerT > 0 && performance.now() >= this.bannerT) { this.bannerT = 0; this.banner.classList.remove('on'); }
    if (this.hintT > 0 && performance.now() >= this.hintT) { this.hintT = 0; this.hint.classList.remove('on'); }
    // Leben
    const hp = Math.max(0, p.hp / p.maxHp);
    this.lagHp = this.lagHp > hp ? Math.max(hp, this.lagHp - dt * 0.6) : hp;
    this.set('hp', Math.round(hp * 1000), () => { this.hpFill.style.width = hp * 100 + '%'; this.hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`; this.root.classList.toggle('low', hp < 0.25); });
    this.set('lag', Math.round(this.lagHp * 500), () => { this.hpLag.style.width = this.lagHp * 100 + '%'; });
    this.set('sh', Math.round(p.shieldHp), () => { this.shield.style.width = Math.min(100, (p.shieldHp / p.maxHp) * 100) + '%'; });
    // Dash-Ladungen
    const dk = `${p.dashCharges}/${p.stats.dashMax}/${Math.round((p.dashRecharge / p.stats.dashCd) * 10)}`;
    this.set('dash', dk, () => {
      let h = '';
      for (let i = 0; i < p.stats.dashMax; i++) h += `<i class="${i < p.dashCharges ? 'on' : i === p.dashCharges ? 'ch' : ''}" style="--p:${i === p.dashCharges ? p.dashRecharge / p.stats.dashCd : 0}"></i>`;
      this.dashes.innerHTML = h;
    });
    const pop = (e: HTMLElement, v: number): void => { e.textContent = String(v); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
    this.set('lcr', w.creditsGot, () => pop(this.lootCr, w.creditsGot));
    this.set('lfr', w.fragsGot, () => { pop(this.lootFr, w.fragsGot); (this.lootFr.parentElement as HTMLElement).style.display = w.fragsGot ? '' : 'none'; });
    this.set('oc', p.overclock > 0 ? Math.round(p.overclock * 10) : 0, () => { this.ocBar.style.display = p.overclock > 0 ? '' : 'none'; this.ocBar.textContent = 'OVERCLOCK'; });
    // Kombo
    this.set('combo', p.combo, () => { this.comboN.textContent = String(p.combo); this.comboBox.classList.toggle('on', p.combo > 1); this.comboN.classList.remove('pop'); void this.comboN.offsetWidth; this.comboN.classList.add('pop'); });
    this.set('rank', p.rank, () => { this.rankL.textContent = RANKS[p.rank]; this.rankL.className = 'rank r' + p.rank; });
    const next = [40, 100, 180, 280, 400, 560, 800][p.rank] ?? 800, prev = [0, 40, 100, 180, 280, 400, 560][p.rank] ?? 0;
    this.set('rb', Math.round(((p.style - prev) / (next - prev)) * 40), () => { this.rankBar.style.width = Math.max(0, Math.min(1, (p.style - prev) / (next - prev))) * 100 + '%'; });
    // Katana
    const k = p.kat, ki = KATANAS.indexOf(k.def);
    const col = hex(BLADE_COLORS[ki] ?? 0x3fc8ff);
    this.set('kat', `${k.def.id}${k.evo}${this.colorblind}`, () => {
      const rc = (this.colorblind ? RARITY_COLORS.cb : RARITY_COLORS.normal)[k.def.rarity];
      this.katName.innerHTML = `<span class="sym" style="color:${hex(rc)}">${RARITY_SHAPES[k.def.rarity]}</span> ${t('k.' + k.def.id + '.name')} <span class="evo">${'I'.repeat(k.evo + 1)}</span>`;
      this.katBox.style.setProperty('--kc', col);
      for (let i = 0; i < 2; i++) this.skills[i].name.textContent = t('s.' + k.def.skills[i].id + '.short');
    });
    for (let i = 0; i < 2; i++) {
      const cd = k.cd[i], max = k.def.skills[i].cd * (1 - p.stats.cdr);
      this.set('cd' + i, Math.ceil(cd * 10), () => { this.skills[i].cd.style.height = (cd > 0 ? (cd / max) * 100 : 0) + '%'; this.skills[i].box.classList.toggle('ready', cd <= 0); });
    }
    this.set('ult', Math.floor(p.ult), () => { this.ultFill.style.height = (100 - p.ult) + '%'; this.ult.classList.toggle('ready', p.ult >= 100); });
    const other = p.katanas[(p.active + 1) % p.katanas.length];
    this.set('alt', p.katanas.length > 1 ? other.def.id : '', () => {
      this.alt.style.display = p.katanas.length > 1 ? '' : 'none';
      if (p.katanas.length > 1) { const oi = KATANAS.indexOf(other.def); this.alt.innerHTML = `<span class="key">${this.keyName('swap')}</span> <span style="color:${hex(BLADE_COLORS[oi])}">${t('k.' + other.def.id + '.name')}</span>`; }
    });
    for (let i = 0; i < 2; i++) {
      const g = p.gadgets[i], box = this.gadgets[i];
      const key = g ? `${g.def.id}${g.charges}${Math.ceil(g.cd * 4)}` : 'none';
      this.set('g' + i, key, () => {
        box.box.style.display = g ? '' : 'none';
        if (!g) return;
        const max = g.def.charges[g.level - 1];
        box.n.textContent = `${t('g.' + g.def.id + '.short')} ${g.charges}/${max}`;
        box.cd.style.width = g.charges < max ? (1 - g.cd / g.def.cd[g.level - 1]) * 100 + '%' : '100%';
        box.box.classList.toggle('empty', g.charges <= 0);
      });
    }
    // Tastenbeschriftung nach Gerät
    this.set('dev', this.device, () => {
      this.skills[0].key.textContent = this.keyName('skill1'); this.skills[1].key.textContent = this.keyName('skill2');
      this.ult.querySelector('.key')!.textContent = this.keyName('ult');
      this.gadgets[0].key.textContent = this.keyName('gadget1'); this.gadgets[1].key.textContent = this.keyName('gadget2');
      this.root.dataset.dev = this.device;
    });
    // Taktik
    this.set('tac', w.tactic ? 'on' + Math.round(w.tacticEnergy * 50) + p.plan.length : Math.round(w.tacticEnergy * 20), () => {
      this.tactic.classList.toggle('on', w.tactic);
      this.tacticFill.style.width = w.tacticEnergy * 100 + '%';
      this.tactic.dataset.plan = w.tactic ? `${p.plan.length}/${p.stats.tacticSlots}` : '';
    });
    // Boss
    let boss = null;
    for (const e of w.enemies) if (e.alive && e.boss) { boss = e; break; }
    this.set('boss', boss ? Math.round((boss.hp / boss.maxHp) * 400) + (boss.boss?.id ?? '') : -1, () => {
      this.boss.style.display = boss ? 'block' : 'none';
      if (boss) { this.bossFill.style.width = (boss.hp / boss.maxHp) * 100 + '%'; this.bossName.textContent = t('b.' + boss.boss!.id + '.name'); }
    });
  }
  /** Bewegung als Kurztext: WASD, Pfeile oder die belegten Tasten */
  moveName(): string {
    if (this.device === 'pad') return t('hint.stick');
    const k = ['up', 'left', 'down', 'right'].map((a) => this.keys[a]?.[0] ?? '');
    if (k.join() === 'KeyW,KeyA,KeyS,KeyD') return 'WASD';
    return k.map((c) => keyLabel(c)).join('');
  }
  keyName(a: string): string {
    if (this.device === 'pad') return ({ skill1: 'LB', skill2: 'RB', ult: 'L3', gadget1: 'LT', gadget2: 'RT', swap: 'R3', dash: 'A', attack: 'X', launcher: 'Y', slam: 'B', tactic: '▲', interact: '▼' } as Record<string, string>)[a] ?? a;
    if (this.device === 'touch') return '';
    const c = this.keys[a]?.[0] ?? '';
    return c.startsWith('Mouse') || c === 'Space' ? t('key.' + c) : keyLabel(c);
  }
  destroy(): void { this.root.remove(); }
}
