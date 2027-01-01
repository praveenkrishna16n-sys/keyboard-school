// Opens every page and plays every exercise with simulated USB notes. In the browser's console:
//   const c = await import('./tools/check-app.js'); await c.all({ from: 0, to: 100 });      in parts; let each one finish
//   await c.ends();  await c.unheard();  await c.mic('minuet');                         a piano without a cable
//   await c.timed('auld-full');                                        one song in real time
// Saved progress is put back afterwards; reload the page when it is done.
import { LEVELS, EXERCISES } from '../js/content/levels.js';
import { SONGS, buildSong } from '../js/content/songs.js';
import { ROOMS } from '../js/content/drills.js';
import { PSR } from '../js/content/keyboards.js';
import { toSteps } from '../js/theory.js';
import * as input from '../js/input.js';
import * as audio from '../js/audio.js';
const { onMidi } = input;
import * as store from '../js/store.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 4000) => { const end = performance.now() + ms; while (performance.now() < end) { const v = f(); if (v) return v; await wait(10); } return null; };
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const key = (m, on = true, at = performance.now(), v = 90) => onMidi({ data: [on ? 0x90 : 0x80, m, on ? v : 0], timeStamp: at });
const tap = (ms) => { ms.forEach((m) => key(m)); ms.forEach((m) => key(m, false)); };
const btn = (t) => $$('main button').find((b) => b.textContent.trim() === t);
/** Restores the saved progress, in the browser and in the running app. */
const putBack = (saved) => { if (saved === null) localStorage.removeItem('keyboard-school.v1'); else localStorage.setItem('keyboard-school.v1', saved); store.load(); };
const problems = [];
let where = '';
const bad = (t) => problems.push(`${where}: ${t}`);
addEventListener('error', (e) => bad(e.message)); addEventListener('unhandledrejection', (e) => bad(String(e.reason)));
async function open(hash) {
  where = hash; location.hash = hash; await until(() => true); await wait(40);
  if (!$('main h1')) bad('no heading');
  if ($('main h1')?.textContent === 'Not found') bad('not found');
  if (document.documentElement.scrollWidth > innerWidth + 1) bad(`wider than the screen by ${document.documentElement.scrollWidth - innerWidth}`);
}
/** Plays the whole piece at once, but with times as if every key had gone down and up exactly with its falling note. `first` shortens the first step. */
function playThrough(notes, bpm, first = 1) {
  const ms = 60000 / bpm, zero = performance.now() - Math.max(...notes.map((n) => n.t + n.d)) * ms, t0 = Math.min(...notes.map((n) => n.t));
  const ev = notes.flatMap((n) => [[n.t, 1, n.m], [n.t + n.d * (n.t === t0 ? first : 1), 0, n.m]]).sort((a, b) => (Math.abs(a[0] - b[0]) > 1e-6 ? a[0] - b[0] : a[1] - b[1]));
  for (const [t, on, m] of ev) key(m, !!on, zero + t * ms);
}
/** Everything needed for practice must be on the screen without scrolling. */
function fits() {
  if (scrollY > 1) bad('scrolled'); const seen = (el, name) => { if (!el) return bad(`no ${name}`); const r = el.getBoundingClientRect(); if (r.height < 20 || r.top < -1 || r.bottom > innerHeight + 1) bad(`${name} is off the screen (${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight})`); };
  seen(btn('Start') || btn('Stop') || btn('Hear it'), 'Start'); seen($('.fit .keys'), 'keys');
  const nav = $('#nav'), low = nav.getBoundingClientRect(); if (getComputedStyle(nav).position === 'fixed' && low.height && getComputedStyle(nav).visibility === 'visible' && $('.fit .keys').getBoundingClientRect().bottom > low.top + 1) bad('keys are behind the menu');
  if ($('.running .falling')) seen($('.falling'), 'falling notes');
  if (!$('.running')) { seen($('.about'), 'note'); if (/undefined/.test($('.about')?.textContent)) bad('note is empty'); }
}
async function playSteps(notes, bpm) {
  await wait(30); fits(); btn('Wait for me')?.click(); btn('Start').click(); await wait(30); fits();
  playThrough(notes, bpm);
  const r = await until(() => $('.result .score'), 1500);
  if (r?.textContent !== '100%') bad(`played perfectly but scored ${r?.textContent}`);
  if (!/✓ .+ done|✓ .+ passed/.test($('.result .state.done')?.textContent)) bad('result does not show what is done');
  // "Try again" must bring the falling notes back at once, not when the browser gets round to it.
  if (btn('Try again')) { btn('Try again').click(); const c = $('.falling'); if (c && !(c.height > 50 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 200))) bad('no falling notes after Try again'); fits(); btn('Stop').click(); }
}
async function exercise(ex) {
  await open(`#/exercise/${ex.id}`);
  if (ex.kind === 'play') { await playSteps(ex.notes, ex.bpm); if (ex.mode === 'wait' && store.data.best[ex.id] !== 1) bad('result not saved'); }
  if (['rhythm', 'find', 'ear'].includes(ex.kind)) fits();
  if (ex.kind === 'rhythm') { if (!$('.key.want .name')?.textContent || !$('.tip.on')) bad('no key name or finger'); if (!btn('Listen to my piano')) bad('no microphone button'); btn('Start').click(); await wait(60); btn('Stop')?.click(); }
  if (ex.kind === 'quiz') { if ($('.about').getBoundingClientRect().height < 20) bad('no note'); for (const q of ex.qs) { $$('.option')[q.a].click(); (btn('Next question') || btn('See result')).click(); } if ($('.score')?.textContent !== '100%') bad('quiz score'); }
  if (ex.kind === 'find') { btn('Start').click(); for (const [i, p] of ex.prompts.entries()) { if (!await until(() => $('.ask .status').textContent === `${i + 1} of ${ex.prompts.length}`, 1500)) { bad(`stuck at prompt ${i + 1}`); break; } tap(p.notes); } if ((await until(() => $('.score'), 1500))?.textContent !== '100%') bad('find score'); }
  if (ex.kind === 'ear') { btn('Hear it').click(); if (!await until(() => $('.dots i'))) bad('nothing to hear'); }
  if (ex.kind === 'compose') { if (!$('.checks li')) bad('no brief'); if (!$('.roll')) bad('no grid'); }
}
export async function all({ from = 0, to = Infinity } = {}) {
  problems.length = 0;
  const saved = localStorage.getItem('keyboard-school.v1'), t0 = performance.now();
  const jobs = [
    ...['', 'learn', 'practice', 'daily', 'songs', 'compose', 'compose/new', 'settings', 'sources', ...PSR.sections.map((s) => `keyboards/${s.id}`), ...LEVELS.map((l) => `level/${l.n}`)].map((p) => () => open(`#/${p}`)),
    ...LEVELS.flatMap((l) => l.lessons).map((l) => async () => { await open(`#/lesson/${l.id}`); if (l.staff && !await until(() => $('.paper svg'))) bad('no written music'); if (l.demo) { if (!$('.keys')) bad('no keys'); if (!$('.key.want') || $$('.tip.each').length !== $$('.key.want').length) bad('a lit key has no finger'); btn('Hear and see it').click(); await until(() => $('.tip.on:not(.each)'), 2500) || bad('no fingers while it plays'); btn('Stop')?.click(); if (!$('.tip.each')) bad('fingers did not come back'); } }),
    ...EXERCISES.map((e) => () => exercise(e)),
    ...SONGS.map((s) => async () => { await open(`#/song/${s.id}`); const b = buildSong(s); await playSteps(b.notes, b.bpm); if (store.data.best[`S.${s.id}.B`] !== 1) bad('song result not saved'); }),
    ...ROOMS.flatMap((r) => r.levels.map((_, d) => async () => { await open(`#/drill/${r.id}/${d}`); await wait(30); if (!$('.option')) fits(); (btn('Start') || btn('Hear it') || $('.option'))?.click(); await wait(20); })),
  ];
  for (const j of jobs.slice(from, to)) try { await j(); } catch (e) { bad(e.stack.split('\n').slice(0, 2).join(' ')); }
  where = '';
  putBack(saved);
  return { opened: Math.min(to, jobs.length) - from, of: jobs.length, seconds: Math.round((performance.now() - t0) / 1000), problems: [...new Set(problems)] };
}
/** Plays a song on the beat, `late` milliseconds behind it, and returns what the app says. */
export async function timed(id, { late = 0, skip = 0 } = {}) {
  const s = buildSong(SONGS.find((x) => x.id === id)), saved = localStorage.getItem('keyboard-school.v1');
  await open(`#/song/${id}`); btn('Keep time').click(); btn('Start').click();
  await until(() => $('.count').textContent, 10000);
  if (!await until(() => !$('.count').textContent && $('.status').textContent === 'Playing.', 15000)) return 'did not start';
  const zero = performance.now() + late, ms = 60000 / s.bpm;
  const ev = s.notes.filter((_, i) => !skip || i % skip).flatMap((n) => [[zero + n.t * ms, n.m, true], [zero + (n.t + n.d * 0.92) * ms, n.m, false]]).sort((a, b) => a[0] - b[0]);
  while (ev.length) { while (ev.length && ev[0][0] <= performance.now()) { const [at, m, on] = ev.shift(); key(m, on, at); } await wait(4); }
  await until(() => $('.result'), 6000);
  const out = $('.result')?.innerText; putBack(saved);
  return out;
}
/** Composing, recording, MIDI import, backup and typing: the parts with files and time in them. */
export async function rest() {
  const saved = localStorage.getItem('keyboard-school.v1'), out = {}, n0 = problems.length;
  const T = await import('../js/theory.js');
  await open('#/compose/new'); await wait(100);
  const grid = $('.roll'), r = () => grid.getBoundingClientRect(), hit = (col, row) => grid.dispatchEvent(new MouseEvent('click', { clientX: r().left + col * 24 + 8, clientY: r().top + row * 16 + 8, bubbles: true }));
  hit(0, 12); hit(2, 10); hit(2, 10);
  const piece = store.data.pieces[0];
  out.drawn = piece.melody.length === 1 && piece.melody[0].m === 72;
  const sel = $('.chords select'); sel.value = 'C'; sel.dispatchEvent(new Event('change')); out.chord = piece.chords[0] === 'C';
  btn('Undo').click(); out.undo = store.data.pieces[0].chords[0] === '';
  const bpm = $('input[type=number]'); bpm.value = 200; bpm.dispatchEvent(new Event('change'));
  btn('Record').click(); await until(() => $('.status').textContent.startsWith('Four'), 1000);
  await wait(250 + 4 * 300 + 4 * 300); key(64); await wait(280); key(64, false); await wait(200); btn('Stop').click(); await wait(50);
  out.recorded = piece.melody.find((n) => n.m === 64);
  await open('#/songs');
  const bytes = T.writeMidi([{ t: 0, d: 1, m: 60, h: 'R' }, { t: 1, d: 1, m: 64, h: 'R' }, { t: 0, d: 2, m: 48, h: 'L' }], { bpm: 100, bar: 4, title: 'x' });
  const give = async (data, name) => { const f = $('main input[type=file]'), d = new DataTransfer(); d.items.add(new File([data], name)); f.files = d.files; f.dispatchEvent(new Event('change')); await wait(150); };
  await give(bytes, 'My film song.mid');
  $$('dialog button').find((b) => b.textContent.startsWith('Make'))?.click(); await wait(200);
  out.imported = $('main h1').textContent; const s = store.data.songs[0]; out.importedNotes = s?.notes.length; await playSteps(s.notes, s.bpm);
  await open('#/songs'); await give(new Uint8Array([1, 2, 3]), 'bad.mid'); out.badFile = $('#toast').textContent;
  await open('#/exercise/E1.1');
  const ev = (t, code) => document.body.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true })); ev('keydown', 'KeyQ'); out.typed = $('.key.down')?.dataset.m; ev('keyup', 'KeyQ'); out.released = !$('.key.down');
  await open('#/exercise/E1.7'); $('.controls details').open = true; const names = $('.controls select'); names.focus(); names.dispatchEvent(new Event('change', { bubbles: true })); out.lettersAfterMenu = document.activeElement !== names;
  putBack(saved);
  return { ...out, problems: problems.slice(n0) };
}
/** Endings: ear buttons go away, an opened composing exercise is not counted again, a new piece gets its own address, unheard practice moves on. */
export async function ends() {
  const saved = localStorage.getItem('keyboard-school.v1'), n0 = problems.length, shown = (t) => btn(t)?.offsetParent, count = () => Object.values(store.data.days).reduce((a, b) => a + b, 0);
  try {
    const ear = EXERCISES.find((e) => e.kind === 'ear'); await open(`#/exercise/${ear.id}`); btn('Hear it').click();
    for (const _ of ear.phrases) btn('Next phrase').click();
    if (!$('.result')) bad('no result'); if (shown('Hear it again') || shown('Next phrase')) bad('buttons stay after the end');
    btn('Try again').click(); if (!shown('Hear it again') || !shown('Next phrase')) bad('buttons did not come back'); $('.dots') || bad('nothing to hear');

    await open('#/compose/new'); const roll = $('.roll'), old = store.data.pieces.length; roll.focus();
    for (const k of ['Enter', 'ArrowRight', 'ArrowRight', 'Enter']) roll.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    const mine = store.data.pieces[0]; if (location.hash !== `#/compose/${mine.id}`) bad(`address is ${location.hash}`); if (!roll.isConnected) bad('the desk was redrawn while drawing');
    await open('#/learn'); history.back(); await until(() => $('.roll')); await wait(40);
    if (store.data.pieces.length !== old + 1 || store.data.pieces[0].melody.length !== 2) bad('Back did not return to the same piece');

    const ex = EXERCISES.find((e) => e.id === 'E11.3'), pick = (b, v) => { const x = $$('.chords select')[b]; x.value = v; x.dispatchEvent(new Event('change')); };
    await open(`#/exercise/${ex.id}`); const start = count();
    ['C', 'F', 'G', 'C'].forEach((v, b) => pick(b, v)); store.data.pieces[0].melody = [0, 4, 8, 12].flatMap((t) => [0, 1, 2, 3].map((k) => ({ t: t + k, d: 1, m: 60 }))); pick(3, 'C');
    if (!$('.result')) bad(`brief not met: ${$('.checks').innerText}`);
    else { const before = count(); if (before !== start + 1) bad(`finishing it counted ${before - start}`); for (let i = 0; i < 3; i++) { await open('#/learn'); await open(`#/exercise/${ex.id}`); if (!$('.result')) bad('a finished brief is not shown as met'); } if (count() !== before) bad(`opening it counted ${count() - before} more`); }

    Object.assign(store.data, { best: {}, played: {}, lessons: {} });
    for (const l of LEVELS.slice(0, 2)) { for (const x of l.lessons) store.data.lessons[x.id] = 1; for (const e of l.exercises) store.data.played[e.id] = 1; for (const k of 'BFRL') store.data.played[`S.${l.song}.${k}`] = 1; }
    await open('#/'); if (!$('.hero-card').innerText.includes('Level 3')) bad(`after two unheard levels: ${$('.hero-card').innerText}`);

    const seven = async () => { await open('#/learn'); await open('#/'); return $$('.stones li').find((x) => x.textContent === 'Seven days played')?.className; };
    Object.assign(store.data, { days: {}, time: {} }); if (await seven() === 'got') bad('seven days reached with none played');
    for (let d = 1; d <= 7; d++) store.data.time[`2026-12-0${d}`] = { create: 300 }; if (await seven() !== 'got') bad('days of composing do not count');
  } finally { putBack(saved); }
  return [...new Set(problems.slice(n0))];
}
/** For a piano the app cannot hear: every exercise shows its keys, and Next reaches the end without a score. */
export async function unheard() {
  const KEY = 'keyboard-school.v1', saved = localStorage.getItem(KEY), n0 = problems.length, seen = {};
  store.data.settings.show = 'all'; store.data.best = {}; store.data.played = {};
  try {
    for (const ex of [...EXERCISES, ...SONGS.map((s) => ({ kind: 'play', song: s.id, notes: buildSong(s).notes }))]) {
      if (!['play', 'find'].includes(ex.kind)) continue;
      await open(ex.song ? `#/song/${ex.song}` : `#/exercise/${ex.id}`); btn('Wait for me')?.click(); btn('Start').click();
      if (ex.kind === 'play' && $$('.tip.on').length !== $$('.key.want').length) bad('fingers and lit keys disagree');
      const steps = ex.kind === 'play' ? toSteps(ex.notes).map((s) => s.notes.map((n) => n.m)) : ex.prompts.map((p) => p.notes);
      if (ex.kind === 'play' && $$('.chart li span').length < steps.length) bad('keys missing from the chart');
      for (const [i, ms] of steps.entries()) {
        const lit = $$('.key.want').map((k) => Number(k.dataset.m));
        if (ms.some((m) => !lit.includes(m))) { bad(`step ${i + 1} is not lit`); break; }
        if (ex.kind === 'play' && $$('.key.want .name').some((x) => !x.textContent)) { bad('a lit key has no name'); break; }
        if (/Infinity|NaN|undefined/.test($('.status').textContent)) { bad(`says ${$('.status').textContent}`); break; }
        btn('Next').click();
      }
      if (!await until(() => $('.result'), 1500)) bad('Next did not reach the end');
      if ($('.result .score')) bad('gave a score for notes it did not hear');
      seen[ex.kind] = (seen[ex.kind] || 0) + 1;
    }
    if (Object.keys(store.data.best).length) bad('saved a result it did not hear');
    if (Object.keys(store.data.played).length !== seen.play + seen.find) bad(`marked ${Object.keys(store.data.played).length} as played`);
  } finally { putBack(saved); }
  return { seen, problems: [...new Set(problems.slice(n0))] };
}
/** Plays an exercise or song through a pretend microphone, as someone at an unconnected piano would. `slip` plays that step a key too high first. */
export async function mic(id, { steps = 12, slip = -1 } = {}) {
  const KEY = 'keyboard-school.v1', saved = localStorage.getItem(KEY), song = SONGS.find((s) => s.id === id), ex = song || EXERCISES.find((e) => e.id === id), n0 = problems.length;
  await open(song ? `#/song/${id}` : `#/exercise/${id}`);
  const ctx = audio.unlock(), out = ctx.createMediaStreamDestination(), waits = [];
  const strike = async (ms, secs = 0.4) => { const bufs = await audio.prepare(ms); for (const b of bufs) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 0.2; g.gain.setTargetAtTime(0, ctx.currentTime + secs, 0.08); s.connect(g).connect(out); s.start(); s.stop(ctx.currentTime + secs + 0.6); } };
  let heard = [], text = '';
  const off = input.listen((e) => { if (e.down && e.source === 'mic') heard.push(e.m); });
  try {
    await input.startMic(out.stream); await wait(300);
    btn('Wait for me')?.click(); (btn('Start') || btn('Hear it')).click();
    const list = ex.kind === 'ear' ? ex.phrases.flatMap((p) => p.map((n) => [n.m])) : ex.kind === 'find' ? ex.prompts.map((p) => p.notes) : toSteps(song ? buildSong(song).notes : ex.notes).map((s) => s.notes.map((n) => n.m));
    for (const [i, ms] of list.slice(0, steps).entries()) {
      if (ex.kind === 'ear') await until(() => $('.ask .status').textContent.startsWith('Now you'), 9000);
      await wait(350); heard = [];
      if (i === slip) { await strike(ms.map((m) => m + 1)); if (!await until(() => $('.status').textContent.startsWith('Not that one') || $('.ear').textContent.includes('Heard something'), 1500)) bad('did not notice a wrong key'); await wait(500); heard = []; }
      const t = performance.now(); await strike(ms);
      if (!await until(() => ms.every((m) => heard.includes(m)), 1500)) { bad(`step ${i + 1}: played ${ms}, heard ${heard}`); break; }
      waits.push(Math.round(performance.now() - t));
      await wait(150); if (heard.length > ms.length) bad(`step ${i + 1}: played ${ms}, heard ${heard}`);
    }
    text = $('.result .score')?.textContent || $('.runner .status').textContent;
  } finally { off(); input.stopMic(); putBack(saved); }
  return { id, heardSteps: waits.length, slowestMs: Math.max(...waits), text, problems: problems.slice(n0) };
}
/** Plays a song at full speed through a pretend microphone. `shift` plays every key that much too high; `silent` plays nothing. Needs the pane in view. */
export async function micTimed(id, { shift = 0, silent = false, late = 0 } = {}) {
  const KEY = 'keyboard-school.v1', saved = localStorage.getItem(KEY), song = SONGS.find((x) => x.id === id), s = song ? buildSong(song) : EXERCISES.find((x) => x.id === id), spb = 60 / s.bpm;
  await open(`#/${song ? 'song' : 'exercise'}/${id}`);
  const ctx = audio.unlock(), out = ctx.createMediaStreamDestination();
  try {
    await input.startMic(out.stream); await audio.prepare(s.notes.map((n) => n.m + shift)); btn('Keep time')?.click(); btn('Start').click();
    await until(() => $('.count').textContent, 10000); if (!await until(() => !$('.count').textContent, 15000)) return 'did not start';
    const zero = ctx.currentTime + late;
    if (!silent) for (const n of s.notes) { const [b] = await audio.prepare([n.m + shift]), src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; g.gain.value = 0.2; g.gain.setTargetAtTime(0, zero + (n.t + n.d * 0.9) * spb, 0.08); src.connect(g).connect(out); src.start(zero + n.t * spb); }
    await until(() => $('.result'), 40000); return $('.result')?.innerText.replace(/\n+/g, ' | ');
  } finally { btn('Stop')?.click(); input.stopMic(); putBack(saved); }
}
/** The parts that need real time or two tabs: rhythm, listening, composing, backup, reading hints. About 40 seconds. */
export async function slow() {
  const KEY = 'keyboard-school.v1', saved = localStorage.getItem(KEY), out = {}, n0 = problems.length, best = (id) => store.data.best[id];
  const score = async () => (await until(() => $('.result .score'), 4000))?.textContent;
  const { labels, show } = store.data.settings;
  try {
    const rh = EXERCISES.find((e) => e.kind === 'rhythm'), ms = 60000 / rh.bpm;
    await open(`#/exercise/${rh.id}`); btn('Start').click(); await until(() => $('.count').textContent, 5000); await until(() => !$('.count').textContent, 15000);
    const zero = performance.now(), ev = rh.notes.flatMap((n) => [[zero + n.t * ms, n.m, true], [zero + (n.t + n.d * 0.9) * ms, n.m, false]]).sort((a, b) => a[0] - b[0]);
    while (ev.length) { while (ev.length && ev[0][0] <= performance.now()) { const [at, m, on] = ev.shift(); key(m, on, at); } await wait(4); }
    out.rhythm = await score(); out.rhythmSaved = best(rh.id);

    const er = EXERCISES.find((e) => e.kind === 'ear'); await open(`#/exercise/${er.id}`); btn('Hear it').click();
    for (const p of er.phrases) { if (!await until(() => $('.ask .status').textContent.startsWith('Now you'), 15000)) { bad('phrase never ended'); break; } for (const n of p) tap([n.m]); await wait(20); }
    out.ear = await score(); out.earSaved = best(er.id);

    const co = EXERCISES.find((e) => e.kind === 'compose' && e.brief.repeat && e.brief.bars === 4); await open(`#/exercise/${co.id}`); await wait(50);
    const g = $('.roll'), hit = (col, m) => { const r = g.getBoundingClientRect(); g.dispatchEvent(new MouseEvent('click', { clientX: r.left + col * 24 + 8, clientY: r.top + (84 - m) * 16 + 8, bubbles: true })); };
    for (let b = 0; b < 16; b++) hit(b * 2, 72);
    out.composed = $('.result h2')?.textContent; out.composeSaved = best(co.id);

    // Another tab saves a score and a piece; this tab's next save must not wipe them out.
    const other = structuredClone(store.data); other.best['E12.9'] = 0.9; other.pieces.push({ ...structuredClone(store.data.pieces[0]), id: 'other-tab', brief: undefined });
    localStorage.setItem(KEY, JSON.stringify(other)); dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: JSON.stringify(other) }));
    btn('Undo').click(); const now = JSON.parse(localStorage.getItem(KEY));
    out.twoTabs = now.best['E12.9'] === 0.9 && now.pieces.some((p) => p.id === 'other-tab') && now.pieces.filter((p) => p.brief === co.id).length === 1;

    // Save a backup, lose the scores, restore it.
    await open('#/settings'); let blob; const make = URL.createObjectURL, ask = window.confirm;
    URL.createObjectURL = (b) => { blob = b; return make.call(URL, b); }; btn('Save a backup').click(); URL.createObjectURL = make;
    store.data.best = {}; store.save(); window.confirm = () => true;
    const f = $('main input[type=file]'), d = new DataTransfer(); d.items.add(new File([await blob.text()], 'b.json')); f.files = d.files; f.dispatchEvent(new Event('change')); await wait(200); window.confirm = ask;
    out.restored = best('E12.9') === 0.9;

    const read = EXERCISES.find((e) => e.kind === 'play' && e.labels === 'none'), plain = EXERCISES.find((e) => e.kind === 'play' && !e.labels);
    store.data.settings.labels = 'none'; store.data.settings.show = 'test'; await open(`#/exercise/${read.id}`); out.readingHidesHints = !$('.falling') && !$('.want');
    await open(`#/exercise/${plain.id}`); await wait(300); out.hiddenNamesKeepHints = !!$('.falling') && !!$('.want');
    btn('Start').click(); await wait(300); out.noteLit = $$('.paper .now').length > 0;
    playThrough(plain.notes, plain.bpm, 0.3); await wait(100); out.oneShort = $('.result')?.innerText.includes('1 note let go too soon') && $('.score').textContent !== '100%'; out.lightCleared = $$('.paper .now').length === 0;
  } finally { Object.assign(store.data.settings, { labels, show }); putBack(saved); }
  return { ...out, problems: problems.slice(n0) };
}
