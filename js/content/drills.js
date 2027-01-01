import { parseTune, noteName, chordNotes, accompaniment, SCALES, THAATS, QUALITY_NAME, sargam, chord, usesFlats, pc } from '../theory.js';

/** Small seeded random numbers, so a test can replay any drill. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
/** `n` picks with no immediate repeats. */
const run = (r, a, n) => { const out = []; while (out.length < n) { const x = pick(r, a); if (a.length < 2 || x !== out[out.length - 1]) out.push(x); } return out; };
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const KEYS = ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb', 'E', 'Ab', 'B', 'Db', 'F#'];
const rootOf = (k) => 60 + chord(k).root - (chord(k).root > 7 ? 12 : 0);
const FLAT_KEYS = ['F', 'Bb', 'Eb', 'Ab', 'Db'];
const notesOf = (ms, d, h = 'R', at = 0) => ms.map((m, i) => ({ t: at + i * d, d, m, h }));
/** Moves a pattern of scale steps up through one octave and back: alankars and finger drills. */
function walk(scale, shape, root) {
  const at = (i) => root + scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
  const max = 7 - Math.max(...shape), up = [];
  for (let i = 0; i <= max; i++) up.push(...shape.map((s) => at(i + s)));
  for (let i = max; i >= 0; i--) up.push(...[...shape].reverse().map((s) => at(i + s)));
  return up;
}
const rhythmBar = (r, cells, bar = 4) => { let out = '', t = 0; while (t < bar) { const c = pick(r, cells.filter((x) => t + x[0] <= bar)); out += ' ' + c[1]; t += c[0]; } return out; };
const CELLS = [
  [[1, 'C4'], [2, 'C4:2'], [1, 'C4']],
  [[1, 'C4'], [1, 'C4:.5 C4:.5'], [2, 'C4:2'], [1, '.']],
  [[1, 'C4'], [1, 'C4:.5 C4:.5'], [2, 'C4:1.5 C4:.5'], [1, '.:.5 C4:.5'], [2, 'C4:.5 C4:1 C4:.5']],
  [[1, 'C4:.25 C4:.25 C4:.25 C4:.25'], [1, 'C4:.5 C4:.25 C4:.25'], [1, 'C4:.75 C4:.25'], [1, 'C4:.5 C4:.5'], [1, '.:.5 C4:.5'], [1, 'C4']],
];
const PROGS = [['C|F|C|G', 'C|G|C|F'], ['C|G|Am|F', 'Am|F|C|G', 'C|Am|F|G'], ['G|D|Em|C', 'F|C|Dm|Bb', 'D|A|Bm|G'], ['Dm7|G7|Cmaj7|Am7', 'Em7|A7|Dm7|G7', 'Bb|Gm|Eb|F']];

export const ROOMS = [
  { id: 'find', title: 'Find the note', text: 'Name to key, against the clock.', levels: ['White keys', 'All keys', 'Exact octave', 'Read the staff'],
    make(r, d) {
      const pool = d === 0 ? WHITE.map((x) => 60 + x) : d === 1 ? [...Array(12)].map((_, i) => 60 + i) : [...Array(25)].map((_, i) => 48 + i).filter((m) => WHITE.includes(m % 12));
      return { kind: 'find', labels: 'none', prompts: run(r, pool, 15).map((m) => d === 3 ? { text: '', notes: [m], staff: m < 60 ? 'bass' : 'treble' } : { text: d === 2 ? noteName(m) : noteName(m).slice(0, -1), notes: [m], any: d < 2 }) };
    } },
  { id: 'fingers', title: 'Finger drills', text: 'Evenness, crossings and speed.', levels: ['Five fingers', 'Skips', 'Thumb crossing', 'Both hands'],
    make(r, d) {
      const shape = pick(r, [[[0, 1, 2, 3, 4], [0, 2, 1, 3], [0, 1, 2, 1]], [[0, 2, 1, 3, 2, 4], [0, 2, 4, 2]], [[0, 1, 2, 3, 4, 5, 6, 7]], [[0, 1, 2, 3], [0, 2, 1, 3]]][d]);
      const line = walk(SCALES.major, shape, 60);
      return { kind: 'play', mode: 'timed', bpm: 66, notes: notesOf(line, 0.5).concat(d === 3 ? notesOf(line.map((m) => m - 12), 0.5, 'L') : []) };
    } },
  { id: 'scales', title: 'Scales and arpeggios', text: 'Every key, major and minor.', levels: ['Easy keys', 'All major', 'Minor', 'Arpeggios'],
    make(r, d) {
      const major = pick(r, d === 0 ? KEYS.slice(0, 4) : KEYS), k = d === 2 ? { Db: 'C#', Ab: 'G#' }[major] || major : major, root = rootOf(k);
      // A harmonic minor scale can need flats and a raised 7th together: D minor has Bb and C#.
      const flats = d === 2 ? ['C', 'G', 'F', 'D', 'Bb', 'Eb'].includes(k) && [...Array(12).keys()].filter((x) => x !== pc(root + 11)) : FLAT_KEYS.includes(k);
      const steps = d === 3 ? [0, 4, 7, 12] : d === 2 ? SCALES['harmonic minor'] : SCALES.major;
      const line = steps.concat([...steps].reverse().slice(1)).map((s) => root + s);
      return { kind: 'play', mode: 'timed', bpm: 76, flats, sub: `${k} ${d === 3 ? 'major arpeggio' : d === 2 ? 'harmonic minor' : 'major'}`, notes: notesOf(line, 1) };
    } },
  { id: 'chords', title: 'Chord changes', text: 'Common progressions on the beat.', levels: ['Three chords', 'Four chords', 'New keys', 'Sevenths'],
    make(r, d) { const p = pick(r, PROGS[d]); return { kind: 'play', mode: 'timed', bpm: 72, sub: p.split('|').join(' – '), flats: usesFlats(p), notes: accompaniment(`${p}|${p}`, 'block') }; } },
  { id: 'rhythm', title: 'Rhythm', text: 'Play the lit key. Only the timing counts.', levels: ['Quarters and halves', 'Eighths and rests', 'Off-beats', 'Sixteenths'],
    make(r, d) { const tune = [0, 1, 2, 3].map(() => rhythmBar(r, CELLS[d])).join(' | '); return { kind: 'rhythm', bpm: d === 3 ? 60 : 80, notes: parseTune(tune).notes }; } },
  { id: 'reading', title: 'Sight reading', text: 'A new line every time, names hidden.', levels: ['Right hand', 'Left hand', 'Wider range', 'Both hands'],
    make(r, d) {
      const line = (lo, hi, lens) => {
        const w = [...Array(hi - lo + 1)].map((_, i) => lo + i).filter((m) => WHITE.includes(m % 12)); let i = Math.floor(w.length / 2), out = [];
        for (let b = 0; b < 4; b++) for (let t = 0; t < 4;) { const len = b === 3 && t === 0 ? 4 : pick(r, lens.filter((x) => t + x <= 4)); i = Math.max(0, Math.min(w.length - 1, i + pick(r, [-2, -1, -1, 0, 1, 1, 2]))); out.push({ t: b * 4 + t, d: len, m: w[i] }); t += len; }
        return out;
      };
      const R = (a) => a.map((n) => ({ ...n, h: 'R' })), Lh = (a) => a.map((n) => ({ ...n, h: 'L' }));
      const notes = d === 0 ? R(line(60, 67, [1, 1, 2])) : d === 1 ? Lh(line(48, 55, [1, 1, 2])) : d === 2 ? R(line(60, 77, [1, 1, 2])) : R(line(60, 72, [1, 2])).concat(Lh(line(48, 55, [2, 4])));
      return { kind: 'play', mode: 'wait', labels: 'none', bpm: 66, notes };
    } },
  { id: 'ear', title: 'Ear training', text: 'Hear it, then play it back.', levels: ['Three notes', 'Four notes', 'With skips', 'Name the chord'],
    make(r, d) {
      if (d === 3) return { kind: 'quiz', qs: run(r, ['C', 'Cm', 'G', 'Gm', 'F', 'Fm', 'D7', 'Am', 'Bdim', 'Cmaj7'], 8).map((c) => {
        const options = ['major', 'minor', 'seventh', 'diminished', 'major seventh'], a = options.indexOf(QUALITY_NAME[chord(c).quality]);
        return { q: 'Which kind of chord?', options, a, why: `${c} is ${options[a]}.`, sound: chordNotes(c, 55).map((m) => noteName(m)).join('+') + ':2' };
      }) };
      const steps = d === 2 ? [-7, -5, -4, 4, 5, 7] : [-2, -1, 1, 2];
      return { kind: 'ear', phrases: [...Array(6)].map(() => { let i = 3; const w = WHITE.concat(12).map((x) => 60 + x); const out = [w[i]]; while (out.length < (d === 0 ? 3 : 4)) { const to = d === 2 ? w.indexOf(out[out.length - 1] + pick(r, steps)) : i + pick(r, steps); if (to >= 0 && to < w.length) { i = to; out.push(w[i]); } } return notesOf(out, 1); }) };
    } },
  { id: 'hands', title: 'Hands together', text: 'A tune over a moving left hand.', levels: ['Root notes', 'Block chords', 'Broken chords', 'Alberti bass'],
    make(r, d) {
      const p = pick(r, PROGS[d === 0 ? 0 : 1]).split('|').concat('C'), notes = [];
      p.forEach((c, b) => { const tones = chordNotes(c, 60).map((m) => (m > 71 ? m - 12 : m)); if (b === 4) notes.push({ t: 16, d: 4, m: 60, h: 'R' }); else { const a = pick(r, tones); let e = pick(r, tones); while (e === a) e = pick(r, tones); notes.push({ t: b * 4, d: 2, m: a, h: 'R' }, { t: b * 4 + 2, d: 2, m: e, h: 'R' }); } });
      return { kind: 'play', mode: 'timed', bpm: d < 2 ? 66 : 54, sub: p.join(' – '), notes: notes.concat(accompaniment(p.join('|'), ['root', 'block', 'broken', 'alberti'][d])) };
    } },
  { id: 'sargam', title: 'Sa re ga ma', text: 'Alankars over a drone.', levels: ['Three-note alankar', 'Skipping alankar', 'Four-note alankar', 'Any thaat'],
    make(r, d) {
      const thaat = d === 3 ? pick(r, Object.keys(THAATS)) : pick(r, ['Bilawal', 'Bhairav', 'Kalyan']), shape = [[0, 1, 2], [0, 2], [0, 1, 2, 3], [0, 1, 2]][d];
      const line = walk(THAATS[thaat], shape, 60);
      return { kind: 'play', mode: 'timed', bpm: 72, bar: shape.length, labels: 'sargam', drone: true, flats: true, sub: `${thaat}: ${THAATS[thaat].map((s) => sargam(s)).join(' ')}`, notes: notesOf(line, 1) };
    } },
];

export function makeDrill(roomId, difficulty, seed) {
  const room = ROOMS.find((x) => x.id === roomId);
  const ex = room.make(rng(seed), difficulty);
  return { bar: 4, bpm: 72, ...ex, id: `D.${roomId}.${difficulty}`, title: room.title, tip: ex.sub || room.levels[difficulty] };
}

/** Six exercises for about 15 minutes: weakest first, then whatever comes next in the course, then rooms. `played` lists what was finished without a score. */
export function dailyMix(best, exercises, seed, played = {}) {
  const r = rng(seed), did = (e) => best[e.id] !== undefined || played[e.id];
  const weak = exercises.filter((e) => best[e.id] < 0.95 && e.kind !== 'compose').sort((a, b) => best[a.id] - best[b.id]).slice(0, 3);
  const next = exercises.filter((e) => !did(e) && e.kind !== 'compose').slice(0, 1);
  const reached = Math.max(1, ...exercises.filter(did).map((e) => e.level));
  const open = ROOMS.filter((x) => reached >= { find: 1, rhythm: 1, fingers: 3, ear: 3, reading: 4, hands: 5, scales: 6, chords: 7, sargam: 9 }[x.id]);
  const d = reached >= 10 ? 2 : reached >= 6 ? 1 : 0;
  const picks = weak.concat(next).map((e) => e.id);
  const rooms = [...open].sort(() => r() - 0.5);
  for (let i = 0; picks.length < 6; i++) picks.push(`D.${rooms[i % rooms.length].id}.${Math.min(3, d + Math.floor(i / rooms.length))}`);
  return picks;
}
