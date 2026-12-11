/** Bildstimmung je Bezirk: Grundlicht, Akzentfarbe für Leuchtböden, Nebel-Farbe. */
export interface ThemeLook { amb: number; accent: number; fog: number; glow: number }
export const LOOKS: Record<string, ThemeLook> = {
  market: { amb: 0x7a6c9c, accent: 0xff5ad6, fog: 0x3a1840, glow: 0.42 },
  downtown: { amb: 0x6c7cb0, accent: 0x3ff0ff, fog: 0x102040, glow: 0.38 },
  harbor: { amb: 0x5e86a0, accent: 0x2de2d0, fog: 0x0e2a34, glow: 0.34 },
  industry: { amb: 0x8a7468, accent: 0xffa83f, fog: 0x30200e, glow: 0.4 },
  server: { amb: 0x5a8a86, accent: 0x5cff9e, fog: 0x0a2420, glow: 0.45 },
  slums: { amb: 0x7e6476, accent: 0xff7a4a, fog: 0x2a1018, glow: 0.4 },
  corp: { amb: 0x8088a8, accent: 0xffd23f, fog: 0x1a1c2c, glow: 0.32 },
  rail: { amb: 0x7268a4, accent: 0xa46bff, fog: 0x1c1036, glow: 0.4 },
  rooftop: { amb: 0x7c74b4, accent: 0xff5ad6, fog: 0x201848, glow: 0.38 },
  core: { amb: 0x86606e, accent: 0xff2f6e, fog: 0x2c0816, glow: 0.48 },
  hub: { amb: 0x8a8098, accent: 0xffd23f, fog: 0x1a1420, glow: 0.3 },
};
export const lookOf = (theme: string): ThemeLook => LOOKS[theme] ?? LOOKS.downtown;
