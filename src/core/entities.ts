/** Laufzeit-Objekte der Welt. Alle Gegner, Geschosse und Flächen liegen in festen Pools (keine Speicheranforderung im Spiel). */
import type { EnemyDef, KatanaDef, GadgetDef, AffixId, StatusId, BossDef, AttackStep } from './types';

export type PState =
  | 'move' | 'attack' | 'heavyCharge' | 'heavy' | 'launcher' | 'air' | 'airAttack' | 'slam' | 'dash' | 'skill' | 'hurt'
  | 'takedown' | 'hack' | 'dead' | 'finisher' | 'swap' | 'grapple' | 'victory' | 'tactic';

export interface PlayerStats {
  maxHp: number; dmg: number; crit: number; critMul: number; speed: number;
  dashMax: number; dashCd: number; dashDist: number; ultRate: number; cdr: number; gadgetCdr: number;
  armor: number; lifesteal: number; perfectWindow: number; overclockDur: number;
  afterimage: number; // 0 nichts, 1 explodiert, 2 betäubt, 3 kämpft
  hackSpeed: number; stealth: number; tacticSlots: number; finisherAt: number; comboKeep: number;
  statusPower: number; elementDmg: number; airDmg: number; heavyDmg: number; launcherDmg: number;
  credits: number; xpMul: number; shield: number; regen: number;
}
export const BASE_STATS: PlayerStats = {
  maxHp: 100, dmg: 1, crit: 0.05, critMul: 1.8, speed: 112, dashMax: 2, dashCd: 1.05, dashDist: 78, ultRate: 1, cdr: 0, gadgetCdr: 0,
  armor: 0, lifesteal: 0, perfectWindow: 0.16, overclockDur: 2.2, afterimage: 0, hackSpeed: 1, stealth: 0, tacticSlots: 3,
  finisherAt: 0.22, comboKeep: 2.6, statusPower: 1, elementDmg: 1, airDmg: 1, heavyDmg: 1, launcherDmg: 1, credits: 1, xpMul: 1, shield: 0, regen: 0,
};

export interface KatanaRun { def: KatanaDef; evo: number; cd: [number, number]; use: number; }
export interface GadgetRun { def: GadgetDef; level: number; charges: number; cd: number; }

export class Player {
  x = 0; y = 0; z = 0; vz = 0; vx = 0; vy = 0;
  r = 5;
  face = 0;
  /** Zielrichtung (Maus/Stick) */
  aim = 0;
  hp = 100; maxHp = 100;
  shieldHp = 0;
  state: PState = 'move';
  st = 0;
  /** Aktueller Hieb (Daten) und Index in der Kette */
  step: AttackStep | null = null;
  chainIdx = -1;
  chainGrace = 0;
  hitIdx = 0;
  swing = 0;
  airHits = 0;
  /** Unverwundbar bis (Weltzeit) */
  iframes = 0;
  dashCharges = 2;
  dashRecharge = 0;
  dashT = 0;
  dashDx = 0; dashDy = 0;
  dashSx = 0; dashSy = 0;
  threat = 0;
  threatId = -1;
  overclock = 0;
  counter = 0;
  counterId = -1;
  katanas: KatanaRun[] = [];
  active = 0;
  ult = 0;
  gadgets: GadgetRun[] = [];
  combo = 0;
  comboT = 0;
  style = 0;
  rank = 0;
  lastMoves: string[] = [];
  heavyHold = 0;
  /** Laufende Fähigkeit (Darstellung) */
  skillAnim = '';
  /** Ziel der Fähigkeit/des Finishers */
  targetId = -1;
  hurtT = 0;
  invisible = 0;
  phase = 0;
  hackT = 0;
  hackId = -1;
  /** Taktik-Plan */
  plan: { kind: 'dash' | 'strike' | 'gadget' | 'hack'; x: number; y: number; id: number; g: number }[] = [];
  planIdx = -1;
  stats: PlayerStats = { ...BASE_STATS };
  /** Statistik für Wertung und Erfolge */
  dmgTaken = 0; hitsTaken = 0; perfects = 0; finishers = 0; maxCombo = 0; swaps = 0; kills = 0; takedowns = 0; gadgetUses = 0; launches = 0; airHitsTotal = 0;
  styleTotal = 0;
  dashes = 0; hacks = 0; ults = 0;
  get kat(): KatanaRun { return this.katanas[this.active]; }
}

export class Enemy {
  alive = false;
  idx = 0;
  def!: EnemyDef;
  x = 0; y = 0; z = 0; vz = 0; vx = 0; vy = 0;
  r = 6;
  face = 0;
  hp = 1; maxHp = 1;
  armor = 0;
  speed = 1;
  affixes: AffixId[] = [];
  elite = false;
  state = 'idle';
  st = 0;
  atk = 0;
  atkCd = 0;
  tx = 0; ty = 0;
  /** Taumeln (kann nicht handeln) */
  stagger = 0;
  /** Status-Effekte: verbleibende Zeit */
  stun = 0; shock = 0; slow = 0; hacked = 0; marked = 0; reset = 0;
  overload = 0;
  shockTick = 0;
  /** Jonglieren in der Luft */
  juggle = 0;
  smashed = false;
  copyT = 0;
  copyProg = 0;
  /** Schleichen: 0 ahnungslos, 1 misstrauisch, 2 alarmiert */
  alert = 0;
  detect = 0;
  patrol: number[] = [];
  patrolI = 0;
  homeX = 0; homeY = 0; homeFace = 0;
  lastSwing = -1;
  flash = 0;
  spawnT = 0;
  /** Weltzeit des letzten Treffers (Finisher-Anzeige) */
  hitT = -9;
  /** Freie Zahlen für die KI */
  a = 0; b = 0; c = 0;
  phaseOut = 0;
  /** Boss-Daten */
  boss: BossDef | null = null;
  bossPhase = 0;
  bossAtk = 0;
  dmgDealtBy = 0;
  /** Kopiert von (für Statistik) */
  copyOf = -1;
  /** Ziel: -1 Spieler, sonst Index eines Gegners (gehackt) oder -2 Trugbild */
  target = -1;
  hackedTurretOwner = 0;
  frozenDmg = 0;
  reset_(): void {
    this.z = this.vz = this.vx = this.vy = 0; this.stun = this.shock = this.slow = this.hacked = this.marked = this.reset = 0; this.overload = 0;
    this.stagger = 0; this.juggle = 0; this.smashed = false; this.copyProg = 0; this.alert = 0; this.detect = 0; this.flash = 0; this.spawnT = 0;
    this.a = this.b = this.c = 0; this.phaseOut = 0; this.boss = null; this.bossPhase = 0; this.bossAtk = 0; this.affixes = []; this.elite = false;
    this.state = 'idle'; this.st = 0; this.atk = 0; this.atkCd = 0; this.lastSwing = -1; this.hitT = -9; this.copyOf = -1; this.target = -1; this.patrol = []; this.patrolI = 0;
    this.dmgDealtBy = 0; this.frozenDmg = 0; this.shockTick = 0; this.hackedTurretOwner = 0;
  }
  get statusList(): StatusId[] {
    const l: StatusId[] = [];
    if (this.stun > 0) l.push('stun'); if (this.shock > 0) l.push('shock'); if (this.overload > 0) l.push('overload');
    if (this.hacked > 0) l.push('hacked'); if (this.slow > 0) l.push('slow'); if (this.marked > 0) l.push('marked'); if (this.reset > 0) l.push('reset');
    return l;
  }
}

export type ProjKind = 'bolt' | 'laser' | 'wave' | 'spike' | 'bomb' | 'ring' | 'grenade' | 'plasma' | 'orb';
export class Proj {
  alive = false;
  kind: ProjKind = 'bolt';
  x = 0; y = 0; vx = 0; vy = 0; z = 6;
  r = 3;
  dmg = 0;
  life = 0;
  t = 0;
  /** 0 Gegner-Geschoss, 1 Spieler */
  team = 0;
  pierce = 0;
  color = 0;
  /** Bereits getroffen (für durchschlagende Geschosse) */
  hitMask = 0;
  data = 0;
  owner = -1;
  tx = 0; ty = 0;
}

export type AreaKind =
  | 'tornado' | 'magnet' | 'skyStrike' | 'bolt' | 'field' | 'plasmaRing' | 'storm' | 'mine' | 'decoy' | 'smoke' | 'jammer'
  | 'shieldBubble' | 'singularity' | 'telegraph' | 'blast' | 'emp' | 'trail' | 'timeCut' | 'ring' | 'scan' | 'quake' | 'copyWall';
export class Area {
  alive = false;
  kind: AreaKind = 'blast';
  x = 0; y = 0; r = 10;
  vx = 0; vy = 0;
  t = 0;
  life = 1;
  dmg = 0;
  team = 1;
  tick = 0;
  pull = 0;
  /** Freie Zahlen / Merker */
  a = 0; b = 0;
  flags = 0;
  color = 0;
  owner = -1;
  /** Form der Warnanzeige: 0 Kreis, 1 Linie (a = Winkel, b = Länge), 2 Kegel */
  shape = 0;
}

/** Elektrisches Trugbild (vom Dash): lenkt ab, explodiert, betäubt oder kämpft */
export class Ghost {
  alive = false;
  x = 0; y = 0; face = 0;
  life = 0;
  max = 0;
  mode = 0;
  anim = 'dash';
  t = 0;
  hitCd = 0;
  /** Von Fähigkeit (Spiegel-Armee) statt vom Dash */
  clone = false;
  dmg = 0;
}

export type PickupKind = 'credits' | 'frag' | 'hp' | 'key' | 'data';
export class Pickup {
  alive = false;
  kind: PickupKind = 'credits';
  x = 0; y = 0; z = 0; vz = 0; vx = 0; vy = 0;
  v = 1;
  t = 0;
  /** vom Magnet erfasst: fliegt Byte bis zum Einsammeln nach */
  pull = false;
}
