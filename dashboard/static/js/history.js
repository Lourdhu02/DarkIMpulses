import { api } from './api.js';
import {
  h, TRACKS, trackName, pill, fmtDuration, fmtDate, fmtTime, fmtDateTime, fmtScore, empty, pageHead, errorBox,
} from './util.js';

const pad = (n) => String(n).padStart(2, '0');

export async function render(root) {
  const [sessionData, attemptData, topicData] = await Promise.all([
    api.get('/api/sessions'), api.get('/api/attempts'), api.get('/api/topics')]);
  const index = topicData.tracks;
  const titles = {};
  Object.values(index).flat().forEach((t) => { titles[t.topic] = t.title; });
  let sessions = sessionData.sessions;
  let editing = null;

  const now = new Date();
  const date = h('input', { type: 'date', required: true });
  const time = h('input', { type: 'time', required: true });
  const minutes = h('input', { type: 'number', min: 1, max: 1440, step: 1, required: true, placeholder: '45' });
  const track = h('select', { required: true }, h('option', { value: '' }, 'Choose a track'), TRACKS.map((t) => h('option', { value: t.id }, t.name)));
  const topic = h('select', null);
  const note = h('input', { type: 'text', maxlength: 200 });
  const save = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Add session');
  const cancel = h('button', { class: 'btn', type: 'button', hidden: true }, 'Cancel');
  const formError = h('div');
  const formTitle = h('h2', null, 'Add a session by hand');

  function fillTopics(selected) {
    topic.replaceChildren(h('option', { value: '' }, 'No specific topic'),
      ...(index[track.value] || []).map((t) => h('option', { value: t.topic }, t.title)));
    if (selected && !titles[selected]) topic.append(h('option', { value: selected }, selected));
    topic.value = selected || '';
  }

  function resetForm() {
    editing = null;
    date.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    time.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    minutes.value = '';
    note.value = '';
    track.value = '';
    fillTopics('');
    save.textContent = 'Add session';
    formTitle.textContent = 'Add a session by hand';
    cancel.hidden = true;
    formError.replaceChildren();
  }

  track.addEventListener('change', () => fillTopics(''));
  cancel.addEventListener('click', resetForm);

  const form = h('form', { class: 'form-grid', onsubmit: async (e) => {
    e.preventDefault();
    const body = { track: track.value, topic: topic.value || null, start: `${date.value}T${time.value}:00`, minutes: Number(minutes.value), note: note.value };
    try {
      if (editing) await api.put(`/api/sessions/${editing}`, body);
      else await api.post('/api/sessions', body);
      sessions = (await api.get('/api/sessions')).sessions;
      resetForm();
      drawSessions();
    } catch (err) {
      formError.replaceChildren(errorBox(err));
    }
  } },
  h('label', { class: 'field' }, 'Date', date), h('label', { class: 'field' }, 'Start time', time),
  h('label', { class: 'field' }, 'Minutes', minutes), h('label', { class: 'field' }, 'Track', track),
  h('label', { class: 'field wide' }, 'Topic (optional)', topic),
  h('label', { class: 'field', style: 'grid-column: span 4' }, 'Note (optional)', note),
  h('div', { class: 'row', style: 'grid-column: span 2; justify-content: flex-end' }, cancel, save));

  const tableHost = h('div');

  function drawSessions() {
    if (!sessions.length) {
      tableHost.replaceChildren(empty('No sessions yet', 'Start the timer on the Today page, or add a past session with the form above.'));
      return;
    }
    const total = sessions.reduce((a, x) => a + (x.seconds || 0), 0);
    tableHost.replaceChildren(
      h('p', { class: 'sub', style: 'margin-bottom:16px' }, `${sessions.length} sessions, ${fmtDuration(total)} in total.${sessions.length > 300 ? ' Showing the latest 300.' : ''}`),
      h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Date'), h('th', { scope: 'col' }, 'Start'), h('th', { scope: 'col' }, 'Track'),
          h('th', { scope: 'col' }, 'Topic'), h('th', { scope: 'col', class: 'r' }, 'Duration'), h('th', { scope: 'col' }, 'Note'),
          h('th', { scope: 'col' }, 'Source'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Actions')))),
        h('tbody', null, sessions.slice(0, 300).map((x) => {
          const del = h('button', { class: 'btn btn-small btn-quiet', type: 'button' }, 'Delete');
          del.addEventListener('click', async () => {
            if (del.dataset.armed !== '1') {
              del.dataset.armed = '1';
              del.textContent = 'Confirm delete';
              del.classList.replace('btn-quiet', 'btn-danger');
              setTimeout(() => {
                del.dataset.armed = '';
                del.textContent = 'Delete';
                del.classList.replace('btn-danger', 'btn-quiet');
              }, 4000);
              return;
            }
            try {
              await api.del(`/api/sessions/${x.id}`);
              sessions = sessions.filter((y) => y.id !== x.id);
              if (editing === x.id) resetForm();
              drawSessions();
            } catch (err) {
              formError.replaceChildren(errorBox(err));
            }
          });
          const edit = h('button', { class: 'btn btn-small btn-quiet', type: 'button', onclick: () => {
            editing = x.id;
            date.value = x.start.slice(0, 10);
            time.value = x.start.slice(11, 16);
            minutes.value = Math.max(1, Math.round(x.seconds / 60));
            track.value = x.track;
            fillTopics(x.topic);
            note.value = x.note || '';
            save.textContent = 'Save changes';
            formTitle.textContent = `Edit session from ${fmtDateTime(x.start)}`;
            cancel.hidden = false;
            date.focus();
          } }, 'Edit');
          return h('tr', null,
            h('td', null, fmtDate(x.start)), h('td', { class: 'r', style: 'text-align:left' }, fmtTime(x.start)),
            h('td', null, trackName(x.track)), h('td', null, x.topic ? (titles[x.topic] || x.topic) : h('span', { class: 'muted' }, '–')),
            h('td', { class: 'r' }, fmtDuration(x.seconds)), h('td', null, x.note || ''),
            h('td', { class: 'muted' }, x.source === 'timer' ? 'Timer' : 'Manual'), h('td', { class: 'actions' }, edit, del));
        })))));
  }

  const attempts = attemptData.attempts;
  const attemptsCard = h('section', { class: 'card' }, h('h2', null, 'Quiz attempts'),
    attempts.length
      ? h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Finished'), h('th', { scope: 'col' }, 'Topic'), h('th', { scope: 'col' }, 'Track'),
          h('th', { scope: 'col' }, 'Result'), h('th', { scope: 'col', class: 'r' }, 'Score'), h('th', { scope: 'col', class: 'r' }, 'Time taken'),
          h('th', { scope: 'col' }, 'Violation'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Actions')))),
        h('tbody', null, attempts.slice(0, 300).map((a) => h('tr', null,
          h('td', null, fmtDateTime(a.finished)), h('td', null, h('span', { class: 'title' }, a.title)), h('td', null, trackName(a.track)),
          h('td', null, pill(a.status)), h('td', { class: 'r' }, fmtScore(a.score)), h('td', { class: 'r' }, fmtDuration(a.duration_s)),
          h('td', { class: 'muted' }, a.violation || ''),
          h('td', { class: 'actions' }, h('a', { class: 'btn btn-small btn-quiet', href: `#/result/${a.id}` }, 'Review')))))))
      : empty('No attempts yet', 'Open a track and start a quiz. Every attempt, including violations, is listed here.',
        h('a', { class: 'btn btn-small', href: '#/tracks' }, 'Open tracks')));

  resetForm();
  drawSessions();
  root.replaceChildren(pageHead('History', 'Every study session and quiz attempt.'),
    h('section', { class: 'card stack-2' }, formTitle, form, formError),
    h('section', { class: 'card' }, h('h2', null, 'Sessions'), tableHost),
    attemptsCard);
}
