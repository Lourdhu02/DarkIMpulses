import { api } from './api.js';
import { h, md, pill, trackName, quizHref, fmtDuration, fmtDateTime, fmtDate, fmtScore, pageHead } from './util.js';

const TYPE_LABEL = { mcq: 'Multiple choice', short: 'Short answer', code: 'Code', explain: 'Written answer' };

function mark(correct) {
  if (correct >= 1) return h('span', { class: 'mark full' }, 'Correct');
  if (correct > 0) return h('span', { class: 'mark part' }, `Partly (${Math.round(correct * 100)}%)`);
  return h('span', { class: 'mark' }, 'Wrong');
}

const block = (label, body, code) => h('div', { class: 'stack' }, h('div', { class: 'label' }, label),
  h('div', { class: `answer-block${code ? ' code' : ''}` }, body));

function body(q) {
  if (q.type === 'mcq') {
    return h('ul', { class: 'opt-review' }, q.options.map((opt, i) => h('li', { class: i === q.answer ? 'right' : i === q.chosen ? 'wrong' : null },
      md(opt), i === q.answer ? h('span', { class: 'sub' }, i === q.chosen ? 'Correct answer, your choice' : 'Correct answer')
        : i === q.chosen ? h('span', { class: 'sub' }, 'Your choice') : null)),
    q.chosen === null ? h('li', { class: 'sub' }, 'You did not choose an option.') : null);
  }
  if (q.type === 'short') {
    return [block('Your answer', q.your_answer || 'No answer given.'),
      block(q.match === 'regex' ? 'Accepted pattern' : 'Accepted answer', q.accept.map(String).join('   or   '))];
  }
  if (q.type === 'code') {
    const passed = q.tests.filter((t) => t.passed).length;
    return [block('Your code', q.your_answer || 'No answer given.', true),
      h('div', { class: 'stack' }, h('div', { class: 'label' }, `Tests: ${passed} of ${q.tests.length} passed`),
        h('div', { class: 'table-wrap' }, h('table', null, h('tbody', null, q.tests.map((t) => h('tr', null,
          h('td', null, h('code', null, t.expr)),
          h('td', null, 'expects ', h('code', null, JSON.stringify(t.expected))),
          h('td', null, t.passed ? 'Passed' : `Failed${t.error ? ': ' + t.error : ''}`))))))),
      block('Reference solution', q.solution, true)];
  }
  return [block('Your answer', q.your_answer || 'No answer given.'), block('Model answer', md(q.model_answer)),
    h('div', { class: 'stack' }, h('div', { class: 'label' }, 'Rubric'),
      h('ul', null, q.rubric.map((p, i) => h('li', { class: 'check', style: 'cursor:default' },
        h('input', { type: 'checkbox', checked: q.ticked.includes(i), disabled: true, 'aria-label': q.ticked.includes(i) ? 'Covered' : 'Not covered' }), md(p)))))];
}

export async function render(root, id) {
  const data = await api.get(`/api/attempts/${encodeURIComponent(id)}`);
  const a = data.attempt;
  const st = data.state;
  const per = Object.fromEntries(a.per_question.map((p) => [p.id, p]));
  const notes = [];
  if (a.status === 'violation') notes.push(h('p', { class: 'notice bad' }, h('strong', null, 'Violation: '), `${a.violation}. The attempt ended immediately and counts as a fail.`));
  if (a.status === 'timeout') notes.push(h('p', { class: 'notice bad' }, 'The answers arrived after the server deadline, so the attempt counts as a fail.'));
  if (a.status === 'abandoned') notes.push(h('p', { class: 'notice bad' }, 'The attempt was never submitted and the deadline passed, so it counts as a fail.'));
  if (st && st.locked_until) notes.push(h('p', { class: 'notice warn' }, `This topic is locked until ${fmtDateTime(st.locked_until)}.`));
  if (a.passed && st && st.recheck_on) notes.push(h('p', { class: 'notice' }, `Passed. A re-check falls due on ${fmtDate(st.recheck_on)}.`));

  const summary = h('div', { class: 'grid cols-4' },
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Score'), h('div', { class: 'big' }, fmtScore(a.score)), h('div', null, pill(a.status))),
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Pass mark'), h('div', { class: 'big' }, data.pass_mark ? `${data.pass_mark}%` : '–')),
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Time taken'), h('div', { class: 'big', style: 'font-size:24px' }, fmtDuration(a.duration_s))),
    h('div', { class: 'card stat' }, h('div', { class: 'label' }, 'Finished'), h('div', { class: 'big', style: 'font-size:24px' }, fmtDate(a.finished)), h('div', { class: 'sub' }, fmtDateTime(a.finished).split(', ')[1])));

  const cards = data.questions.map((q, i) => {
    const p = per[q.id] || { correct: 0, seconds: 0, difficulty: '' };
    return h('section', { class: 'card review-q' },
      h('div', { class: 'row between' },
        h('h2', null, `Question ${i + 1}`),
        h('div', { class: 'row' }, mark(p.correct), h('span', { class: 'sub' }, `· ${TYPE_LABEL[q.type]} · level ${p.difficulty} · ${fmtDuration(p.seconds)}`))),
      md(q.prompt), body(q),
      q.explain ? h('div', { class: 'notice' }, h('strong', null, 'Why: '), md(q.explain)) : null);
  });

  const canRetry = st && !st.locked_until && data.attempt.topic;
  root.replaceChildren(
    pageHead(data.title, null,
      h('div', { class: 'row' }, canRetry && !a.passed ? h('a', { class: 'btn', href: quizHref(a.topic) }, 'Try again') : null,
        h('a', { class: 'btn btn-primary', href: `#/track/${a.track}` }, 'Back to track')),
      h('span', { class: 'crumb row' }, trackName(a.track), '· quiz result')),
    ...notes, summary,
    ...(cards.length ? [h('h2', null, 'Question review'), ...cards] : []));
}
