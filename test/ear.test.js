import test from 'node:test';
import assert from 'node:assert/strict';
import { Ear, SPAN, struck } from '../js/ear.js';

const rate = 44100;
/** A plucked tone with overtones for each [note, start in seconds], over a little hiss. */
function sound(notes, secs) {
  const out = Float32Array.from({ length: secs * rate }, () => (Math.random() - 0.5) * 0.001);
  for (const [m, at] of notes) for (let k = 1; k <= 6; k++) { const w = 2 * Math.PI * 440 * 2 ** ((m - 69) / 12) * k / rate; for (let i = Math.round(at * rate), j = 0; i < out.length; i++, j++) out[i] += 0.06 / k * Math.sin(w * j) * Math.exp(-j / rate * 3); }
  return out;
}
function heard(want, notes, secs = 2) {
  const ear = new Ear(rate), s = sound(notes, secs), got = []; ear.expect(want);
  for (let p = SPAN; p < s.length; p += 1102) { const r = ear.step(s.subarray(p - SPAN, p), p / rate); if (r) got.push(r); }
  return got;
}
test('hears the right key once', () => { assert.deepEqual(heard([60], [[60, 0.6]]), [[60]]); });
test('a key an octave or a step away is not the right key', () => { for (const m of [48, 59, 61, 72]) assert.deepEqual(heard([60], [[m, 0.6]]), [[m]]); });
test('hears a chord, and not one with a wrong note in it', () => {
  assert.deepEqual(heard([48, 52, 55], [[48, 0.6], [52, 0.61], [55, 0.62]]), [[48, 52, 55]]);
  assert.deepEqual(heard([48, 52, 55, 65], [[48, 0.6], [52, 0.61], [55, 0.62], [65, 0.6]]), [[48, 52, 55, 65]]); // E3's octave sits beside F4
  for (const [i, wrong] of [[53, 57], [51, 55], [64, 67]].entries()) assert.ok(!heard([48, 52, 55], [[48, 0.6], [wrong[0], 0.61], [wrong[1], 0.62]]).some((r) => r.length === 3), String(i));
});
test('ignores silence, and everything when it is not waiting', () => { assert.deepEqual(heard([60], []), []); assert.deepEqual(heard(null, [[60, 0.6]]), []); });
test('hears when a key is let go', () => {
  const s = sound([[60, 0.6]], 3), end = Math.round(1.4 * rate); for (let i = end; i < s.length; i++) s[i] *= Math.max(0.01, Math.exp(-(i - end) / (0.05 * rate)));
  const ear = new Ear(rate), out = []; ear.expect([60]);
  for (let p = SPAN; p < s.length; p += 1102) { const b = s.subarray(p - SPAN, p); ear.step(b, p / rate); out.push(...ear.released(b, p / rate)); }
  assert.equal(out.length, 1); assert.ok(Math.abs(out[0].at - 1.4) < 0.12, String(out[0].at));
});
test('on the beat: finds when the right key was struck, not a neighbour, silence or a click', () => {
  const at = (notes, m = 60, click = false) => { const s = sound(notes, 1.4); if (click) for (let i = 0; i < 0.06 * rate; i++) s[Math.round(0.9 * rate) + i] += 0.3 * Math.exp(-i / rate * 90) * Math.sin(2 * Math.PI * 1000 * i / rate); return struck(s, 1.4, rate, m, 0.72, 1.08); };
  assert.ok(Math.abs(at([[60, 0.95]]) - 0.95) < 0.03); assert.ok(Math.abs(at([[60, 0.3], [60, 0.85]]) - 0.85) < 0.03);
  assert.equal(at([[61, 0.9]]), null); assert.equal(at([[59, 0.9]]), null); assert.equal(at([]), null); assert.equal(at([], 60, true), null); assert.equal(at([], 72, true), null);
});
