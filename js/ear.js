// Recognises piano notes in sound from a microphone. No browser parts here, so it can be tested with recordings.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const SPAN = 16384; // samples of recent sound the caller keeps

/** How strong one frequency is in the last n samples. */
function strength(buf, n, f, rate) {
  const w = 2 * Math.PI * f / rate, k = 2 * Math.cos(w), at = buf.length - n, turn = 2 * Math.PI / n;
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const x = buf[at + i] * (0.5 - 0.5 * Math.cos(turn * i)) + k * a - b; b = a; a = x; }
  return Math.sqrt(Math.max(0, a * a + b * b - k * a * b)) / n;
}
/** The pitch of one note on its own: how well the sound matches itself a little later. */
function pitch(buf, rate) {
  const n = 2048, longest = Math.min(Math.ceil(rate / 60), buf.length - n), at = buf.length - n - longest, r = new Float32Array(longest + 1);
  for (let lag = 20; lag <= longest; lag++) {
    let xy = 0, xx = 0;
    for (let i = 0; i < n; i++) { const x = buf[at + i], y = buf[at + i + lag]; xy += x * y; xx += x * x + y * y; }
    r[lag] = xx ? 2 * xy / xx : 0;
  }
  let lag = 20; while (lag < longest && r[lag] > 0) lag++; // skip the match with itself
  let best = 0; for (let i = lag; i < longest; i++) if (r[i] > best) best = r[i];
  if (best < 0.8) return null;
  for (; lag < longest; lag++) if (r[lag] > best * 0.9 && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) {
    const bend = r[lag - 1] - 2 * r[lag] + r[lag + 1], exact = lag + (bend ? (r[lag - 1] - r[lag + 1]) / (2 * bend) : 0);
    return Math.round(69 + 12 * Math.log2(rate / exact / 440));
  }
  return null;
}

// Chosen by playing recorded piano through every tune at full speed, with a metronome in the room.
/** For playing on the beat: when was note `m` struck, between `from` and `to`? `end` is the time of the newest sound; null when it was not, or not yet clear.
 *  `around` lists the other notes sounding then: their own sound must not count against this one. */
export function struck(buf, end, rate, m, from, to, around = []) {
  const f = hz(m), hop = Math.round(rate * 0.012), n = 2048, need = Math.min(SPAN, Math.round(1.6 * rate / (0.0595 * (f < 95 ? 2 * f : f))));
  const upTo = (t) => buf.length - Math.round((end - t) * rate), a = Math.max(n, upTo(from - 0.05)), b = Math.min(buf.length, upTo(to + 0.05)), s = [];
  for (let i = a; i <= b; i += hop) s.push(strength(buf.subarray(0, i), n, f, rate));
  let at = -1, rise = 0;
  for (let j = 4; j < s.length; j++) if (s[j] - s[j - 4] > rise) { rise = s[j] - s[j - 4]; at = j; }
  if (at < 0 || rise < 0.0001 || s[at] < 1.5 * s[at - 4]) return null;
  const hit = a + at * hop - n / 2 - 0.042 * rate, later = Math.round(hit + 0.075 * rate) + n, stop = Math.max(later, Math.round(hit + need));
  if (stop > buf.length) return null; // too early to tell it from the keys beside it
  if (strength(buf.subarray(0, later), n, f, rate) < 0.3 * s[at]) return null; // a metronome click is gone at once, a note rings on
  const g = f < 95 ? 2 * f : f, part = buf.subarray(0, stop), k = Math.min(need, stop), mine = strength(part, k, g, rate);
  for (const x of [m - 1, m + 1]) if (strength(part, k, g * 2 ** ((x - m) / 12), rate) * (around.includes(x) ? 0.5 : around.some((w) => OVERTONES.includes(x - w)) ? 0.35 : 1.8) > mine) return null;
  return end - (buf.length - hit) / rate;
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// The numbers in this class were chosen by playing recorded piano notes through every exercise and song.
/** Keys above a note that sound inside it: octave, twelfth, two octaves and so on. */
const OVERTONES = [12, 19, 24, 28, 31];
export class Ear {
  constructor(rate) { this.rate = rate; this.noise = 0.01; this.held = []; this.expect(null); }
  /** The notes to wait for. An empty list means any single key; null means ignore everything. */
  expect(notes) { this.want = notes && [...new Set(notes)]; this.past = []; this.hitAt = null; this.guess = null; }

  /** Is this note in the sound since the key was struck? undefined: too early to tell. */
  has(m, buf, since) {
    let f = hz(m); if (f < 95) f *= 2; // too low to tell from its neighbours, but its overtone is not
    const need = Math.min(SPAN, Math.round(1.6 * this.rate / (0.0595 * f)));
    if (since < need * 0.8) return undefined;
    // The key beside it must be weaker, unless an overtone of another wanted note explains its sound.
    const near = [m - 1, m + 1].filter((x) => !this.want.includes(x)).map((x) => strength(buf, need, f * 2 ** ((x - m) / 12), this.rate) * (this.want.some((w) => OVERTONES.includes(x - w)) ? 0.35 : 1.8));
    const p = strength(buf, need, f, this.rate);
    return p > Math.max(...near, 0) && p > 0.02 * this.loud;
  }

  /** Call about 40 times a second with the newest sound. Returns the notes just struck, an empty list for a sound it could not match, or null. */
  step(buf, t) {
    let e = 0; for (let i = buf.length - 1024; i < buf.length; i++) e += buf[i] * buf[i];
    const level = Math.sqrt(e / 1024);
    this.noise = level < this.noise ? level : Math.min(0.01, this.noise * 1.002);
    if (!this.want) return null;
    const bands = this.want.map((m) => strength(buf, 2048, hz(m), this.rate));
    const before = this.past.filter((x) => x.t < t - 0.02), low = Math.min(...before.map((x) => x.level)), usual = mean(before.map((x) => x.level));
    this.past.push({ t, level, bands }); this.past = this.past.filter((x) => x.t > t - 0.12);
    if (this.hitAt === null) {
      if (!before.length || level < Math.max(0.002, this.noise * 3)) return null;
      const rose = level > 1.35 * usual || bands.some((b, i) => b > 0.02 * level && b > 2 * mean(before.map((x) => x.bands[i])));
      if (!rose) return null;
      this.hitAt = t; this.quiet = low; this.loud = level; this.same = 0; this.steady = null;
    }
    this.loud = Math.max(this.loud, level);
    const age = t - this.hitAt;
    if (age < 0.07) return null;
    const alone = this.quiet < 0.25 * this.loud, one = alone && this.want.length < 2 ? pitch(buf, this.rate) : null;
    this.same = one !== null && one === this.guess ? this.same + 1 : 0; this.guess = one; if (this.same > 2) this.steady = one;
    if (this.same && (!this.want.length || one === this.want[0])) return this.done([one]);
    const there = this.want.map((m) => this.has(m, buf, age * this.rate));
    // A lower key also contains the sound of the keys an octave, a twelfth and two octaves above it.
    const over = this.want.length === 1 && OVERTONES.includes(this.want[0] - (one ?? this.steady ?? 999));
    if (this.want.length && !over && there.every(Boolean)) return this.done(this.want);
    if (this.same > 5 && (over || there[0] === false)) return this.done([one]);
    if (age < 0.6) return null;
    const some = this.want.filter((_, i) => there[i] && !over), other = some.length ? null : this.steady;
    return this.done(some.length ? some : other === null ? [] : [other]);
  }
  done(notes) {
    for (const m of notes) { this.held = this.held.filter((x) => x.m !== m); this.held.push({ m, at: this.hitAt, top: [0, 0, 0], past: [], gone: 0 }); }
    this.struck = this.hitAt; this.expect(this.want); return notes;
  }
  /** Notes heard earlier whose sound has just stopped: [{ m, at }], `at` being when the key was let go. */
  released(buf, t) {
    const out = [];
    for (const n of this.held) {
      const now = [1, 2, 3].map((k) => strength(buf, 4096, k * hz(n.m), this.rate)), was = n.past.find((x) => x.t > t - 0.2)?.now ?? now;
      n.past.push({ t, now }); n.past = n.past.filter((x) => x.t > t - 0.25); n.top = n.top.map((x, i) => Math.max(x, now[i]));
      // A held piano note fades slowly; a released one loses all its overtones at once.
      if (!n.gone) n.from = was.map((x, i) => Math.max(0.3 * x, 0.03 * Math.max(...n.top)));
      n.gone = now.every((x, i) => x < n.from[i]) ? n.gone + 1 : 0;
      if (n.gone > 3 || t - n.at > 15) out.push({ m: n.m, at: Math.max(n.at, t - 0.195) });
    }
    if (out.length) this.held = this.held.filter((n) => !out.some((x) => x.m === n.m));
    return out;
  }
}
