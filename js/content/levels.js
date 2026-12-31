import { parseTune, midi, chordNotes, SCALES, THAATS, accompaniment, sargam, noteName, usesFlats } from '../theory.js';

// ---- small builders, so each exercise stays one readable line ----
const play = (title, tip, rh, o = {}) => {
  const notes = (rh ? parseTune(rh).notes : []).concat(o.lh ? parseTune(o.lh, 'L').notes : [], o.acc ? accompaniment(o.acc[1], o.acc[0], o.bar || 4) : []);
  return { kind: 'play', title, tip, notes, bar: 4, bpm: 72, mode: 'wait', src: [rh, o.lh].filter(Boolean), flats: usesFlats([rh, o.lh, o.acc?.[1]].join()), ...o };
};
const timed = (title, tip, rh, o = {}) => play(title, tip, rh, { mode: 'timed', ...o });
const rhythm = (title, tip, tune, o = {}) => ({ kind: 'rhythm', title, tip, notes: parseTune(tune).notes, bar: 4, bpm: 72, src: [tune], ...o });
const find = (title, tip, prompts, o = {}) => ({ kind: 'find', title, tip, prompts, ...o });
const anyKey = (names) => names.split(' ').map((n) => ({ text: n, notes: [midi(n + '4')], any: true }));
const staff = (names, clef = 'treble') => names.split(' ').map((n) => ({ text: '', notes: [midi(n)], staff: clef }));
const chordsOf = (names) => names.split(' ').map((n) => ({ text: n, notes: chordNotes(n, 60), any: true }));
const quiz = (title, tip, qs) => ({ kind: 'quiz', title, tip, qs: qs.map(([q, options, a, why, sound]) => ({ q, options, a, why, sound })) });
const ear = (title, tip, phrases, o = {}) => ({ kind: 'ear', title, tip, phrases: phrases.map((p) => parseTune(p).notes), ...o });
const compose = (title, tip, brief, start = {}) => ({ kind: 'compose', title, tip, brief, start });
const seq = (root, steps, d = 1) => steps.map((s) => `${noteName(root + s)}:${d}`).join(' ');
const upDown = (root, steps, d = 1) => seq(root, steps.concat([...steps].reverse().slice(1)), d);
const C = 60;
const scaleBrief = (name, root, steps) => ({ name, root, steps });
const CMAJ = scaleBrief('C major', 0, SCALES.major), AMIN = scaleBrief('A minor', 9, SCALES['natural minor']), CPENT = scaleBrief('C major pentatonic', 0, SCALES['major pentatonic']);
// A lesson's demo: keys below `split` belong to the left hand. 0 is all right hand, 128 all left.
const L = (title, body, demo, extra = {}) => ({ title, body, demo, ...extra });

export const LEVELS = [
  {
    title: 'Meet the keyboard', goal: 'Sit well, number your fingers and find any note without counting from the end.', song: 'hot-cross-buns',
    lessons: [
      L('How to sit', 'Sit on the front half of the seat with both feet on the floor. Your forearms should be level with the keys, elbows a little in front of your body. Let your shoulders drop.|Curve your fingers as if holding a small ball, and play on the fingertips, not the flat pads. The thumb plays on its side. If anything aches, stop, shake your hands out and sit again.'),
      L('Finger numbers', 'Each hand is numbered 1 to 5, starting at the thumb. So the thumb is 1 on both hands, the middle finger is 3 and the little finger is 5.|Whenever a small number appears on a note in this app, it tells you which finger to use. Good fingering is what makes fast playing possible later, so follow it even when another finger feels easier today.', 'C4=1 D4=2 E4=3 F4=4 G4=5'),
      L('Black keys are your map', 'Black keys come in groups of two and three, all along the keyboard. The white key just left of any <b>group of two</b> is <b>C</b>. The white key just left of any <b>group of three</b> is <b>F</b>.|Find every C on your keyboard now. Notes with the same name sound alike, only higher or lower. The distance from one C to the next is an <b>octave</b>.', 'C3=2 C4=2 C5=2 F3=2 F4=2 F5=2'),
      L('Seven letter names', 'White keys use seven letters, A to G, then start again. From C they run C D E F G A B, then C.|D sits between the two black keys. G and A sit inside the group of three. B is just right of the group of three. Learn those landmarks and you never have to count.', 'C4 D4 E4 F4 G4 A4 B4 C5'),
      L('Middle C, sharps and flats', '<b>Middle C</b> is the C nearest the middle of a 61-key keyboard. This app calls it C4. Yamaha manuals call the same key C3, so do not be puzzled when the numbers differ by one.|A <b>sharp</b> (#) is the very next key up, a <b>flat</b> (b) the very next key down. The black key between C and D is both C# and Db: one key, two names.', 'C4=1 C#4=3 D4=1 D#4=3 E4=1'),
    ],
    exercises: [
      find('Find C', 'Left of the two black keys. Any C counts.', anyKey('C C C C'), { spread: true }),
      find('C and F', 'Two black keys for C, three for F.', anyKey('C F F C F C C F')),
      find('C, D and E', 'The three white keys around the pair.', anyKey('C D E D C E D E C D')),
      find('F, G, A and B', 'The four white keys around the group of three.', anyKey('F G A B G B F A G F')),
      find('All seven letters', 'Go for calm and correct, not fast.', anyKey('C G D A E B F E A C G B')),
      find('Black keys', 'Sharp is one key up, flat is one key down.', anyKey('C# F# Bb Eb G# Db D# Gb Ab A#')),
      play('Five-finger walk', 'One finger for each key, thumb on middle C.', 'C4=1 D4=2 E4=3 F4=4 G4=5 F4=4 E4=3 D4=2 C4=1'),
      play('Left-hand walk', 'Little finger on the C below middle C.', '', { lh: 'C3=5 D3=4 E3=3 F3=2 G3=1 F3=2 E3=3 D3=4 C3=5' }),
      play('Same fingers, new home', 'Now the thumb starts on G.', 'G4=1 A4=2 B4=3 C5=4 D5=5 C5=4 B4=3 A4=2 G4=1'),
      quiz('Check your map', 'Four quick questions.', [
        ['Which white key is just left of two black keys?', ['A', 'C', 'F', 'G'], 1, 'C sits just left of every group of two.'],
        ['Which finger is number 1?', ['Thumb', 'Pointing finger', 'Little finger'], 0, 'The thumb is 1 on both hands.'],
        ['What is another name for F#?', ['Eb', 'Gb', 'Ab', 'Fb'], 1, 'F# and Gb are the same key.'],
        ['How far is it from one C to the next?', ['A scale step', 'A chord', 'An octave'], 2, 'Eight letter names apart: an octave.']]),
    ],
  },
  {
    title: 'Feel the beat', goal: 'Keep a steady pulse and play the common note lengths in time.', song: 'mary',
    lessons: [
      L('The beat', 'The beat is the steady pulse you tap your foot to. <b>Tempo</b> is how fast it goes, in beats per minute (BPM). At 60 BPM there is one beat a second.|Beats are grouped into <b>bars</b>. In 4/4 there are four beats in a bar, and the first is the strongest: <b>1</b> 2 3 4, <b>1</b> 2 3 4.', 'C4 C4 C4 C4 C4 C4 C4 C4'),
      L('Quarter, half and whole notes', 'A <b>quarter note</b> lasts one beat, a <b>half note</b> two and a <b>whole note</b> four. Hold the key down for the full length: letting go is part of the rhythm.|Count out loud. It feels silly and it works better than anything else.', 'C4 C4 C4 C4 | D4:2 D4:2 | E4:4'),
      L('Eighth notes', 'Two <b>eighth notes</b> fit in one beat. Count "1 and 2 and 3 and 4 and". The number falls on the beat, the "and" exactly half-way.', 'C4:.5 C4:.5 C4:.5 C4:.5 C4 C4'),
      L('Rests and dots', 'A <b>rest</b> is a measured silence. Count it exactly like a note.|A <b>dot</b> adds half of a note\'s own length. A dotted half note is 2 + 1 = 3 beats. A dotted quarter is one and a half, usually followed by an eighth note to complete the pair of beats.', 'C4 . C4 . | C4:3 . | D4:1.5 D4:.5 D4:2'),
      L('Using a metronome', 'A metronome is not there to push you. Set it slow enough that you can play without a mistake, then raise it by about 5 BPM at a time.|In this app a four-beat count comes first. The result tells you whether you tend to rush (early) or drag (late). On the PSR-I500, press [METRONOME], and set the speed with [TEMPO/TAP].', 'C4 D4 E4 F4'),
    ],
    exercises: [
      rhythm('Steady quarters', 'The lit key. One press on every click.', 'C4 C4 C4 C4 | C4 C4 C4 C4', { bpm: 70 }),
      rhythm('Halves and wholes', 'Hold each key for its full length.', 'C4:2 C4:2 | C4:4 | C4:2 C4:2 | C4:4', { bpm: 76 }),
      rhythm('Mixed lengths', 'Count out loud.', 'C4 C4 C4:2 | C4:2 C4 C4 | C4 C4 C4 C4 | C4:4', { bpm: 76 }),
      rhythm('Eighth-note pairs', 'One-and two-and.', 'C4:.5 C4:.5 C4 C4:.5 C4:.5 C4 | C4 C4 C4:.5 C4:.5 C4 | C4:.5 C4:.5 C4:.5 C4:.5 C4:2', { bpm: 70 }),
      rhythm('Mind the gaps', 'Do not play in the rests.', 'C4 . C4 . | C4 C4 . C4 | . C4 . C4 | C4:2 .:2', { bpm: 76 }),
      rhythm('Dotted rhythm', 'Long, short. Feel three halves, then one.', 'C4:1.5 C4:.5 C4 C4 | C4:1.5 C4:.5 C4:2 | C4:1.5 C4:.5 C4:1.5 C4:.5 | C4:4', { bpm: 72 }),
      rhythm('Three in a bar', 'A waltz: strong, light, light.', 'C4 C4 C4 | C4:2 C4 | C4 C4:.5 C4:.5 C4 | C4:3', { bar: 3, bpm: 96 }),
      timed('Five notes in time', 'Now real notes against the beat.', 'C4=1 D4=2 E4=3 F4=4 | G4:2=5 G4:2 | G4=5 F4=4 E4=3 D4=2 | C4:4=1', { bpm: 66 }),
      timed('Skipping about', 'Look ahead by one note.', 'C4=1 E4=3 D4=2 F4=4 | E4=3 G4=5 G4:2 | F4=4 D4=2 E4=3 C4=1 | D4:2=2 C4:2=1', { bpm: 66 }),
      quiz('Counting', 'How long is it?', [
        ['How many beats does a half note last?', ['1', '2', '4'], 1, 'Half of a four-beat whole note.'],
        ['How many eighth notes fit in one beat?', ['2', '3', '4'], 0, 'Two: "one-and".'],
        ['A dotted half note lasts…', ['2½ beats', '3 beats', '4 beats'], 1, '2 + half of 2 = 3.'],
        ['At 120 BPM, how many beats pass in one second?', ['1', '2', '12'], 1, '120 a minute is 2 a second.']]),
    ],
  },
  {
    title: 'First melodies', goal: 'Play five-note tunes smoothly with the right hand.', song: 'ode',
    lessons: [
      L('Five-finger position', 'Put your right thumb on middle C and let each finger rest on the next white key. This is <b>C position</b>. Your hand does not move; only the fingers do.|Keep fingers that are waiting close to their keys. High-flying fingers are the main cause of uneven playing.', 'C4=1 D4=2 E4=3 F4=4 G4=5'),
      L('Steps, skips and repeats', 'Melodies move in three ways: <b>steps</b> to the next key, <b>skips</b> over a key, and <b>repeats</b>. Most singable tunes are mainly steps with a few skips.|Before you play a new tune, look for these shapes. You will read groups, not single notes.', 'C4 D4 E4 E4 G4 E4 C4'),
      L('Legato: joined notes', '<b>Legato</b> means smooth and connected. Let one key rise exactly as the next goes down, like walking: there is always one foot on the ground.|The opposite is <b>staccato</b>: short and light, as if the key were hot.', 'C4 D4 E4 F4 G4 | C4:.5 .:.5 D4:.5 .:.5 E4:.5 .:.5'),
      L('Phrases breathe', 'A <b>phrase</b> is a musical sentence, often four bars long. Shape it: grow a little towards the middle, relax at the end, and lift your hand gently before the next one.|Sing it once. Where you breathe is where the phrase ends.', 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2'),
      L('How to practise', 'Do it in this order: <b>listen</b> first, play it <b>slowly</b> without a mistake, <b>repeat only the hard bars</b>, then join them up and raise the speed.|Playing a tune from the top ten times mostly practises the easy bits. Fifteen careful minutes every day beats two hours on Sunday.'),
    ],
    exercises: [
      play('Steps', 'Joined, even, quiet hand.', 'C4=1 D4=2 E4=3 D4=2 C4=1 D4=2 E4=3 F4=4 G4=5 F4=4 E4=3 D4=2 C4:2=1'),
      play('Skips', 'Miss out one key each time.', 'C4=1 E4=3 D4=2 F4=4 E4=3 G4=5 F4=4 D4=2 E4=3 C4=1'),
      play('Repeats', 'Let the key come fully up between repeats.', 'C4=1 C4 D4=2 D4 E4=3 E4 F4=4 F4 G4=5 G4 F4=4 F4 E4=3 D4=2 C4=1'),
      play('Weak fingers', 'Fingers 4 and 5 need this most.', 'E4=3 F4=4 G4=5 F4=4 E4=3 F4=4 G4=5 F4=4 G4=5 F4=4 G4=5 F4=4 E4:2=3'),
      timed('Au clair de la lune', 'A French folk tune in steps.', 'C4=1 C4 C4 D4=2 | E4:2=3 D4:2=2 | C4=1 E4=3 D4=2 D4 | C4:4=1', { bpm: 80 }),
      timed('Ode to Joy, first line', 'Phrase it as one breath.', 'E4=3 E4 F4=4 G4=5 | G4=5 F4=4 E4=3 D4=2 | C4=1 C4 D4=2 E4=3 | E4:1.5=3 D4:.5=2 D4:2', { bpm: 72 }),
      timed('In G position', 'Thumb on G; the finger pattern is the same.', 'G4=1 A4=2 B4=3 G4=1 | A4=2 B4=3 C5:2=4 | D5=5 C5=4 B4=3 A4=2 | G4:4=1', { bpm: 76 }),
      timed('Eighth-note run', 'Slow enough to stay even.', 'C4:.5=1 D4:.5=2 E4:.5=3 F4:.5=4 G4:2=5 | G4:.5=5 F4:.5=4 E4:.5=3 D4:.5=2 C4:2=1 | C4:.5=1 E4:.5=3 D4:.5=2 F4:.5=4 E4=3 G4=5 | C4:4=1', { bpm: 60 }),
      ear('Copy me: three notes', 'Listen, then play it back. All in C position.', ['C4 D4 E4', 'E4 D4 C4', 'C4 E4 G4', 'G4 F4 E4']),
      quiz('Words for playing', 'Three ideas from this level.', [
        ['Legato means…', ['Loud', 'Smooth and joined', 'Very short'], 1, 'Smooth and connected.'],
        ['C to E in C position is a…', ['Step', 'Skip', 'Repeat'], 1, 'It skips over D.'],
        ['The best way to fix a mistake is to…', ['Start again from the top', 'Play faster', 'Slowly repeat just that bar'], 2, 'Work on the bar that goes wrong.']]),
    ],
  },
  {
    title: 'Read music', goal: 'Read notes on the treble and bass staff straight to the keys.', song: 'lightly-row', songLabels: 'none',
    lessons: [
      L('The staff', 'Music is written on five lines and the four spaces between them. Higher on the page means higher on the keyboard, and each line or space is the next letter.|The <b>treble clef</b> is usually for the right hand. Its curl wraps round the line for G, the G above middle C.', 'G4', { staff: ['treble', 'G4'] }),
      L('Treble landmarks', 'Learn three places first: <b>middle C</b> on its own short line below the staff, <b>G</b> on the second line, and <b>C</b> in the third space. Work out the others from the nearest one.|The spaces from the bottom spell F A C E.', 'F4 A4 C5 E5', { staff: ['treble', 'C4 G4 C5'] }),
      L('Bass landmarks', 'The <b>bass clef</b> is usually for the left hand. Its two dots sit either side of the line for F, the F below middle C.|Landmarks: <b>middle C</b> on a short line above the staff, <b>F</b> on the fourth line and <b>C</b> in the second space.', 'C3 F3 C4', { staff: ['bass', 'C3 F3 C4'] }),
      L('Note shapes and bars', 'The shape shows the length. An open oval is a whole note; add a stem for a half note; fill it in for a quarter; add a tail or a beam for eighths.|Upright <b>bar lines</b> divide the music. The numbers at the start are the <b>time signature</b>: the top one is how many beats, the bottom one which note counts as a beat.', 'C4:4 | C4:2 C4:2 | C4 C4 C4 C4 | C4:.5 C4:.5 C4:.5 C4:.5'),
      L('Key signatures', 'Sharps or flats written right after the clef apply all the way through. One sharp means every F is F#: that is G major. One flat means every B is Bb: that is F major.|A <b>natural</b> sign cancels a sharp or flat until the end of the bar.', 'G4 A4 B4 C5 D5 E5 F#5 G5'),
    ],
    exercises: [
      find('Treble landmarks', 'Middle C, G and the C above.', staff('C4 G4 C5 G4 C4 C5 C4 G4')),
      find('Treble spaces', 'F A C E, from the bottom.', staff('F4 A4 C5 E5 C5 F4 E5 A4')),
      find('Treble lines', 'E G B D F, from the bottom.', staff('E4 G4 B4 D5 F5 B4 E4 D5 G4 F5')),
      find('Treble, mixed', 'Work from the nearest landmark.', staff('D4 B4 F4 E5 C4 A4 G4 D5 E4 C5 F5 G4')),
      find('Bass landmarks', 'C, F and middle C.', staff('C3 F3 C4 F3 C3 C4 F3 C3', 'bass')),
      find('Bass, mixed', 'The left hand\'s own territory.', staff('G3 E3 A3 D3 B3 C3 F3 G2 C4 A2 E3 B2', 'bass')),
      play('Read a line', 'Names are hidden. Trust the shapes.', 'C4 D4 E4 C4 | E4 F4 G4:2 | G4 E4 F4 D4 | C4:4', { labels: 'none' }),
      play('Read in the bass', 'Left hand alone.', '', { lh: 'C3 E3 G3 E3 | F3 D3 E3:2 | G3 F3 E3 D3 | C3:4', labels: 'none' }),
      timed('Read in time', 'Keep your eyes on the page, not your hands.', 'E4 G4 F4 D4 | E4 C4 D4:2 | E4 F4 G4 E4 | D4:2 C4:2', { labels: 'none', bpm: 60 }),
      quiz('Signs on the page', 'What does it tell you?', [
        ['The treble clef curls round which note?', ['C', 'F', 'G'], 2, 'It is also called the G clef.'],
        ['The spaces of the treble staff spell…', ['FACE', 'EGBDF', 'ACEG'], 0, 'F A C E from the bottom.'],
        ['One sharp in the key signature means…', ['Play F as F#', 'Play C as C#', 'Play louder'], 0, 'The first sharp is always F#.'],
        ['In 3/4 time there are…', ['Four beats in a bar', 'Three beats in a bar', 'Three bars'], 1, 'The top number counts the beats.']]),
    ],
  },
  {
    title: 'Two hands', goal: 'Get the left hand confident, then put both hands together.', song: 'saints',
    lessons: [
      L('Wake up the left hand', 'For most people the left hand is weaker, so give it its own time. Its C position has the little finger on the C below middle C and the thumb on G.|Play each exercise with the left hand alone until it feels boring. Boring means ready.', 'C3=5 D3=4 E3=3 F3=2 G3=1'),
      L('Together, one beat at a time', 'Do not think of two tunes. Think of one list of events: "both, right, right, both, right…". Go so slowly that you can name each one before it happens.|In this app the falling notes show it: whatever lands together is one event.', 'C3+C4 D4 E4 F4 G3+G4:2'),
      L('Mirror and parallel', 'When hands move in <b>opposite</b> directions they use the same finger numbers, so it is the easiest kind of playing together. <b>Parallel</b> movement uses different fingers in each hand, and needs more care.', 'C4+C3 D4+B2 E4+A2 D4+B2 C4+C3'),
      L('Held notes', 'A lot of keyboard music has the left hand holding while the right hand moves. The danger is letting go too soon, or stopping the melody to change the left hand.|Practise the <b>change itself</b>: the last melody note before it and the first after it, ten times.', 'C3+C4 D4 E4 F4 | G2+G4 F4 E4 D4 | C3+C4:4'),
      L('When it falls apart', 'It always does at first. Go back: right hand alone twice, left hand alone twice, then together at half speed.|If one spot keeps failing, take only two notes across the join. The brain learns joins, not whole pieces.'),
    ],
    exercises: [
      play('Left hand steps', 'Quiet wrist, curved fingers.', '', { lh: 'C3=5 D3=4 E3=3 D3=4 | E3=3 F3=2 G3:2=1 | G3=1 F3=2 E3=3 D3=4 | C3:4=5' }),
      timed('Left hand skips', 'In time now.', '', { lh: 'C3=5 E3=3 G3=1 E3=3 | D3=4 F3=2 E3:2=3 | G3=1 E3=3 F3=2 D3=4 | C3:4=5', bpm: 66 }),
      play('Mirror', 'Both thumbs on middle C\'s neighbours; same fingers in each hand.', 'D4=1 E4=2 F4=3 G4=4 A4=5 G4=4 F4=3 E4=2 D4=1', { lh: 'C4=1 B3=2 A3=3 G3=4 F3=5 G3=4 A3=3 B3=2 C4=1' }),
      play('Parallel', 'Same notes, different fingers.', 'C4=1 D4=2 E4=3 F4=4 G4=5 F4=4 E4=3 D4=2 C4=1', { lh: 'C3=5 D3=4 E3=3 F3=2 G3=1 F3=2 E3=3 D3=4 C3=5' }),
      play('Take turns', 'One hand answers the other.', 'C4=1 E4=3 G4:2=5 | .:4 | G4=5 E4=3 C4:2=1 | .:4', { lh: '.:4 | C3=5 E3=3 G3:2=1 | .:4 | G3=1 E3=3 C3:2=5' }),
      timed('Hold and move', 'Keep the left hand down for the whole bar.', 'C4=1 D4=2 E4=3 F4=4 | G4=5 F4=4 E4=3 D4=2 | E4=3 F4=4 G4=5 E4=3 | C4:4=1', { lh: 'C3:4=5 | G3:4=1 | C3:4=5 | C3:4', bpm: 60 }),
      timed('Two against one', 'Left hand moves every two beats.', 'E4=3 E4 F4=4 G4=5 | G4=5 F4=4 E4=3 D4=2 | C4=1 D4=2 E4=3 D4=2 | C4:4=1', { lh: 'C3:2=5 G3:2=1 | G3:2=1 C3:2=5 | C3:2=5 G3:2=1 | C3:4=5', bpm: 60 }),
      timed('Ode with a bass note', 'A tune you know, with company.', 'E4=3 E4 F4=4 G4=5 | G4=5 F4=4 E4=3 D4=2 | C4=1 C4 D4=2 E4=3 | D4:1.5=2 C4:.5=1 C4:2', { lh: 'C3:4=5 | G3:4=1 | C3:4=5 | G3:2=1 C3:2=5', bpm: 66 }),
      timed('Left hand has the tune', 'The right hand holds this time.', 'E4+G4:4 | F4+G4:4 | E4+G4:4 | E4+G4:4', { lh: 'C3=5 D3=4 E3=3 C3=5 | D3=4 E3=3 F3:2=2 | E3=3 G3=1 F3=2 D3=4 | C3:4=5', bpm: 60 }),
      timed('Eighths over halves', 'The right hand gets busy. Stay slow.', 'C4:.5=1 D4:.5=2 E4:.5=3 F4:.5=4 G4=5 E4=3 | F4:.5=4 E4:.5=3 D4:.5=2 C4:.5=1 D4:2=2 | E4:.5=3 F4:.5=4 G4:.5=5 F4:.5=4 E4=3 D4=2 | C4:4=1', { lh: 'C3:2=5 C3:2 | G3:2=1 G3:2 | C3:2=5 G3:2=1 | C3:4=5', bpm: 54 }),
    ],
  },
  {
    title: 'Scales and keys', goal: 'Play major and minor scales with correct fingering and know what a key is.', song: 'joy',
    lessons: [
      L('The major scale', 'A major scale is a pattern of whole steps (two keys) and half steps (one key): <b>whole whole half, whole whole whole half</b>.|Start on C and the pattern falls on the white keys. Start anywhere else and you need black keys to keep it.', 'C4 D4 E4 F4 G4 A4 B4 C5'),
      L('Thumb under', 'Eight notes, five fingers. Going up in the right hand, play 1 2 3, then slide the thumb <b>under</b> to play the fourth note: 1 2 3 <b>1</b> 2 3 4 5. Coming down, finger 3 crosses <b>over</b> the thumb.|Start moving the thumb early, while 2 is still playing. The hand glides; the elbow does not jump.', 'C4=1 D4=2 E4=3 F4=1 G4=2 A4=3 B4=4 C5=5'),
      L('G and F major', '<b>G major</b> has one sharp, F#. <b>F major</b> has one flat, Bb.|G major uses the same fingering as C. F major in the right hand is different: 1 2 3 4, then thumb under, 1 2 3 4. That way the thumb never lands on Bb.', 'G4=1 A4=2 B4=3 C5=1 D5=2 E5=3 F#5=4 G5=5'),
      L('Minor scales', 'Every major scale has a <b>relative minor</b> that uses the same notes, starting on its sixth note. A minor shares all of C major\'s white keys, yet sounds darker.|The <b>harmonic minor</b> raises the seventh note. In A minor that is G#, and it pulls strongly back to A.', 'A3 B3 C4 D4 E4 F4 G#4 A4', { split: 0 }),
      L('What a key gives you', 'To be "in C major" means C feels like home, and most notes come from its scale. The notes have numbers, 1 to 8. A tune described by number can be moved to any key.|That is <b>transposing</b>. The [TRANSPOSE] button on the PSR-I500 does it for you, but doing it by hand is how you learn to compose.', 'C4 E4 G4 E4 C4 | D4 F#4 A4 F#4 D4'),
    ],
    exercises: [
      play('Thumb under, only', 'Just the crossing, again and again.', 'E4=3 F4=1 E4=3 F4=1 E4=3 F4=1 D4=2 E4=3 F4=1 G4=2 F4=1 E4=3 D4=2'),
      play('C major, right hand', '1 2 3 1 2 3 4 5, and back.', 'C4=1 D4=2 E4=3 F4=1 G4=2 A4=3 B4=4 C5=5 B4=4 A4=3 G4=2 F4=1 E4=3 D4=2 C4=1'),
      play('C major, left hand', '5 4 3 2 1 3 2 1, and back.', '', { lh: 'C3=5 D3=4 E3=3 F3=2 G3=1 A3=3 B3=2 C4=1 B3=2 A3=3 G3=1 F3=2 E3=3 D3=4 C3=5' }),
      play('G major, right hand', 'Watch for F#.', 'G4=1 A4=2 B4=3 C5=1 D5=2 E5=3 F#5=4 G5=5 F#5=4 E5=3 D5=2 C5=1 B4=3 A4=2 G4=1'),
      play('F major, right hand', '1 2 3 4 1 2 3 4: finger 4 on Bb.', 'F4=1 G4=2 A4=3 Bb4=4 C5=1 D5=2 E5=3 F5=4 E5=3 D5=2 C5=1 Bb4=4 A4=3 G4=2 F4=1', { flats: true }),
      play('A harmonic minor', 'Same fingering as C. G# leads home.', 'A4=1 B4=2 C5=3 D5=1 E5=2 F5=3 G#5=4 A5=5 G#5=4 F5=3 E5=2 D5=1 C5=3 B4=2 A4=1'),
      timed('C major in time', 'No bump at the thumb.', 'C4=1 D4=2 E4=3 F4=1 | G4=2 A4=3 B4=4 C5=5 | B4=4 A4=3 G4=2 F4=1 | E4=3 D4=2 C4:2=1', { bpm: 80 }),
      play('C major, both hands', 'Your thumbs cross at different times. Go very slowly.', 'C4=1 D4=2 E4=3 F4=1 G4=2 A4=3 B4=4 C5=5', { lh: 'C3=5 D3=4 E3=3 F3=2 G3=1 A3=3 B3=2 C4=1' }),
      play('Move a tune', 'The same five-note tune in C, F and G.', 'C4 D4 E4 C4 G4:2 | F4 G4 A4 F4 C5:2 | G4 A4 B4 G4 D5:2', { bar: 6 }),
      quiz('Major or minor?', 'Listen, then decide.', [
        ['Which kind of scale is this?', ['Major', 'Minor'], 0, 'Bright third note: major.', seq(C, SCALES.major, 0.5)],
        ['Which kind of scale is this?', ['Major', 'Minor'], 1, 'The lowered third makes it minor.', seq(C, SCALES['harmonic minor'], 0.5)],
        ['Which note is sharp in G major?', ['C', 'F', 'G'], 1, 'F becomes F#.'],
        ['What is the relative minor of C major?', ['A minor', 'D minor', 'C minor'], 0, 'The sixth note of C major is A.'],
        ['Which kind of scale is this?', ['Major', 'Minor'], 1, 'Natural minor from A.', seq(57, SCALES['natural minor'], 0.5)]]),
    ],
  },
  {
    title: 'Chords', goal: 'Build major and minor chords and change between them without looking.', song: 'amazing-grace',
    lessons: [
      L('What a chord is', 'A chord is three or more notes together. The simplest is a <b>triad</b>: take a note, skip one, take one, skip one, take one. From C that is C E G.|Play it with fingers 1 3 5 in the right hand, 5 3 1 in the left. All three notes should start at exactly the same moment.', 'C4 E4 G4 C4+E4+G4:3'),
      L('Major and minor', 'Count keys from the bottom note, including black ones. <b>Major</b> is 4 up, then 3. <b>Minor</b> is 3 up, then 4. Only the middle note changes, by one key.|C major is C E G. C minor is C Eb G. Major sounds open, minor sounds inward.', 'C4+E4+G4:2 C4+Eb4+G4:2'),
      L('The chords of a key', 'Build a triad on each note of C major and you get C, Dm, Em, F, G, Am and one diminished chord. Musicians number them with Roman numerals: <b>I ii iii IV V vi</b>. Small letters mean minor.|I, IV and V (C, F, G) are enough for thousands of songs.', 'C4+E4+G4 D4+F4+A4 E4+G4+B4 F4+A4+C5 G4+B4+D5 A4+C5+E5'),
      L('Inversions', 'The notes of a chord can be in any order. C E G is <b>root position</b>, E G C the <b>first inversion</b> and G C E the <b>second</b>.|Inversions let your hand stay nearly still. C (C E G) to F (C F A) keeps one finger down and moves two by a step or so.', 'C4+E4+G4 E4+G4+C5 G4+C5+E5'),
      L('Smooth changes', 'Before you move, look for the note both chords share and keep that finger down. Then prepare the shape in the air, and land with all the fingers at once.|Practise pairs: C–G, C–F, Am–F. Four beats each, then two, then one.', 'C3+E3+G3:2 C3+F3+A3:2 B2+D3+G3:2 C3+E3+G3:2'),
    ],
    exercises: [
      find('C, F and G', 'All three notes, in any octave.', chordsOf('C F G C G F C')),
      find('Add the minors', 'Am, Dm and Em are all white keys.', chordsOf('Am Dm Em Am C Em F Dm G')),
      find('Major into minor', 'Move only the middle finger.', chordsOf('C Cm G Gm F Fm D Dm A Am')),
      find('Chords with black keys', 'Count 4 and 3, or 3 and 4.', chordsOf('D A E Bb Eb Bm F#m Gm')),
      play('Inversions of C', 'Up through the three shapes and back.', 'C4+E4+G4 E4+G4+C5 G4+C5+E5 E4+G4+C5 C4+E4+G4'),
      play('C to F to G, close together', 'The hand hardly moves.', '', { acc: ['block', 'C|F|C|G|C'] }),
      timed('Change on the beat', 'One chord in each bar. Prepare on beat 4.', '', { acc: ['block', 'C|G|Am|F|C|G|C'], bpm: 66 }),
      timed('Two changes a bar', 'Twice as quick.', '', { acc: ['block', 'C,F|C,G|Am,F|G,C'], bpm: 60 }),
      timed('Tune and chords', 'Chords under a simple melody.', 'E4=3 D4=2 C4:2=1 | F4=4 E4=3 D4:2=2 | E4=3 F4=4 G4:2=5 | E4=3 D4=2 C4:2=1', { acc: ['block', 'C|G|C|G,C'], bpm: 60 }),
      quiz('Hear the chord', 'Major or minor?', [
        ['Major or minor?', ['Major', 'Minor'], 0, 'C major.', 'C4+E4+G4:2'], ['Major or minor?', ['Major', 'Minor'], 1, 'A minor.', 'A3+C4+E4:2'],
        ['Major or minor?', ['Major', 'Minor'], 1, 'G minor.', 'G3+Bb3+D4:2'], ['Major or minor?', ['Major', 'Minor'], 0, 'F major, inverted.', 'A3+C4+F4:2'],
        ['Which chord is IV in C major?', ['Em', 'F', 'G'], 1, 'Count up: C D E F.']]),
    ],
  },
  {
    title: 'Accompaniment', goal: 'Turn plain chords into a moving left hand, and use the keyboard\'s own Styles.', song: 'silent-night',
    lessons: [
      L('Patterns, not chords', 'A held chord is correct, but it sits still. Accompaniment patterns play the same notes in a rhythm.|Learn each pattern on one chord until it runs by itself, then change chords. The pattern never stops for the change.', 'C3 E3 G3 E3 C3 E3 G3 E3'),
      L('Broken chords and Alberti bass', '<b>Broken chord</b>: low, middle, high, middle. <b>Alberti bass</b>: low, high, middle, high, the sound of Mozart.|Keep the left hand quieter than the melody. This is hard. Practise with the right hand loud and the left hand barely touching.', 'C3:.5 G3:.5 E3:.5 G3:.5 C3:.5 G3:.5 E3:.5 G3:.5'),
      L('Bass and chord', 'Play a low root note, then the chord above it. In three it is a waltz: <b>bass</b> chord chord. In four it is <b>bass</b> chord <b>bass</b> chord.|Your eyes will want to follow the jump. Try to feel the distance instead.', 'C3 E3+G3+C4 E3+G3+C4 | G2 D3+G3+B3 D3+G3+B3', { split: 128 }),
      L('Letting the keyboard play: Styles', 'The PSR-I500 has 282 Styles: drums, bass and chords that follow your left hand. Press [STYLE], choose one, press [ACMP ON/OFF], then [SYNC START], and play a chord left of the split point (F#2 by Yamaha\'s naming).|Use [MAIN/AUTO FILL] to change between variations A and B, and [INTRO/ENDING/rit.] to begin and finish. The PSR-I500 section of this app has the full steps.'),
      L('Lead sheets', 'Most pop and film songs are shared as a <b>lead sheet</b>: just the melody and chord names. Everything in this level turns one into a full performance.|Pick a pattern that suits the mood, find close inversions, and add the tune on top. That is already arranging.', 'E4:2 G4:2 | A4:2 G4:2'),
    ],
    exercises: [
      play('Broken C', 'One chord until it is automatic.', '', { acc: ['broken', 'C|C'] }),
      timed('Broken chords, changing', 'Never stop for the change.', '', { acc: ['broken', 'C|Am|F|G'], bpm: 56 }),
      timed('Alberti bass', 'Light thumb.', '', { acc: ['alberti', 'C|G|C|G|C'], bpm: 56 }),
      timed('Waltz pattern', 'Bass on 1, chords on 2 and 3.', '', { acc: ['waltz', 'C|G|G|C|F|C|G|C'], bar: 3, bpm: 84 }),
      timed('Bass and chord in four', 'A march or a slow pop beat.', '', { acc: ['waltz', 'C|F|G|C'], bpm: 72 }),
      timed('Beat chords', 'Even weight on every beat.', '', { acc: ['pulse', 'Am|F|C|G|Am'], bpm: 76 }),
      timed('Tune over broken chords', 'Melody louder than the pattern.', 'E4:2=3 G4:2=5 | E4:4=3 | F4:2=4 A4:2=5 | G4:4=5 | E4:2=3 D4:2=2 | C4:4=1', { acc: ['broken', 'C|Am|F|C|C,G|C'], bpm: 54 }),
      timed('Tune over a waltz', 'Three in a bar.', 'E4:2=3 G4=5 | F4:3=4 | D4:2=2 F4=4 | E4:3=3 | G4:2=5 E4=3 | A4:3=5 | G4=4 F4=3 D4=1 | C4:3=1', { acc: ['waltz', 'C|F|G|C|C|F|G|C'], bar: 3, bpm: 76 }),
      timed('From a lead sheet', 'Only the pattern has changed since level 7.', 'G4:1.5=5 E4:.5=3 C4:2=1 | A4:1.5=5 F4:.5=3 C4:2=1 | B3=1 D4=2 G4:2=5 | E4:4=3', { acc: ['alberti', 'C|F|G|C'], bpm: 52 }),
      quiz('Style control', 'About the PSR-I500\'s accompaniment.', [
        ['Which button turns on chord recognition in the left hand?', ['[SONG]', '[ACMP ON/OFF]', '[DUAL]'], 1, 'ACMP is Auto Accompaniment (manual, page 25).'],
        ['With [SYNC START] on, when does the Style begin?', ['When you play a chord', 'After four beats', 'When you press [DEMO]'], 0, 'It waits for your left hand (page 25).'],
        ['Which button adds a fill and changes section?', ['[MAIN/AUTO FILL]', '[TRANSPOSE]', '[AUDIO]'], 0, 'It moves between Main A and B with a fill (pages 59 and 60).'],
        ['In a waltz pattern, the bass note is on beat…', ['1', '2', '3'], 0, 'Bass, chord, chord.']]),
    ],
  },
  {
    title: 'Indian foundations', goal: 'Play sa re ga ma, alankars, thaats and count a taal over a drone.', song: 'bhairav-morning', songLabels: 'sargam', drone: true,
    lessons: [
      L('Sa re ga ma', 'The seven <b>swaras</b> are Sa Re Ga Ma Pa Dha Ni. Unlike C D E, they are not fixed: <b>Sa can be any key</b> that suits the singer, and the rest are placed around it. Here Sa is C, to make it easy to see.|Sa and Pa never change. Re, Ga, Dha and Ni can be <b>komal</b> (one key lower), and Ma can be <b>tivra</b> (one key higher). This app writes komal notes in small letters and tivra Ma as Ma\'.', 'C4 D4 E4 F4 G4 A4 B4 C5', { labels: 'sargam' }),
      L('The drone', 'Indian classical music has no chord changes. Instead a <b>tanpura</b> repeats Sa and Pa behind everything, and every note gets its colour from its distance to that Sa.|Turn on the drone in this app, or use Riyaz on the PSR-I500: press [RIYAZ], choose a pattern, press [START/STOP], then a [TANPURA] button. Hold a single Sa until it melts into the drone.', 'C3+G3+C4:4', { split: 128, labels: 'sargam', drone: true }),
      L('Alankars', 'An <b>alankar</b> is a pattern moved step by step through the scale: SRG, RGM, GMP and so on, then back down. It is daily practice for singers and players alike.|In Carnatic music the first exercises are <b>sarali varisai</b>, traditionally in the raga Mayamalavagowla, which uses the same notes as the thaat Bhairav below.', 'C4 D4 E4 D4 E4 F4 E4 F4 G4 F4 G4 A4 G4 A4 B4 A4 B4 C5', { labels: 'sargam' }),
      L('Ten thaats', 'North Indian music groups ragas under ten parent scales, the <b>thaats</b>. Bilawal is the major scale. <b>Kalyan</b> has tivra Ma. <b>Khamaj</b> has komal ni. <b>Kafi</b> has komal ga and ni. <b>Bhairav</b> has komal re and dha. <b>Bhairavi</b> has all four komal.|A thaat is only a scale. A <b>raga</b> adds rules: which notes to rest on, which phrases belong to it, often a time of day.', seq(C, THAATS.Bhairav), { labels: 'sargam', drone: true }),
      L('Taal', 'A <b>taal</b> is a repeating cycle of beats (matras). <b>Teental</b> has 16, as 4+4+4+4. <b>Keherwa</b> has 8, <b>Dadra</b> 6, <b>Rupak</b> 7 (3+2+2) and <b>Jhaptal</b> 10 (2+3+2+3).|The first beat is <b>sam</b>, the point everything returns to. A section marked by a wave of the hand instead of a clap is <b>khali</b>. In Teental you clap on 1, 5 and 13, and wave on 9.', 'C4 G3 G3 G3 C4 G3 G3 G3 B3 G3 G3 G3 C4 G3 G3 G3', { labels: 'sargam', split: 0 }),
    ],
    exercises: [
      find('Find the swaras', 'Sa is C. Any octave.', [0, 7, 4, 2, 9, 5, 11, 7, 2, 0].map((s) => ({ text: sargam(s), notes: [C + s], any: true })), { labels: 'none', names: 'sargam' }),
      find('Komal and tivra', 'Small letters are komal. Ma\' is tivra.', [1, 3, 6, 8, 10, 4, 3, 6, 1].map((s) => ({ text: sargam(s), notes: [C + s], any: true })), { labels: 'none', names: 'sargam' }),
      play('Aroh and avroh', 'Up and down Bilawal, over the drone.', upDown(C, THAATS.Bilawal), { labels: 'sargam', drone: true }),
      play('Alankar 1', 'SRG, RGM, GMP…', 'C4 D4 E4 | D4 E4 F4 | E4 F4 G4 | F4 G4 A4 | G4 A4 B4 | A4 B4 C5 | C5 B4 A4 | B4 A4 G4 | A4 G4 F4 | G4 F4 E4 | F4 E4 D4 | E4 D4 C4', { labels: 'sargam', drone: true, bar: 3 }),
      play('Alankar 2', 'SG, RM, GP: skips.', 'C4 E4 | D4 F4 | E4 G4 | F4 A4 | G4 B4 | A4 C5 | C5 A4 | B4 G4 | A4 F4 | G4 E4 | F4 D4 | E4 C4', { labels: 'sargam', drone: true, bar: 2 }),
      play('Kalyan', 'Tivra Ma lifts the whole scale.', upDown(C, THAATS.Kalyan), { labels: 'sargam', drone: true }),
      play('Bhairav, the sarali scale', 'Komal re and komal dha.', upDown(C, THAATS.Bhairav), { labels: 'sargam', drone: true, flats: true }),
      play('Bhairavi', 'All four komal notes.', upDown(C, THAATS.Bhairavi), { labels: 'sargam', drone: true, flats: true }),
      rhythm('Teental claps', 'Press on sam (1), 5 and 13. Stay silent on the khali, 9.', 'C4:4 | C4:4 | .:4 | C4:4 | C4:4 | C4:4 | .:4 | C4:4', { bpm: 120, noHold: true }),
      quiz('Taal and thaat', 'Count and listen.', [
        ['How many matras in Teental?', ['8', '12', '16'], 2, '4 + 4 + 4 + 4.'],
        ['What is sam?', ['The first beat of the cycle', 'A silent beat', 'The drone'], 0, 'Everything resolves on sam.'],
        ['Which thaat is this?', ['Bilawal', 'Bhairav', 'Kalyan'], 1, 'The wide gap from komal re to Ga gives it away.', seq(C, THAATS.Bhairav, 0.5)],
        ['Which thaat is this?', ['Kalyan', 'Bilawal', 'Bhairavi'], 0, 'Tivra Ma.', seq(C, THAATS.Kalyan, 0.5)],
        ['How is Jhaptal divided?', ['3+2+2', '2+3+2+3', '4+4'], 1, 'Ten matras: 2+3+2+3.']]),
    ],
  },
  {
    title: 'Ear and harmony', goal: 'Recognise intervals and progressions, and understand why chords pull.', song: 'greensleeves',
    lessons: [
      L('Intervals', 'An <b>interval</b> is the distance between two notes. Count letter names including both ends: C to G is a <b>fifth</b>.|Borrow tunes you know. A perfect fourth opens "Amazing Grace", a perfect fifth starts "Twinkle, Twinkle" (first to third note), and an octave opens "Over the Rainbow".', 'C4 F4:2 C4 G4:2 C4 C5:2'),
      L('Home, away, tension', 'In any key, chord I is home, IV is going out, and V wants to come back. That pull from V to I drives most Western music.|Play G then C. Then play G and stop. The itch you feel is the reason chords move.', 'F3+A3+C4:2 G3+B3+D4:2 | C3+E3+G3+C4:4', { split: 128 }),
      L('Four chords, many songs', '<b>I–V–vi–IV</b> in C is C G Am F. Change the starting place and the mood changes: Am F C G sounds more serious with exactly the same chords.|Others worth knowing: <b>I–vi–IV–V</b> (1950s ballads), <b>ii–V–I</b> (jazz and film songs), and the twelve-bar blues.', 'C4+E4+G4:2 B3+D4+G4:2 | C4+E4+A4:2 C4+F4+A4:2', { split: 0 }),
      L('Seventh chords', 'Add one more third on top and the chord gains colour. <b>G7</b> (G B D F) pulls home even harder. <b>Cmaj7</b> is soft and open. <b>Dm7</b> is warm.|Sevenths can leave out a note. If four are too many for your hand, drop the fifth.', 'D4+F4+A4+C5:2 G3+B3+D4+F4:2 | C4+E4+G4+B4:4', { split: 0 }),
      L('Working out a song by ear', '1. Find <b>home</b>: hum the note where the song could stop. 2. Find the <b>bass</b>: the lowest note in each bar usually names the chord. 3. Try I, IV, V and vi first. 4. Then pick out the tune, mostly in steps.|Do one short tune a week. Nothing improves your composing more.'),
    ],
    exercises: [
      quiz('Name the interval', 'Two notes, rising.', [
        ['Which interval?', ['Third', 'Fifth', 'Octave'], 1, 'C to G.', 'C4 G4:2'], ['Which interval?', ['Second', 'Fourth', 'Octave'], 2, 'C to C.', 'C4 C5:2'],
        ['Which interval?', ['Second', 'Third', 'Fifth'], 0, 'Next-door letters.', 'D4 E4:2'], ['Which interval?', ['Third', 'Fourth', 'Fifth'], 0, 'C to E.', 'C4 E4:2'],
        ['Which interval?', ['Second', 'Fourth', 'Sixth'], 1, 'The start of Amazing Grace.', 'C4 F4:2'], ['Which interval?', ['Third', 'Fourth', 'Sixth'], 2, 'C to A.', 'C4 A4:2']]),
      ear('Copy me: skips', 'Listen, then play it back.', ['C4 G4 E4', 'E4 C4 F4', 'G4 C5 G4', 'C4 A4 G4']),
      ear('Copy me: phrases', 'Four or five notes in C major.', ['C4 D4 E4 G4', 'G4 A4 G4 E4', 'E4 F4 D4 C4', 'C5 B4 G4 A4 G4']),
      ear('Copy the bass', 'Left hand. Root notes of a progression.', ['C3 G3 A3 F3', 'A3 F3 C3 G3', 'C3 A3 F3 G3']),
      quiz('Home or away?', 'Does it sound finished?', [
        ['Does this end at home?', ['Yes', 'No'], 0, 'G to C: V to I.', 'G3+B3+D4:2 C3+E3+G3+C4:2'], ['Does this end at home?', ['Yes', 'No'], 1, 'It stops on V and hangs in the air.', 'C3+E3+G3:2 G3+B3+D4:2'],
        ['Does this end at home?', ['Yes', 'No'], 0, 'F to C, the "Amen" ending.', 'F3+A3+C4:2 C3+E3+G3+C4:2'], ['Does this end at home?', ['Yes', 'No'], 1, 'V to vi: a surprise turn.', 'G3+B3+D4:2 A3+C4+E4:2']]),
      find('Seventh chords', 'Four notes each.', chordsOf('G7 C7 D7 Am7 Dm7 Cmaj7 Em7')),
      timed('I–V–vi–IV', 'The most used loop in pop.', '', { acc: ['pulse', 'C|G|Am|F|C|G|Am|F'], bpm: 88 }),
      timed('ii–V–I', 'Smooth seventh chords.', '', { acc: ['block', 'Dm7|G7|Cmaj7|Cmaj7|Dm7|G7|Cmaj7'], bpm: 72 }),
      timed('The same loop in G', 'G D Em C: transposed.', '', { acc: ['broken', 'G|D|Em|C|G'], bpm: 58 }),
      quiz('Which progression?', 'Listen for the bass.', [
        ['Which is it?', ['C G Am F', 'C F G C'], 1, 'Out to F, tension on G, home.', 'C3+E4+G4 F3+C4+F4+A4 G3+B3+D4+G4 C3+C4+E4+G4'], ['Which is it?', ['C G Am F', 'C F G C'], 0, 'It ends away from home.', 'C3+C4+E4+G4 G3+B3+D4+G4 A3+C4+E4+A4 F3+C4+F4+A4'],
        ['Which is it?', ['Am F C G', 'C G Am F'], 0, 'It starts on the minor chord.', 'A3+C4+E4+A4 F3+C4+F4+A4 C3+C4+E4+G4 G3+B3+D4+G4'],
        ['What does V want to do?', ['Go to I', 'Stay still', 'Become minor'], 0, 'V pulls to I.']]),
    ],
  },
  {
    title: 'Start composing', goal: 'Grow a small idea into a melody with chords, bass and mood.', song: 'first-light',
    lessons: [
      L('Start with a motif', 'A <b>motif</b> is a tiny idea: two to five notes with a clear rhythm. Beethoven built a symphony from four.|Limit yourself. Pick three notes and one rhythm, and play it until you like it. Rules make ideas come; a blank page does not.', 'E4 G4 A4:2'),
      L('Grow it', 'Four ways to get from one bar to four. <b>Repeat</b> it. <b>Sequence</b> it: same shape, a step higher or lower. <b>Turn it upside down</b>. <b>Change the ending</b>.|A reliable plan for four bars is: idea, idea again, something different, ending.', 'E4 G4 A4:2 | D4 F4 G4:2 | E4 G4 A4 G4 | C4:4'),
      L('Melody over chords', 'On the first beat of each bar, choose a note from that bar\'s chord. Between the strong beats, move freely by step.|Notes outside the chord are not wrong. They add tension, as long as they move on to a chord note.', 'E4 F4 G4 E4 | D4 E4 D4 B3 | C4:4', { split: 0 }),
      L('Question and answer', 'Phrases often come in pairs. The first ends on a note that feels open, such as D or G in the key of C. The second begins the same way and ends at home, on C.|This one idea turns four bars into eight.', 'E4 G4 A4 G4 | E4 D4 D4:2 | E4 G4 A4 G4 | E4 D4 C4:2'),
      L('Bass and mood', 'Mood comes from several choices together: <b>major or minor</b>, <b>speed</b>, <b>high or low</b>, <b>busy or sparse</b>. Change just one and listen to what happens.|For the bass, begin with root notes. Then try moving by step between them: C, B, A, G under C, G, Am, G is an instant ballad.', 'C3+E4+G4:2 B2+D4+G4:2 | A2+C4+E4:2 G2+B3+D4:2', { split: 57 }),
    ],
    exercises: [
      play('Play the motif\'s family', 'The idea, a sequence, a turn and an ending.', 'E4 G4 A4:2 | D4 F4 G4:2 | A4 G4 E4:2 | D4 E4 C4:2'),
      quiz('What changed?', 'First the idea, then its variation.', [
        ['What was done to the idea?', ['Repeated exactly', 'Moved lower (sequence)', 'Played backwards'], 1, 'Same shape, one step lower.', 'E4 G4 A4:2 D4 F4 G4:2'],
        ['What was done to the idea?', ['Turned upside down', 'Repeated exactly', 'Moved higher'], 0, 'It falls where the first one rose.', 'E4 G4 A4:2 E4 C4 B3:2'],
        ['What was done to the idea?', ['A new rhythm', 'Moved lower', 'Nothing'], 0, 'Same notes, different lengths.', 'E4 G4 A4:2 E4:1.5 G4:.5 A4:2']]),
      compose('Three-note motif', 'Two bars, no more than three different notes.', { bars: 2, notes: 4, maxPitches: 3 }, { bars: 4 }),
      compose('Four bars in C', 'Idea, idea, something different, ending. Bar 2 keeps bar 1\'s rhythm.', { bars: 4, notes: 8, scale: CMAJ, repeat: [1, 2], end: 0 }, { bars: 4 }),
      compose('Only five notes', 'The major pentatonic: C D E G A. Almost nothing can clash.', { bars: 4, notes: 10, scale: CPENT }, { bars: 4 }),
      compose('Put chords under it', 'Four bars with a chord in each. First beats use chord notes.', { bars: 4, notes: 8, chords: 4, kinds: 3, fit: 0.75, scale: CMAJ }, { bars: 4, chords: ['C', 'G', 'Am', 'F'] }),
      compose('Question and answer', 'Eight bars. Bar 5 starts the answer with bar 1\'s rhythm. Finish on C.', { bars: 8, notes: 16, repeat: [1, 5], end: 0, chords: 8 }, { bars: 8 }),
      compose('Make it sad', 'A minor. Begin and end on Am.', { bars: 8, notes: 14, scale: AMIN, chords: 8, firstLast: 'Am', minor: true, end: 9 }, { bars: 8, bpm: 66 }),
      compose('Bring it to life', 'Any key. Choose a left-hand pattern that suits the mood.', { bars: 8, notes: 16, chords: 8, kinds: 3, pattern: true, fit: 0.6 }, { bars: 8 }),
      quiz('Composer\'s choices', 'Three ideas to keep.', [
        ['A motif is…', ['A whole song', 'A short, recognisable idea', 'A kind of chord'], 1, 'Small and memorable.'],
        ['On strong beats, the safest melody notes are…', ['Notes of the chord', 'Black keys', 'The highest notes'], 0, 'Chord notes sound settled.'],
        ['The phrase that sounds unfinished is the…', ['Question', 'Answer', 'Bass'], 0, 'The question stays open, and the answer closes.']]),
    ],
  },
  {
    title: 'Finish a piece', goal: 'Play a complete song at full speed, then finish, record and export your own.', song: 'auld-full',
    lessons: [
      L('Song form', 'Sections give listeners something to recognise. <b>Verse</b> tells the story and the words change. <b>Chorus</b> is the main idea and stays the same. A <b>bridge</b> appears once, for contrast.|<b>AABA</b> and <b>verse–chorus</b> cover most songs. Many Indian film songs move between <b>mukhda</b> (the refrain) and <b>antara</b> (the verses), with instrumental interludes.', 'E4 G4 A4:2 | E4 G4 A4:2 | C5 B4 A4 G4 | E4 G4 C4:2'),
      L('Arranging', 'An arrangement is about when things enter and leave. Start thin and add something each time: first the tune alone, then held chords, then a moving left hand, then an extra voice.|Leave space. If everything plays all the time, nothing feels big.', 'E4:2 G4:2 | C3+E4:2 G4:2 | C3+E4 E3 G3+G4 E3'),
      L('Beginnings and endings', 'An easy <b>introduction</b> is the last four bars of the song, without the singer. An easy <b>ending</b> is to slow down, repeat the last line once, and hold the final chord.|On the PSR-I500, [INTRO/ENDING/rit.] does both when you use a Style. Press it again during the ending and it slows down.', 'F4:1.5 D4:.5 D4 C4 | F4:4'),
      L('Recording your music', 'You have three ways. The <b>composing desk</b> here records notes and saves a MIDI file. The <b>PSR-I500</b> records up to 10 User Songs, or WAV audio onto a USB flash drive. A <b>music program</b> on your computer records the keyboard over USB.|MIDI stores which keys you pressed, so you can fix a wrong note afterwards. Audio stores the sound itself.'),
      L('Knowing when it is done', 'Play it to someone, or leave it for a day and listen as a stranger. Write down only the three things that bother you most, and fix those.|Then call it finished, give it a title and start another. Ten finished small pieces teach you more than one perfect unfinished one.'),
    ],
    exercises: [
      quiz('Name the form', 'Letters stand for sections.', [
        ['The part that returns with the same words is the…', ['Verse', 'Chorus', 'Bridge'], 1, 'The chorus, or refrain.'],
        ['AABA has how many different sections?', ['1', '2', '4'], 1, 'A and B.'],
        ['A bridge is there for…', ['Contrast', 'Tuning', 'Counting in'], 0, 'Something new before the last return.'],
        ['Which file lets you correct one wrong note later?', ['MIDI', 'WAV audio'], 0, 'MIDI stores the notes themselves.']]),
      timed('Goal song: the introduction', 'Auld Lang Syne, bars 1 to 4.', 'C5:1.5=5 A4:.5=3 A4 F4=1 | G4:1.5=2 F4:.5=1 G4=2 A4=3 | F4:1.5=4 D4:.5=2 D4 C4=1 | F4:4=4', { acc: ['root', 'F|C|Bb,C|F'], bpm: 72 }),
      timed('Goal song: the verse opening', 'Beat chords, melody on top.', 'F4:1.5=2 F4:.5 F4 A4=4 | G4:1.5=3 F4:.5=2 G4=3 A4=4 | F4:1.5=1 F4:.5 A4=3 C5=5 | D5:4=5', { acc: ['pulse', 'F|C|F|Bb'], bpm: 72 }),
      timed('Goal song: the chorus opening', 'Broken chords now. Keep them quiet.', 'C5:1.5=5 A4:.5=3 A4 F4=1 | G4:1.5=2 F4:.5=1 G4=2 D5=5 | C5:1.5=4 A4:.5=2 A4 C5=4 | D5:4=5', { acc: ['broken', 'F|C|F|Bb'], bpm: 66 }),
      timed('Goal song: the ending', 'Let the last chord ring.', 'F4:1.5=4 D4:.5=2 D4 C4=1 | F4:2=1 A4:2=3 | A4+C5:4 | F4+A4+F5:4', { acc: ['block', 'Bb,C|F|F|F'], bpm: 72 }),
      timed('A minor-key accompaniment', 'For serious songs.', 'A4=3 B4=4 C5:2=5 | A4=3 G4=2 F4:2=1 | E4=1 G4=3 C5:2=5 | B4:4=4', { acc: ['broken', 'Am|F|C|G'], bpm: 60 }),
      compose('Verse and chorus', 'Sixteen bars: eight for the verse, eight for the chorus.', { bars: 16, notes: 30, chords: 16, kinds: 3 }, { bars: 16 }),
      compose('Bring a section back', 'AABA idea: bar 13 returns with bar 1\'s rhythm, and it ends at home.', { bars: 16, notes: 30, chords: 16, repeat: [1, 13], firstLast: 'C', end: 0 }, { bars: 16 }),
      compose('Your finished piece', 'Your own music, with a title, a pattern and at least 16 bars. Export it when you are done.', { bars: 16, notes: 32, chords: 16, kinds: 4, pattern: true, title: true, fit: 0.5 }, { bars: 16 }),
      ear('One last listen', 'Play back these phrases from the goal song.', ['F4 A4 C5', 'C5 A4 F4 G4', 'D5 C5 A4 F4', 'F4 D4 C4 F4']),
    ],
  },
];

LEVELS.forEach((l, i) => {
  l.n = i + 1;
  l.lessons.forEach((x, k) => { x.id = `L${i + 1}.${k + 1}`; });
  l.exercises.forEach((x, k) => { x.id = `E${i + 1}.${k + 1}`; x.level = i + 1; });
});
export const EXERCISES = LEVELS.flatMap((l) => l.exercises);
