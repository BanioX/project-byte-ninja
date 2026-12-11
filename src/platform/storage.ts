/**
 * Speichern: im Browser localStorage, in den nativen Apps (Capacitor) zusätzlich Preferences, damit das
 * Betriebssystem den Stand nicht beim Aufräumen des WebView-Speichers verliert. Electron nutzt localStorage im Profilordner.
 * 3 Spielstand-Plätze + gemeinsame Einstellungen. Export/Import als JSON-Datei.
 */
import { Capacitor } from '@capacitor/core';
import { fresh, migrate, migrateSettings, freshSettings, type SaveData, type Settings } from '../core/save';

const KEY = (slot: number) => `byteninja-slot-${slot}`;
const SETTINGS_KEY = 'byteninja-settings';
export const SLOTS = 3;
const native = (): boolean => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

async function readRaw(key: string): Promise<string | null> {
  let raw: string | null = null;
  if (native()) {
    try { const { Preferences } = await import('@capacitor/preferences'); raw = (await Preferences.get({ key })).value; } catch { /* weiter mit localStorage */ }
  }
  if (!raw) { try { raw = localStorage.getItem(key); } catch { raw = null; } }
  return raw;
}
const pending: Record<string, ReturnType<typeof setTimeout>> = {};
function writeRaw(key: string, json: string): void {
  try { localStorage.setItem(key, json); } catch { /* voll oder gesperrt */ }
  if (native()) {
    clearTimeout(pending[key]);
    pending[key] = setTimeout(() => { void import('@capacitor/preferences').then(({ Preferences }) => Preferences.set({ key, value: json })); }, 200);
  }
}

export async function loadSettings(): Promise<Settings> {
  const raw = await readRaw(SETTINGS_KEY);
  if (!raw) return freshSettings();
  try { return migrateSettings(JSON.parse(raw)); } catch { return freshSettings(); }
}
export function writeSettings(s: Settings): void { writeRaw(SETTINGS_KEY, JSON.stringify(s)); }

/** Platz laden; null = leer */
export async function loadSlot(slot: number): Promise<SaveData | null> {
  const raw = await readRaw(KEY(slot));
  if (!raw) return null;
  try { return migrate(JSON.parse(raw), slot); } catch { return null; }
}
export async function loadAllSlots(): Promise<(SaveData | null)[]> {
  const out: (SaveData | null)[] = [];
  for (let i = 0; i < SLOTS; i++) out.push(await loadSlot(i));
  return out;
}
export function writeSlot(s: SaveData): void {
  s.updated = new Date().toISOString();
  writeRaw(KEY(s.slot), JSON.stringify(s));
}
export function deleteSlot(slot: number): void {
  try { localStorage.removeItem(KEY(slot)); } catch { /* egal */ }
  if (native()) void import('@capacitor/preferences').then(({ Preferences }) => Preferences.remove({ key: KEY(slot) }));
}
export const newSlot = (slot: number, diff: SaveData['difficulty']): SaveData => fresh(slot, diff);

/** Spielstand als Datei herunterladen (zusätzlich in die Zwischenablage) */
export function exportSave(s: SaveData): Promise<boolean> {
  const json = JSON.stringify(s, null, 1);
  const copied = navigator.clipboard?.writeText(json).then(() => true, () => false) ?? Promise.resolve(false);
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `byte-ninja-slot${s.slot + 1}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return copied;
}
/** Datei wählen und als Spielstand lesen (migriert) */
export function importSave(slot: number): Promise<SaveData | null> {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return res(null);
      try { const data = JSON.parse(await f.text()); if (typeof data !== 'object' || !data) return res(null); res(migrate(data, slot)); } catch { res(null); }
    };
    inp.click();
  });
}
export const platformName = (): string => {
  if (native()) return Capacitor.getPlatform();
  if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)) return 'desktop';
  return 'web';
};
/** Vibration (Treffer, Perfekt-Ausweichen, Finisher): Capacitor Haptics in Apps, sonst navigator.vibrate */
let hapticsOn = true;
export function setHaptics(on: boolean): void { hapticsOn = on; }
export function haptic(strength: number, ms: number): void {
  if (!hapticsOn) return;
  if (native()) {
    void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: strength > 0.7 ? ImpactStyle.Heavy : strength > 0.4 ? ImpactStyle.Medium : ImpactStyle.Light })).catch(() => undefined);
    return;
  }
  try { if (navigator.vibrate) navigator.vibrate(Math.round(ms * strength)); } catch { /* egal */ }
}
