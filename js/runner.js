// Runs one exercise of any kind and reports a score from 0 to 1.
import { WaitMarker, TimedMarker, parseTune, toSteps, noteName, sargam, usesFlats, beats } from './theory.js';
import { h, keyboard, falling, staff, rangeFor } from './views.js';
import * as audio from './audio.js';
import * as input from './input.js';
import { data, save } from './store.js';
import { fingered, movement } from './fingers.js';

export const PASS = 0.8;
const pct = (x) => `${Math.round(x * 100)}%`;
export const select = (label, options, value, onchange) => { const s = h('select', { class: 'glass-select', 'aria-label': label, onchange: () => onchange(s.value) }, options.map(([v, t]) => h('option', { value: v }, t))); s.value = value; return h('label', { class: 'field' }, h('span', {}, label), s); };
export const segmented = (label, options, value, onchange) => {
  const el = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const set = (v) => { for (const b of el.children) { const on = b.dataset.v === v; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } };
  el.append(...options.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'data-v': v, onclick: () => { set(v); onchange(v); } }, t)));
  el.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!by) return; e.preventDefault(); const k = [...el.children], n = k[(k.indexOf(document.activeElement) + by + k.length) % k.length]; n.focus(); n.click(); });
  el.setValue = set; set(value);
  return el;
};
export const button = (text, onclick, kind = 'secondary', props = {}) => h('button', { type: 'button', class: `glass-btn glass-btn--auto glass-btn--${kind}`, onclick, ...props }, text);

/** Exercises that test memory hide the names, unless the player asked to see the keys everywhere. */
const labelsFor = (ex) => (ex.labels !== 'none' ? ex.labels || data.settings.labels : data.settings.show === 'test' ? 'none' : ex.names || (data.settings.labels === 'none' ? 'letters' : data.settings.labels));
const showing = () => data.settings.show !== 'test';
const showToggle = (onchange) => segmented('Show the keys or test yourself', [['all', 'Show keys'], ['test', 'Test me']], data.settings.show, (v) => { data.settings.show = v; save(); onchange(); });
const unheardNote = () => `The app did not hear these notes, so there is no score.${!input.micState.on ? ' Without a cable, press "Listen to my piano" first.' : ' Move the Mac closer to the piano, or turn the piano up.'}`;
/** Turns the microphone on and off. */
export function micButton() {
  const b = button('', () => (input.micState.on ? input.stopMic() : (audio.unlock(), input.startMic()))), text = h('span', { class: 'ear muted small', role: 'status' });
  b.title = 'Uses the microphone, so no cable is needed.';
  const show = () => { b.hidden = text.hidden = input.midiState.status === 'on'; b.textContent = input.micState.on ? 'Stop listening' : 'Listen to my piano'; b.setAttribute('aria-pressed', input.micState.on); text.textContent = input.micState.on ? audio.droneOn() ? 'Turn off the drone so the app can hear you.' : 'The microphone is on. Nothing is recorded or sent.' : input.micState.error || ''; };
  const heard = (e) => { if (e.detail) show(); else text.textContent = 'Heard something, but not the lit keys. Try once more, all together.'; };
  addEventListener('ks-midi', show); addEventListener('ks-heard', heard); show();
  return { b, text, destroy() { removeEventListener('ks-midi', show); removeEventListener('ks-heard', heard); } };
}
const pitches = (ns) => ns.map((n) => n.m);

function resultCard({ score, lines, passed, done, again, next, nextLabel = 'Next', note }) {
  const el = h('section', { class: 'result g2', tabIndex: -1, 'aria-live': 'polite' },
    score !== null && h('p', { class: 'score' }, pct(score)),
    h('div', {}, h('h2', {}, score === null ? 'Played through' : passed ? 'Passed' : score >= 0.6 ? 'Nearly there' : 'Good start'), h('ul', {}, lines.map((l) => h('li', {}, l))), done && h('p', { class: 'state done' }, `✓ ${done}`), note && h('p', { class: 'muted' }, note)),
    h('div', { class: 'row' }, button('Try again', again, passed ? 'secondary' : 'primary'), next && button(nextLabel, next, passed ? 'primary' : 'secondary')));
  setTimeout(() => el.focus({ preventScroll: true }));
  return el;
}

/** Puts the result in the place of the music, or with no card brings the music back. */
const showResult = (root, after, ...card) => { after.replaceChildren(...card); root.classList.toggle('ended', card.length > 0); };

export function run(ex, opts = {}) {
  audio.warm([...(ex.notes || []), ...(ex.phrases || []).flat()].map((n) => n.m).concat((ex.prompts || []).flatMap((p) => p.notes))).catch(() => {}); // said aloud if it is still missing at Start
  return ({ play: runPlay, rhythm: runPlay, find: runFind, quiz: runQuiz, ear: runEar })[ex.kind](ex, opts);
}

// ---------- playing: tunes, scales, chords, rhythms, songs ----------
function runPlay(ex, { onResult = () => {}, next, nextLabel, song } = {}) {
  ex = { ...ex, notes: fingered(ex.notes) };
  const bar = ex.bar || 4, pulse = ex.pulse || 1, anyKey = ex.kind === 'rhythm';
  const total = Math.max(...ex.notes.map((n) => n.t + n.d)), bars = Math.ceil(total / bar - 0.01);
  const twoHands = ex.notes.some((n) => n.h === 'L') && ex.notes.some((n) => n.h !== 'L');
  const st = { hand: 'B', mode: anyKey ? 'timed' : ex.mode || 'wait', speed: 1, from: 1, to: bars, labels: labelsFor(ex), metro: true };
  let kb, lanes, light, page = -1, pending = Promise.resolve(), marker = null, session = null, raf = 0, zero = 0, spb = 0, running = '', dead = false, slips = 0, shown = [], said = '', gliding = null, byEar = false, played = 0, glideAt = 0, glideTo = 0, glideLen = 0, lit = '', lastStep = null;
  const paper = h('div', { class: 'paper', role: 'img', 'aria-label': 'Written music for this exercise' }), stage = h('div', { class: 'stage' }), count = h('div', { class: 'count', 'aria-hidden': 'true' }), chart = h('details', { class: 'chart g1', open: true }), micRow = micButton(), status = h('p', { class: 'status', role: 'status' }, anyKey ? 'Press Start and play the lit key on the beat. By cable, any key counts.' : input.midiState.status === 'on' ? 'Press Start and play the lit keys.' : 'Press Start and play the lit keys. No cable? Let the app listen, or press Next yourself.'), after = h('div', { class: 'after' });
  const pageBars = () => { const w = paper.clientWidth || 800, per = bar <= 2 ? 2 : 1; return Math.min(bars, per * (w > 960 ? 4 : w > 560 ? 2 : 1)); };

  const handNotes = (x) => ex.notes.filter((n) => x === 'B' || (n.h || 'R') === x);
  /** Reading practice shows no hints, unless the player turns the names on. */
  const hidden = () => ex.labels === 'none' && st.labels === 'none';
  const inLoop = (ns) => { const a = (st.from - 1) * bar, b = st.to * bar; return ns.filter((n) => n.t >= a - 0.01 && n.t < b - 0.01).map((n) => ({ ...n, t: n.t - a, d: Math.min(n.d, b - n.t), src: n })); };
  const wholeThing = () => st.from === 1 && st.to === bars;

  const label = (m) => (st.labels === 'sargam' ? sargam(m) : noteName(m, ex.flats));
  /** Every key of the piece in writing, bar by bar, to take to a keyboard that is not connected. */
  function drawChart() {
    chart.hidden = hidden();
    if (chart.hidden) return;
    const hands = ['R', 'L'].filter((x) => shown.some((n) => (n.h || 'R') === x)), all = st.to - st.from + 1;
    const cell = (hand, i) => toSteps(shown.filter((n) => (n.h || 'R') === hand && n.t >= i * bar - 0.01 && n.t < (i + 1) * bar - 0.01)).map((s) => h('span', {}, s.notes.map((n) => label(n.m)).join('+'), h('small', {}, String(Math.round(Math.max(...s.notes.map((n) => n.d)) * 100) / 100))));
    chart.replaceChildren(h('summary', {}, 'All the keys, bar by bar'), h('p', { class: 'muted small' }, 'The small number is how many beats to hold. ', st.labels !== 'sargam' && 'C4 is middle C; Yamaha calls the same key C3.'),
      h('ol', {}, Array.from({ length: all }, (_, i) => h('li', {}, h('b', {}, `Bar ${st.from + i}`), hands.map((x) => h('p', { class: x === 'L' ? 'left' : 'right' }, h('i', {}, x === 'L' ? 'Left' : 'Right'), cell(x, i)))))));
  }
  let drawing = 0;
  function showPage(beat, force) {
    const n = pageBars(), p = Math.floor((beat + (st.from - 1) * bar + 0.01) / bar / n);
    if (p === page && !force) return pending;
    page = p;
    const mine = ++drawing;
    return pending = staff(paper, ex.notes, { bar, sig: pulse === 1.5 ? '6/8' : undefined, from: p * n, count: n, flats: ex.flats, scale: !twoHands || innerHeight >= 900 ? 1 : hidden() && innerHeight < 760 ? 0.58 : 0.75 })
      .then((l) => { if (mine === drawing) light = l; }, (e) => { paper.textContent = e.message; });
  }
  const unlight = () => { for (const x of paper.querySelectorAll('.now')) x.classList.remove('now'); };
  /** Lights the notes of one step, once their page has been drawn. */
  const relight = () => { unlight(); if (running && lastStep) light?.(lastStep.t + (st.from - 1) * bar); };
  const lightStep = (s) => { lastStep = s; return showPage(s.t).then(relight); };
  const fresh = () => { for (const n of shown) n.done = n.cut = false; };
  /** Beats of music that have gone by while notes were being held. The falling notes move by exactly this, so what you see is what is judged. */
  const flow = (time) => played + Math.max(0, Math.min((time - glideAt) / spb, glideLen)); // also right for a key-up that arrives late
  /** Lights each key for just as long as its falling note touches it; notes from earlier steps get an outline. */
  function lightAt(b, step) {
    if (hidden()) return;
    const on = shown.filter((n) => (n.t < step.t - 0.01 || step.notes.includes(n)) && n.t + n.d - Math.min(0.12, n.d * 0.15) > b), now = on.map((n) => `${n.t}/${n.m}`).join();
    if (now === lit) return;
    lit = now; kb.want(on.filter((n) => step.notes.includes(n))); kb.keep(on.filter((n) => !step.notes.includes(n)));
  }
  function build() {
    kb?.destroy(); lanes?.destroy();
    const [lo, hi] = rangeFor(handNotes(st.hand).map((n) => n.m));
    kb = keyboard({ lo, hi, labels: st.labels, flats: ex.flats });
    shown = inLoop(handNotes(st.hand));
    lanes = falling(shown, kb, { bar });
    const inner = h('div', { class: 'stage-inner' }, !hidden() && lanes.el, kb.el);
    inner.style.setProperty('--whites', kb.keys.size * 7 / 12);
    stage.replaceChildren(inner, count);
    requestAnimationFrame(() => { const first = kb.at.get(shown[0]?.m ?? lo); stage.scrollLeft = first[0] * inner.scrollWidth - stage.clientWidth / 3; });
    showPage(0, true); lanes.draw(0); drawChart(); preview();
  }
  const preview = () => { if (!running && !hidden() && shown.length) kb.want(toSteps(shown)[0].notes); };

  function stop(quiet) {
    input.expect(null); cancelAnimationFrame(raf); session?.stop(); session = null; marker = null; running = ''; count.textContent = ''; said = ''; gliding = null; byEar = false; played = glideLen = 0; lit = ''; lastStep = null;
    startBtn.textContent = 'Start'; listenBtn.textContent = 'Listen'; nextBtn.disabled = true; root.classList.remove('running');
    unlight(); for (const k of kb?.keys.values() || []) k.classList.remove('demo');
    if (!quiet) { status.textContent = 'Stopped.'; fresh(); lanes.draw(0); showPage(0); preview(); }
  }
  const ready = (label) => { stop(true); showResult(root, after); fresh(); kb.want(); running = label; root.classList.add('running'); audio.unlock(); more.open = false; scrollTo(0, 0); showPage(0); lanes.draw(0); };

  async function listen() {
    if (running === 'listen') return stop();
    ready('listen'); listenBtn.textContent = 'Stop'; status.textContent = 'Listen and watch.';
    const bpm = ex.bpm * st.speed; spb = 60 / bpm;
    const mine = session = audio.playNotes(shown, bpm, { onNote: (n, on) => kb.play(n.m, on, n.h), onEnd: () => { stop(); status.textContent = 'Your turn.'; } });
    try { await mine.ready; } catch (e) { stop(); status.textContent = e.message; return; }
    if (session !== mine) return;
    zero = mine.at; follow(() => false);
  }
  /** Moves the picture with the music until `finished` says so. */
  function follow(finished) {
    let shownStep = null;
    const steps = toSteps(shown);
    const tick = () => {
      const b = (audio.heard() - zero) / spb;
      lanes.draw(Math.max(b, -4)); if (b >= 0) showPage(b);
      const s = steps.filter((x) => x.t <= b + 0.02).at(-1);
      if (s && s !== shownStep) { lightStep(s); shownStep = s; if (running === 'listen' && !hidden()) kb.hands(s.notes); }
      if (s && running === 'play') lightAt(b, s);
      if (!finished(b)) raf = requestAnimationFrame(tick);
    };
    tick();
  }
  async function start() {
    if (running === 'play') return stop();
    ready('play'); startBtn.textContent = 'Stop'; slips = 0;
    const need = audio.prepare(ex.notes.map((n) => n.m));
    if (st.mode === 'wait') { spb = 60 / (ex.bpm * st.speed); marker = new WaitMarker(shown, { spb }); nextBtn.disabled = false; need.catch((e) => { status.textContent = e.message; }); return showStep(); }
    const bpm = ex.bpm * st.speed; spb = 60 / bpm;
    let lead = bar; while (lead / pulse < 3) lead += bar;
    const end = Math.max(...shown.map((n) => n.t + n.d));
    const clicks = [];
    for (let t = 0; t < lead + (st.metro ? end : 0) - 0.01; t += pulse) clicks.push({ t, strong: (t % bar) < 0.01 });
    const others = st.hand === 'B' || input.micState.on ? /* the microphone would take the app's own piano for yours */ [] : inLoop(handNotes(st.hand === 'R' ? 'L' : 'R')).map((n) => ({ ...n, t: n.t + lead, v: 0.4 }));
    const mine = session = audio.playNotes(others, bpm, { clicks, delay: 0.25 });
    status.textContent = 'Count in…';
    try { await Promise.all([need, mine.ready]); } catch (e) { stop(); status.textContent = e.message; return; }
    if (session !== mine) return;
    zero = mine.at + lead * spb;
    marker = new TimedMarker(shown, spb, { anyKey });
    input.follow(marker.notes.map((n) => ({ m: n.m, at: zero + n.at, end: zero + n.at + n.len })), marker.window);
    marker.notes.forEach((n) => { n.src2 = shown.find((x) => x.t === n.t && x.m === n.m); });
    follow((b) => {
      count.textContent = b < 0 ? Math.max(1, Math.ceil(-b / pulse)) : '';
      if (b >= 0 && status.textContent === 'Count in…') status.textContent = 'Playing.';
      if (b < end + 0.35) return false;
      marker.finish(audio.heard() - zero); finish(marker.result()); return true;
    });
  }
  function showStep() {
    const s = marker.step; if (!s) return;
    count.textContent = ''; lit = '';
    lanes.draw(s.t); lightStep(s); input.expect(pitches(s.notes));
    const say = (x) => {
      const mine = (y) => y.notes.filter((n) => (n.h || 'R') === x), was = marker.steps.slice(0, marker.i).findLast((y) => mine(y).length), move = was && movement(was.notes, s.notes, x);
      if (!mine(s).length) return '';
      return mine(s).map((n) => label(n.m) + (n.f ? ` (${n.f})` : '')).join(' + ') + ` for ${beats(Math.max(...mine(s).map((n) => n.d)))}` + (move ? `, ${move}` : '');
    };
    const still = shown.filter((n) => n.t < s.t - 0.01 && n.t + n.d > s.t + 0.01);
    status.textContent = `${said}${marker.i + 1} of ${marker.steps.length}${hidden() ? '' : `: ${[say('R') && `right ${say('R')}`, say('L') && `left ${say('L')}`].filter(Boolean).join('; ')}${still.length ? `; keep holding ${still.map((n) => label(n.m)).join(' + ')}` : ''}`}`; said = '';
    if (!hidden() || slips > 2) kb.want(s.notes);
    if (!hidden()) kb.keep(still);
    const inner = stage.firstChild, x = kb.at.get(s.notes[0].m)[0] * inner.scrollWidth; if (x < stage.scrollLeft + 24 || x > stage.scrollLeft + stage.clientWidth - 48) stage.scrollTo({ left: x - stage.clientWidth / 3, behavior: 'smooth' });
  }
  /** The right keys are down: the music moves on at its own speed until the next step. The next keys may already be pressed. */
  function hold(s, at) {
    cancelAnimationFrame(raf);
    const next = marker.step, long = Math.max(...s.notes.map((n) => n.d));
    played = flow(at); gliding = s; glideAt = at; glideTo = next ? next.t : Math.max(...shown.map((n) => n.t + n.d)); glideLen = glideTo - s.t; lit = '';
    const hand = (x) => Math.max(0, ...s.notes.filter((n) => (n.h || 'R') === x).map((n) => n.d)), R = hand('R'), L = hand('L');
    status.textContent = `${said}Hold ${R && L && R !== L ? `the right hand for ${beats(R)}, the left for ${beats(L)}` : `for ${beats(long)}`}.`; said = '';
    input.expect(next ? pitches(next.notes) : null);
    const tick = () => {
      if (gliding !== s || !marker) return;
      const b = Math.max(0, (audio.heard() - at) / spb), here = Math.min(s.t + b, glideTo);
      lanes.draw(here); lightAt(here, s); count.textContent = long >= pulse && b < long ? Math.floor(b / pulse) + 1 : '';
      if (here < glideTo) raf = requestAnimationFrame(tick); else moveOn();
    };
    tick();
  }
  function moveOn() { cancelAnimationFrame(raf); gliding = null; if (marker.done) finish(marker.result()); else showStep(); }
  function letGo(e) {
    const ear = e.source === 'mic', r = ear ? marker.up(e.m, e.time) : marker.up(e.m, e.time, flow(e.time));
    if (ear) byEar = true;
    if (!r || r.ok) return;
    r.n.cut = true; lanes.draw();
    said = `Too short: hold ${label(r.n.m)} until its bar has gone, ${beats(r.n.d)}. `;
    if (gliding) status.textContent = said; else showStep();
  }
  const off = input.listen((e) => {
    if (!marker || running !== 'play') return;
    if (marker instanceof TimedMarker) {
      const t = e.time - zero;
      if (e.source === 'mic') { byEar = true; if (!e.down) return; } // by ear, the end of a note is not clear enough at speed
      if (!e.down) { const u = marker.up(e.m, t); if (u && !u.ok && !ex.noHold) u.n.src2.cut = true; return; }
      if (t < -marker.window) return; // warming up during the count-in is free
      const hit = marker.down(e.m, t, e.vel);
      if (hit?.src2) hit.src2.done = true;
      kb.flash(e.m, hit ? 'good' : 'bad');
      return;
    }
    if (!e.down) return letGo(e);
    const step = marker.step, r = marker.down(e.m, e.time, flow(e.time));
    if (!step) return;
    if (r === 'wrong') { slips++; kb.flash(e.m, 'bad'); status.textContent = 'Not that one. Try again.'; if (slips > 2) kb.want(step.notes); return; }
    kb.flash(e.m, 'good'); step.notes.find((n) => n.m === e.m).done = true; lanes.draw();
    if (r === 'part') return;
    slips = 0; if (hidden()) kb.want(); lightStep(step);
    hold(step, e.time);
  });

  function next1() {
    if (!(marker instanceof WaitMarker) || running !== 'play') return;
    if (marker.done) return moveOn();
    cancelAnimationFrame(raf); played = flow(audio.heard()); glideLen = 0; gliding = null;
    marker.step.notes.forEach((n) => { n.done = true; }); kb.want(); slips = 0;
    if (marker.skip()) finish(marker.result()); else showStep();
  }

  function finish(r) {
    const guessed = byEar, unheard = marker.skipped > 0 || (st.mode === 'timed' && !r.right && !r.wrong), steps = marker.steps?.length || r.total;
    const wasTimed = st.mode === 'timed', looped = !wholeThing();
    stop(true); kb.want();
    if (unheard && !(looped && wasTimed)) {
      status.textContent = 'Finished.';
      const done = looped ? '' : song ? song.finished({ hand: st.hand, timed: wasTimed, speed: st.speed, score: null }) : onResult(null);
      return showResult(root, after, resultCard({ score: null, lines: [`${steps} ${steps === 1 ? 'step' : 'steps'}, start to finish`], done, note: unheardNote(), again: start, next, nextLabel }));
    }
    const lines = wasTimed
      ? [`${r.right} of ${r.total} notes on time${r.wrong ? `, ${r.wrong} extra` : ''}`,
        r.right ? (Math.abs(r.drift) < 0.025 ? 'Steady: neither rushing nor dragging' : r.drift < 0 ? `You tend to rush, by about ${Math.round(-r.drift * 1000)} ms` : `You tend to drag, by about ${Math.round(r.drift * 1000)} ms`) : 'Listen once, then try at a slower speed',
        guessed ? 'By ear, wrong keys and note lengths are not judged at speed' : !ex.noHold && r.right > 0 && r.held < 0.8 && 'Hold the keys longer: several notes were cut short',
        input.midiState.status === 'on' && r.right > 5 && (r.uneven > 0.15 ? 'Loudness varied a lot from note to note' : 'Even touch')].filter(Boolean)
      : [`${r.right} of ${r.total} right first time${guessed ? '' : ' and held long enough'}`, r.wrong ? `${r.wrong} wrong ${r.wrong === 1 ? 'key' : 'keys'} on the way` : 'No wrong keys', r.short ? `${r.short} ${r.short === 1 ? 'note' : 'notes'} let go too soon${guessed ? ' (judged by ear, so not counted)' : ''}` : 'Every note held long enough'];
    let note = '';
    if (looped) note = 'Practising part of the music is not scored towards the level.';
    else if (st.hand !== 'B' && !song) note = 'Play both hands together to pass.';
    else if (ex.mode === 'timed' && !wasTimed && !song) note = 'Now choose "Keep time" to pass.';
    else if (wasTimed && st.speed < 0.995) note = `That was ${pct(st.speed)} speed. Reach 100% to pass.`;
    const done = looped ? '' : song ? song.finished({ hand: st.hand, timed: wasTimed, speed: st.speed, score: r.score }) : onResult(note ? null : r.score);
    if (looped && r.score < 1 && !dead) { status.textContent = unheard ? 'Again…' : `${pct(r.score)}. Again…`; running = 'gap'; root.classList.add('running'); startBtn.textContent = 'Stop'; const t = setTimeout(() => { if (running === 'gap' && !dead) start(); }, 1200); session = { stop: () => clearTimeout(t) }; return; }
    status.textContent = `Finished: ${pct(r.score)}`;
    showResult(root, after, resultCard({ score: r.score, lines, passed: r.score >= (song && wasTimed && st.hand === 'B' ? song.pass : PASS) && !note, done, note, again: start, next, nextLabel }));
  }

  // ---- controls ----
  const startBtn = button('Start', () => (running === 'gap' ? stop() : start()), 'primary'), listenBtn = button('Listen', listen), nextBtn = button('Next', next1, 'secondary', { disabled: true, hidden: anyKey, title: 'Right arrow key' });
  const speedOut = h('output', {}, '100%');
  const speed = h('input', { type: 'range', class: 'glass-range', min: '40', max: '120', step: '5', value: '100', 'aria-label': 'Speed', oninput: () => { st.speed = speed.value / 100; speedOut.textContent = `${speed.value}% · ${Math.round(ex.bpm * st.speed)} BPM`; if (running) stop(); } });
  speedOut.textContent = `100% · ${ex.bpm} BPM`;
  const modeSeg = segmented('How the music moves', [['wait', 'Wait for me'], ['timed', 'Keep time']], st.mode, (v) => { if (running) stop(); st.mode = v; });
  const handSeg = segmented('Hands', [['R', 'Right'], ['L', 'Left'], ['B', 'Both']], st.hand, (v) => { if (running) stop(); st.hand = v; build(); });
  const nums = [...Array(bars)].map((_, i) => [String(i + 1), String(i + 1)]);
  const setLoop = (k) => (v) => { if (running) stop(); st[k] = Number(v); if (st.to < st.from) { st.to = st.from; } sync(); build(); };
  const fromSel = select('From bar', nums, '1', setLoop('from')), toSel = select('To bar', nums, String(bars), setLoop('to'));
  const sync = () => { fromSel.lastChild.value = st.from; toSel.lastChild.value = st.to; };
  const labelSel = select('Key names', [['letters', 'C D E'], ['sargam', 'Sa Re Ga'], ['none', 'Hidden']], st.labels, (v) => { if (running) stop(); st.labels = v; build(); });
  const metro = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { st.metro = e.target.checked; if (running) stop(); } }), 'Metronome');
  const droneBox = ex.drone && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: audio.droneOn(), onchange: (e) => { audio.drone(e.target.checked); dispatchEvent(new Event('ks-midi')); } }), 'Drone');
  const root = h('div', { class: `runner ${twoHands ? 'two' : ''}` },
    h('div', { class: 'controls g3' }, h('div', { class: 'row main' }, startBtn, listenBtn, nextBtn, h('div', { class: 'row tools' }, !anyKey && modeSeg, twoHands && handSeg, micRow.b, ex.labels === 'none' && showToggle(() => { if (running) stop(); st.labels = labelsFor(ex); labelSel.lastChild.value = st.labels; build(); })),
      h('details', { class: 'more' }, h('summary', {}, 'Speed, bars…'), h('div', { class: 'row fields' }, h('label', { class: 'field wide' }, h('span', {}, 'Speed ', speedOut), speed), bars > 1 && fromSel, bars > 1 && toSel, labelSel, metro, droneBox)))),
    h('div', { class: 'line' }, status, micRow.text), paper, after, stage);
  const more = root.querySelector('.more');
  build();
  let w = 0; const ro = new ResizeObserver(() => { if (paper.clientWidth && Math.abs(paper.clientWidth - w) > 8) { w = paper.clientWidth; requestAnimationFrame(() => { if (!dead) showPage(lastStep ? lastStep.t : 0, true).then(relight); }); } }); ro.observe(paper);
  const onKey = (e) => { if (e.code === 'ArrowRight' && !nextBtn.disabled && !input.typing(e.target) && !e.target.closest?.('.seg,.stage')) { e.preventDefault(); next1(); } if (e.code === 'Space' && !e.repeat && !input.typing(e.target) && !e.target.closest?.('button,summary,a,input')) { e.preventDefault(); startBtn.click(); } };
  addEventListener('keydown', onKey);
  return {
    el: root, below: chart,
    set(v) { if (running) stop(); showResult(root, after); Object.assign(st, v); modeSeg.setValue(st.mode); handSeg.setValue(st.hand); speed.value = st.speed * 100; speedOut.textContent = `${speed.value}% · ${Math.round(ex.bpm * st.speed)} BPM`; sync(); build(); },
    listen, start,
    destroy() { dead = true; stop(true); off(); micRow.destroy(); ro.disconnect(); removeEventListener('keydown', onKey); kb.destroy(); lanes.destroy(); audio.drone(false); },
  };
}

// ---------- find the key ----------
function runFind(ex, { onResult = () => {}, next, nextLabel } = {}) {
  const [lo, hi] = rangeFor(ex.spread ? [48, 83] : ex.prompts.flatMap((p) => p.notes));
  const hides = { labels: 'none', ...ex }, stage = h('div', { class: 'stage' });
  let kb;
  const lay = () => { kb?.destroy(); kb = keyboard({ lo, hi, labels: labelsFor(hides), flats: ex.prompts.some((p) => usesFlats(p.text)) }); stage.replaceChildren(kb.el); if (marker) light(); };
  const light = () => { if (showing()) kb.want(lit()); };
  const lit = () => { const ns = ex.prompts[i].notes.map((m) => ({ t: 0, d: 1, m })); return ns.length > 1 ? fingered(ns) : ns; };
  let i = -1, skipped = 0, marker, clean = 0, wrong = 0, slips = 0, t0 = 0;
  const micRow = micButton(), big = h('div', { class: 'prompt' }), status = h('p', { class: 'status', role: 'status' }), after = h('div', { class: 'after' });
  const bar = h('div', { class: 'bar' }, h('i'));
  const go = button('Start', () => begin(), 'primary'), skip = button('Next', () => { if (!marker) return; skipped++; marker = null; ask(); }, 'secondary', { hidden: true });
  const root = h('div', { class: 'runner' }, h('div', { class: 'row controls g3' }, go, skip, showToggle(lay), micRow.b, micRow.text), h('div', { class: 'ask g2' }, big, status, bar), after, stage);
  function begin() { skipped = 0; skip.hidden = false; i = -1; clean = wrong = 0; showResult(root, after); audio.unlock(); audio.prepare(ex.prompts.flatMap((p) => p.notes)).catch(() => {}); go.hidden = true; t0 = performance.now(); ask(); }
  async function ask() {
    i++; slips = 0; input.expect(null); kb.want(); bar.firstChild.style.width = pct(i / ex.prompts.length);
    if (i >= ex.prompts.length) return finish();
    const p = ex.prompts[i];
    marker = new WaitMarker(p.notes.map((m) => ({ t: 0, d: 1, m })), { anyOctave: p.any });
    status.textContent = `${i + 1} of ${ex.prompts.length}`; light();
    input.expect(p.any && p.notes.length === 1 ? [] : p.notes); // any octave will do, so any single key is listened for
    if (p.staff) { const holder = h('div', { class: 'paper small', role: 'img', 'aria-label': 'One written note' }); big.replaceChildren(holder); const at = i; await staff(holder, [{ t: 0, d: 4, m: p.notes[0], h: p.staff === 'bass' ? 'L' : 'R' }], { count: 1, clefs: [p.staff === 'bass' ? 'L' : 'R'], width: 240 }).catch((e) => { if (at === i) holder.textContent = e.message; }); }
    else big.textContent = p.text;
  }
  const off = input.listen((e) => {
    if (!e.down || !marker) return;
    const r = marker.down(e.m);
    if (r === 'wrong') { wrong++; slips++; kb.flash(e.m, 'bad'); status.textContent = slips > 2 ? 'It is the lit key.' : 'Not that one.'; if (slips > 2) kb.want(lit()); return; }
    kb.flash(e.m, 'good');
    if (r === 'done') { if (!slips) clean++; marker = null; input.expect(null); setTimeout(ask, 250); }
  });
  function finish() {
    const s = clean / ex.prompts.length, sec = (performance.now() - t0) / 1000;
    big.textContent = ''; status.textContent = ''; go.hidden = skip.hidden = true;
    if (skipped) return showResult(root, after, resultCard({ score: null, lines: [`${ex.prompts.length} notes or chords found`], done: onResult(null), note: unheardNote(), again: begin, next, nextLabel }));
    const done = onResult(s);
    showResult(root, after, resultCard({ score: s, passed: s >= PASS, lines: [`${clean} of ${ex.prompts.length} right first time`, `${(sec / ex.prompts.length).toFixed(1)} seconds for each`], done, again: begin, next, nextLabel }));
  }
  lay(); big.textContent = 'Ready?';
  return { el: root, start: begin, destroy() { marker = null; input.expect(null); micRow.destroy(); off(); kb.destroy(); } };
}

// ---------- questions ----------
function runQuiz(ex, { onResult = () => {}, next, nextLabel } = {}) {
  let i = 0, right = 0, session = null, kb = null, answered = false;
  const root = h('div', { class: 'runner' }), stage = h('div', { class: 'stage' });
  function lay() {
    session?.stop(); kb?.destroy(); kb = null; const q = ex.qs[i];
    if (!q.sound) return;
    const [lo, hi] = rangeFor(parseTune(q.sound).notes.map((n) => n.m));
    kb = keyboard({ lo, hi, labels: labelsFor({ labels: 'none' }), flats: usesFlats(q.sound + q.why) }); stage.replaceChildren(kb.el);
  }
  const hear = (q) => { session?.stop(); session = audio.playNotes(parseTune(q.sound).notes, 84, { onNote: (n, on) => { if (answered || showing()) kb.play(n.m, on); }, onEnd: () => { if (answered || showing()) kb.want(parseTune(q.sound).notes); } }); session.ready.catch((e) => dispatchEvent(new CustomEvent('ks-toast', { detail: e.message }))); };
  function ask() {
    lay(); answered = false;
    const q = ex.qs[i], why = h('p', { class: 'why', role: 'status' });
    const opts = q.options.map((o, k) => h('button', { type: 'button', class: 'option g2', onclick: () => {
      if (k === q.a) right++;
      answered = true;
      opts.forEach((b, j) => { b.disabled = true; if (j === q.a) b.classList.add('good'); else if (j === k) b.classList.add('bad'); });
      why.textContent = `${k === q.a ? 'Yes.' : `No: ${q.options[q.a]}.`} ${q.why}`;
      const n = button(i + 1 < ex.qs.length ? 'Next question' : 'See result', () => { i++; if (i < ex.qs.length) ask(); else finish(); }, 'primary'); card.append(n); n.focus();
    } }, o));
    const card = h('div', { class: 'ask g2' }, h('p', { class: 'muted' }, `Question ${i + 1} of ${ex.qs.length}`), h('h2', {}, q.q), q.sound && button('Hear it', () => hear(q), 'primary'), h('div', { class: 'options' }, opts), why);
    root.replaceChildren(...(kb ? [h('div', { class: 'row controls g3' }, showToggle(lay))] : []), card, ...(kb ? [stage] : []));
  }
  function finish() { const s = right / ex.qs.length; const done = onResult(s); root.replaceChildren(resultCard({ score: s, passed: s >= PASS, done, lines: [`${right} of ${ex.qs.length} right`], again: () => { i = right = 0; ask(); }, next, nextLabel })); }
  ask();
  return { el: root, destroy() { session?.stop(); kb?.destroy(); } };
}

// ---------- hear it, play it back ----------
function runEar(ex, { onResult = () => {}, next, nextLabel } = {}) {
  ex = { ...ex, phrases: ex.phrases.map(fingered) };
  const [lo, hi] = rangeFor(ex.phrases.flat().map((n) => n.m)), kb = keyboard({ lo, hi });
  let i = 0, clean = 0, skipped = 0, marker = null, session = null, slips = 0;
  const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }), title = h('h2', {}, 'Listen first'), status = h('p', { class: 'status', role: 'status' }, 'The first note will be lit for you.'), after = h('div', { class: 'after' });
  const hear = button('Hear it', () => play(), 'primary');
  const skip = button('Next phrase', () => { session?.stop(); marker = null; skipped++; advance(); });
  const ask = h('div', { class: 'ask g2' }, title, dots, status), toggle = showToggle(() => { kb.want(marker && (showing() || !marker.i) ? marker.step.notes : []); if (marker) yours(); });
  const micRow = micButton(), root = h('div', { class: 'runner' }, h('div', { class: 'row controls g3' }, hear, skip, toggle, micRow.b, micRow.text), ask, after, h('div', { class: 'stage' }, kb.el));
  const yours = () => { status.textContent = `Now you${showing() ? `: ${ex.phrases[i].map((n) => (data.settings.labels === 'sargam' ? sargam(n.m) : noteName(n.m))).join(' ')}` : '.'}`; };
  async function play() {
    session?.stop(); marker = null; input.expect(null); const p = ex.phrases[i]; hear.textContent = 'Hear it again';
    title.textContent = `Phrase ${i + 1} of ${ex.phrases.length}`; status.textContent = 'Listening…';
    dots.replaceChildren(...p.map(() => h('i')));
    const mine = session = audio.playNotes(p, 80, { onNote: (n, on) => { if (showing()) { kb.play(n.m, on); if (on) kb.hands([n]); } }, onEnd: () => { if (session !== mine) return; marker = new WaitMarker(p, { anyOctave: true }); kb.want([p[0]]); input.expect([p[0].m]); yours(); } });
    mine.ready.catch((e) => { status.textContent = e.message; });
  }
  const off = input.listen((e) => {
    if (!e.down || !marker) return;
    const r = marker.down(e.m), p = ex.phrases[i];
    if (r === 'wrong') { slips++; kb.flash(e.m, 'bad'); status.textContent = 'Not that one. Listen again if you like.'; return; }
    kb.flash(e.m, 'good'); kb.want(); dots.children[marker.i - 1]?.classList.add('on');
    if (r !== 'done') { input.expect(pitches(marker.step.notes)); if (showing()) kb.want(marker.step.notes); return; }
    if (!slips) clean++;
    advance();
  });
  function advance() {
    slips = 0; marker = null; i++; input.expect(null); kb.want();
    if (i < ex.phrases.length) { status.textContent = 'Right. Next one…'; setTimeout(() => root.isConnected && i < ex.phrases.length && play(), 700); return; }
    const s = clean / ex.phrases.length, reset = () => { i = clean = skipped = 0; ask.hidden = hear.hidden = skip.hidden = false; showResult(root, after); play(); };
    ask.hidden = hear.hidden = skip.hidden = true;
    if (skipped) return showResult(root, after, resultCard({ score: null, lines: [`${ex.phrases.length} phrases heard`], done: onResult(null), note: unheardNote(), again: reset, next, nextLabel }));
    const done = onResult(s);
    showResult(root, after, resultCard({ score: s, passed: s >= PASS, lines: [`${clean} of ${ex.phrases.length} phrases with no wrong key`], done, again: reset, next, nextLabel }));
  }
  return { el: root, destroy() { marker = null; session?.stop(); session = { stop() {} }; input.expect(null); micRow.destroy(); off(); kb.destroy(); } };
}
