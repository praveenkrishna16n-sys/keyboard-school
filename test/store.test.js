import test from 'node:test';
import assert from 'node:assert/strict';

const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
const store = await import('../js/store.js');
const KEY = 'keyboard-school.v1';

test('scores and pieces survive a save and a reload', () => {
  store.load();
  assert.equal(store.record('E1.1', 0.7), true);
  assert.equal(store.record('E1.1', 0.5), false);
  store.data.pieces.push({ id: 'p1', title: 'Mine', bpm: 84, bar: 4, bars: 2, chords: ['C', ''], pattern: 'block', melody: [{ t: 0, d: 1, m: 60 }] });
  store.save();
  const back = store.validate(JSON.parse(box.get(KEY)));
  assert.equal(back.best['E1.1'], 0.7);
  assert.equal(back.pieces[0].title, 'Mine');
  assert.equal(store.streak(), 1);
  store.played('E1.2');
  const again = store.validate(JSON.parse(box.get(KEY)));
  assert.deepEqual([again.played, again.best['E1.2']], [{ 'E1.2': 1 }, undefined], 'played without a score is kept, and is not a score');
  assert.deepEqual(store.validate({ ...again, played: undefined }).played, {}, 'backups from before this still open');
});
test('a damaged or foreign backup is refused and nothing is replaced', () => {
  const good = JSON.parse(box.get(KEY));
  const bad = [{}, null, [], { ...good, best: { x: 'high' } }, { ...good, pieces: [{ ...good.pieces[0], chords: ['<b>'] }] }, { ...good, pieces: [{ ...good.pieces[0], melody: [{ t: 0, d: 0, m: 60 }] }] }, { ...good, songs: [{ id: 'm', title: 't', bpm: 90, bar: 4, notes: [] }] }, { ...good, songs: [{ id: 'm', title: 't', bpm: 90, bar: 0.01, notes: [{ t: 0, d: 1, m: 60 }] }] }];
  for (const d of bad) assert.throws(() => store.replaceAll(d));
  assert.equal(store.data.best['E1.1'], 0.7);
  const odd = store.validate({ ...good, settings: { volume: 'loud', labels: 7 }, daily: { day: 1 } });
  assert.deepEqual([odd.settings.volume, odd.settings.labels, odd.daily], [0.8, 'letters', null]);
});
test('unreadable saved data is kept aside, not overwritten', () => {
  box.set(KEY, '{broken');
  store.load();
  assert.match(store.problem, /could not be read/);
  assert.equal(box.get(`${KEY}.unreadable`), '{broken');
});

test('practice time and the goal are kept, and damaged ones are dropped', () => {
  store.replaceAll({ v: 1, best: {}, lessons: {}, pieces: [], songs: [] });
  assert.equal(store.data.settings.goal, 120, 'older backups get the usual goal');
  store.addTime('song', 90); store.addTime('learn', 30);
  assert.equal(store.minutes(), 2); assert.equal(store.minutes(store.today(), 'song'), 1.5); assert.equal(store.minutes('2020-01-01'), 0);
  const odd = store.validate({ ...store.data, time: { ...store.data.time, '2026-01-01': { song: 'x' }, junk: { song: 1 } }, settings: { goal: 999, look: 'pink' } });
  assert.deepEqual(Object.keys(odd.time), [store.today()]); assert.equal(odd.settings.goal, 120); assert.equal(odd.settings.look, 'day');
});
