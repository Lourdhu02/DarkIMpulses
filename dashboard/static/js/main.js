import * as timer from './timer.js';
import { h, trackOf, fmtClock, errorBox } from './util.js';
import { render as today } from './today.js';
import { renderList, renderDetail } from './tracks.js';
import { render as quiz } from './quiz.js';
import { render as result } from './result.js';
import { render as analytics } from './analytics.js';
import { render as history } from './history.js';
import { renderHealth, renderSettings } from './health.js';

const routes = [
  [/^today$/, today, 'today', 'Today'],
  [/^tracks$/, renderList, 'tracks', 'Tracks'],
  [/^track\/([^/]+)$/, renderDetail, 'tracks', 'Track'],
  [/^quiz\/(.+)$/, quiz, 'tracks', 'Quiz'],
  [/^result\/([^/]+)$/, result, 'history', 'Quiz result'],
  [/^analytics$/, analytics, 'analytics', 'Analytics'],
  [/^history$/, history, 'history', 'History'],
  [/^health$/, renderHealth, 'health', 'Health'],
  [/^settings$/, renderSettings, 'settings', 'Settings'],
];

const main = document.getElementById('main');
let cleanup = null;
let serial = 0;

async function route() {
  const path = location.hash.replace(/^#\/?/, '') || 'today';
  if (cleanup) {
    try { cleanup(); } catch (err) { console.error(err); }
    cleanup = null;
  }
  const mine = ++serial;
  const match = routes.map((r) => [r, r[0].exec(path)]).find(([, m]) => m);
  const root = h('div', { class: 'view' }, h('p', { class: 'muted', role: 'status' }, 'Loading'));
  main.replaceChildren(root);
  document.body.classList.toggle('focus-mode', path.startsWith('quiz/'));
  if (!match) {
    root.replaceChildren(h('h1', null, 'Page not found'), h('p', null, h('a', { href: '#/today' }, 'Go to today')));
    return;
  }
  const [[, view, nav, title], m] = match;
  document.title = `${title} · Learning tracker`;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  try {
    const done = await view(root, ...m.slice(1));
    if (mine !== serial) {
      if (done) done();
      return;
    }
    cleanup = done || null;
  } catch (err) {
    if (mine === serial) root.replaceChildren(h('h1', null, title), errorBox(err));
  }
}

const side = document.getElementById('side-timer');
timer.subscribe((t) => {
  side.hidden = !t.active;
  if (t.active) {
    side.replaceChildren(h('strong', null, fmtClock(t.elapsed)), `${t.running ? 'Session running' : 'Session paused'} · ${trackOf(t.track).name}`);
  }
});

if ('BroadcastChannel' in window) {
  const channel = new BroadcastChannel('quiz-proctor');
  channel.postMessage('opened');
  channel.close();
}

window.addEventListener('hashchange', route);
timer.boot();
route();
