export const TRACKS = [
  { id: 'python', name: 'Python', color: '#ebcb8b' },
  { id: 'postgresql', name: 'PostgreSQL', color: '#81a1c1' },
  { id: 'bash', name: 'Bash', color: '#a3be8c' },
  { id: 'git', name: 'Git', color: '#d08770' },
  { id: 'dsa', name: 'DSA', color: '#b48ead' },
  { id: 'networking', name: 'Networking', color: '#8fbcbb' },
  { id: 'system-design', name: 'System design', color: '#5e81ac' },
  { id: 'ai', name: 'AI', color: '#d8dee9' },
];

const TRACK_BY_ID = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

export const trackOf = (id) => TRACK_BY_ID[id] || { id, name: id || 'Unknown', color: '#4c566a' };

export const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  passed: 'Passed',
  failed: 'Failed',
  recheck_due: 'Re-check due',
  violation: 'Violation',
  timeout: 'Timed out',
  abandoned: 'Abandoned',
};

const nativeReplace = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...kids) {
  return nativeReplace.apply(this, kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
};

function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function build(el, attrs, kids) {
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.setAttribute('class', value);
    else if (key === 'value' || key === 'checked' || key === 'disabled' || key === 'selected') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  return append(el, kids);
}

export const h = (tag, attrs, ...kids) => build(document.createElement(tag), attrs, kids);
export const s = (tag, attrs, ...kids) =>
  build(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, kids);

const pad = (n) => String(n).padStart(2, '0');

export function fmtClock(seconds) {
  const t = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
}

export function fmtCountdown(seconds) {
  const t = Math.max(0, Math.ceil(seconds));
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export function fmtDuration(seconds) {
  const m = Math.round((seconds || 0) / 60);
  if (seconds > 0 && m === 0) return `${Math.round(seconds)} s`;
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${pad(m % 60)} min`;
}

export const fmtHours = (hours) => `${(Math.round((hours || 0) * 10) / 10).toFixed(1)} h`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function parseIso(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d))?)?/.exec(iso || '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}

export function fmtDate(iso, withYear = true) {
  const d = parseIso(iso);
  if (!d) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
}

export function fmtLongDate(iso) {
  const d = parseIso(iso);
  return d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
}

export function fmtTime(iso) {
  const d = parseIso(iso);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
}

export const fmtDateTime = (iso) => `${fmtDate(iso)}, ${fmtTime(iso)}`;

export const fmtScore = (score) => (score === null || score === undefined ? '–' : `${Math.round(score * 10) / 10}%`);

export function trackName(id) {
  const t = trackOf(id);
  return h('span', { class: 'track-name' }, h('span', { class: 'swatch', style: `background:${t.color}` }), t.name);
}

export const pill = (status) => h('span', { class: `pill ${status}` }, STATUS_LABEL[status] || status);

export const quizHref = (topic) => `#/quiz/${encodeURIComponent(topic)}`;

function inline(text) {
  const out = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? h('code', null, m[1]) : h('strong', null, m[2]));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function md(text, cls = '') {
  const root = h('div', { class: `md ${cls}`.trim() });
  const parts = String(text || '').split(/```[^\n]*\n?/);
  parts.forEach((part, i) => {
    if (i % 2) {
      root.append(h('pre', null, h('code', null, part.replace(/\n$/, ''))));
      return;
    }
    for (const para of part.split(/\n\s*\n/)) {
      if (!para.trim()) continue;
      const p = h('p');
      para.trim().split('\n').forEach((line, n) => {
        if (n) p.append(h('br'));
        append(p, inline(line));
      });
      root.append(p);
    }
  });
  return root;
}

export function empty(title, body, action) {
  return h('div', { class: 'empty' }, h('strong', null, title), body, action ? h('p', { style: 'margin-top:16px' }, action) : null);
}

export function progress(value, max, color, thin) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (100 * value) / max)) : 0;
  return h('div', { class: `bar${thin ? ' thin' : ''}`, role: 'img', 'aria-label': `${Math.round(pct)} percent` },
    h('span', { style: `width:${pct}%${color ? `;background:${color}` : ''}` }));
}

export function pageHead(title, sub, action, crumb) {
  return h('header', { class: 'page-head' },
    h('div', null, crumb || null, h('h1', null, title), sub ? h('p', null, sub) : null),
    action || null);
}

export function errorBox(err) {
  return h('div', { class: 'notice bad', role: 'alert' }, h('strong', null, 'Something went wrong. '), err.message || String(err));
}
