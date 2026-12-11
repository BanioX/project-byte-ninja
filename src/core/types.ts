/** Datentypen für alle Inhalte in src/data. Die Logik liest nur diese Felder. */

export type Rarity = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const RARITY_IDS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'singular'] as const;

export type StatusId = 'stun' | 'shock' | 'overload' | 'hacked' | 'slow' | 'marked' | 'reset';

/** Ein Hieb der Kette (oder Sonderhieb) */
export interface AttackStep {
  anim: string;
  /** Dauer in s */
  dur: number;
  /** Zeitpunkte der Treffer (s ab Beginn) */
  hits: number[];
  range: number;
  /** Öffnungswinkel in Grad (360 = rundum) */
  arc: number;
  /** Schadensfaktor auf den Katana-Grundschaden */
  dmg: number;
  /** Vorwärtsbewegung in px über die ersten 40 % */
  lunge: number;
  knock: number;
  /** Zeit, die getroffene Gegner taumeln */
  stagger: number;
  /** Hitstop in s */
  stop: number;
  shake: number;
  /** Hochschleudern (Anfangsgeschwindigkeit nach oben) */
  launch?: number;
  /** Zu Boden schmettern */
  smash?: boolean;
  /** Ab hier (Anteil der Dauer) darf der nächste Hieb folgen */
  chainAt?: number;
  /** Statuseffekt mit Wahrscheinlichkeit */
  status?: { id: StatusId; chance: number; t: number; v?: number };
}

export type SkillKind =
  | 'shockSlash' | 'bladeWave' | 'overvolt' | 'tornado' | 'magnet' | 'maelstrom' | 'skyStrike' | 'lightningArea' | 'skyfall'
  | 'plasmaRing' | 'chainJump' | 'supernova' | 'stormField' | 'chainLightning' | 'stormThrone' | 'timeCut' | 'mirrorArmy'
  | 'standstill' | 'reboot' | 'singularity' | 'totalReboot';

/** Werte einer Fähigkeit; Evolutionen überschreiben einzelne Felder */
export interface SkillParams {
  dmg: number;
  radius?: number;
  range?: number;
  count?: number;
  dur?: number;
  speed?: number;
  pull?: number;
  stun?: number;
  status?: StatusId;
  statusT?: number;
  /** Sonderverhalten ab Evolution (z. B. 'split', 'seek', 'merge') */
  flags?: string[];
}

export interface SkillDef {
  id: string;
  kind: SkillKind;
  /** Abklingzeit in s */
  cd: number;
  base: SkillParams;
  /** Änderungen für Evolution II und III */
  evo: [Partial<SkillParams>, Partial<SkillParams>];
}

export interface KatanaDef {
  id: string;
  rarity: Rarity;
  /** Grundschaden eines Hiebs */
  dmg: number;
  /** Tempo-Faktor der Hiebe (1 = normal, < 1 schneller) */
  speed: number;
  /** Reichweite-Faktor */
  reach: number;
  crit: number;
  /** Klingenform für die Darstellung */
  blade: 'straight' | 'wide' | 'jag' | 'sickle' | 'crown' | 'split' | 'void';
  chain: AttackStep[];
  heavy: AttackStep;
  launcher: AttackStep;
  slam: AttackStep;
  air: AttackStep;
  swap: AttackStep;
  /** Passive Fähigkeit: Art und Wert je Evolutionsstufe */
  passive: { kind: string; v: [number, number, number] };
  skills: [SkillDef, SkillDef];
  ult: SkillDef;
  /** Kosten der Evolution II und III: Einsatz-Punkte und Datenfragmente */
  evoCost: [{ use: number; frags: number }, { use: number; frags: number }];
  /** Woher: story, vault, boss, district */
  source: string;
}

export type GadgetKind = 'grapple' | 'emp' | 'decoy' | 'hackdrone' | 'mines' | 'phase' | 'jammer' | 'shield' | 'scanner' | 'spike' | 'smoke' | 'injector';
export interface GadgetDef {
  id: GadgetKind;
  /** Werte je Stufe 1..3 */
  cd: [number, number, number];
  charges: [number, number, number];
  power: [number, number, number];
  radius: [number, number, number];
  dur: [number, number, number];
  price: number;
  upCost: [number, number];
  stealth?: boolean;
}

export type EnemyAi =
  | 'swarm' | 'melee' | 'charger' | 'ranged' | 'sniper' | 'bomber' | 'shield' | 'copier' | 'hacker' | 'mech' | 'mirror'
  | 'car' | 'ghost' | 'splitter' | 'turret' | 'camera' | 'patrol' | 'relay' | 'healer' | 'phantom' | 'golem'
  | 'saboteur' | 'duelist' | 'sonic' | 'dropper' | 'dummy' | 'hostage' | 'courier';

export type EnemyAttackKind = 'melee' | 'shot' | 'burst' | 'laser' | 'charge' | 'explode' | 'slam' | 'ring' | 'bomb' | 'dashcut';
export interface EnemyAttack {
  kind: EnemyAttackKind;
  windup: number;
  range: number;
  cd: number;
  dmg: number;
  /** Projektile, Ringgröße, Laserdauer … */
  n?: number;
  speed?: number;
  r?: number;
}

export interface EnemyDef {
  id: string;
  ai: EnemyAi;
  hp: number;
  speed: number;
  r: number;
  mass: number;
  /** Rüstung: Schaden × (1 − armor) */
  armor: number;
  /** Standfestigkeit: Treffer unterhalb lassen ihn nicht taumeln */
  poise: number;
  attacks: EnemyAttack[];
  /** Kopiert sich selbst (Sekunden bis zur Kopie); 0 = nie */
  copy: number;
  /** Fliegt (kann nicht hochgeschleudert werden, schwebt) */
  fly?: boolean;
  /** Frontschild: nur von hinten oder nach EMP verwundbar */
  shield?: boolean;
  /** Sichtkegel (Schleichen) */
  vision?: { range: number; fov: number };
  /** Grafik: Sprite-Stack-Modell oder Figur */
  art: string;
  /** Darstellung als Figur (8 Richtungen) statt Stack */
  humanoid?: boolean;
  xp: number;
  credits: number;
  /** Zerfällt beim Tod in diese Gegner */
  splitInto?: { id: string; n: number };
  /** Erscheint ab Akt */
  act: number;
  /** Rolle im Kodex */
  role: string;
  /** Höhe über dem Boden (Darstellung, Fliegen) */
  hover?: number;
  boss?: boolean;
  /** Kann gehackt werden (Turrets, Kameras) */
  hackable?: boolean;
}

export type AffixId = 'fast' | 'armored' | 'copying' | 'exploding' | 'shielded' | 'vampiric';

export type BossAttackKind =
  | 'sweep' | 'ring' | 'spiral' | 'aimed' | 'charge' | 'slam' | 'summon' | 'beam' | 'mines' | 'teleport' | 'rain'
  | 'mirrorDash' | 'cars' | 'grab' | 'nova' | 'laserGrid' | 'copyBurst' | 'shieldUp';
export interface BossAttack {
  kind: BossAttackKind; windup: number; n?: number; dmg: number; r?: number; speed?: number; summon?: string;
  /** Danach verwundbar (Sekunden ohne Panzerung) */
  expose?: number;
}
export interface BossPhase { below: number; speed: number; attacks: BossAttack[]; pause: number; line?: string; }
export interface BossDef {
  id: string;
  hp: number;
  r: number;
  art: string;
  phases: BossPhase[];
  arena: string;
  /** Beute */
  katana?: string;
  credits: number;
  frags: number;
  music: 'boss' | 'final';
  /** Grundpanzerung (Schaden × (1 − armor)); verwundbar nach bestimmten Angriffen */
  armor: number;
  /** Bevorzugter Abstand zu Byte (0 = steht still) */
  range: number;
  /** Darstellung als Figur (statt Stack) */
  humanoid?: boolean;
}

export type MissionType = 'waves' | 'chase' | 'race' | 'defense' | 'stealth' | 'boss' | 'training' | 'endless';
export type StealthGoal = 'steal' | 'cut' | 'rescue' | 'sabotage';
export interface MissionDef {
  id: string;
  act: 1 | 2 | 3 | 4;
  district: string;
  type: MissionType;
  /** Schleichziel */
  goal?: StealthGoal;
  /** Anzahl Wellen / Ziele / Sekunden je nach Typ */
  size: number;
  boss?: string;
  /** Gegner-Mischung (ids mit Gewicht) */
  mix: [string, number][];
  /** Startet ganz oben in einer Kette: frühere Missionen */
  after: string[];
  /** Kosten in Kern-Schlüsseln (Story-Missionen) */
  keys: number;
  /** Zielzeit in s für die Wertung */
  par: number;
  reward: { credits: number; frags: number; keys?: number; katana?: string; gadget?: string; implant?: string };
  /** Senkt die Infektion im Bezirk um */
  cleanse: number;
  /** Dialoge vor/nach (Schlüssel in src/data/story.ts) */
  pre?: string;
  post?: string;
  /** Herausforderungen */
  challenges: ChallengeDef[];
  /** Entscheidung am Ende (letzter Akt) */
  choice?: string;
  seed: number;
}
export type ChallengeKind = 'noDamage' | 'rankS' | 'time' | 'combo' | 'undetected' | 'noAlarm' | 'noKill' | 'swap' | 'finishers' | 'perfect' | 'noCopies' | 'gadgets';
export interface ChallengeDef { kind: ChallengeKind; v: number; }

export interface DistrictDef {
  id: string;
  /** Lage auf der Stadtkarte (0..1) */
  x: number; y: number;
  neighbors: string[];
  /** Thema für Ebenen-Erzeugung */
  theme: 'market' | 'downtown' | 'harbor' | 'industry' | 'server' | 'slums' | 'corp' | 'rail' | 'rooftop' | 'core' | 'hub';
  startInfection: number;
  /** Belohnung bei Befreiung */
  liberate: { credits: number; frags: number; katana?: string; perk?: string };
  /** Hier steht ein Händler (gesperrt bei hoher Infektion) */
  trader?: boolean;
}

export interface TalentDef { id: string; branch: 'blade' | 'volt' | 'tech'; tier: number; max: number; stat: string; v: number; req?: string; }
export interface ImplantDef { id: string; rarity: Rarity; stats: Record<string, number>; effect?: string; price: number; }
export interface AchievementDef { id: string; kind: string; goal: number; reward: number; secret?: boolean; }
export interface UpgradeDef { id: string; stat: string; v: number; max: number; cost: number[]; }
