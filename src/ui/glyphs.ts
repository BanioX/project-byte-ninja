/**
 * Kleine Pixel-Symbole aus Code (9×9): Gadgets, Währungen, Einsatzarten, Äste des Talentbaums.
 * Zeichen: . leer, c Cyan, C dunkles Cyan, y Gelb, Y dunkles Gelb, w Weiß, r Rot, v Violett, g Grau, b Blau, o Orange, k fast schwarz.
 */
const PAL: Record<string, string> = { c: '#3ff0ff', C: '#18a8d8', y: '#ffd23f', Y: '#c8961a', w: '#e8f4ff', r: '#ff3355', v: '#9b5cff', g: '#8b93a8', b: '#3a6cff', o: '#ff8a2a', k: '#14182a', p: '#ff2f6e', G: '#5ee08a' };

const G: Record<string, string[]> = {
  credits: ['..yyyyy..', '.yYYYYYy.', 'yYy.y.yYy', 'yY.yyy.Yy', 'yYy.y.yYy', 'yY.yyy.Yy', 'yYy.y.yYy', '.yYYYYYy.', '..yyyyy..'],
  frags: ['....c....', '...cwc...', '..cCwCc..', '.cC.w.Cc.', 'cwwwwwwwc', '.cC.w.Cc.', '..cCwCc..', '...cwc...', '....c....'],
  keys: ['.yyy.....', 'y...y....', 'y.w.yyyyy', 'y...y.Y.Y', '.yyy..Y.Y', '.........', '..ccccc..', '..c...c..', '..ccccc..'],
  xp: ['....y....', '...yyy...', '..yywyy..', 'yyywwwyyy', '.yywwwyy.', '..yywyy..', '.yy...yy.', 'yy.....yy', 'y.......y'],
  lock: ['..ggggg..', '.g.....g.', '.g.....g.', 'ggggggggg', 'gkkkkkkkg', 'gkkkykkkg', 'gkkkykkkg', 'gkkkkkkkg', 'ggggggggg'],
  check: ['.........', '........G', '.......GG', '......GG.', 'G....GG..', 'GG..GG...', '.GGGG....', '..GG.....', '.........'],
  cross: ['r.......r', '.r.....r.', '..r...r..', '...r.r...', '....r....', '...r.r...', '..r...r..', '.r.....r.', 'r.......r'],
  star: ['....y....', '....y....', '...yyy...', 'yyyywyyyy', '.yywwwyy.', '..yyyyy..', '..yy.yy..', '.yy...yy.', 'y.......y'],
  echo: ['..ppppp..', '.p.....p.', 'p..p.p..p', 'p.......p', 'p.ppppp.p', 'p.p...p.p', '.p.....p.', '..ppppp..', '.........'],
  // Einsatzarten
  waves: ['c.......c', '.c.....c.', '..c...c..', '...ccc...', '..cwwwc..', '...ccc...', '..c...c..', '.c.....c.', 'c.......c'],
  stealth: ['.........', '..ggggg..', '.g.....g.', 'g..ccc..g', 'g.cwkwc.g', 'g..ccc..g', '.g.....g.', '..ggggg..', '.........'],
  chase: ['.......y.', '......yy.', 'cccccyyyy', '......yy.', 'ccc....y.', '.........', 'c........', '.........', '.........'],
  race: ['w.k.w.k.w', 'k.w.k.w.k', 'w.k.w.k.w', 'g........', 'g........', 'g........', 'g........', 'g........', 'g........'],
  defense: ['....c....', '...ccc...', '.ccwwwcc.', 'cCwwywwCc', 'cCwyyywCc', '.cCwywCc.', '..cCwCc..', '...cCc...', '....c....'],
  boss: ['p.p.p.p.p', 'ppppppppp', 'p.......p', 'p.ww.ww.p', 'p.......p', 'p..ppp..p', 'pp.....pp', '.ppppppp.', '.........'],
  training: ['....g....', '...ggg...', '....g....', '..ggggg..', '....g....', '....g....', '...g.g...', '..g...g..', '.ggg.ggg.'],
  endless: ['.........', '.ccc.vvv.', 'c...v...v', 'c...v...v', 'c...c...v', 'v...c...c', 'v...c...c', '.vvv.ccc.', '.........'],
  // Talentäste
  blade: ['........w', '.......wc', '......wc.', '.....wc..', '....wc...', '.y.wc....', '..yc.....', '.y.y.....', 'y........'],
  volt: ['....yyy..', '...yyy...', '..yyy....', '.yyyyyy..', '....yyy..', '...yyy...', '..yy.....', '.y.......', '.........'],
  tech: ['...ggg...', '.g.g.g.g.', '..ggcgg..', 'gggcccggg', '..ggcgg..', '.g.g.g.g.', '...ggg...', '.........', '.........'],
  // Gadgets
  grapple: ['......www', '.....w..w', '....w..w.', '...g.ww..', '..g......', '.g.......', 'g........', '.........', '.........'],
  emp: ['..c...c..', '.c.....c.', 'c..ccc..c', '..cwwwc..', '..cwywc..', '..cwwwc..', 'c..ccc..c', '.c.....c.', '..c...c..'],
  decoy: ['...ccc...', '...c.c...', '...ccc...', '..c.c.c..', '.c..c..c.', '....c....', '...c.c...', '..c...c..', '.........'],
  hackdrone: ['.........', 'gg.....gg', '.gg...gg.', '..gcccg..', '..cwywc..', '..gcccg..', '.gg...gg.', 'gg.....gg', '.........'],
  mines: ['.........', '....y....', '..yyyyy..', '.yYrYrYy.', 'yYYYYYYYy', '.yYYYYYy.', '..yyyyy..', '.........', '.........'],
  phase: ['..c.c.c..', '.c.c.c.c.', 'c.c.c.c.c', '.c.c.c.c.', 'c.c.c.c.c', '.c.c.c.c.', 'c.c.c.c.c', '.c.c.c.c.', '..c.c.c..'],
  jammer: ['....g....', '..o.g.o..', '.o..g..o.', 'o...g...o', '...ggg...', '..ggggg..', '..gkgkg..', '..ggggg..', '.........'],
  shield: ['..bbbbb..', '.b.....b.', 'b..ccc..b', 'b.c...c.b', 'b.c...c.b', 'b.c...c.b', '.b.ccc.b.', '..b...b..', '...bbb...'],
  scanner: ['.........', '..ccccc..', '.c.....c.', 'c..ccc..c', 'c.c.w.c.c', 'c..ccc..c', '.c.....c.', '..ccccc..', '.........'],
  spike: ['....w....', '....c....', '...ccc...', '...cwc...', '..ccwcc..', '..ccccc..', '...yyy...', '....y....', '....y....'],
  smoke: ['.........', '..ggg....', '.ggggg.g.', 'ggggggggg', 'gggwggggg', 'ggggggwgg', '.ggggggg.', '..ggggg..', '.........'],
  injector: ['......ww.', '.....wcw.', '....wcw..', '...wcw...', '..wGw....', '.wGw.....', 'w.w......', '.........', '.........'],
};
const cache: Record<string, string> = {};

function url(name: string): string {
  if (cache[name]) return cache[name];
  const rows = G[name] ?? G.lock;
  const c = document.createElement('canvas');
  c.width = 9; c.height = 9;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } }));
  return (cache[name] = c.toDataURL());
}
export const hasGlyph = (name: string): boolean => name in G;
/** <img> mit Pixel-Symbol, size in px (Vielfaches von 9 bleibt scharf) */
export function glyph(name: string, size = 18): HTMLImageElement {
  const img = document.createElement('img');
  img.className = 'gl';
  img.src = url(name);
  img.width = size; img.height = size;
  img.alt = '';
  img.draggable = false;
  return img;
}
