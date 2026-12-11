import { api } from './api.js';
import { h, TRACKS, trackOf, trackName, quizHref, fmtDate, fmtScore, empty, pageHead } from './util.js';
import { heatmap, heatLegend, stackedBars, trackLegend, lineChart, radar, hbars, figure } from './charts.js';

const LEVELS = { 1: 'Level 1 · recall', 2: 'Level 2 · apply', 3: 'Level 3 · reason' };
const TYPES = { mcq: 'Multiple choice', short: 'Short answer', code: 'Code', explain: 'Written answer' };

const stat = (label, value, sub) => h('div', { class: 'card stat' }, h('div', { class: 'label' }, label),
  h('div', { class: 'big' }, value), sub ? h('div', { class: 'sub' }, sub) : null);

function accuracyRows(rows, names) {
  return rows.map((r) => ({
    label: names[r.key] || r.key,
    value: r.accuracy || 0,
    text: r.n ? `${r.accuracy}% of ${r.n}` : 'No answers',
    color: r.accuracy === null ? null : r.accuracy >= 80 ? '#a3be8c' : r.accuracy >= 50 ? '#ebcb8b' : '#bf616a',
  }));
}

export async function render(root) {
  const d = await api.get('/api/analytics');
  const graded = (d.attempts.by_status.passed || 0) + (d.attempts.by_status.failed || 0);
  const passRate = graded ? Math.round((100 * (d.attempts.by_status.passed || 0)) / graded) : null;
  const activeDays = d.heatmap.filter((x) => x.minutes > 0).length;
  const anyTime = d.totals.sessions > 0;
  const usedTracks = TRACKS.filter((t) => d.weeks.some((w) => w.hours[t.id] > 0)).map((t) => t.id);

  const stats = h('div', { class: 'grid cols-4' },
    stat('Hours logged', d.totals.hours.toFixed(1), `${d.totals.sessions} sessions, ${activeDays} active days in 26 weeks`),
    stat('Quiz attempts', String(d.attempts.total), graded ? `${graded} graded` : 'None graded yet'),
    stat('Pass rate', passRate === null ? '–' : `${passRate}%`, 'Of graded attempts'),
    stat('Violations', String(d.violations.total), `${d.violations.last_30_days} in the last 30 days`));

  const heat = figure('Activity', 'Minutes studied per day, last 26 weeks',
    anyTime ? heatmap(d.heatmap) : empty('No study time yet', 'Start the timer on the Today page, or add a past session under History.'),
    { legend: anyTime ? heatLegend() : null,
      table: anyTime ? [['Date', 'Minutes'], d.heatmap.filter((x) => x.minutes > 0).reverse().map((x) => [fmtDate(x.date), String(x.minutes)])] : null });

  const weekly = figure('Hours per week', 'By track, last 12 weeks',
    usedTracks.length ? stackedBars(d.weeks) : empty('Nothing logged in the last 12 weeks', 'Sessions are stacked by track here once you log time.'),
    { legend: usedTracks.length ? trackLegend(usedTracks) : null,
      table: usedTracks.length ? [['Week of', ...usedTracks.map((t) => trackOf(t).name), 'Total'],
        d.weeks.map((w) => [fmtDate(w.week_start), ...usedTracks.map((t) => w.hours[t].toFixed(1)),
          Object.values(w.hours).reduce((a, b) => a + b, 0).toFixed(1)])] : null });

  const trend = figure('Quiz score trend', `Last ${d.trend.length || ''} graded attempts, oldest first`.replace('  ', ' '),
    d.trend.length ? lineChart(d.trend) : empty('No graded attempts yet', 'Take a quiz from a track page. Each graded attempt adds a point here.'),
    { table: d.trend.length ? [['Date', 'Topic', 'Score', 'Result'],
      d.trend.slice().reverse().map((p) => [fmtDate(p.finished), p.title, fmtScore(p.score), p.passed ? 'Passed' : 'Failed'])] : null });

  const skill = figure('Skill radar', 'Mastery per track: topics passed out of all topics', radar(d.radar),
    { table: [['Track', 'Mastery', 'Topics passed'], d.radar.map((r) => [trackOf(r.track).name, `${r.mastery}%`, `${r.passed} of ${r.total}`])] });

  const hasAnswers = d.by_type.some((r) => r.n);
  const byLevel = figure('Accuracy by difficulty', 'Share of marks earned in graded attempts',
    hasAnswers ? hbars(accuracyRows(d.by_difficulty, LEVELS), 140) : empty('No answers yet', 'Accuracy per difficulty level appears after your first graded quiz.'));
  const byType = figure('Accuracy by question type', 'Share of marks earned in graded attempts',
    hasAnswers ? hbars(accuracyRows(d.by_type, TYPES), 140) : empty('No answers yet', 'Accuracy per question type appears after your first graded quiz.'));

  const weakest = h('section', { class: 'card' }, h('h2', null, 'Weakest topics'),
    d.weakest.length
      ? h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Topic'), h('th', { scope: 'col' }, 'Track'),
          h('th', { scope: 'col', class: 'r' }, 'Latest score'), h('th', { scope: 'col', class: 'r' }, 'Attempts'), h('th', { scope: 'col' }, 'Last tried'))),
        h('tbody', null, d.weakest.map((w) => h('tr', null,
          h('td', null, w.available ? h('a', { class: 'title', href: quizHref(w.topic) }, w.title) : h('span', { class: 'title' }, w.title)),
          h('td', null, trackName(w.track)), h('td', { class: 'r' }, fmtScore(w.score)), h('td', { class: 'r' }, String(w.attempts)),
          h('td', null, fmtDate(w.finished)))))))
      : empty('Nothing to rank yet', 'Topics are ranked by their most recent graded score, lowest first.'));

  const pace = h('section', { class: 'card' }, h('h2', null, 'Pace projection'),
    h('p', { class: 'sub', style: 'margin:-8px 0 16px' }, 'Estimated hours of topics not yet passed, divided by your average weekly hours over the last 4 weeks.'),
    h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Track'), h('th', { scope: 'col', class: 'r' }, 'Hours left'),
        h('th', { scope: 'col', class: 'r' }, 'Hours per week'), h('th', { scope: 'col', class: 'r' }, 'Weeks left'), h('th', { scope: 'col' }, 'Projected finish'))),
      h('tbody', null, d.pace.map((p) => h('tr', null,
        h('td', null, trackName(p.track)), h('td', { class: 'r' }, p.total ? p.remaining_hours.toFixed(1) : '–'),
        h('td', { class: 'r' }, p.weekly_hours.toFixed(1)), h('td', { class: 'r' }, p.weeks_left === null ? '–' : String(p.weeks_left)),
        h('td', null, !p.total ? h('span', { class: 'muted' }, 'No topics yet')
          : p.weeks_left === 0 ? 'Complete'
            : p.finish ? fmtDate(p.finish)
              : h('span', { class: 'muted' }, p.weekly_hours ? 'More than 10 years away' : 'Log time in this track to project'))))))));

  const violations = h('section', { class: 'card' }, h('h2', null, 'Recent violations'),
    d.violations.recent.length
      ? h('ul', { class: 'list' }, d.violations.recent.map((v) => h('li', null,
        h('div', null, h('div', { class: 'title' }, v.title), h('div', { class: 'sub' }, v.reason)), h('span', { class: 'sub' }, fmtDate(v.finished)))))
      : empty('None recorded', 'Attempts ended by leaving fullscreen, switching window or using the clipboard are listed here.'));

  root.replaceChildren(pageHead('Analytics', 'Hover or focus a mark for its value; every chart has a values table.'),
    stats, h('div', { class: 'grid cols-2' }, heat, weekly, trend, skill, byLevel, byType), pace,
    h('div', { class: 'grid cols-2' }, weakest, violations));
}
