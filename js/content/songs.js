import { parseTune, accompaniment, usesFlats } from '../theory.js';

// Traditional and long out-of-copyright tunes, or written for this app. Arrangements are the app's own.
// lh: a written part, or [pattern, chords] sections played one after another.
const AULD = `F4:1.5 F4:.5 F4 A4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 F4:.5 A4 C5 | D5:3 D5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3 D5
 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 D5 | C5:1.5 A4:.5 A4 C5 | D5:3 D5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4`;
const ELISE = 'E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 | A4:.5 .:.25 C4:.25 E4:.25 A4:.25';
const EL_A = 'A2:.25 E3:.25 A3:.25 .:.75', EL_E = 'E2:.25 E3:.25 G#3:.25 .:.75';

export const SONGS = [
  { id: 'hot-cross-buns', level: 1, title: 'Hot Cross Buns', by: 'Traditional English', key: 'C major', bpm: 80,
    about: 'Three notes, one hand. Your first complete tune.',
    rh: 'E4:1=3 D4:1=2 C4:2=1 | E4=3 D4=2 C4:2=1 | C4:.5=1 C4:.5 C4:.5 C4:.5 D4:.5=2 D4:.5 D4:.5 D4:.5 | E4=3 D4=2 C4:2=1' },
  { id: 'mary', level: 2, title: 'Mary Had a Little Lamb', by: 'Traditional American', key: 'C major', bpm: 90,
    about: 'Quarter, half and whole notes together.',
    rh: 'E4=3 D4=2 C4=1 D4=2 | E4=3 E4 E4:2 | D4=2 D4 D4:2 | E4=3 G4=5 G4:2 | E4=3 D4=2 C4=1 D4=2 | E4=3 E4 E4 E4 | D4=2 D4 E4=3 D4=2 | C4:4=1' },
  { id: 'ode', level: 3, title: 'Ode to Joy (theme)', by: 'Ludwig van Beethoven', key: 'C major', bpm: 92,
    about: 'Five fingers, five notes, one of the best-known tunes there is.',
    rh: 'E4=3 E4 F4=4 G4=5 | G4=5 F4=4 E4=3 D4=2 | C4=1 C4 D4=2 E4=3 | E4:1.5=3 D4:.5=2 D4:2 | E4=3 E4 F4=4 G4=5 | G4=5 F4=4 E4=3 D4=2 | C4=1 C4 D4=2 E4=3 | D4:1.5=2 C4:.5=1 C4:2' },
  { id: 'lightly-row', level: 4, title: 'Lightly Row', by: 'Traditional German', key: 'C major', bpm: 96,
    about: 'Read it from the staff; the note names are hidden to start with.',
    rh: 'G4=5 E4=3 E4:2 | F4=4 D4=2 D4:2 | C4=1 D4=2 E4=3 F4=4 | G4=5 G4 G4:2 | G4=5 E4=3 E4:2 | F4=4 D4=2 D4:2 | C4=1 E4=3 G4=5 G4 | E4=3 E4 E4:2 | D4=2 D4 D4 D4 | D4 E4=3 F4:2=4 | E4=3 E4 E4 E4 | E4 F4=4 G4:2=5 | G4=5 E4=3 E4:2 | F4=4 D4=2 D4:2 | C4=1 E4=3 G4=5 G4 | C4:4=1' },
  { id: 'saints', level: 5, title: 'When the Saints Go Marching In', by: 'Traditional American', key: 'C major', bpm: 112,
    about: 'Your first song with both hands: the left holds one note per bar.',
    rh: '. C4=1 E4=3 F4=4 | G4:4=5 | . C4=1 E4=3 F4=4 | G4:4=5 | . C4=1 E4=3 F4=4 | G4:2=5 E4:2=3 | C4:2=1 E4:2=3 | D4:4=2 | . E4=3 E4 D4=2 | C4:3=1 C4 | E4:2=3 G4=5 G4 | G4=5 F4=4 E4=3 F4=4 | G4:2=5 E4:2=3 | C4:2=1 D4:2=2 | C4:4=1',
    lh: [['root', '-|C|C|C|C|C|C|G|G|C|C|F|C|G|C']] },
  { id: 'joy', level: 6, title: 'Joy to the World', by: 'Lowell Mason, after Handel', key: 'C major', bar: 2, bpm: 84,
    about: 'It opens with the C major scale coming down: scale practice in disguise.',
    rh: 'C5=5 B4:.75=4 A4:.25=3 | G4:1.5=2 F4:.5=1 | E4=3 D4=2 | C4:1.5=1 G4:.5=2 | A4:1.5=3 A4:.5 | B4:1.5=4 B4:.5 | C5:1.5=5 C5:.5 | C5:.5=5 B4:.5=4 A4:.5=3 G4:.5=2 | G4:.75=2 F4:.25=1 E4:.5=3 C5:.5=5 | C5:.5=5 B4:.5=4 A4:.5=3 G4:.5=2 | G4:.75=2 F4:.25=1 E4:.5=3 E4:.5 | E4:.5=3 E4:.5 E4:.5 E4:.25 F4:.25=4 | G4:1.5=5 F4:.25=4 E4:.25=3 | D4:.5=2 D4:.5 D4:.5 D4:.25 E4:.25=3 | F4:1.5=4 E4:.25=3 D4:.25=2 | C4:.5=1 C5=5 A4:.5=3 | G4:.75=2 F4:.25=1 E4:.5=3 F4:.5=4 | E4=3 D4=2 | C4:2=1',
    lh: [['root', 'C|G|G|C|F|G|C|C|C|C|C|C|C|G|G|C,F|C|G|C']] },
  { id: 'amazing-grace', level: 7, title: 'Amazing Grace', by: 'New Britain, traditional (1829)', key: 'F major', bar: 3, bpm: 84,
    about: 'Three beats in a bar, with full three-note chords in the left hand.',
    rh: '.:2 C4=1 | F4:2=2 A4:.5=4 F4:.5=2 | A4:2=4 G4=3 | F4:2=2 D4=1 | C4:2=1 C4 | F4:2=2 A4:.5=4 F4:.5=2 | A4:2=4 G4=3 | C5:3=5 | C5:2=5 A4=3 | C5:2=5 A4:.5=3 F4:.5=1 | A4:2=4 G4=3 | F4:2=2 D4=1 | C4:2=1 C4 | F4:2=2 A4:.5=4 F4:.5=2 | A4:2=4 G4=3 | F4:3=2 | F4:3=2',
    lh: [['block', '-|F|F|Bb|F|F|F|C|C|F|F|Bb|F|F|C|F|F']] },
  { id: 'silent-night', level: 8, title: 'Silent Night', by: 'Franz Xaver Gruber (1818)', key: 'C major', bar: 3, bpm: 84,
    about: 'A rocking bass-and-chords left hand under a slow melody.',
    rh: 'G4:1.5=2 A4:.5=3 G4=2 | E4:3=1 | G4:1.5=2 A4:.5=3 G4=2 | E4:3=1 | D5:2=5 D5 | B4:3=3 | C5:2=4 C5 | G4:3=1 | A4:2=2 A4 | C5:1.5=4 B4:.5=3 A4=2 | G4:1.5=1 A4:.5=2 G4=1 | E4:3=1 | A4:2=2 A4 | C5:1.5=4 B4:.5=3 A4=2 | G4:1.5=1 A4:.5=2 G4=1 | E4:3=1 | D5:2=4 D5 | F5:1.5=5 D5:.5=3 B4=1 | C5:3=2 | E5:3=4 | C5=4 G4=2 E4=1 | G4:1.5=4 F4:.5=3 D4=1 | C4:3=1 | C4:3',
    lh: [['waltz', 'C|C|C|C|G|G7|C|C|F|F|C|C|F|F|C|C|G|G7|C|C|C|G7|C|C']] },
  { id: 'bhairav-morning', level: 9, title: 'Morning in Bhairav', by: 'Written for this app', key: 'Bhairav, Sa = C', bpm: 72,
    about: 'Komal re and komal dha over a Sa–Pa drone. Let each note settle.',
    rh: 'C4:2=1 Db4=2 E4=3 | F4:2=4 G4:2=5 | Ab4=5 G4=4 F4=3 E4=2 | Db4:2=2 C4:2=1 | E4=1 F4=2 G4=3 Ab4=4 | B4:2=4 C5:2=5 | B4=5 Ab4=4 G4=3 F4=2 | E4=3 Db4=2 C4:2=1',
    lh: Array(8).fill('C3+G3:4').join(' | ') },
  { id: 'greensleeves', level: 10, title: 'Greensleeves', by: 'Traditional English (16th century)', key: 'A minor', bar: 3, pulse: 1.5, bpm: 88,
    about: 'Minor chords, a raised sixth and seventh, and a real change of mood in the second half.',
    rh: '.:2.5 A4:.5 | C5:1 D5:.5 E5:.75 F5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:1 A4:.5 A4:.75 G#4:.25 A4:.5 | B4:1 G#4:.5 E4:1 A4:.5 | C5:1 D5:.5 E5:.75 F5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:.75 B4:.25 A4:.5 G#4:.75 F#4:.25 G#4:.5 | A4:3 | G5:1.5 G5:.75 F#5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:1 A4:.5 A4:.75 G#4:.25 A4:.5 | B4:1 G#4:.5 E4:1.5 | G5:1.5 G5:.75 F#5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:.75 B4:.25 A4:.5 G#4:.75 F#4:.25 G#4:.5 | A4:3',
    lh: [['block', '-|Am|G|Am|E|Am|G|Am,E|Am|C|G|Am|E|C|G|Am,E|Am']] },
  { id: 'first-light', level: 11, title: 'First Light', by: 'Written for this app', key: 'C major', bpm: 84,
    about: 'Built from one small motif. Play it, then find where the motif returns, moves and changes.',
    rh: 'E4=1 G4=2 A4:2=3 | G4=3 E4=2 D4:2=1 | E4=1 G4=2 A4:2=3 | C5=5 A4=3 G4:2=2 | A4=2 C5=4 D5:2=5 | C5=5 A4=3 G4:2=2 | E4=3 G4=5 D4:2=2 | C4:4=1',
    lh: [['broken', 'C|G|Am|C|F|C|C,G|C']] },
  { id: 'auld-full', level: 12, goal: true, title: 'Auld Lang Syne (full arrangement)', by: 'Traditional Scottish', key: 'F major', bpm: 92,
    about: 'The course goal: introduction, verse, chorus and ending, both hands, at full speed.',
    rh: `C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3 C4 | ${AULD} | F4:2 A4:2 | A4+C5:4 | F4+A4+F5:4`,
    lh: [['root', 'F|C|Bb,C|F'], ['pulse', 'F|C|F|Bb|F|C|Bb,C|F'], ['broken', 'F|C|F|Bb|F|C|Bb,C'], ['block', 'F|F|F']] },
  // ---- more songs, open at any time ----
  { id: 'twinkle', level: 6, title: 'Twinkle, Twinkle, Little Star', by: 'Traditional French', key: 'C major', bpm: 92,
    about: 'One small stretch from G to A, with gentle chords.',
    rh: 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2',
    lh: [['block', 'C|F,C|F,C|G,C|C,F|C,G|C,F|C,G|C|F,C|F,C|G,C']] },
  { id: 'jingle-bells', level: 7, title: 'Jingle Bells (chorus)', by: 'James Lord Pierpont (1857)', key: 'C major', bpm: 116,
    about: 'Repeated notes and quick chord changes.',
    rh: 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4',
    lh: [['block', 'C|C|C|C|F|C|D|G|C|C|C|C|F|C|G|C']] },
  { id: 'ode-both', level: 8, title: 'Ode to Joy (both hands)', by: 'Ludwig van Beethoven', key: 'C major', bpm: 100,
    about: 'The full theme with its middle section, over beat chords.',
    rh: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2 | D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G3:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2',
    lh: [['pulse', 'C|G|C|G|C|G|C|G,C'], ['root', 'G|C|G|C,G'], ['pulse', 'C|G|C|G,C']] },
  { id: 'minuet', level: 10, title: 'Minuet in G (first half)', by: 'Christian Petzold', key: 'G major', bar: 3, bpm: 100,
    about: 'Two independent tunes at once: the classic hands-together test.',
    rh: 'D5 G4:.5 A4:.5 B4:.5 C5:.5 | D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 | G5 G4 G4 | C5 D5:.5 C5:.5 B4:.5 A4:.5 | B4 C5:.5 B4:.5 A4:.5 G4:.5 | F#4 G4:.5 A4:.5 B4:.5 G4:.5 | A4:3 | D5 G4:.5 A4:.5 B4:.5 C5:.5 | D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 | G5 G4 G4 | C5 D5:.5 C5:.5 B4:.5 A4:.5 | B4 C5:.5 B4:.5 A4:.5 G4:.5 | A4 B4:.5 A4:.5 G4:.5 F#4:.5 | G4:3',
    lh: 'G3:2 A3 | B3:3 | C4:3 | B3:3 | A3:3 | G3:3 | D4 B3 G3 | D4 D3:.5 C4:.5 B3:.5 A3:.5 | B3:2 A3 | G3 B3 G3 | C4:3 | B3 C4:.5 B3:.5 A3:.5 G3:.5 | A3:2 F#3 | G3:2 B3 | C4 D4 D3 | G3:2 G2' },
  { id: 'canon', level: 11, title: 'Canon (simplified, in C)', by: 'Johann Pachelbel', key: 'C major', bpm: 76,
    about: 'Eight chords repeat while the melody grows. A whole lesson in composing over a loop.',
    rh: 'E5:2 D5:2 | C5:2 B4:2 | A4:2 G4:2 | A4:2 B4:2 | C5:2 B4:2 | A4:2 G4:2 | F4:2 E4:2 | F4:2 D4:2 | C5 E5 D5 B4 | C5 A4 B4 G4 | A4 F4 G4 E4 | A4 C5 B4 D5 | E5:.5 C5:.5 D5:.5 E5:.5 D5:.5 B4:.5 C5:.5 D5:.5 | C5:.5 A4:.5 B4:.5 C5:.5 B4:.5 G4:.5 A4:.5 B4:.5 | A4:.5 F4:.5 G4:.5 A4:.5 G4:.5 E4:.5 F4:.5 G4:.5 | A4 C5 B4 D5 | C5:4',
    lh: [['block', 'C,G|Am,Em|F,C|F,G'], ['block', 'C,G|Am,Em|F,C|F,G'], ['broken', 'C,G|Am,Em|F,C|F,G'], ['broken', 'C,G|Am,Em|F,C|F,G'], ['block', 'C']] },
  { id: 'fur-elise', level: 12, title: 'Für Elise (opening)', by: 'Ludwig van Beethoven', key: 'A minor', bar: 1.5, pulse: 0.5, bpm: 52,
    about: 'The famous opening, passed from hand to hand.',
    rh: `.:1 E5:.25 D#5:.25 | ${ELISE} | B4:.5 .:.25 E4:.25 G#4:.25 B4:.25 | C5:.5 .:.25 E4:.25 E5:.25 D#5:.25 | ${ELISE} | B4:.5 .:.25 E4:.25 C5:.25 B4:.25 | A4:1.5`,
    lh: `.:1.5 | .:1.5 | ${EL_A} | ${EL_E} | ${EL_A} | .:1.5 | ${EL_A} | ${EL_E} | ${EL_A}` },
];

export function buildSong(s) {
  const bar = s.bar || 4;
  const right = parseTune(s.rh);
  let notes = right.notes, at = 0;
  if (typeof s.lh === 'string') notes = notes.concat(parseTune(s.lh, 'L').notes);
  else for (const [pattern, chords] of s.lh || []) {
    notes = notes.concat(accompaniment(chords, pattern, bar).map((n) => ({ ...n, t: n.t + at })));
    at += chords.split('|').length * bar;
  }
  return { ...s, bar, pulse: s.pulse || 1, notes, beats: right.beats, hands: s.lh ? 2 : 1, flats: usesFlats(JSON.stringify([s.rh, s.lh])) };
}
