import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/theory.js';

test('note names both ways', () => {
  assert.equal(T.midi('C4'), 60); assert.equal(T.midi('Bb3'), 58); assert.equal(T.noteName(61), 'C#4'); assert.equal(T.noteName(61, true), 'Db4');
  assert.throws(() => T.midi('H4'));
  assert.equal(T.sargam(67, 60), 'Pa');
});
test('chords and smooth voicings', () => {
  assert.deepEqual(T.chordNotes('Am', 57), [57, 60, 64]);
  for (const s of ['C', 'F#m', 'Bb7', 'Ebmaj7', 'Bdim']) {
    const v = T.voiceLead(s);
    assert.deepEqual(new Set(v.map(T.pc)), new Set(T.chord(s).pcs));
    assert.ok(v[0] >= 43 && v[v.length - 1] < 60, s);
  }
  assert.throws(() => T.chord('X'));
});
test('accompaniment fills every bar in every pattern', () => {
  for (const p of Object.keys(T.PATTERNS)) for (const bar of [3, 4]) {
    const n = T.accompaniment('C|G,Am|-|F', p, bar);
    assert.ok(n.every((x) => x.t + x.d <= bar * 4 + 1e-9 && x.d > 0));
    assert.ok(!n.some((x) => x.t >= bar * 2 && x.t < bar * 3), 'rest bar is empty');
  }
});
test('tunes parse, with rests, chords, fingers', () => {
  const { notes, beats } = T.parseTune('C4=1 .:2 | E4+G4:.5=3');
  assert.equal(beats, 3.5); assert.equal(notes.length, 3); assert.equal(notes[2].t, 3); assert.equal(notes[0].f, 1);
  assert.throws(() => T.parseTune('C4:0'));
});
test('wait marker: order inside a chord is free, slips count once', () => {
  const w = new T.WaitMarker([{ t: 0, d: 1, m: 60 }, { t: 0, d: 1, m: 64 }, { t: 1, d: 1, m: 67 }]);
  assert.equal(w.down(64), 'part'); assert.equal(w.down(60), 'right');
  assert.equal(w.down(65), 'wrong'); assert.equal(w.down(66), 'wrong'); assert.equal(w.down(67), 'done');
  assert.deepEqual(w.result(), { score: 0.5, right: 1, short: 0, total: 2, wrong: 2 });
  assert.equal(new T.WaitMarker([{ t: 0, d: 1, m: 60 }], { anyOctave: true }).down(48), 'done');
  const k = new T.WaitMarker([{ t: 0, d: 2, m: 60 }, { t: 2, d: 1, m: 62 }, { t: 3, d: 1, m: 64 }], { spb: 0.5 });
  k.down(60, 0, 0); assert.equal(k.up(60, 9, 1).ok, false); // the bar was only half way down, however long the clock says
  k.down(62, 1, 2); k.down(64, 1.5, 3); assert.equal(k.up(62, 1.5, 2.9).ok, true); assert.equal(k.up(64, 1.6).ok, false); // only a guess, so not counted
  assert.deepEqual([k.result().right, k.result().short], [2, 2]);
  assert.deepEqual([1, 2, 1.5, 0.5, 4].map(T.beats), ['1 beat', '2 beats', '1½ beats', '½ beat', '4 beats']);
  const s = new T.WaitMarker([{ t: 0, d: 1, m: 60 }, { t: 1, d: 1, m: 62 }]);
  assert.equal(s.skip(), false); assert.equal(s.step.notes[0].m, 62); assert.equal(s.skip(), true); assert.equal(s.skip(), true); assert.equal(s.skipped, 2);
});
test('timed marker: early, late, missed, extra, held', () => {
  const notes = [0, 1, 2, 3].map((t) => ({ t, d: 1, m: 60 + t }));
  const g = new T.TimedMarker(notes, 0.5);
  assert.ok(g.down(60, 0.05)); g.up(60, 0.5);
  assert.ok(g.down(61, 0.4)); g.up(61, 0.45); // early and too short
  assert.equal(g.down(62, 1.4), null); // far too late
  g.finish(2);
  const r = g.result();
  assert.equal(r.right, 2); assert.equal(r.wrong, 1); assert.equal(r.score, 0.25); assert.equal(r.held, 0.5);
  assert.ok(Math.abs(r.drift + 0.025) < 1e-9);
});
test('timed marker: hammering every key cannot pass', () => {
  const g = new T.TimedMarker([{ t: 0, d: 1, m: 60 }, { t: 1, d: 1, m: 62 }], 0.5);
  for (const at of [0, 0.5]) for (let m = 48; m < 72; m++) g.down(m, at);
  assert.equal(g.result().score, 0);
});
test('timed marker: quick repeats each need a press', () => {
  const g = new T.TimedMarker([0, 0.25, 0.5].map((t) => ({ t, d: 0.25, m: 60 })), 0.5);
  g.down(60, 0); g.down(60, 0.125); g.down(60, 0.25);
  assert.equal(g.result().score, 1);
});
test('MIDI file goes out and comes back the same', () => {
  const notes = [{ t: 0, d: 1, m: 60, h: 'R' }, { t: 1, d: 0.5, m: 60, h: 'R' }, { t: 0, d: 2, m: 48, h: 'L' }, { t: 300, d: 1, m: 72, h: 'R' }];
  const back = T.readMidi(T.writeMidi(notes, { bpm: 97, bar: 3, title: 'Tamil தமிழ்' }));
  assert.equal(back.bpm, 97); assert.equal(back.bar, 3); assert.equal(back.parts.length, 2);
  const song = T.songFromParts(back.parts[0].notes, back.parts[1].notes, { bar: 3 });
  assert.deepEqual(song.map(({ t, d, m, h }) => [t, d, m, h]), [[0, 2, 48, 'L'], [0, 1, 60, 'R'], [1, 0.5, 60, 'R'], [300, 1, 72, 'R']]);
});
test('MIDI reader: running status, note-on zero, drums, bad files', () => {
  const trk = [0, 0x90, 60, 100, 0x60, 60, 0, 0, 62, 100, 0x60, 62, 0, 0, 0x99, 36, 99, 10, 36, 0, 0, 0xff, 0x2f, 0];
  const f = new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107, 0, 0, 0, trk.length, ...trk]);
  const r = T.readMidi(f);
  assert.equal(r.parts.length, 1); assert.deepEqual(r.parts[0].notes.map((n) => [n.t, n.d, n.m]), [[0, 1, 60], [1, 1, 62]]);
  assert.throws(() => T.readMidi(new Uint8Array(20)), /not a MIDI/);
});
test('one MIDI part is split at middle C, and far notes come into range', () => {
  const n = [{ t: 4, d: 1, m: 20 }, { t: 4, d: 1, m: 110 }];
  assert.deepEqual(T.songFromParts(n, n).map((x) => [x.t, x.m, x.h]), [[0, 44, 'L'], [0, 86, 'R']]);
});
test('briefs are checked', () => {
  const piece = { title: 'Rain', bar: 4, pattern: 'block', chords: ['C', 'F'], melody: [{ t: 0, d: 1, m: 64 }, { t: 4, d: 1, m: 66 }] };
  const ok = (b) => T.checkBrief(piece, b).every((x) => x.ok);
  assert.ok(ok({ bars: 2, chords: 2, title: true, repeat: [1, 2] }));
  assert.ok(!ok({ scale: { root: 0, steps: T.SCALES.major, name: 'C major' } }));
  assert.ok(!ok({ fit: 0.8 })); assert.ok(ok({ fit: 0.5 })); assert.ok(!ok({ firstLast: 'C' }));
  assert.ok(!T.checkBrief({ ...piece, melody: [], chords: [] }, { bars: 1, end: 0, minor: true }).some((x) => x.ok));
});
test('imported song: a key wanted by both hands goes to the right hand', () => {
  const a = [{ t: 0, d: 2, m: 60 }], b = [{ t: 0, d: 1, m: 60 }, { t: 0, d: 1, m: 48 }];
  assert.deepEqual(T.songFromParts(a, b).map((x) => [x.m, x.h]), [[48, 'L'], [60, 'R']]);
});
test('MIDI reader: notes that follow a text event without their own status byte', () => {
  const trk = [0, 0x90, 60, 100, 0, 0xff, 1, 1, 65, 96, 60, 0, 0, 62, 100, 96, 62, 0, 0, 0xff, 0x2f, 0];
  const f = new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107, 0, 0, 0, trk.length, ...trk]);
  assert.deepEqual(T.readMidi(f).parts[0].notes.map((n) => [n.t, n.d, n.m]), [[0, 1, 60], [1, 1, 62]]);
});
