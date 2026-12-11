/** Tastenbelegung (reine Daten, auch für den Spielstand): Aktion → Codes (KeyboardEvent.code, Mouse0..2) */
export type Action = 'up' | 'down' | 'left' | 'right' | 'attack' | 'launcher' | 'slam' | 'dash' | 'skill1' | 'skill2' | 'ult'
  | 'gadget1' | 'gadget2' | 'swap' | 'interact' | 'tactic' | 'rotL' | 'rotR' | 'pause' | 'debug';
export const ACTIONS: Action[] = ['up', 'down', 'left', 'right', 'attack', 'launcher', 'slam', 'dash', 'skill1', 'skill2', 'ult', 'gadget1', 'gadget2', 'swap', 'interact', 'tactic', 'rotL', 'rotR', 'pause', 'debug'];
export const DEFAULT_KEYS: Record<Action, string[]> = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['Mouse0', 'KeyJ'], launcher: ['KeyC', 'Mouse1'], slam: ['KeyX'], dash: ['Space', 'Mouse2'],
  skill1: ['KeyQ'], skill2: ['KeyE'], ult: ['KeyR'], gadget1: ['KeyF'], gadget2: ['KeyG'], swap: ['Tab'],
  interact: ['KeyV'], tactic: ['ShiftLeft', 'ShiftRight'], rotL: ['Comma'], rotR: ['Period'], pause: ['Escape', 'KeyP'], debug: ['F3'],
};
/** Gamepad (Standard-Belegung): Knopf-Index je Aktion */
export const PAD: Partial<Record<Action, number[]>> = {
  attack: [2], dash: [0], launcher: [3], slam: [1], skill1: [4], skill2: [5], ult: [10], gadget1: [6], gadget2: [7],
  swap: [11], tactic: [12], interact: [13], rotL: [14], rotR: [15], pause: [9, 8],
};
