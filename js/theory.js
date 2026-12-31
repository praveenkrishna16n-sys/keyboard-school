// Notes, chords, tunes, marking and MIDI files. No browser code here, so Node can test it.

export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// Hindustani names counted from Sa: komal notes in lower case, tivra Ma marked with '.
export const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', "Ma'", 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'C4' → 60. C4 is middle C here; Yamaha prints the same key as C3. */
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: "${name}"`);
  return LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}
export const pc = (m) => ((m % 12) + 12) % 12;
/** `flats` is true, false, or the list of keys (0 to 11) to write as flats, for scales that need both signs. */
export const noteName = (m, flats = false) => ((Array.isArray(flats) ? flats.includes(pc(m)) : flats) ? FLAT : SHARP)[pc(m)] + (Math.floor(m / 12) - 1);
export const usesFlats = (text) => /[A-G]b/.test(text);
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(pc(m));
export const sargam = (m, sa = 0) => SARGAM[pc(m - sa)];

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11, 12],
  'natural minor': [0, 2, 3, 5, 7, 8, 10, 12],
  'harmonic minor': [0, 2, 3, 5, 7, 8, 11, 12],
  'major pentatonic': [0, 2, 4, 7, 9, 12],
  'minor pentatonic': [0, 3, 5, 7, 10, 12],
};
// The ten thaats of Bhatkhande's system.
export const THAATS = {
  Bilawal: [0, 2, 4, 5, 7, 9, 11, 12], Kalyan: [0, 2, 4, 6, 7, 9, 11, 12],
  Khamaj: [0, 2, 4, 5, 7, 9, 10, 12], Kafi: [0, 2, 3, 5, 7, 9, 10, 12],
  Asavari: [0, 2, 3, 5, 7, 8, 10, 12], Bhairavi: [0, 1, 3, 5, 7, 8, 10, 12],
  Bhairav: [0, 1, 4, 5, 7, 8, 11, 12], Marwa: [0, 1, 4, 6, 7, 9, 11, 12],
  Purvi: [0, 1, 4, 6, 7, 8, 11, 12], Todi: [0, 1, 3, 6, 7, 8, 11, 12],
};

const QUALITY = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7],
  7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
};
export const QUALITY_NAME = { '': 'major', m: 'minor', dim: 'diminished', aug: 'augmented', sus4: 'suspended 4th', sus2: 'suspended 2nd', 7: 'seventh', maj7: 'major seventh', m7: 'minor seventh' };

export function chord(symbol) {
  const m = /^([A-G][#b]?)(maj7|m7|dim|aug|sus4|sus2|7|m)?$/.exec(symbol);
  if (!m) throw new Error(`Not a chord: "${symbol}"`);
  const quality = m[2] || '';
  const root = pc(midi(m[1] + '4'));
  return { symbol, root, quality, pcs: QUALITY[quality].map((i) => (root + i) % 12), steps: QUALITY[quality] };
}
/** Root-position notes, root at or above `low`. */
export function chordNotes(symbol, low = 60) {
  const c = chord(symbol);
  const base = low + pc(c.root - low);
  return c.steps.map((s) => base + s);
}
/** The inversion that moves the hand least from `prev`, always below middle C so it never sits on melody keys. */
export function voiceLead(symbol, prev) {
  const { pcs } = chord(symbol);
  const target = prev ? prev.reduce((a, b) => a + b) / prev.length : 51;
  let best, cost = Infinity;
  for (let low = 43; low <= 55; low++) {
    if (!pcs.includes(pc(low))) continue;
    const notes = pcs.map((p) => low + pc(p - low)).sort((a, b) => a - b);
    if (notes[notes.length - 1] > 59) continue;
    const mean = notes.reduce((a, b) => a + b) / notes.length;
    const c = Math.abs(mean - target) + Math.abs(mean - 51) * 0.2;
    if (c < cost) { cost = c; best = notes; }
  }
  return best;
}

export const PATTERNS = { root: 'Root note', block: 'Block chords', broken: 'Broken chords', alberti: 'Alberti bass', waltz: 'Bass and chords', pulse: 'Beat chords' };
/** 'C|G,Am|F' and a pattern name → left-hand notes. A comma shares a bar equally. */
export function accompaniment(chords, pattern, bar = 4) {
  const out = [];
  let prev = null, t = 0;
  for (const cell of chords.split('|')) {
    const names = cell.trim().split(',');
    const len = bar / names.length;
    for (const raw of names) {
      const s = raw.trim();
      if (s !== '-') {
        prev = voiceLead(s, prev);
        const bass = 36 + chord(s).root + (chord(s).root < 5 ? 12 : 0); // F2 to E3
        const add = (at, d, notes) => notes.forEach((m) => out.push({ t: t + at, d, m, h: 'L' }));
        const [lo, mid] = prev, hi = prev[prev.length - 1];
        if (pattern === 'root') add(0, len, [bass]);
        else if (pattern === 'block') add(0, len, prev);
        else if (pattern === 'pulse') for (let b = 0; b < len; b++) add(b, Math.min(1, len - b), prev);
        else if (pattern === 'waltz') for (let b = 0; b < len; b++) add(b, Math.min(1, len - b), b % (len === 4 ? 2 : len) === 0 ? [bass] : prev);
        else if (pattern === 'broken' || pattern === 'alberti') {
          const seq = pattern === 'alberti' ? [lo, hi, mid, hi] : [lo, mid, hi, mid];
          for (let i = 0; i * 0.5 < len; i++) add(i * 0.5, 0.5, [seq[i % 4]]);
        } else throw new Error(`Unknown pattern: ${pattern}`);
      }
      t += len;
    }
  }
  return out;
}

/** 'C4 D4:.5 E4+G4:2=1 .:1 |' → notes. Length defaults to 1 beat; '.' is a rest; '=1' is a finger; '|' is a bar line. */
export function parseTune(text, hand = 'R') {
  const notes = [];
  let t = 0;
  for (const token of text.trim().split(/\s+/)) {
    if (token === '|' || !token) continue;
    const m = /^([^:=]+)(?::([\d.]+))?(?:=(\d))?$/.exec(token);
    if (!m) throw new Error(`Cannot read "${token}"`);
    const d = m[2] ? Number(m[2]) : 1;
    if (!(d > 0)) throw new Error(`Bad length in "${token}"`);
    if (m[1] !== '.') for (const n of m[1].split('+')) notes.push({ t, d, m: midi(n), h: hand, ...(m[3] && { f: Number(m[3]) }) });
    t += d;
  }
  return { notes, beats: t };
}
/** Bar lengths of a written tune, so a test can catch miscounted bars. */
export const barLengths = (text) => text.split('|').map((b) => parseTune(b).beats);

/** Notes that start together become one step. */
export function toSteps(notes) {
  const steps = [];
  for (const n of [...notes].sort((a, b) => a.t - b.t || a.m - b.m)) {
    const last = steps[steps.length - 1];
    if (last && Math.abs(last.t - n.t) < 0.02) { if (!last.notes.some((x) => x.m === n.m)) last.notes.push(n); }
    else steps.push({ t: n.t, notes: [n] });
  }
  return steps;
}

// ---------- marking ----------

/** '2 beats', '1½ beats', 'half a beat'. */
export const beats = (d) => { const whole = Math.floor(d + 0.01), part = { 25: '¼', 33: '⅓', 50: '½', 67: '⅔', 75: '¾' }[Math.round((d - whole) * 100)] ?? ''; return `${whole || ''}${part || (whole ? '' : d.toFixed(2))} ${d > 1.01 ? 'beats' : 'beat'}`; };

/** Was a key held for its written length? Both in seconds. Letting go up to a fifth early is normal playing; so is 0.15 s on short notes. */
export const longEnough = (held, len) => held >= len - Math.max(len * 0.2, 0.15) - 1e-6;

/** Waits for the right keys. A step counts as right when no wrong key was pressed on the way and, given `spb` (seconds per beat), no key was let go too soon. */
export class WaitMarker {
  constructor(notes, { anyOctave = false, spb = 0 } = {}) {
    this.spb = spb; this.good = new Set(); this.cut = new Map(); this.open = new Map(); this.short = 0;
    this.steps = toSteps(notes);
    this.key = anyOctave ? pc : (m) => m;
    this.i = 0; this.wrong = 0; this.slips = 0; this.skipped = 0; this.got = new Set();
  }
  get step() { return this.steps[this.i]; }
  get done() { return this.i >= this.steps.length; }
  down(m, time = 0, beat = 0) {
    if (this.done) return 'done';
    const want = new Set(this.step.notes.map((n) => this.key(n.m)));
    if (!want.has(this.key(m))) { this.wrong++; this.slips++; return 'wrong'; }
    this.got.add(this.key(m));
    this.open.set(m, { n: this.step.notes.find((n) => this.key(n.m) === this.key(m)), step: this.i, time, beat });
    if (this.got.size < want.size) return 'part';
    if (!this.slips) this.good.add(this.i);
    this.i++; this.slips = 0; this.got.clear();
    return this.done ? 'done' : 'right';
  }
  /** A key was let go. `beat` is where the music had got to; without it (heard by ear) the clock gives a rough answer that does not count. */
  up(m, time, beat = null) {
    const o = this.open.get(m); if (!o) return null;
    this.open.delete(m);
    if (!this.spb) return null;
    const ok = beat === null ? time - o.time >= o.n.d * this.spb * 0.6 : longEnough((beat - o.beat) * this.spb, o.n.d * this.spb);
    if (!ok) { this.short++; if (beat !== null) this.cut.set(o.step, m); }
    return { ok, n: o.n, step: o.step };
  }
  /** The player says they have played this step on a keyboard the app cannot hear. */
  skip() { if (!this.done) { this.i++; this.skipped++; this.slips = 0; this.got.clear(); } return this.done; }
  result() { const right = [...this.good].filter((i) => !this.cut.has(i)).length; return { score: this.steps.length ? right / this.steps.length : 0, right, short: this.short, total: this.steps.length, wrong: this.wrong }; }
}

/** Marks playing against the beat. Times are in seconds. */
export class TimedMarker {
  constructor(notes, secPerBeat, { anyKey = false, window = 0.18 } = {}) {
    // Half the gap to the next equal note, so quick repeats cannot steal each other's press.
    this.notes = [...notes].sort((a, b) => a.t - b.t).map((n) => ({ ...n, at: n.t * secPerBeat, len: n.d * secPerBeat, hit: null, held: null, vel: null }));
    this.window = Math.min(window, 0.45 * minGap(this.notes, anyKey));
    this.anyKey = anyKey; this.extra = 0; this.open = new Map();
  }
  down(m, time, vel = 0.7) {
    let best = null;
    for (const n of this.notes) {
      if (n.hit !== null || (!this.anyKey && n.m !== m)) continue;
      const off = Math.abs(time - n.at);
      if (off <= this.window && (!best || off < Math.abs(time - best.at))) best = n;
    }
    if (!best) { this.extra++; return null; }
    best.hit = time - best.at; best.vel = vel;
    this.open.set(m, { n: best, time });
    return best;
  }
  up(m, time) {
    const o = this.open.get(m);
    if (!o) return;
    o.n.held = time - o.time;
    this.open.delete(m);
    return { n: o.n, ok: longEnough(o.n.held, o.n.len) };
  }
  finish(time) { for (const m of [...this.open.keys()]) this.up(m, time); }
  result() {
    const hit = this.notes.filter((n) => n.hit !== null);
    const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const total = this.notes.length;
    const vel = hit.map((n) => n.vel), mv = mean(vel);
    return {
      // Extra keys cost as much as missed ones, so hammering every key cannot pass.
      score: total ? Math.max(0, hit.length - this.extra) / total : 0,
      right: hit.length, total, wrong: this.extra,
      drift: mean(hit.map((n) => n.hit)),
      held: hit.length ? hit.filter((n) => n.held !== null && longEnough(n.held, n.len)).length / hit.length : 0,
      uneven: Math.sqrt(mean(vel.map((v) => (v - mv) ** 2))),
    };
  }
}
function minGap(notes, anyKey) {
  const last = new Map();
  let gap = Infinity;
  for (const n of notes) {
    const k = anyKey ? 0 : n.m;
    if (last.has(k) && n.at - last.get(k) > 0.001) gap = Math.min(gap, n.at - last.get(k));
    last.set(k, n.at);
  }
  return gap;
}

// ---------- checking a composition against its brief ----------

export function checkBrief(piece, brief) {
  const bar = piece.bar || 4;
  const mel = [...piece.melody].sort((a, b) => a.t - b.t);
  const barsUsed = new Set(mel.map((n) => Math.floor(n.t / bar)));
  const chords = piece.chords.filter(Boolean);
  const out = [];
  const say = (ok, text) => out.push({ ok: !!ok, text });
  if (brief.bars) say(barsUsed.size >= brief.bars, `Melody notes in at least ${brief.bars} bars (you have ${barsUsed.size})`);
  if (brief.notes) say(mel.length >= brief.notes, `At least ${brief.notes} melody notes (you have ${mel.length})`);
  if (brief.maxPitches) { const n = new Set(mel.map((x) => pc(x.m))).size; say(n > 0 && n <= brief.maxPitches, `No more than ${brief.maxPitches} different notes (you have ${n})`); }
  if (brief.scale) {
    const ok = new Set(brief.scale.steps.map((s) => pc(s + brief.scale.root)));
    const outside = mel.filter((n) => !ok.has(pc(n.m))).length;
    say(mel.length && !outside, `Every melody note in ${brief.scale.name}${outside ? ` (${outside} outside)` : ''}`);
  }
  if (brief.end !== undefined) say(mel.length && pc(mel[mel.length - 1].m) === brief.end, `Last melody note is ${SHARP[brief.end]}`);
  if (brief.chords) say(chords.length >= brief.chords, `Chords in at least ${brief.chords} bars (you have ${chords.length})`);
  if (brief.kinds) { const n = new Set(chords).size; say(n >= brief.kinds, `At least ${brief.kinds} different chords (you have ${n})`); }
  if (brief.firstLast) say(chords.length && piece.chords[0] === brief.firstLast && chords[chords.length - 1] === brief.firstLast, `Starts and ends on ${brief.firstLast}`);
  if (brief.minor) say(chords.some((c) => chord(c).quality.startsWith('m') && chord(c).quality !== 'maj7'), 'At least one minor chord');
  if (brief.fit) {
    // Notes on the first beat of a bar should belong to that bar's chord.
    const strong = mel.filter((n) => n.t % bar < 0.01 && piece.chords[Math.floor(n.t / bar)]);
    const good = strong.filter((n) => chord(piece.chords[Math.floor(n.t / bar)]).pcs.includes(pc(n.m))).length;
    say(strong.length && good / strong.length >= brief.fit, `First beats fit their chords (${good} of ${strong.length}, need ${Math.round(brief.fit * 100)}%)`);
  }
  if (brief.repeat) {
    const [a, b] = brief.repeat, r = (i) => mel.filter((n) => Math.floor(n.t / bar) === i - 1).map((n) => `${n.t % bar}`).join();
    say(r(a) && r(a) === r(b), `Bar ${b} uses the same rhythm as bar ${a}`);
  }
  if (brief.pattern) say(piece.pattern !== 'root' && chords.length, 'A left-hand pattern other than single root notes');
  if (brief.title) say(piece.title.trim() && piece.title !== 'Untitled', 'The piece has a title');
  return out;
}

export function pieceNotes(piece) {
  const melody = piece.melody.map((n) => ({ ...n, h: 'R' }));
  return melody.concat(accompaniment(piece.chords.map((c) => c || '-').join('|'), piece.pattern, piece.bar || 4));
}

// ---------- MIDI files ----------

const PPQ = 480;
const varLen = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));

/** SMF format 0, which the PSR-I500 also uses for its own lessons. */
export function writeMidi(notes, { bpm = 90, bar = 4, title = 'Untitled' } = {}) {
  const ev = [];
  for (const n of notes) {
    const ch = n.h === 'L' ? 1 : 0, v = Math.max(1, Math.min(127, Math.round((n.v ?? 0.7) * 127)));
    ev.push([Math.round(n.t * PPQ), 1, [0x90 | ch, n.m, v]], [Math.round((n.t + n.d) * PPQ), 0, [0x80 | ch, n.m, 0]]);
  }
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const us = Math.round(60e6 / bpm);
  const name = [...new TextEncoder().encode(title)];
  const body = [0, 0xff, 3, ...varLen(name.length), ...name, 0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 0xff, 0x58, 4, bar, 2, 24, 8, 0, 0xc0, 0, 0, 0xc1, 0];
  let at = 0;
  for (const [t, , bytes] of ev) { body.push(...varLen(t - at), ...bytes); at = t; }
  body.push(0, 0xff, 0x2f, 0);
  return new Uint8Array([...ascii('MThd'), ...u32(6), 0, 0, 0, 1, PPQ >> 8, PPQ & 255, ...ascii('MTrk'), ...u32(body.length), ...body]);
}

/** Reads format 0 and 1 files. Parts are split by track and channel; drums are dropped. */
export function readMidi(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (p) => String.fromCharCode(...bytes.subarray(p, p + 4));
  if (bytes.length < 14 || tag(0) !== 'MThd') throw new Error('This is not a MIDI file.');
  const format = v.getUint16(8), ntrk = v.getUint16(10), div = v.getUint16(12);
  if (format > 1) throw new Error('This kind of MIDI file (format 2) is not supported.');
  if (div & 0x8000 || !div) throw new Error('This MIDI file counts in film frames, not beats, so it cannot be used.');
  let p = 8 + v.getUint32(4), bpm = null, bar = null;
  const parts = new Map();
  for (let k = 0; k < ntrk && p + 8 <= bytes.length; k++) {
    const isTrack = tag(p) === 'MTrk', end = Math.min(bytes.length, p + 8 + v.getUint32(p + 4));
    p += 8;
    if (!isTrack) { p = end; k--; continue; }
    let t = 0, status = 0, running = 0, name = '';
    const open = new Map();
    const vl = () => { let n = 0, b; do { b = bytes[p++]; n = (n << 7) | (b & 127); } while (b & 128 && p < end); return n; };
    while (p < end) {
      t += vl();
      // Many programs leave out the status byte even after a meta event, so remember the last note status.
      if (bytes[p] & 128) { status = bytes[p++]; if (status < 0xf0) running = status; } else status = running;
      if (status === 0xff) {
        const type = bytes[p++], len = vl(), d = bytes.subarray(p, p + len);
        if (type === 0x51 && len === 3 && bpm === null) bpm = 60e6 / ((d[0] << 16) | (d[1] << 8) | d[2]);
        if (type === 0x58 && len >= 2 && bar === null) bar = d[0] * 4 / 2 ** d[1];
        if (type === 3) name = new TextDecoder().decode(d);
        p += len;
      } else if (status === 0xf0 || status === 0xf7) p += vl();
      else if (status >= 0x80) {
        const kind = status & 0xf0, ch = status & 15, a = bytes[p++], b = kind === 0xc0 || kind === 0xd0 ? 0 : bytes[p++];
        const id = ch * 128 + a;
        if ((kind === 0x80 || (kind === 0x90 && b === 0)) && open.has(id)) {
          const s = open.get(id); open.delete(id);
          const key = `${k}/${ch}`;
          if (!parts.has(key)) parts.set(key, { track: k, ch, notes: [] });
          parts.get(key).name = name;
          parts.get(key).notes.push({ t: s.t / div, d: Math.max((t - s.t) / div, 0.05), m: a, v: s.v / 127 });
        } else if (kind === 0x90 && b > 0 && ch !== 9 && !open.has(id)) open.set(id, { t, v: b });
      } else throw new Error('This MIDI file is damaged.');
    }
    p = end;
  }
  const list = [...parts.values()].filter((x) => x.notes.length);
  if (!list.length) throw new Error('No playable notes were found in this file.');
  for (const x of list) x.mean = x.notes.reduce((s, n) => s + n.m, 0) / x.notes.length;
  return { bpm: Math.round(bpm || 120), bar: bar || 4, parts: list };
}

/** Turns chosen MIDI parts into a practice song: snapped to a grid, kept on a 61-key keyboard. */
export function songFromParts(right, left, { bar = 4, grid = 0.25 } = {}) {
  const fold = (m) => { while (m < 36) m += 12; while (m > 96) m -= 12; return m; };
  const tidy = (notes, h) => {
    const seen = new Map();
    for (const n of notes) {
      const t = Math.round(n.t / grid) * grid, m = fold(n.m), key = `${t}/${m}`;
      const d = Math.max(grid, Math.round(n.d / grid) * grid);
      if (!seen.has(key) || seen.get(key).d < d) seen.set(key, { t, d, m, h });
    }
    return [...seen.values()];
  };
  let R = right, L = left;
  if (right && left && right === left) { R = right.filter((n) => n.m >= 60); L = left.filter((n) => n.m < 60); }
  // One key cannot be played by both hands at once: the right hand keeps it.
  const r = tidy(R || [], 'R'), l = tidy(L || [], 'L').filter((n) => !r.some((x) => x.m === n.m && x.t < n.t + n.d && n.t < x.t + x.d));
  const all = [...r, ...l].sort((a, b) => a.t - b.t || a.m - b.m);
  if (!all.length) return all;
  const lead = Math.floor(all[0].t / bar) * bar; // drop empty bars at the start
  return all.map((n) => ({ ...n, t: n.t - lead }));
}
