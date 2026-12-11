import { s, h, TRACKS, trackOf, fmtDate, parseIso } from './util.js';

const HEAT = ['#434c5e', '#4f6a7d', '#628a9c', '#75a5b6', '#88c0d0'];
const heatLevel = (m) => (m <= 0 ? 0 : m < 15 ? 1 : m < 45 ? 2 : m < 90 ? 3 : 4);

function root(width, height, label) {
  return s('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet' });
}

function niceMax(value) {
  if (value <= 1) return 1;
  const steps = [2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 60, 80, 100, 150, 200];
  return steps.find((x) => x >= value) || Math.ceil(value / 100) * 100;
}

export function heatmap(days) {
  const step = 18;
  const cell = 14;
  const left = 32;
  const top = 20;
  const cols = Math.ceil(days.length / 7);
  const total = days.reduce((a, d) => a + d.minutes, 0);
  const svg = root(left + cols * step, top + 7 * step, `Minutes studied per day over ${cols} weeks, ${total} minutes in total`);
  ['Mon', 'Wed', 'Fri'].forEach((name, i) => {
    svg.append(s('text', { x: 0, y: top + i * 2 * step + 11, class: 'ch-label' }, name));
  });
  let lastMonth = -1;
  days.forEach((d, i) => {
    const col = Math.floor(i / 7);
    const row = i % 7;
    const date = parseIso(d.date);
    if (row === 0 && date.getMonth() !== lastMonth) {
      lastMonth = date.getMonth();
      svg.append(s('text', { x: left + col * step, y: 11, class: 'ch-label' }, fmtDate(d.date, false).split(' ')[1]));
    }
    svg.append(s('rect', { x: left + col * step, y: top + row * step, width: cell, height: cell, rx: 3, fill: HEAT[heatLevel(d.minutes)] },
      s('title', null, `${fmtDate(d.date)}: ${d.minutes} min`)));
  });
  return svg;
}

export function heatLegend() {
  return h('div', { class: 'legend' }, h('span', null, 'Less'),
    HEAT.map((c) => h('span', { class: 'swatch', style: `background:${c}` })), h('span', null, 'More (90+ min)'));
}

export function stackedBars(weeks) {
  const W = 640;
  const H = 260;
  const m = { l: 36, r: 8, t: 12, b: 28 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const totals = weeks.map((w) => Object.values(w.hours).reduce((a, b) => a + b, 0));
  const max = niceMax(Math.max(...totals, 0));
  const svg = root(W, H, `Hours per week by track for the last ${weeks.length} weeks`);
  for (let i = 0; i <= 4; i++) {
    const y = m.t + ih - (ih * i) / 4;
    svg.append(s('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: i ? 'ch-grid' : 'ch-axis' }));
    svg.append(s('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end', class: 'ch-label' }, String((max * i) / 4)));
  }
  const slot = iw / weeks.length;
  const bw = Math.min(32, slot * 0.6);
  weeks.forEach((w, i) => {
    const x = m.l + slot * i + (slot - bw) / 2;
    let y = m.t + ih;
    for (const t of TRACKS) {
      const hours = w.hours[t.id] || 0;
      if (hours <= 0) continue;
      const hgt = (ih * hours) / max;
      y -= hgt;
      svg.append(s('rect', { x, y, width: bw, height: Math.max(hgt, 1), fill: t.color, stroke: '#3b4252', 'stroke-width': 1 },
        s('title', null, `Week of ${fmtDate(w.week_start)} · ${t.name}: ${hours.toFixed(1)} h`)));
    }
    if (i % 2 === (weeks.length - 1) % 2) {
      svg.append(s('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle', class: 'ch-label' }, fmtDate(w.week_start, false)));
    }
  });
  return svg;
}

export function trackLegend(ids) {
  return h('div', { class: 'legend' }, TRACKS.filter((t) => !ids || ids.includes(t.id)).map((t) =>
    h('span', null, h('span', { class: 'swatch', style: `background:${t.color}` }), t.name)));
}

export function lineChart(points, passMark = 80) {
  const W = 640;
  const H = 260;
  const m = { l: 36, r: 16, t: 12, b: 28 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const svg = root(W, H, `Quiz scores for the last ${points.length} graded attempts`);
  const y = (v) => m.t + ih - (ih * v) / 100;
  const x = (i) => (points.length === 1 ? m.l + iw / 2 : m.l + (iw * i) / (points.length - 1));
  for (const v of [0, 25, 50, 75, 100]) {
    svg.append(s('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: v ? 'ch-grid' : 'ch-axis' }));
    svg.append(s('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'ch-label' }, String(v)));
  }
  svg.append(s('line', { x1: m.l, x2: W - m.r, y1: y(passMark), y2: y(passMark), stroke: '#a3be8c', 'stroke-width': 1, 'stroke-dasharray': '4 4' }));
  svg.append(s('text', { x: W - m.r, y: y(passMark) - 6, 'text-anchor': 'end', class: 'ch-label' }, `Pass mark ${passMark}`));
  if (points.length > 1) {
    svg.append(s('polyline', { points: points.map((p, i) => `${x(i)},${y(p.score)}`).join(' '), fill: 'none', stroke: '#88c0d0', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  }
  points.forEach((p, i) => {
    svg.append(s('circle', { cx: x(i), cy: y(p.score), r: 4, fill: p.passed ? '#a3be8c' : '#bf616a', stroke: '#3b4252', 'stroke-width': 2 },
      s('title', null, `${fmtDate(p.finished)} · ${p.title}: ${p.score}% (${p.passed ? 'passed' : 'failed'})`)));
  });
  if (points.length) {
    svg.append(s('text', { x: m.l, y: H - 8, class: 'ch-label' }, fmtDate(points[0].finished, false)));
    if (points.length > 1) {
      svg.append(s('text', { x: W - m.r, y: H - 8, 'text-anchor': 'end', class: 'ch-label' }, fmtDate(points[points.length - 1].finished, false)));
    }
  }
  return svg;
}

export function radar(items) {
  const W = 420;
  const H = 340;
  const cx = W / 2;
  const cy = H / 2;
  const R = 112;
  const n = items.length;
  const pt = (i, v) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v];
  };
  const svg = root(W, H, 'Mastery per track: ' + items.map((it) => `${trackOf(it.track).name} ${it.mastery}%`).join(', '));
  for (const ring of [0.25, 0.5, 0.75, 1]) {
    svg.append(s('polygon', { points: items.map((_, i) => pt(i, ring).join(',')).join(' '), fill: 'none', class: ring === 1 ? 'ch-axis' : 'ch-grid' }));
  }
  items.forEach((it, i) => {
    const [ex, ey] = pt(i, 1);
    svg.append(s('line', { x1: cx, y1: cy, x2: ex, y2: ey, class: 'ch-grid' }));
    const [lx, ly] = pt(i, 1.16);
    const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
    svg.append(s('text', { x: lx, y: ly, 'text-anchor': anchor, class: 'ch-label' }, trackOf(it.track).name));
    svg.append(s('text', { x: lx, y: ly + 14, 'text-anchor': anchor, class: 'ch-value' }, `${Math.round(it.mastery)}%`));
  });
  svg.append(s('polygon', { points: items.map((it, i) => pt(i, it.mastery / 100).join(',')).join(' '), fill: '#88c0d0', 'fill-opacity': 0.25, stroke: '#88c0d0', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  items.forEach((it, i) => {
    const [px, py] = pt(i, it.mastery / 100);
    svg.append(s('circle', { cx: px, cy: py, r: 3.5, fill: trackOf(it.track).color, stroke: '#3b4252', 'stroke-width': 1.5 },
      s('title', null, `${trackOf(it.track).name}: ${it.mastery}% (${it.passed} of ${it.total} topics)`)));
  });
  return svg;
}

export function hbars(rows, labelWidth = 120) {
  const W = 640;
  const rowH = 32;
  const right = 96;
  const svg = root(W, rows.length * rowH, rows.map((r) => `${r.label}: ${r.text}`).join(', '));
  const bw = W - labelWidth - right;
  rows.forEach((r, i) => {
    const y = i * rowH;
    svg.append(s('text', { x: 0, y: y + 20, class: 'ch-label' }, r.label));
    svg.append(s('rect', { x: labelWidth, y: y + 10, width: bw, height: 12, rx: 4, fill: '#434c5e' }));
    if (r.value > 0) {
      svg.append(s('rect', { x: labelWidth, y: y + 10, width: Math.max(4, (bw * Math.min(r.value, 100)) / 100), height: 12, rx: 4, fill: r.color || '#88c0d0' },
        s('title', null, `${r.label}: ${r.text}`)));
    }
    svg.append(s('text', { x: W, y: y + 20, 'text-anchor': 'end', class: 'ch-value' }, r.text));
  });
  return svg;
}

export function figure(title, sub, body, extras = {}) {
  const fig = h('figure', { class: 'card chart' },
    h('figcaption', null, h('h2', null, title), sub ? h('p', { class: 'sub' }, sub) : null),
    body, extras.legend || null);
  if (extras.table) {
    const [head, rows] = extras.table;
    fig.append(h('details', { class: 'values' }, h('summary', null, 'Show values'),
      h('table', null,
        h('thead', null, h('tr', null, head.map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', null, rows.map((r) => h('tr', null, r.map((c) => h('td', null, c))))))));
  }
  return fig;
}
