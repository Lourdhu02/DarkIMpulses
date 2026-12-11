import { api } from './api.js';
import * as timer from './timer.js';
import {
  h, TRACKS, trackOf, trackName, pill, quizHref, fmtClock, fmtDuration, fmtDate, fmtDateTime, fmtLongDate,
  empty, progress, pageHead, errorBox,
} from './util.js';

function topicSelect(index, track, value) {
  const select = h('select', { id: 'timer-topic' }, h('option', { value: '' }, 'No specific topic'));
  for (const t of (index[track] || [])) select.append(h('option', { value: t.topic }, t.title));
  select.value = value || '';
  return select;
}

export async function render(root) {
  let unsubscribe = null;
  await draw(root, (fn) => {
    if (unsubscribe) unsubscribe();
    unsubscribe = timer.subscribe(fn);
  });
  return () => unsubscribe && unsubscribe();
}

async function draw(root, watch) {
  const [view, topics] = await Promise.all([api.get('/api/overview'), api.get('/api/topics')]);
  const index = topics.tracks;
  const titles = {};
  Object.values(index).flat().forEach((t) => { titles[t.topic] = t.title; });
  timer.set(view.timer);

  const reload = () => draw(root, watch).catch((err) => root.replaceChildren(errorBox(err)));
  const timerCard = h('section', { class: 'card stack-2', 'aria-labelledby': 'timer-h' });
  let lastKey = '';
  let pending = { track: '', topic: '', note: '' };
  const preset = sessionStorage.getItem('timer-preset');
  if (preset) {
    sessionStorage.removeItem('timer-preset');
    try { pending = { ...pending, ...JSON.parse(preset) }; } catch (err) { pending.track = ''; }
  }

  async function act(fn) {
    const box = timerCard.querySelector('.timer-error');
    try {
      const out = await fn();
      if (out && out.timer) { timer.set(out.timer); await reload(); } else { timer.set(out); }
    } catch (err) {
      if (box) { box.textContent = err.message; box.hidden = false; }
    }
  }

  function drawTimer(t) {
    const key = `${t.active}|${t.running}|${t.track}|${t.topic}`;
    if (key === lastKey) {
      const clock = timerCard.querySelector('.clock');
      if (clock) clock.textContent = fmtClock(t.elapsed || 0);
      return;
    }
    lastKey = key;
    const head = h('h2', { id: 'timer-h', class: 'label' }, 'Study timer');
    const error = h('p', { class: 'notice bad timer-error', role: 'alert', hidden: true });
    if (!t.active) {
      const track = h('select', { id: 'timer-track' }, h('option', { value: '' }, 'Choose a track'),
        TRACKS.map((x) => h('option', { value: x.id }, x.name)));
      track.value = pending.track;
      const topicWrap = h('label', { class: 'field wide' }, 'Topic (optional)', topicSelect(index, pending.track, pending.topic));
      track.addEventListener('change', () => {
        topicWrap.replaceChildren('Topic (optional)', topicSelect(index, track.value, ''));
      });
      const note = h('input', { type: 'text', id: 'timer-note', maxlength: 200, value: pending.note, placeholder: 'What are you working on?' });
      const form = h('form', { class: 'form-grid', onsubmit: (e) => {
        e.preventDefault();
        act(() => api.post('/api/timer/start', { track: track.value, topic: timerCard.querySelector('#timer-topic').value || null, note: note.value }));
      } },
      h('label', { class: 'field wide' }, 'Track', track), topicWrap,
      h('label', { class: 'field wide' }, 'Note (optional)', note),
      h('div', { class: 'full row' }, h('button', { class: 'btn btn-primary', type: 'submit' }, 'Start session')));
      timerCard.replaceChildren(head, h('div', { class: 'clock paused', role: 'timer' }, '00:00:00'), form, error);
      return;
    }
    const what = h('p', { class: 'row' }, trackName(t.track), t.topic ? h('span', { class: 'muted' }, '· ' + (titles[t.topic] || t.topic)) : null,
      t.note ? h('span', { class: 'muted' }, '· ' + t.note) : null);
    const buttons = h('div', { class: 'row' },
      t.running
        ? h('button', { class: 'btn', type: 'button', onclick: () => act(() => api.post('/api/timer/pause')) }, 'Pause')
        : h('button', { class: 'btn btn-primary', type: 'button', onclick: () => act(() => api.post('/api/timer/resume')) }, 'Resume'),
      h('button', { class: `btn${t.running ? ' btn-primary' : ''}`, type: 'button', onclick: () => act(() => api.post('/api/timer/stop')) }, 'Stop and save'),
      h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => act(() => api.post('/api/timer/stop', { discard: true })) }, 'Discard'));
    timerCard.replaceChildren(head,
      h('div', { class: `clock${t.running ? '' : ' paused'}`, role: 'timer', 'aria-label': 'Elapsed time' }, fmtClock(t.elapsed)),
      what, h('p', { class: 'sub' }, t.running ? `Started ${fmtDateTime(t.started)}. The server keeps time, so reloading is safe.` : 'Paused.'),
      buttons, error);
  }

  const today = view.today;
  const left = Math.max(0, today.target - today.minutes);
  const minutesCard = h('section', { class: 'card stack-2' },
    h('h2', { class: 'label' }, 'Studied today'),
    h('div', { class: 'big' }, String(Math.round(today.minutes)), h('small', null, `of ${today.target} min`)),
    progress(today.minutes, today.target, today.minutes >= today.target ? '#a3be8c' : null),
    h('p', { class: 'sub' }, left > 0 ? `${Math.ceil(left)} min to reach today's target.` : 'Target reached.',
      ` This week: ${fmtDuration(today.week_minutes * 60)}.`));
  const streakCard = h('section', { class: 'card stack-2' },
    h('h2', { class: 'label' }, 'Current streak'),
    h('div', { class: 'big' }, String(today.streak), h('small', null, today.streak === 1 ? 'day' : 'days')),
    h('p', { class: 'sub' }, today.streak
      ? `Longest so far: ${today.longest_streak} days. A day counts once you log a minute or finish a quiz.`
      : 'Log at least a minute of study or finish a quiz today to start a streak.'));

  const reviews = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, 'Due reviews'),
    h('span', { class: 'num' }, String(view.due_reviews.length))));
  if (view.due_reviews.length) {
    reviews.append(h('ul', { class: 'list' }, view.due_reviews.slice(0, 12).map((r) => h('li', null,
      h('div', null, h('div', { class: 'title' }, r.name || r.id), h('div', { class: 'sub' }, `${r.kind} · ${r.source}`)),
      h('span', { class: 'sub' }, r.overdue_days ? `${r.overdue_days} d overdue` : 'Due today')))));
    if (view.due_reviews.length > 12) reviews.append(h('p', { class: 'sub', style: 'margin-top:16px' }, `And ${view.due_reviews.length - 12} more.`));
  } else {
    reviews.append(empty('Nothing due', 'Rows show up here when their next review date arrives in the review and rebuild files: dsa, system-design, postgresql and bash review.csv, ai and python rebuild.csv.'));
  }

  const recheck = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, 'Quizzes due for a re-check'),
    h('span', { class: 'num' }, String(view.recheck.length))));
  if (view.recheck.length) {
    recheck.append(h('ul', { class: 'list' }, view.recheck.map((r) => h('li', null,
      h('div', null, h('div', { class: 'title' }, r.title), h('div', { class: 'sub row' }, trackName(r.track), `· due since ${fmtDate(r.recheck_on)}`)),
      h('a', { class: 'btn btn-small', href: quizHref(r.topic) }, 'Start quiz')))));
  } else {
    recheck.append(empty('No re-checks waiting', 'A passed topic comes back here 30 days after the pass, then every 90 days.'));
  }

  const hasTopics = view.tracks.some((t) => t.total);
  const next = h('section', { class: 'card' }, h('h2', null, 'Next topic per track'));
  if (hasTopics) {
    next.append(h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null, ['Track', 'Next topic', 'Status', 'Estimate', ''].map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', null, view.tracks.map((t) => {
        const n = t.next;
        if (!t.total) return h('tr', null, h('td', null, trackName(t.track)), h('td', { class: 'muted', colspan: 4 }, 'No quiz banks yet'));
        if (!n) return h('tr', null, h('td', null, trackName(t.track)), h('td', { class: 'muted', colspan: 4 }, 'Every topic passed'));
        return h('tr', null,
          h('td', null, trackName(t.track)),
          h('td', null, h('a', { class: 'title', href: `#/track/${t.track}` }, n.title), h('div', { class: 'sub' }, n.phase)),
          h('td', null, pill(n.status)),
          h('td', { class: 'r' }, `${n.est_hours} h`),
          h('td', { class: 'actions' },
            h('button', { class: 'btn btn-small', type: 'button', onclick: () => {
              if (timer.current().active) return;
              pending = { track: t.track, topic: n.topic, note: '' };
              lastKey = '';
              drawTimer(timer.current());
              timerCard.querySelector('button[type=submit]').focus();
            } }, 'Study'),
            n.locked_until
              ? h('span', { class: 'sub', style: 'margin-left:8px' }, `Locked until ${fmtDateTime(n.locked_until)}`)
              : h('a', { class: 'btn btn-small', href: quizHref(n.topic) }, 'Start quiz')));
      })))));
  } else {
    next.append(empty('No quiz banks found', 'Add a bank at quiz/banks/<track>/<NN>-<slug>.json (the format is in quiz/SCHEMA.md), or restart with QUIZ_DEMO=1 to load the sample bank.',
      h('a', { class: 'btn btn-small', href: '#/health' }, 'Open health')));
  }

  root.replaceChildren(
    pageHead('Today', fmtLongDate(today.date)),
    view.warnings ? h('p', { class: 'notice warn' }, `${view.warnings} bank warning${view.warnings === 1 ? '' : 's'}. `, h('a', { href: '#/health' }, 'Review in health')) : null,
    h('div', { class: 'grid cols-today' }, timerCard, minutesCard, streakCard),
    h('div', { class: 'grid cols-2' }, reviews, recheck),
    next);
  watch(drawTimer);
}
