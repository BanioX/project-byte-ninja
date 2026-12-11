import { de } from './de';
import { en } from './en';
import { contentDe } from './content_de';
import { contentEn } from './content_en';
import { storyDe } from './story_de';
import { storyEn } from './story_en';

export type Lang = 'de' | 'en';
const DICTS: Record<Lang, Record<string, string>> = { de: { ...contentDe, ...storyDe, ...de }, en: { ...contentEn, ...storyEn, ...en } };
let lang: Lang = 'de';

/** Systemsprache erkennen: Deutsch ist Standard, Englisch für alle anderen Sprachen */
export function detectLang(): Lang {
  const nav = typeof navigator !== 'undefined' ? navigator.languages?.[0] ?? navigator.language ?? 'de' : 'de';
  return nav.toLowerCase().startsWith('de') ? 'de' : 'en';
}
export function setLang(l: Lang | 'auto'): void { lang = l === 'auto' ? detectLang() : l; if (typeof document !== 'undefined') document.documentElement.lang = lang; }
export const getLang = (): Lang => lang;

/** Text holen; {n}, {a} … werden ersetzt. Fehlt ein Schlüssel, erscheint er selbst (fällt im Test auf). */
export function t(key: string, p?: Record<string, string | number>): string {
  let s = DICTS[lang][key] ?? DICTS.de[key] ?? key;
  if (p) for (const k in p) s = s.split('{' + k + '}').join(String(p[k]));
  return s;
}
export const has = (key: string): boolean => key in DICTS.de;
export const allKeys = (l: Lang): string[] => Object.keys(DICTS[l]);
