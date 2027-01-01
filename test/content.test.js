import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, EXERCISES } from '../js/content/levels.js';
import { SONGS, buildSong } from '../js/content/songs.js';
import { ROOMS, makeDrill, dailyMix } from '../js/content/drills.js';
import { barLengths, parseTune, WaitMarker, TimedMarker, toSteps, noteName } from '../js/theory.js';

const inRange = (notes, id) => { for (const n of notes) assert.ok(n.m >= 36 && n.m <= 96 && n.d > 0, `${id}: note ${n.m} length ${n.d}`); };
function clash(notes) { // one hand is asked to press a key the other is holding
  const L = notes.filter((n) => n.h === 'L'), R = notes.filter((n) => n.h === 'R');
  return L.flatMap((l) => R.filter((r) => r.m === l.m && r.t < l.t + l.d - 1e-6 && l.t < r.t + r.d - 1e-6).map((r) => `${l.m}@${r.t}`));
}
function wellFormed(e) {
  if (e.kind === 'play' || e.kind === 'rhythm') { assert.ok(e.notes.length, e.id); inRange(e.notes, e.id); if (e.kind === 'play') assert.deepEqual(clash(e.notes), [], `${e.id} hands collide`); }
  else if (e.kind === 'find') for (const p of e.prompts) { assert.ok(p.notes.length && (p.text || p.staff), e.id); inRange(p.notes.map((m) => ({ m, d: 1 })), e.id); }
  else if (e.kind === 'quiz') for (const q of e.qs) { assert.ok(q.options[q.a] !== undefined && q.why, `${e.id}: ${q.q}`); assert.equal(new Set(q.options).size, q.options.length); if (q.sound) inRange(parseTune(q.sound).notes, e.id); }
  else if (e.kind === 'ear') for (const p of e.phrases) inRange(p, e.id);
  else if (e.kind === 'compose') assert.ok(Object.keys(e.brief).length && e.start.bars >= (e.brief.bars || 0), e.id);
  else assert.fail(`${e.id}: unknown kind ${e.kind}`);
}

test('12 levels, 5 lessons and 10 exercises each', () => {
  assert.equal(LEVELS.length, 12);
  for (const l of LEVELS) { assert.equal(l.lessons.length, 5, l.title); assert.equal(l.exercises.length, 10, l.title); assert.ok(SONGS.some((s) => s.id === l.song), l.song); }
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, 120);
});
test('every lesson demo and exercise is playable', () => {
  for (const l of LEVELS) for (const x of l.lessons) { assert.ok(x.body.length > 80, x.id); if (x.demo) inRange(parseTune(x.demo).notes, x.id); }
  EXERCISES.forEach(wellFormed);
});
test('written bars add up', () => {
  for (const e of EXERCISES) for (const s of e.src || []) if (s.includes('|')) barLengths(s).forEach((b, i) => assert.ok(Math.abs(b - e.bar) < 1e-9, `${e.id} ${e.title} bar ${i + 1}: ${b}`));
  for (const s of SONGS) for (const part of [s.rh, typeof s.lh === 'string' ? s.lh : null]) if (part) barLengths(part).forEach((b, i) => assert.ok(Math.abs(b - (s.bar || 4)) < 1e-9, `${s.id} bar ${i + 1}: ${b}`));
});
test('songs: both hands have the same number of bars and never collide', () => {
  for (const s of SONGS) {
    const b = buildSong(s); inRange(b.notes, s.id); assert.deepEqual(clash(b.notes), [], s.id);
    if (Array.isArray(s.lh)) assert.equal(s.lh.reduce((a, [, c]) => a + c.split('|').length, 0), barLengths(s.rh).length, s.id);
  }
  for (const l of LEVELS) assert.equal(SONGS.find((s) => s.id === l.song).level, l.n);
});
test('drills: every room and difficulty, many seeds', () => {
  for (const room of ROOMS) for (let d = 0; d < 4; d++) for (let seed = 0; seed < 60; seed++) wellFormed(makeDrill(room.id, d, seed));
});
test('a perfect player gets 100% on every playing exercise and song', () => {
  const all = EXERCISES.filter((e) => e.kind === 'play' || e.kind === 'rhythm').concat(SONGS.map(buildSong));
  for (const e of all) {
    const w = new WaitMarker(e.notes); for (const s of toSteps(e.notes)) for (const n of s.notes) w.down(n.m);
    assert.equal(w.result().score, 1, e.id);
    const spb = 60 / e.bpm, g = new TimedMarker(e.notes, spb, { anyKey: e.kind === 'rhythm' });
    const ev = g.notes.flatMap((n) => [[n.at, 1, n.m], [n.at + n.len * 0.9, 0, n.m]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [t, down, m] of ev) down ? g.down(m, t) : g.up(m, t);
    assert.equal(g.result().score, 1, `${e.id} timed`); assert.equal(g.result().held, 1, `${e.id} held`);
  }
});
test('daily mix gives six, weakest first', () => {
  assert.equal(dailyMix({}, EXERCISES, 1).length, 6);
  const m = dailyMix({ 'E1.1': 1, 'E1.2': 0.6, 'E7.3': 0.4 }, EXERCISES, 2);
  assert.deepEqual(m.slice(0, 2), ['E7.3', 'E1.2']); assert.equal(new Set(m).size, 6);
  const unheard = dailyMix({}, EXERCISES, 1, Object.fromEntries(EXERCISES.filter((e) => e.level < 7).map((e) => [e.id, 1])));
  assert.equal(EXERCISES.find((e) => e.id === unheard[0]).level, 7, 'what was played without a score is not offered as new');
});
test('the piano has a sound file for every key', async () => {
  const { statSync } = await import('node:fs');
  for (let m = 21; m <= 108; m++) assert.ok(statSync(new URL(`../vendor/piano/${noteName(m, true)}.mp3`, import.meta.url)).size > 5000, noteName(m, true));
});
test('PSR-I500: Function list runs 1 to 73 without gaps, and every guide names its page', async () => {
  const { PSR, FUNCTIONS } = await import('../js/content/keyboards.js');
  assert.deepEqual(FUNCTIONS.flatMap(([, rows]) => rows.map((r) => r[0])), Array.from({ length: 73 }, (_, i) => i + 1));
  for (const s of PSR.sections) for (const b of s.blocks) if (b.steps || b.table) assert.match(b.p || b.table.p, /^\d/, b.title);
});
test('sharps and flats are spelled as the key needs', () => {
  const names = (e) => new Set(e.notes.map((n) => noteName(n.m, e.flats).slice(0, -1)));
  for (const e of EXERCISES.filter((x) => x.kind === 'play').concat(SONGS.map(buildSong))) assert.ok(!names(e).has('A#'), e.id);
  const seen = {};
  for (let seed = 0; seed < 300; seed++) { const e = makeDrill('scales', 2, seed); seen[e.tip] = [...names(e)].join(' '); const c = makeDrill('chords', 2, seed); assert.ok(!names(c).has('A#'), c.tip); }
  assert.equal(seen['D harmonic minor'], 'D E F G A Bb C#');
  assert.equal(seen['C harmonic minor'], 'C D Eb F G Ab B');
  assert.equal(seen['E harmonic minor'], 'E F# G A B C D#');
});
