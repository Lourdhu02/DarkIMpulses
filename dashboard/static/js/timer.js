import { api } from './api.js';

let state = { active: false };
let fetchedAt = 0;
const subscribers = new Set();

export function current() {
  if (!state.active) return state;
  const extra = state.running ? Math.floor((performance.now() - fetchedAt) / 1000) : 0;
  return { ...state, elapsed: state.elapsed + extra };
}

function notify() {
  const snapshot = current();
  subscribers.forEach((fn) => fn(snapshot));
}

export function set(next) {
  state = next && next.active ? next : { active: false };
  fetchedAt = performance.now();
  notify();
}

export async function refresh() {
  try {
    set(await api.get('/api/timer'));
  } catch (err) {
    notify();
  }
}

export function subscribe(fn) {
  subscribers.add(fn);
  fn(current());
  return () => subscribers.delete(fn);
}

export function boot() {
  refresh();
  setInterval(() => state.active && state.running && notify(), 1000);
  setInterval(refresh, 30000);
}
