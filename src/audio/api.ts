/** Schnittstelle der Audio-Schicht. Umsetzung in src/audio/audio.ts (WebAudio, alles prozedural, keine Samples). */
export type Sfx =
  // Kampf: Byte
  | 'slash1' | 'slash2' | 'slashHeavy' | 'whoosh' | 'hit' | 'hitHeavy' | 'crit' | 'block' | 'shieldBreak'
  | 'kill' | 'shatter' | 'cut' | 'finisher' | 'takedown' | 'launch' | 'land' | 'slam' | 'dash' | 'perfect'
  | 'afterimageBoom' | 'counter' | 'swap' | 'rankUp' | 'ultReady' | 'ult' | 'charge'
  // Fähigkeiten
  | 'skillShock' | 'skillWind' | 'skillThunder' | 'skillPlasma' | 'skillStorm' | 'skillTime' | 'skillReboot'
  | 'chain' | 'zap' | 'explode' | 'explodeBig' | 'emp'
  // Gegner
  | 'enemyShot' | 'laserCharge' | 'laser' | 'telegraph' | 'copyStart' | 'copyDone' | 'copyStop' | 'spawn'
  // Byte nimmt Schaden / Beute
  | 'hurt' | 'death' | 'heal' | 'pickup' | 'frag' | 'key'
  // Gadgets, Schleichen
  | 'gadget' | 'grapple' | 'mine' | 'decoy' | 'scan' | 'hack' | 'hackDone' | 'door' | 'alarm' | 'detect' | 'alert'
  | 'lightOff' | 'objective'
  // Bosse, Belohnungen
  | 'boss' | 'bossPhase' | 'bossDie' | 'katanaFound' | 'evolve' | 'levelup' | 'achievement' | 'spread'
  // Menüs
  | 'click' | 'hover' | 'back' | 'error' | 'confirm' | 'radio' | 'victory' | 'fail';

export type Track = 'none' | 'title' | 'hub' | 'map' | 'stealth' | 'action' | 'boss' | 'finale' | 'victory' | 'gameover' | 'credits';
/** Sprecher der Funksprüche: eigener Klang der Piep-Stimme */
export type Speaker = 'byte' | 'static' | 'echo' | 'ceo' | 'pixel' | 'system';

export interface SfxOpts { pitch?: number; vol?: number; /** Stereo-Position −1..1 */ pan?: number; }

export interface AudioApi {
  /** Bei der ersten Nutzergeste aufrufen (AudioContext anlegen/fortsetzen). Mehrfach aufrufbar. */
  unlock(): void;
  sfx(name: Sfx, opts?: SfxOpts): void;
  /** Musik wechseln (weich überblenden). Gleicher Track = nichts tun. */
  music(track: Track): void;
  /** 0..1: Dichte der Kampfmusik (Gegnerzahl, Gefahr) */
  setIntensity(v: number): void;
  /** Stil-Rang 0 (D) … 6 (SSS): höhere Ränge schalten Spuren zu (Arpeggio, Lead) */
  setRank(rank: number): void;
  /** Overclock-Zeitlupe: Musik gefiltert und leicht verlangsamt */
  setOverclock(on: boolean): void;
  /** Schleich-Musik: 0 ruhig, 1 Verdacht, 2 Alarm (dynamischer Übergang) */
  setAlarm(level: number): void;
  /** Lautstärken 0..1 */
  setVolumes(music: number, sfx: number, voice: number): void;
  /** Piep-Stimme für einen Funkspruch; liefert die Dauer in s */
  voice(text: string, speaker: Speaker): number;
  /** Laufende Stimme abbrechen */
  stopVoice(): void;
  setPaused(p: boolean): void;
  setDucked(d: boolean): void;
}
