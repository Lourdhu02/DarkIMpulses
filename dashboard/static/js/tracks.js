import { api } from './api.js';
import {
  h, trackOf, trackName, pill, quizHref, fmtHours, fmtDuration, fmtDate, fmtDateTime, fmtScore, empty, progress, pageHead,
} from './util.js';

export async function renderList(root) {
  const view = await api.get('/api/overview');
  const cards = view.tracks.map((t) => {
    const info = trackOf(t.track);
    return h('a', { class: 'card track-card', href: `#/track/${t.track}`, style: `--track:${info.color}`, 'aria-label': `${info.name}, ${Math.round(t.mastery)} percent mastery` },
      h('div', { class: 'row between' }, h('h2', null, info.name), h('span', { class: 'sub' }, `${t.passed} of ${t.total} topics`)),
      h('div', null, h('div', { class: 'big' }, `${Math.round(t.mastery)}%`), h('div', { class: 'label' }, 'Mastery')),
      h('div', { class: 'stack' },
        h('div', { class: 'row between sub' }, h('span', null, 'Hours logged'), h('span', { class: 'num' }, `${fmtHours(t.hours)} of ${t.est_hours} h`)),
        progress(t.hours, t.est_hours, info.color, true)),
      t.total
        ? h('div', { class: 'stack' }, t.phases.map((p) => h('div', { class: 'phase-row' },
          h('div', { class: 'row between' }, h('span', null, p.name), h('span', { class: 'num' }, `${p.passed}/${p.total}`)),
          progress(p.passed, p.total, info.color, true))))
        : h('p', { class: 'sub' }, `No banks yet. Add one under quiz/banks/${t.track}/.`));
  });
  root.replaceChildren(
    pageHead('Tracks', 'A topic counts as done only when its quiz is passed.'),
    h('div', { class: 'grid cols-4' }, cards));
}

function action(t) {
  if (t.locked_until) return h('span', { class: 'sub' }, `Locked until ${fmtDateTime(t.locked_until)}`);
  const label = t.status === 'recheck_due' ? 'Start re-check' : t.status === 'passed' ? 'Retake quiz' : 'Start quiz';
  return h('a', { class: `btn btn-small${t.status === 'passed' ? ' btn-quiet' : ''}`, href: quizHref(t.topic) }, label);
}

export async function renderDetail(root, track) {
  const t = await api.get(`/api/track/${encodeURIComponent(track)}`);
  const info = trackOf(t.track);
  const stats = h('div', { class: 'grid cols-4' },
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Mastery'), h('div', { class: 'big' }, `${Math.round(t.mastery)}%`), progress(t.passed, t.total, info.color, true)),
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Topics passed'), h('div', { class: 'big' }, String(t.passed), h('small', null, `of ${t.total}`))),
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Hours logged'), h('div', { class: 'big' }, (Math.round(t.hours * 10) / 10).toFixed(1), h('small', null, `of ${t.est_hours} h planned`))),
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Questions in banks'), h('div', { class: 'big' }, String(t.questions))));
  const sections = t.phases.map((p) => h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', null, p.name), h('span', { class: 'sub' }, `${p.passed} of ${p.total} passed`)),
    h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null,
        h('th', { scope: 'col', style: 'width:40px' }, '#'), h('th', { scope: 'col' }, 'Topic'), h('th', { scope: 'col' }, 'Status'),
        h('th', { scope: 'col', class: 'r' }, 'Best'), h('th', { scope: 'col', class: 'r' }, 'Attempts'),
        h('th', { scope: 'col', class: 'r' }, 'Time spent'), h('th', { scope: 'col', class: 'r' }, 'Estimate'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Quiz')))),
      h('tbody', null, p.topics.map((x) => h('tr', null,
        h('td', { class: 'r', style: 'text-align:left' }, String(x.order)),
        h('td', null, h('div', { class: 'title' }, x.title),
          h('div', { class: 'sub' }, [x.plan_ref, `${x.draw} of ${x.questions} questions`, `${x.time_limit_min} min`,
            x.status === 'passed' && x.recheck_on ? `re-check ${fmtDate(x.recheck_on)}` : null].filter(Boolean).join(' · '))),
        h('td', null, pill(x.status)),
        h('td', { class: 'r' }, fmtScore(x.best)),
        h('td', { class: 'r' }, String(x.attempts)),
        h('td', { class: 'r' }, x.seconds ? fmtDuration(x.seconds) : '–'),
        h('td', { class: 'r' }, `${x.est_hours} h`),
        h('td', { class: 'actions' }, action(x)))))))));
  root.replaceChildren(
    pageHead(info.name, null, null, h('a', { class: 'crumb', href: '#/tracks' }, 'Tracks /')),
    stats,
    ...(sections.length ? sections : [h('div', { class: 'card' }, empty('No topics in this track yet',
      `Add a bank at quiz/banks/${t.track}/<NN>-<slug>.json. The format is described in quiz/SCHEMA.md; check it with python quiz/validate.py quiz/banks/${t.track}.`))]));
}
