/**
 * Zugriff auf den Bild-Atlas (scripts/build-art.ts): Bildnamen vorberechnet, damit im Spiel keine Strings entstehen.
 * Figuren: <figur>/<anim>/<bild>/<richtung>, Stacks: s/<modell>/<winkel>, Effekte: fx/<name>.
 */
import { TAU } from '../core/math';

export interface ArtMeta {
  sig: string;
  pages: number;
  anims: Record<string, Record<string, number>>;
  stackAngles: Record<string, number>;
  stackSize: Record<string, [number, number, number]>;
  /** Punkte je Figurenbild: hand, guard, tip, visor, top (je x,y relativ zur Bildecke), dann [hinten, 0] */
  pts: Record<string, number[]>;
}
export const ATLAS = 'atlas';
let meta: ArtMeta;
const figNames: Record<string, Record<string, string[][]>> = {};
const stackNames: Record<string, string[]> = {};
export function setMeta(m: ArtMeta): void {
  meta = m;
  for (const [fig, anims] of Object.entries(m.anims)) {
    figNames[fig] = {};
    const dirs = fig === 'byte' ? 16 : 8;
    for (const [an, n] of Object.entries(anims)) {
      figNames[fig][an] = [];
      for (let f = 0; f < n; f++) { const row: string[] = []; for (let d = 0; d < dirs; d++) row.push(`${fig}/${an}/${f}/${d}`); figNames[fig][an].push(row); }
    }
  }
  for (const [s, n] of Object.entries(m.stackAngles)) { stackNames[s] = []; for (let i = 0; i < n; i++) stackNames[s].push(`s/${s}/${i}`); }
}
export const getMeta = (): ArtMeta => meta;
export const hasFig = (fig: string): boolean => fig in figNames;
export const hasStack = (s: string): boolean => s in stackNames;
export function animLen(fig: string, anim: string): number { return figNames[fig]?.[anim]?.length ?? 0; }
/** Bildname einer Figur; ang = Blickwinkel auf dem Bildschirm (Bogenmaß) */
export function figFrame(fig: string, anim: string, frame: number, ang: number): string {
  const a = figNames[fig]?.[anim] ?? figNames[fig].idle;
  const row = a[Math.max(0, Math.min(a.length - 1, frame))];
  const n = row.length;
  const d = ((Math.round((ang / TAU) * n) % n) + n) % n;
  return row[d];
}
/** Bildname eines Stacks bei Bildschirm-Winkel ang */
export function stackFrame(model: string, ang: number): string {
  const r = stackNames[model];
  if (!r) return 'fx/px';
  const n = r.length;
  return r[((Math.round((ang / TAU) * n) % n) + n) % n];
}
export const ptsOf = (frame: string): number[] | undefined => meta.pts[frame];
