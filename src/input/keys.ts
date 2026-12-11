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

/** Kurzname einer Taste für Anzeige (Maustasten liefert die Oberfläche übersetzt) */
export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  const map: Record<string, string> = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: '␣', Escape: 'Esc', Tab: 'Tab', Enter: '⏎', Backspace: '⌫',
    ShiftLeft: '⇧', ShiftRight: '⇧ R', ControlLeft: 'Strg', ControlRight: 'Strg R', AltLeft: 'Alt', AltRight: 'AltGr', CapsLock: '⇪',
    Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\',
  };
  return map[code] ?? code;
}
/** Taste neu belegen: an Platz i der Aktion; dieselbe Taste wird bei anderen Aktionen entfernt (kein Doppel) */
export function rebind(keys: Record<Action, string[]>, action: Action, i: number, code: string): void {
  for (const a of ACTIONS) if (a !== action) keys[a] = keys[a].filter((c) => c !== code);
  const list = keys[action].slice();
  while (list.length <= i) list.push('');
  list[i] = code;
  keys[action] = list.filter((c, k) => c || k < 2).filter((c, k, arr) => !c || arr.indexOf(c) === k);
}
