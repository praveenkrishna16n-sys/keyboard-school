// Everything the learner does is kept in this browser, under one key.
import { GOALS } from './today.js';
const KEY = 'keyboard-school.v1';
const fresh = () => ({ v: 1, best: {}, played: {}, lessons: {}, pieces: [], songs: [], settings: { labels: 'letters', show: 'all', ownSound: 'auto', volume: 0.8, look: 'day', goal: 120 }, days: {}, time: {}, last: null });

/** Beats in a bar that the written music can show. */
export const BARS = [1.5, 2, 3, 4, 6];

/** Accepts only data this app wrote; anything unexpected in an imported file is refused. */
export function validate(d) {
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const note = (n) => obj(n) && [n.t, n.d, n.m].every(Number.isFinite) && n.t >= 0 && n.d > 0 && n.m >= 21 && n.m <= 108; // the piano's range
  if (!obj(d) || d.v !== 1 || !obj(d.best) || !obj(d.lessons) || !Array.isArray(d.pieces) || !Array.isArray(d.songs)) throw new Error('This is not a Keyboard School backup.');
  if (!Object.values(d.best).every((x) => Number.isFinite(x) && x >= 0 && x <= 1)) throw new Error('The scores in this file are damaged.');
  const chordOk = (c) => c === '' || /^[A-G][#b]?(maj7|m7|dim|aug|sus4|sus2|7|m)?$/.test(c);
  for (const p of d.pieces) if (!obj(p) || typeof p.id !== 'string' || typeof p.title !== 'string' || !(p.bpm >= 30 && p.bpm <= 240) || p.bar !== 4 || !(p.bars >= 1 && p.bars <= 64) || !Array.isArray(p.melody) || !p.melody.every(note) || !Array.isArray(p.chords) || !p.chords.every(chordOk) || !['root', 'block', 'broken', 'alberti', 'waltz', 'pulse'].includes(p.pattern)) throw new Error('A composition in this file is damaged.');
  for (const s of d.songs) if (!obj(s) || typeof s.id !== 'string' || typeof s.title !== 'string' || !(s.bpm >= 30 && s.bpm <= 240) || !BARS.includes(s.bar) || !Array.isArray(s.notes) || !s.notes.length || !s.notes.every(note)) throw new Error('A song in this file is damaged.');
  const f = fresh(), st = obj(d.settings) ? { ...f.settings, ...d.settings } : f.settings;
  if (!['letters', 'sargam', 'none'].includes(st.labels)) st.labels = f.settings.labels;
  if (!['all', 'test'].includes(st.show)) st.show = f.settings.show;
  if (!(st.volume >= 0 && st.volume <= 1)) st.volume = f.settings.volume;
  if (!['day', 'evening'].includes(st.look)) st.look = f.settings.look;
  if (!GOALS.includes(st.goal)) st.goal = f.settings.goal;
  const time = Object.fromEntries(Object.entries(obj(d.time) ? d.time : {}).filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && obj(v) && Object.values(v).every((x) => Number.isFinite(x) && x >= 0)));
  const daily = obj(d.daily) && Array.isArray(d.daily.picks) && d.daily.picks.every((x) => typeof x === 'string') ? d.daily : null;
  return { ...f, ...d, daily, settings: st, played: obj(d.played) ? d.played : {}, days: obj(d.days) ? d.days : {}, time };
}

export let data = fresh();
export let problem = '';
export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { problem = 'This browser is blocking storage, so progress will be lost when you close the page.'; return; }
  if (!raw) { data = fresh(); return; }
  try { data = validate(JSON.parse(raw)); }
  catch {
    // Keep the unreadable copy, so nothing is destroyed by the next save. Removed first: there may not be room for two.
    localStorage.removeItem(KEY); localStorage.setItem(`${KEY}.unreadable`, raw);
    problem = 'Your saved progress could not be read. A copy was kept, and you are starting fresh.';
  }
}
// Another tab saved: take its version, or this tab's next save would wipe out that work.
globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY && e.newValue) try { data = validate(JSON.parse(e.newValue)); } catch { /* keep ours */ } });
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch { dispatchEvent(new CustomEvent('ks-toast', { detail: 'Could not save: the browser\'s storage is full or blocked. Export a backup in Settings.' })); return false; }
}
export function replaceAll(d) { const old = data; data = validate(d); if (save()) return true; data = old; return false; }
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function record(id, score) {
  data.days[today()] = (data.days[today()] || 0) + 1;
  const better = score > (data.best[id] ?? -1);
  if (better) data.best[id] = score;
  save();
  return better;
}
/** Finished, but not scored: the app could not hear it, or it was not the way that counts for a pass. */
export function played(id) { data.days[today()] = (data.days[today()] || 0) + 1; data.played[id] = 1; save(); }
/** Adds practice time, in seconds, to one of today's sessions. The caller saves. */
export function addTime(kind, sec) { const t = data.time[today()] ??= {}; t[kind] = (t[kind] || 0) + sec; }
/** Minutes practised on a day, in all or in one session. */
export const minutes = (day = today(), kind) => { const t = data.time[day] || {}; return (kind ? t[kind] || 0 : Object.values(t).reduce((a, x) => a + x, 0)) / 60; };
export function streak() {
  const d = new Date(); let n = 0;
  if (!data.days[today(d)]) d.setDate(d.getDate() - 1); // today is not over yet
  while (data.days[today(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
