import { api } from './api.js';
import { h, trackName, empty, pageHead, errorBox } from './util.js';

export async function renderHealth(root) {
  const d = await api.get('/api/health');
  const topics = d.tracks.reduce((a, t) => a + t.topics, 0);
  const questions = d.tracks.reduce((a, t) => a + t.questions, 0);
  const stat = (label, value, sub) => h('div', { class: 'card stat' }, h('div', { class: 'label' }, label), h('div', { class: 'big' }, String(value)), sub ? h('div', { class: 'sub' }, sub) : null);
  const byFile = new Map();
  d.warnings.forEach((w) => byFile.set(w.file, [...(byFile.get(w.file) || []), w.message]));

  root.replaceChildren(
    pageHead('Health', 'What the app found on disk.'),
    h('div', { class: 'grid cols-3' },
      stat('Topics', topics, `${d.tracks.filter((t) => t.topics).length} of ${d.tracks.length} tracks have banks`),
      stat('Questions', questions),
      stat('Bank warnings', d.warnings.length, d.warnings.length ? `In ${byFile.size} file${byFile.size === 1 ? '' : 's'}` : 'All banks loaded cleanly')),
    d.demo ? h('p', { class: 'notice' }, 'Demo banks are on (QUIZ_DEMO=1): folders starting with an underscore are included.') : null,
    h('section', { class: 'card' }, h('h2', null, 'Banks per track'),
      h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Track'), ...['Topics', 'Questions', 'Multiple choice', 'Short', 'Code', 'Written', 'Planned hours']
          .map((c) => h('th', { scope: 'col', class: 'r' }, c)))),
        h('tbody', null, d.tracks.map((t) => h('tr', null, h('td', null, h('a', { href: `#/track/${t.track}` }, trackName(t.track))),
          ...[t.topics, t.questions, t.types.mcq, t.types.short, t.types.code, t.types.explain, t.est_hours].map((v) => h('td', { class: 'r' }, String(v))))))))),
    h('section', { class: 'card' }, h('h2', null, 'Bank warnings'),
      d.warnings.length
        ? h('ul', { class: 'list' }, [...byFile].map(([file, messages]) => h('li', { style: 'display:block' },
          h('div', { class: 'title mono' }, file), h('ul', { class: 'sub', style: 'margin-top:4px;display:grid;gap:4px' }, messages.map((m) => h('li', null, m))))))
        : empty('No warnings', 'Banks that are missing, unreadable or break the schema are listed here. Run python quiz/validate.py for the full check, which also runs every code solution.')),
    h('section', { class: 'card' }, h('h2', null, 'Files'),
      h('table', null, h('tbody', null,
        [['Quiz banks', d.paths.banks], ['Sessions', d.paths.sessions], ['Attempts', d.paths.attempts]].map(([k, v]) =>
          h('tr', null, h('td', { style: 'width:160px' }, k), h('td', { class: 'mono' }, v)))))));
}

export async function renderSettings(root) {
  const cfg = await api.get('/api/settings');
  const num = (value, min, max, step = 1) => h('input', { type: 'number', min, max, step, required: true, value });
  const weekday = num(cfg.target_weekday_min, 1, 1440);
  const weekend = num(cfg.target_weekend_min, 1, 1440);
  const cooldown = num(cfg.cooldown_hours, 0, 720, 0.5);
  const first = num(cfg.recheck_days[0], 1, 3650);
  const later = num(cfg.recheck_days[1] ?? cfg.recheck_days[0], 1, 3650);
  const status = h('div', { 'aria-live': 'polite' });
  const form = h('form', { class: 'stack-2', style: 'max-width:560px', onsubmit: async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/settings', {
        target_weekday_min: Number(weekday.value), target_weekend_min: Number(weekend.value),
        cooldown_hours: Number(cooldown.value), recheck_days: [Number(first.value), Number(later.value)],
      });
      status.replaceChildren(h('p', { class: 'notice' }, 'Saved.'));
    } catch (err) {
      status.replaceChildren(errorBox(err));
    }
  } },
  h('div', { class: 'grid cols-2' },
    h('label', { class: 'field' }, 'Weekday target (minutes)', weekday),
    h('label', { class: 'field' }, 'Weekend target (minutes)', weekend)),
  h('label', { class: 'field' }, 'Lock after a failed attempt (hours)', cooldown),
  h('div', { class: 'grid cols-2' },
    h('label', { class: 'field' }, 'First re-check after a pass (days)', first),
    h('label', { class: 'field' }, 'Later re-checks (days)', later)),
  h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Save settings')), status);
  root.replaceChildren(pageHead('Settings', 'Stored in dashboard/data/settings.json.'), h('section', { class: 'card' }, form));
}
