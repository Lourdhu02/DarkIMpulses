import { api } from './api.js';
import { h, md, trackName, fmtCountdown, fmtDateTime, errorBox } from './util.js';

const TYPE_LABEL = { mcq: 'Multiple choice', short: 'Short answer', code: 'Code', explain: 'Written answer' };
const LEVEL_LABEL = { 1: 'Recall', 2: 'Apply', 3: 'Reason' };

function editorKeys(e) {
  const ta = e.target;
  const { selectionStart: start, selectionEnd: end, value } = ta;
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const before = value.slice(lineStart, start);
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    if (e.shiftKey) {
      const strip = Math.min(4, /^ */.exec(value.slice(lineStart))[0].length);
      if (strip) {
        ta.setRangeText('', lineStart, lineStart + strip, 'preserve');
      }
    } else {
      ta.setRangeText(' '.repeat(4 - (before.length % 4)), start, end, 'end');
    }
  } else if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    let indent = /^ */.exec(before)[0];
    if (before.trimEnd().endsWith(':')) indent += '    ';
    ta.setRangeText('\n' + indent, start, end, 'end');
  } else if (e.key === 'Backspace' && start === end && before.length && !before.trim()) {
    e.preventDefault();
    const strip = before.length % 4 || 4;
    ta.setRangeText('', start - strip, start, 'end');
  } else {
    return;
  }
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

export async function render(root, topicParam) {
  const topic = decodeURIComponent(topicParam);
  const page = h('div', { class: 'quiz' });
  root.replaceChildren(page);

  let attempt = null;
  let live = false;
  let idx = 0;
  let shownAt = 0;
  let endAt = 0;
  let tick = null;
  let guard = null;
  let channel = null;
  const answers = {};
  const times = {};

  const leaveFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  function disarm() {
    live = false;
    if (guard) guard.abort();
    guard = null;
    if (tick) clearInterval(tick);
    tick = null;
    if (channel) channel.close();
    channel = null;
  }

  function violate(reason) {
    if (!live) return;
    disarm();
    const body = JSON.stringify({ attempt_id: attempt.attempt_id, token: attempt.token, reason });
    fetch('/api/quiz/violation', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body })
      .catch(() => navigator.sendBeacon && navigator.sendBeacon('/api/quiz/violation', new Blob([body], { type: 'application/json' })));
    leaveFullscreen();
    showViolation(reason);
  }

  function arm() {
    live = true;
    guard = new AbortController();
    const opt = { signal: guard.signal, capture: true };
    const on = (target, type, fn) => target.addEventListener(type, fn, opt);
    on(document, 'fullscreenchange', () => { if (!document.fullscreenElement) violate('Left fullscreen'); });
    on(document, 'visibilitychange', () => { if (document.hidden) violate('Switched to another tab or window'); });
    on(window, 'blur', (e) => { if (e.target === window) violate('The quiz window lost focus'); });
    on(window, 'resize', () => { if (!document.fullscreenElement) violate('Window resized out of fullscreen'); });
    on(window, 'pagehide', () => violate('Page closed or reloaded'));
    for (const type of ['copy', 'cut', 'paste']) {
      on(document, type, (e) => { e.preventDefault(); violate(`Clipboard use (${type})`); });
    }
    on(document, 'contextmenu', (e) => { e.preventDefault(); violate('Opened the context menu'); });
    on(document, 'dragstart', (e) => e.preventDefault());
    on(document, 'drop', (e) => e.preventDefault());
    on(document, 'keyup', (e) => { if (e.key === 'PrintScreen') violate('Print Screen pressed'); });
    on(document, 'keydown', (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const mod = e.ctrlKey || e.metaKey;
      if (key === 'PrintScreen') { e.preventDefault(); violate('Print Screen pressed'); }
      else if (key === 'F12') { e.preventDefault(); violate('Developer tools shortcut (F12)'); }
      else if (mod && e.shiftKey && ['i', 'j', 'c'].includes(key)) { e.preventDefault(); violate(`Developer tools shortcut (Ctrl+Shift+${key.toUpperCase()})`); }
      else if (mod && key === 'u') { e.preventDefault(); violate('View source shortcut (Ctrl+U)'); }
      else if (mod && ['p', 's'].includes(key)) e.preventDefault();
      else if (e.altKey && key === 'n') { e.preventDefault(); go(idx + 1); }
      else if (e.altKey && key === 'p') { e.preventDefault(); go(idx - 1); }
    });
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel('quiz-proctor');
      channel.onmessage = () => violate('The app was opened in a second tab');
    }
    if (!document.fullscreenElement) violate('Left fullscreen');
  }

  function showError(err, info) {
    const locked = err.body && err.body.locked_until;
    page.replaceChildren(
      h('h1', null, err.code === 'violation' ? 'Attempt ended' : 'The quiz cannot start'),
      h('p', { class: 'notice bad', role: 'alert' }, err.message, locked ? ` It unlocks on ${fmtDateTime(locked)}.` : ''),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: info ? `#/track/${info.track}` : '#/tracks' }, 'Back to track')));
  }

  function showViolation(reason) {
    page.replaceChildren(
      h('h1', null, 'Attempt ended'),
      h('div', { class: 'notice bad', role: 'alert' }, h('strong', null, 'Rule broken: '), reason + '.'),
      h('p', null, 'The attempt is recorded as a violation and counts as a fail. The topic is locked for the cooldown period before you can try again.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-primary', href: `#/track/${attempt.track}` }, 'Back to track'),
        h('a', { class: 'btn', href: `#/result/${attempt.attempt_id}` }, 'View record')));
    page.querySelector('a').focus();
  }

  function showRules(info) {
    const st = info.state;
    const locked = st.locked_until;
    const error = h('p', { class: 'notice bad', role: 'alert', hidden: true });
    const start = h('button', { class: 'btn btn-primary', type: 'button', disabled: !!locked }, 'Enter fullscreen and start');
    start.addEventListener('click', async () => {
      start.disabled = true;
      error.hidden = true;
      try {
        await Promise.race([
          document.documentElement.requestFullscreen({ navigationUI: 'hide' }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
        ]);
        if (!document.fullscreenElement) throw new Error('not fullscreen');
      } catch (err) {
        leaveFullscreen();
        error.textContent = 'The browser refused fullscreen, so the quiz did not start. Allow fullscreen for this page and try again.';
        error.hidden = false;
        start.disabled = false;
        return;
      }
      try {
        attempt = await api.post('/api/quiz/start', { topic });
      } catch (err) {
        leaveFullscreen();
        showError(err, info);
        return;
      }
      endAt = performance.now() + attempt.seconds_left * 1000;
      attempt.questions.forEach((q) => { times[q.id] = 0; if (q.type === 'code') answers[q.id] = q.starter; });
      arm();
      if (!live) return;
      tick = setInterval(onTick, 250);
      showQuestion();
    });
    const kinds = Object.entries(info.types).map(([k, n]) => `${n} ${TYPE_LABEL[k].toLowerCase()}`).join(', ');
    page.replaceChildren(
      h('div', null, h('a', { class: 'crumb', href: `#/track/${info.track}` }, 'Back to track'), h('h1', null, info.title),
        h('p', { class: 'row', style: 'margin-top:8px' }, trackName(info.track), h('span', { class: 'muted' }, `· ${info.phase}`))),
      h('div', { class: 'card facts' },
        h('div', { class: 'stat' }, h('div', { class: 'label' }, 'Questions'), h('div', { class: 'big' }, String(info.draw), h('small', null, `drawn from ${info.pool}`))),
        h('div', { class: 'stat' }, h('div', { class: 'label' }, 'Time limit'), h('div', { class: 'big' }, String(info.time_limit_min), h('small', null, 'min'))),
        h('div', { class: 'stat' }, h('div', { class: 'label' }, 'Pass mark'), h('div', { class: 'big' }, `${info.pass_mark}%`))),
      locked ? h('p', { class: 'notice warn' }, h('strong', null, 'Locked. '), `The last attempt did not pass. You can try again on ${fmtDateTime(locked)}.`) : null,
      info.attempt_open ? h('p', { class: 'notice bad' }, h('strong', null, 'An attempt is already open. '), 'Starting again here ends that attempt as a violation.') : null,
      h('section', { class: 'card stack-2' }, h('h2', null, 'Rules'),
        h('ol', { class: 'rules' },
          h('li', null, 'The quiz runs in fullscreen. Leaving fullscreen (including pressing Esc), switching tab or window, or the window losing focus ends the attempt at once as a fail.'),
          h('li', null, 'Copy, cut, paste, right-click, Print Screen and developer-tools shortcuts also end the attempt.'),
          h('li', null, 'Opening the app in a second tab, reloading or navigating away ends the attempt.'),
          h('li', null, `The clock runs on the server. At zero your answers are submitted as they stand. The pool holds ${kinds}.`),
          h('li', null, 'Code is written in a plain editor with no completion and cannot be run. Its tests run once, after you submit.'),
          h('li', null, 'For written answers you see the model answer after submitting and tick the rubric points you covered. That is the only step outside the proctored part.'),
          h('li', null, `A fail or a violation locks this topic for ${info.cooldown_hours} hours.`)),
        h('p', { class: 'sub' }, 'Keyboard: Alt+N next question, Alt+P previous. In the code editor Tab indents, so use these to move on.')),
      h('p', { class: 'notice' }, h('strong', null, 'What this does and does not do. '),
        'These checks make looking things up on this computer costly. They cannot see a phone, a second computer or a book on the desk. The result only means something if you answer unaided.'),
      h('p', { class: 'sub' }, 'Before you start, silence notifications and close anything that might take focus: a pop-up that grabs focus counts as leaving.'),
      error,
      h('div', { class: 'row' }, start, h('a', { class: 'btn btn-quiet', href: `#/track/${info.track}` }, 'Not now')));
  }

  function isAnswered(q) {
    const a = answers[q.id];
    if (q.type === 'mcq') return Number.isInteger(a);
    if (q.type === 'code') return typeof a === 'string' && a.trim() !== '' && a !== q.starter;
    return typeof a === 'string' && a.trim() !== '';
  }

  function clockIn() {
    if (!attempt) return;
    const now = performance.now();
    const q = attempt.questions[idx];
    if (shownAt) times[q.id] += (now - shownAt) / 1000;
    shownAt = now;
  }

  function go(next) {
    if (!live || next < 0 || next >= attempt.questions.length) return;
    clockIn();
    idx = next;
    showQuestion();
  }

  function onTick() {
    const left = (endAt - performance.now()) / 1000;
    const el = page.querySelector('.quiz-timer');
    if (el) {
      el.textContent = fmtCountdown(left);
      el.classList.toggle('low', left <= 60);
    }
    if (left <= 0) submit();
  }

  function answerInput(q) {
    if (q.type === 'mcq') {
      return h('fieldset', { class: 'options', style: 'border:0;padding:0;margin:0' }, h('legend', { class: 'sr-only' }, 'Choose one answer'),
        q.options.map((opt, i) => h('label', { class: 'option' },
          h('input', { type: 'radio', name: 'opt', checked: answers[q.id] === i, onchange: () => { answers[q.id] = i; paintPalette(); } }),
          md(opt))));
    }
    const common = { spellcheck: 'false', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', 'data-gramm': 'false' };
    if (q.type === 'short') {
      return h('label', { class: 'field' }, q.answer_kind === 'number' ? 'Your answer (a number)' : 'Your answer',
        h('input', { type: 'text', ...common, inputmode: q.answer_kind === 'number' ? 'decimal' : null, value: answers[q.id] || '',
          oninput: (e) => { answers[q.id] = e.target.value; paintPalette(); } }));
    }
    if (q.type === 'code') {
      return h('label', { class: 'field' }, 'Your code (Python, not run until you submit)',
        h('textarea', { class: 'editor', wrap: 'off', rows: 14, ...common, value: answers[q.id] ?? q.starter,
          onkeydown: editorKeys, oninput: (e) => { answers[q.id] = e.target.value; paintPalette(); } }));
    }
    const count = h('span', { class: 'sub' });
    const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
    const paint = () => { count.textContent = `${words(answers[q.id] || '')} words`; };
    paint();
    return h('div', { class: 'stack' }, h('label', { class: 'field' }, 'Your answer, in your own words',
      h('textarea', { class: 'answer-text', rows: 9, ...common, value: answers[q.id] || '',
        oninput: (e) => { answers[q.id] = e.target.value; paint(); paintPalette(); } })), count);
  }

  function paintPalette() {
    page.querySelectorAll('.palette button').forEach((b, i) => {
      b.classList.toggle('answered', isAnswered(attempt.questions[i]));
    });
    const bar = page.querySelector('.quiz-progress span');
    const done = attempt.questions.filter(isAnswered).length;
    if (bar) bar.style.width = `${(100 * done) / attempt.questions.length}%`;
    const label = page.querySelector('.quiz-done');
    if (label) label.textContent = `${done} of ${attempt.questions.length} answered`;
  }

  function showQuestion() {
    const qs = attempt.questions;
    const q = qs[idx];
    if (!shownAt) shownAt = performance.now();
    const confirmBox = h('div', { class: 'notice', hidden: true, role: 'alertdialog', 'aria-label': 'Confirm submit' });
    const askSubmit = () => {
      const open = qs.filter((x) => !isAnswered(x)).length;
      confirmBox.replaceChildren(
        h('p', null, h('strong', null, 'Submit the quiz? '), open ? `${open} question${open === 1 ? ' is' : 's are'} unanswered. ` : 'Every question has an answer. ', 'You cannot come back.'),
        h('div', { class: 'row', style: 'margin-top:12px' },
          h('button', { class: 'btn btn-primary', type: 'button', onclick: submit }, 'Submit now'),
          h('button', { class: 'btn', type: 'button', onclick: () => { confirmBox.hidden = true; } }, 'Keep working')));
      confirmBox.hidden = false;
      confirmBox.querySelector('button').focus();
    };
    page.replaceChildren(
      h('div', { class: 'quiz-top' },
        h('div', null, h('div', { class: 'sub' }, attempt.title), h('h1', { style: 'font-size:16px;line-height:24px' }, `Question ${idx + 1} of ${qs.length}`)),
        h('div', { class: 'quiz-timer', role: 'timer', 'aria-label': 'Time left' }, fmtCountdown((endAt - performance.now()) / 1000))),
      h('div', { class: 'bar thin quiz-progress' }, h('span', { style: 'width:0%' })),
      h('div', { class: 'quiz-meta' }, h('span', null, TYPE_LABEL[q.type]), h('span', null, '·'), h('span', null, LEVEL_LABEL[q.difficulty] || '')),
      md(q.prompt, 'quiz-prompt'),
      answerInput(q),
      h('div', { class: 'quiz-foot' },
        h('button', { class: 'btn', type: 'button', disabled: idx === 0, onclick: () => go(idx - 1) }, 'Previous'),
        h('span', { class: 'sub quiz-done' }),
        idx < qs.length - 1
          ? h('button', { class: 'btn btn-primary', type: 'button', onclick: () => go(idx + 1) }, 'Next')
          : h('button', { class: 'btn btn-primary', type: 'button', onclick: askSubmit }, 'Submit quiz')),
      h('nav', { class: 'palette', 'aria-label': 'Questions' }, qs.map((x, i) =>
        h('button', { type: 'button', 'aria-current': i === idx ? 'true' : null, 'aria-label': `Question ${i + 1}`, onclick: () => go(i) }, String(i + 1)))),
      idx < qs.length - 1 ? h('div', null, h('button', { class: 'btn btn-quiet btn-small', type: 'button', onclick: askSubmit }, 'Submit quiz early')) : null,
      confirmBox);
    paintPalette();
    const focusable = page.querySelector('.options input:checked, .options input, textarea, input[type=text]');
    if (focusable) focusable.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  async function submit() {
    if (!live) return;
    clockIn();
    disarm();
    leaveFullscreen();
    page.replaceChildren(h('h1', null, 'Grading'), h('p', { role: 'status' }, 'Checking answers and running code tests. This can take a few seconds.'));
    const rounded = Object.fromEntries(Object.entries(times).map(([k, v]) => [k, Math.round(v)]));
    try {
      const out = await api.post('/api/quiz/submit', { attempt_id: attempt.attempt_id, token: attempt.token, answers, times: rounded });
      if (out.phase === 'review') showReview(out);
      else location.hash = `#/result/${attempt.attempt_id}`;
    } catch (err) {
      page.replaceChildren(h('h1', null, 'Submit failed'), errorBox(err),
        h('p', null, 'If the deadline had passed, the attempt is recorded as abandoned.'),
        h('div', { class: 'row' }, h('a', { class: 'btn', href: `#/track/${attempt.track}` }, 'Back to track')));
    }
  }

  function showReview(out) {
    const ticks = {};
    const error = h('div');
    const cards = out.items.map((item, n) => {
      ticks[item.id] = new Set();
      const blank = !item.your_answer.trim();
      return h('section', { class: 'card review-q' },
        h('h2', null, `Written answer ${n + 1} of ${out.items.length}`),
        md(item.prompt),
        h('div', { class: 'stack' }, h('div', { class: 'label' }, 'Your answer'), h('div', { class: 'answer-block' }, blank ? 'No answer given.' : item.your_answer)),
        h('div', { class: 'stack' }, h('div', { class: 'label' }, 'Model answer'), h('div', { class: 'answer-block' }, md(item.model_answer))),
        h('fieldset', { style: 'border:0;padding:0;margin:0' }, h('legend', { class: 'label' }, blank ? 'No answer, so no points can be ticked' : 'Tick each point your answer really covered'),
          item.rubric.map((point, i) => h('label', { class: 'check' },
            h('input', { type: 'checkbox', disabled: blank, onchange: (e) => { if (e.target.checked) ticks[item.id].add(i); else ticks[item.id].delete(i); } }),
            md(point)))));
    });
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, 'Save and see results');
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        await api.post('/api/quiz/rubric', { attempt_id: attempt.attempt_id, token: attempt.token,
          ticks: Object.fromEntries(Object.entries(ticks).map(([k, v]) => [k, [...v]])) });
        location.hash = `#/result/${attempt.attempt_id}`;
      } catch (err) {
        error.replaceChildren(errorBox(err));
        save.disabled = false;
      }
    });
    page.replaceChildren(
      h('div', null, h('div', { class: 'sub' }, attempt.title), h('h1', null, 'Mark your written answers')),
      h('p', null, 'The proctored part is over. Compare each answer with the model answer and tick only what you actually wrote. Do this now: if you leave, unticked answers score zero after 30 minutes.'),
      ...cards, error, h('div', { class: 'row' }, save));
    window.scrollTo(0, 0);
  }

  try {
    showRules(await api.get(`/api/quiz/info?topic=${encodeURIComponent(topic)}`));
  } catch (err) {
    showError(err, null);
  }

  return () => {
    if (live) violate('Navigated away from the quiz');
    disarm();
  };
}
