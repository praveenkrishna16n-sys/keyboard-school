// Chooses a finger for every note, and says how the hand gets from one step to the next.
import { isBlack, parseTune, toSteps } from './theory.js';

/** Comfortable distance, in keys, between two fingers of one hand. */
const REACH = { 12: [1, 5], 13: [3, 7], 14: [5, 9], 15: [7, 12], 23: [1, 3], 24: [3, 5], 25: [5, 8], 34: [1, 2], 35: [3, 5], 45: [1, 2] };
const choose = (k, from = 1) => (k === 0 ? [[]] : Array.from({ length: Math.max(0, 6 - from) }, (_, i) => choose(k - 1, from + i + 1).map((r) => [from + i, ...r])).flat());
const CHOICES = [0, 1, 2, 3, 4, 5].map((k) => choose(k));
/** How far two fingers are from a comfortable distance, with a small pull towards a relaxed, rounded hand. */
const stretch = (d, x, y) => { const [lo, hi] = REACH[`${x}${y}`]; return (d < lo ? (lo - d) * 2 : d > hi ? (d - hi) * 1.5 : 0) + 0.2 * Math.abs(d - 1.75 * (y - x)); };

// The left hand is handled as a mirror image, so the thumb is always on the low side here.
function hold(ps, fs) {
  let c = 0;
  fs.forEach((f, i) => {
    if (i) c += stretch(ps[i].x - ps[i - 1].x, fs[i - 1], f);
    if (isBlack(ps[i].m)) c += f === 1 ? 2.5 : f === 5 ? 1 : 0;
    if (f === 4) c += 0.1;
  });
  return c;
}
function travel(a, x, b, y) {
  const d = b - a;
  if (!d) return x === y ? 0 : 3;
  if (x === y) return 5 + Math.min(4, Math.abs(d) / 3);
  if ((d > 0) === (y > x)) return stretch(Math.abs(d), Math.min(x, y), Math.max(x, y));
  if (d > 0 && y === 1 && x < 5) return d <= 4 ? 2.4 : 7; // thumb passes under
  if (d < 0 && x === 1 && y < 5) return d >= -4 ? 2.4 : 7; // finger crosses over the thumb
  return 9;
}

/** The same notes, each with a finger `f`. Fingers already written in the music are kept. */
export function fingered(notes) {
  const out = notes.map((n) => ({ ...n }));
  for (const hand of ['R', 'L']) {
    const side = hand === 'L' ? -1 : 1;
    const steps = toSteps(out.filter((n) => (n.h || 'R') === hand)).map((s) => s.notes.map((n) => ({ n, m: n.m, x: n.m * side })).sort((a, b) => a.x - b.x)).filter((ps) => ps.length < 6);
    let row = [{ cost: 0, ps: null }];
    for (const ps of steps) {
      const all = CHOICES[ps.length], kept = all.filter((fs) => ps.every((p, i) => !p.n.f || p.n.f === fs[i]));
      row = (kept.length ? kept : all).map((fs) => {
        let best = null;
        for (const was of row) {
          const move = was.ps ? (travel(was.ps[0].x, was.fs[0], ps[0].x, fs[0]) + travel(was.ps.at(-1).x, was.fs.at(-1), ps.at(-1).x, fs.at(-1))) * (ps.length > 2 && was.ps.length > 2 ? 0.005 : 0.5) : 0; // a chord may slide as one block
          if (!best || was.cost + move < best.cost) best = { cost: was.cost + move, was };
        }
        return { cost: best.cost + hold(ps, fs), was: best.was, ps, fs };
      });
    }
    for (let at = row.reduce((a, b) => (b.cost < a.cost ? b : a)); at?.ps; at = at.was) at.ps.forEach((p, i) => { p.n.f = at.fs[i]; });
  }
  return out;
}

/** A lesson's demo with hands and fingers. */
export const demoNotes = ({ demo, split = 60 }) => fingered(parseTune(demo).notes.map((n) => ({ ...n, h: n.m < split ? 'L' : 'R' })));

/** What the hand does between two steps, in words; empty when it stays where it is. */
export function movement(before, after, hand) {
  const pick = (ns) => ns.filter((n) => (n.h || 'R') === hand && n.f).sort((a, b) => a.m - b.m), a = pick(before), b = pick(after);
  if (!a.length || !b.length) return '';
  const p = a[0], q = b[0], side = hand === 'L' ? -1 : 1, d = (q.m - p.m) * side;
  if (a.length === 1 && b.length === 1 && d && Math.abs(d) <= 4) {
    if (d > 0 && q.f === 1 && p.f > 1) return 'thumb passes under';
    if (d < 0 && p.f === 1 && q.f > 1) return `finger ${q.f} crosses over the thumb`;
  }
  // Where the thumb would rest, counted in white keys, shows whether the whole hand has moved.
  const thumb = (n) => Math.round(n.m * 7 / 12) - side * (n.f - 1), by = thumb(q) - thumb(p);
  return Math.abs(by) < 2 ? '' : `move your hand ${by > 0 ? 'right' : 'left'}`;
}
