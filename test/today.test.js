import test from 'node:test';
import assert from 'node:assert/strict';
import { clock, kindOf, milestones } from '../js/today.js';
const MIN = 60000;

test('only time between actions on a practice page is counted', () => {
  const got = {}, c = clock((k, ms) => { got[k] = (got[k] || 0) + ms; });
  c.touch(1000); c.page('learn', 2000); c.touch(12000); c.touch(32000);
  assert.deepEqual(got, { learn: 30000 }, 'nothing before the page was opened');
  c.touch(32000 + 10 * MIN); assert.equal(got.learn, 30000, 'an open page with nobody there');
  c.page('song', 42000 + 10 * MIN); c.touch(47000 + 10 * MIN); assert.deepEqual(got, { learn: 40000, song: 5000 });
  c.page(null, 47000 + 10 * MIN); c.touch(60000 + 10 * MIN); assert.equal(got.song, 5000, 'a list is not practice');
});
test('a rest is due after 25 minutes, and five quiet minutes count as one', () => {
  const c = clock(() => {}); let t = 0; c.page('song', t);
  const play = (min) => { for (let i = 0; i < min; i++) c.touch(t += MIN); };
  play(24); assert.equal(c.due, false); play(1); assert.equal(c.due, true);
  c.later(); play(9); assert.equal(c.due, false); play(1); assert.equal(c.due, true);
  c.rested(); play(20); c.touch(t += 6 * MIN); play(24); assert.equal(c.due, false);
});
test('pages belong to sessions, and milestones are reached', () => {
  assert.equal(kindOf('drill', 'ear'), 'ear'); assert.equal(kindOf('compose'), null); assert.equal(kindOf('compose', 'new'), 'make'); assert.equal(kindOf('settings'), null);
  assert.deepEqual(milestones({ passed: 3, songs: 0, levels: 0, pieces: 1, days: 2, hours: 1.2 }).filter((x) => x[1]).map((x) => x[0]), ['First exercise passed', 'One hour played', 'Your own tune']);
});
