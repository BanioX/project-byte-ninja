/**
 * Stadtkarte von Neon-Kowloon: 12 Bezirke mit Infektion, Verbindungen, ECHO-Schübe als Animation.
 * Rechts die Bezirks-Tafel mit Story-Einsätzen, Bezirks-Einsatz und Befreiungs-Bonus.
 */
import type { App } from '../app';
import type { SaveData } from '../../core/save';
import type { MissionDef } from '../../core/types';
import { DISTRICTS, DISTRICT_ACT, districtById } from '../../data/districts';
import { MISSIONS } from '../../data/missions';
import { storyAvailable, districtOpen, lockedByKeys, opFor, PUSH_EVERY, traderOpen } from '../../core/campaign';
import { h } from '../dom';
import { glyph } from '../glyphs';
import { t } from '../../i18n';
import { topBar, missionName, rewardChips } from './common';
import { Rng } from '../../core/rng';
import { radio } from '../radio';

export function mapScreen(app: App): void {
  const s = app.save!;
  const avail = storyAvailable(s);
  const next = avail[0];
  if (!districtOpen(s, app.district)) app.district = 'markt';
  if (next && !app.lastReport) app.district = next.district;
  const report = app.lastReport;
  app.lastReport = null;

  const canvas = h<'canvas'>('canvas.map-cv');
  const pins = h('div.pins');
  const panel = h('aside.dpanel.scroll');
  const stage = h('div.map-stage', canvas, pins);

  const select = (id: string) => {
    app.district = id;
    pins.querySelectorAll('.pin').forEach((p) => p.classList.toggle('sel', (p as HTMLElement).dataset.key === 'pin-' + id));
    panel.replaceChildren(...districtPanel(app, id));
  };
  for (const d of DISTRICTS) {
    const open = districtOpen(s, d.id);
    const inf = Math.round(s.infection[d.id] ?? 0);
    const hasStory = avail.some((m) => m.district === d.id);
    const pin = h('button.pin' + (open ? '' : '.locked') + (s.liberated.includes(d.id) ? '.free' : '') + (hasStory ? '.story' : ''),
      { 'data-key': 'pin-' + d.id, style: `left:${d.x * 100}%;top:${d.y * 100}%`, disabled: !open, onclick: () => select(d.id), onfocus: () => select(d.id) },
      h('b', t('d.' + d.id + '.name')),
      open ? h('span.inf', h('i', { style: `width:${inf}%` })) : h('span.dim', glyph('lock', 18), ' ', t('ui.act', { n: DISTRICT_ACT[d.id] })),
      hasStory ? h('em', '!') : null,
    );
    if (d.id === app.district) pin.setAttribute('data-autofocus', '');
    pins.appendChild(pin);
  }
  const left = PUSH_EVERY - s.pushTimer;
  const el = h('div.map-screen',
    topBar(app, t('ui.mapTitle', { n: s.act }), undefined, h('span.act', t('act.' + s.act))),
    h('div.map-body', stage, panel),
    h('footer.map-foot',
      h('button.btn', { onclick: () => app.hub() }, t('ui.hub')),
      h('span.push', glyph('echo', 18), ' ', left <= 1 ? t('ui.pushNext') : t('ui.pushIn', { n: left })),
      report?.push.length ? h('span.push.bad', report.push.map((p) => `${t('d.' + p.district + '.name')} +${p.v}%`).join(' · ')) : null,
      report?.liberated.length ? h('span.push.good', t('ui.liberatedNow', { d: report.liberated.map((d) => t('d.' + d + '.name')).join(', ') })) : null,
      h('button.btn.ghost', { onclick: () => app.title() }, t('ui.toTitle')),
    ),
  );
  app.show(el, { onBack: () => app.hub(), onTab: () => app.hub() }, 'map');
  select(app.district);
  if (!s.flags.seen_map_first) {
    s.flags.seen_map_first = 1; s.flags.seen_intro = 1; app.persist();
    radio(app, 'intro', () => radio(app, 'map.first', () => undefined));
  }
  else if (report?.push.length && !s.flags.seen_push) { s.flags.seen_push = 1; app.persist(); radio(app, 'push', () => undefined); }
  drawLoop(canvas, s, report?.push.map((p) => p.district) ?? [], report?.liberated ?? []);
}

function districtPanel(app: App, id: string): HTMLElement[] {
  const s = app.save!;
  const d = districtById(id);
  const inf = Math.round(s.infection[id] ?? 0);
  const free = s.liberated.includes(id);
  const out: HTMLElement[] = [
    h('h2', t('d.' + id + '.name')),
    h('p.desc', t('d.' + id + '.desc')),
    h('div.infbar', h('span', t('ui.infection')), h('span.bar', h('i', { style: `width:${inf}%` })), h('b', inf + '%')),
    h('p.small', free ? h('span.good', '✔ ', t('ui.isFree')) : t('ui.freeReward', { c: d.liberate.credits, f: d.liberate.frags }), d.liberate.perk ? h('span.cy', ' · ', t('perk.' + d.liberate.perk)) : null, d.trader ? h('span.dim', ' · ', t('ui.hasTrader')) : null),
  ];
  // Story-Einsätze dieses Bezirks
  const avail = storyAvailable(s).filter((m) => m.district === id);
  const done = MISSIONS.filter((m) => m.district === id && s.missions[m.id]);
  if (avail.length || done.length) out.push(h('h3', t('ui.story')));
  for (const m of avail) out.push(missionButton(app, m, lockedByKeys(s, m)));
  for (const m of done) out.push(missionButton(app, m, false, s.missions[m.id].rank));
  // Bezirks-Einsatz
  out.push(h('h3', t('ui.op')));
  out.push(missionButton(app, opFor(s, id), false));
  return out;
}

function missionButton(app: App, m: MissionDef, locked: boolean, rank?: string): HTMLElement {
  const s = app.save!;
  return h('button.mission' + (locked ? '.locked' : '') + (rank ? '.done' : ''), { 'data-key': 'm-' + m.id, onclick: () => { if (!locked) app.briefing(m); } },
    h('span.mt', glyph(m.type, 27)),
    h('span.mi',
      h('b', missionName(m)),
      h('small', t('mt.' + m.type), m.goal ? ' · ' + t('goal.' + m.goal) : '', locked ? h('span.warn', ' · ', t('ui.needKeys', { n: m.keys - s.keys })) : null),
      rank ? null : rewardChips(m),
    ),
    rank ? h('span.rank.r' + rank, rank) : null,
  );
}

/** Karte zeichnen: Stadtraster, Fluss, Küste, Verbindungen, Infektions-Wolken, ECHO-Puls. Läuft, solange die Leinwand im Dokument ist. */
/** Bezirks-Lage (0..1) → Leinwand, gleich wie .pins (inset 4% 7% 6% 7%) */
const PX = (x: number, W: number) => (0.07 + x * 0.86) * W;
const PY = (y: number, H: number) => (0.04 + y * 0.9) * H;

function drawLoop(cv: HTMLCanvasElement, s: SaveData, pushed: string[], freed: string[]): void {
  const g = cv.getContext('2d')!;
  const rng = new Rng(2099);
  const blocks: { x: number; y: number; w: number; h: number; c: number }[] = [];
  for (let i = 0; i < 420; i++) blocks.push({ x: rng.next(), y: rng.next(), w: 0.006 + rng.next() * 0.025, h: 0.006 + rng.next() * 0.02, c: rng.next() });
  const t0 = performance.now();
  const frame = () => {
    if (!cv.isConnected) return;
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const time = (performance.now() - t0) / 1000;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#070912'; g.fillRect(0, 0, W, H);
    // Meer links unten
    const sea = g.createLinearGradient(0, 0, W * 0.25, 0);
    sea.addColorStop(0, '#0b2347'); sea.addColorStop(1, 'rgba(11,35,71,0)');
    g.fillStyle = sea; g.fillRect(0, H * 0.45, W * 0.25, H * 0.55);
    // Blöcke
    for (const b of blocks) {
      const lit = 0.12 + 0.1 * Math.sin(time * 0.7 + b.c * 40);
      g.fillStyle = b.c > 0.93 ? `rgba(255,47,110,${lit + 0.05})` : b.c > 0.85 ? `rgba(255,210,63,${lit})` : `rgba(63,240,255,${lit * 0.55})`;
      g.fillRect(b.x * W, b.y * H, b.w * W, b.h * H);
    }
    // Kanal
    g.strokeStyle = 'rgba(40,120,255,0.35)'; g.lineWidth = 10 * dpr;
    g.beginPath(); g.moveTo(0, H * 0.78); g.bezierCurveTo(W * 0.3, H * 0.72, W * 0.45, H * 0.95, W * 0.62, H * 0.8); g.bezierCurveTo(W * 0.75, H * 0.7, W * 0.9, H * 0.98, W, H * 0.9); g.stroke();
    // Hochbahn-Linien
    g.strokeStyle = 'rgba(255,210,63,0.18)'; g.lineWidth = 2 * dpr; g.setLineDash([6 * dpr, 6 * dpr]);
    g.beginPath(); g.moveTo(W * 0.1, H * 0.35); g.lineTo(W * 0.69, H * 0.62); g.lineTo(W, H * 0.55); g.stroke();
    g.beginPath(); g.moveTo(W * 0.69, H * 0.62); g.lineTo(W * 0.62, 0); g.stroke();
    g.setLineDash([]);
    // Verbindungen
    for (const d of DISTRICTS) for (const n of d.neighbors) {
      if (n < d.id) continue;
      const e = districtById(n);
      const open = districtOpen(s, d.id) && districtOpen(s, n);
      g.strokeStyle = open ? 'rgba(63,240,255,0.25)' : 'rgba(90,100,130,0.12)';
      g.lineWidth = 1.5 * dpr;
      g.beginPath(); g.moveTo(PX(d.x, W), PY(d.y, H)); g.lineTo(PX(e.x, W), PY(e.y, H)); g.stroke();
    }
    // Bezirke: Infektions-Wolke
    const R = Math.min(W, H) * 0.13;
    for (const d of DISTRICTS) {
      const open = districtOpen(s, d.id);
      const inf = (s.infection[d.id] ?? 0) / 100;
      const x = PX(d.x, W), y = PY(d.y, H);
      const free = s.liberated.includes(d.id);
      const gr = g.createRadialGradient(x, y, 0, x, y, R);
      if (!open) { gr.addColorStop(0, 'rgba(60,66,90,0.35)'); gr.addColorStop(1, 'rgba(60,66,90,0)'); }
      else if (free) { gr.addColorStop(0, 'rgba(63,240,255,0.45)'); gr.addColorStop(1, 'rgba(63,240,255,0)'); }
      else { gr.addColorStop(0, `rgba(255,47,110,${0.15 + inf * 0.55})`); gr.addColorStop(0.6, `rgba(155,92,255,${inf * 0.2})`); gr.addColorStop(1, 'rgba(255,47,110,0)'); }
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
      // ECHO-Puls
      if (open && !free && inf > 0) {
        const ph = (time * 0.5 + d.x * 3) % 1;
        g.strokeStyle = `rgba(255,47,110,${(1 - ph) * inf * 0.8})`; g.lineWidth = 2 * dpr;
        g.beginPath(); g.arc(x, y, R * (0.2 + ph * 0.8), 0, Math.PI * 2); g.stroke();
      }
      // Gerade ausgebreitet / befreit: kräftiger Blitz
      const fl = Math.max(0, 1 - (time - 0.4) / 2.5);
      if (fl > 0 && pushed.includes(d.id)) { g.strokeStyle = `rgba(255,47,110,${fl})`; g.lineWidth = 4 * dpr; g.beginPath(); g.arc(x, y, R * (1.2 - fl * 0.6), 0, Math.PI * 2); g.stroke(); }
      if (fl > 0 && freed.includes(d.id)) { g.strokeStyle = `rgba(63,240,255,${fl})`; g.lineWidth = 4 * dpr; g.beginPath(); g.arc(x, y, R * (1.4 - fl), 0, Math.PI * 2); g.stroke(); }
    }
    // Abtastlinie
    const sy = ((time * 0.12) % 1) * H;
    const sl = g.createLinearGradient(0, sy - 30 * dpr, 0, sy);
    sl.addColorStop(0, 'rgba(63,240,255,0)'); sl.addColorStop(1, 'rgba(63,240,255,0.08)');
    g.fillStyle = sl; g.fillRect(0, sy - 30 * dpr, W, 30 * dpr);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
export const anyTrader = (s: SaveData): boolean => traderOpen(s);
