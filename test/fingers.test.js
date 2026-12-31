import test from 'node:test';
import assert from 'node:assert/strict';
import { demoNotes, fingered, movement } from '../js/fingers.js';
import { parseTune, toSteps } from '../js/theory.js';
import { EXERCISES, LEVELS } from '../js/content/levels.js';
import { SONGS, buildSong } from '../js/content/songs.js';

const fingers = (tune, hand) => fingered(parseTune(tune, hand).notes).map((n) => n.f).join('');
test('scales and chords get the fingers a teacher would give', () => {
  assert.equal(fingers('C4 D4 E4 F4 G4'), '12345');
  assert.equal(fingers('C4 D4 E4 F4 G4 A4 B4 C5'), '12312345');
  assert.equal(fingers('C3 D3 E3 F3 G3 A3 B3 C4', 'L'), '54321321');
  assert.equal(fingers('C4+E4+G4 C4+F4+A4'), '135135');
  assert.equal(fingers('C3+E3+G3 C3+F3+A3', 'L'), '531531');
  assert.equal(fingers('C4+E4+G4 D4+F4+A4 E4+G4+B4 F4+A4+C5'), '135135135135');
});
test('every note has a finger, written fingers are kept, and no finger plays two keys', () => {
  for (const { id, notes } of [...EXERCISES.filter((e) => e.kind === 'play'), ...SONGS.map(buildSong)]) {
    const out = fingered(notes);
    out.forEach((n, i) => { assert.ok(n.f >= 1 && n.f <= 5, id); if (notes[i].f) assert.equal(n.f, notes[i].f, id); });
    for (const h of ['R', 'L']) for (const s of toSteps(out.filter((n) => (n.h || 'R') === h))) assert.equal(new Set(s.notes.map((n) => n.f)).size, s.notes.length, id);
  }
});
test('one hand never has to reach too far, or cross the other, in a lesson', () => {
  for (const x of LEVELS.flatMap((l) => l.lessons).filter((y) => y.demo)) for (const { notes } of toSteps(demoNotes(x))) {
    const L = notes.filter((n) => n.h === 'L').map((n) => n.m), R = notes.filter((n) => n.h === 'R').map((n) => n.m);
    for (const ms of [L, R]) if (ms.length) assert.ok(Math.max(...ms) - Math.min(...ms) <= 12, x.id);
    if (L.length && R.length) assert.ok(Math.max(...L) < Math.min(...R), x.id);
  }
});
test('says when the hand moves', () => {
  const [a, b, c] = fingered(parseTune('E4=3 F4=1 E4=3').notes);
  assert.equal(movement([a], [b], 'R'), 'thumb passes under');
  assert.equal(movement([b], [c], 'R'), 'finger 3 crosses over the thumb');
  assert.equal(movement(parseTune('C4=1').notes, parseTune('C5=1').notes, 'R'), 'move your hand right');
  assert.equal(movement(parseTune('C4=1').notes, parseTune('G4=5').notes, 'R'), '');
});
