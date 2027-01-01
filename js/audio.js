import { data } from './store.js';

let ctx, master;
const files = new Map(), buffers = new Map();
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function start() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor(); // many notes at once must not distort
    master.connect(limiter).connect(ctx.destination);
    setVolume();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const setVolume = () => { if (master) master.gain.value = data.settings.volume; };
export const now = () => (ctx ? ctx.currentTime : 0);
/** What the listener hears right now, which is slightly behind what has been scheduled. */
export const heard = () => (ctx ? ctx.currentTime - (ctx.outputLatency || 0) : 0);
export const unlock = () => start();
/** Lets `node` hear a microphone, without playing it back. */
export function tap(stream, size) { const from = start().createMediaStreamSource(stream), node = ctx.createAnalyser(); node.fftSize = size; from.connect(node); return { node, rate: ctx.sampleRate, stop: () => from.disconnect() }; }

const nameOf = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const sampled = (ms) => [...new Set(ms)].filter((m) => m >= 21 && m <= 108);
/** Downloads one note, once. */
function file(m) {
  if (!files.has(m)) files.set(m, fetch(`vendor/piano/${nameOf(m)}.mp3`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { files.delete(m); throw new Error('The piano sound could not be loaded.'); }));
  return files.get(m);
}
/** Downloads notes before they are needed, so the first key sounds at once. */
export const warm = (ms) => Promise.all(sampled(ms).map((m) => buffers.has(m) || file(m)));
async function buffer(m) {
  if (!buffers.has(m)) {
    buffers.set(m, (async () => {
      const buf = await start().decodeAudioData(await file(m));
      files.delete(m); buffers.set(m, buf);
      return buf;
    })().catch((e) => { buffers.delete(m); throw e; }));
  }
  return buffers.get(m);
}
export const prepare = (ms) => { start(); return Promise.all(sampled(ms).map(buffer)); };

function voice(buf, when, vel, out) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = 0.15 + vel * vel * 1.1;
  src.connect(g).connect(out);
  src.start(when);
  return { src, g };
}
const release = ({ src, g }, at) => { g.gain.setTargetAtTime(0, at, 0.08); src.stop(at + 0.6); };

/** A key pressed by the player. Returns the function that lets it go. */
export function press(m, vel = 0.7) {
  start();
  let v = null, gone = false;
  const at = performance.now();
  // A quick tap can end before its sound is ready; it still gets a short note, unless that would come long after the tap.
  const go = (buf) => { if (gone && performance.now() - at > 300) return; v = voice(buf, ctx.currentTime, vel, master); if (gone) release(v, ctx.currentTime + 0.15); };
  const b = buffers.get(m);
  if (b instanceof AudioBuffer) go(b); else if (m >= 21 && m <= 108) buffer(m).then(go, () => {});
  return () => { gone = true; if (v) release(v, ctx.currentTime); };
}

/** Plays a list of notes. onNote(note, isDown) follows along for the display. Await `ready` before relying on `at`. */
export function playNotes(notes, bpm, { clicks = [], delay = 0.12, onNote, onEnd } = {}) {
  start();
  const spb = 60 / bpm, out = ctx.createGain(), timers = [];
  out.connect(master);
  const h = { at: 0, stopped: false, stop() { if (h.stopped) return; h.stopped = true; timers.forEach(clearTimeout); out.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(() => out.disconnect(), 300); } };
  h.ready = prepare(notes.map((n) => n.m)).then(async () => {
    if (h.stopped) return;
    h.at = ctx.currentTime + delay;
    for (const c of clicks) click(h.at + c.t * spb, c.strong, out);
    for (const n of notes) {
      const v = voice(buffers.get(n.m), h.at + n.t * spb, n.v ?? 0.62, out);
      release(v, h.at + (n.t + n.d * 0.95) * spb);
      if (onNote) {
        const lag = (delay + (ctx.outputLatency || 0) + n.t * spb) * 1000;
        timers.push(setTimeout(onNote, lag, n, true), setTimeout(onNote, lag + n.d * 0.9 * spb * 1000, n, false));
      }
    }
    const end = Math.max(0, ...notes.map((n) => n.t + n.d), ...clicks.map((c) => c.t + 1)) * spb;
    timers.push(setTimeout(() => { h.stop(); onEnd?.(); }, (delay + end) * 1000 + 150));
  });
  return h;
}

export function click(when, strong, out = master) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1600 : 1000; g.gain.setValueAtTime(strong ? 0.35 : 0.2, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
  o.connect(g).connect(out); o.start(when); o.stop(when + 0.07);
}

// ---- tanpura-like drone: Pa Sa' Sa' Sa, plucked softly ----
let droneStop = null;
export const droneOn = () => !!droneStop;
export function drone(on, sa = 48) {
  if (droneStop) { droneStop(); droneStop = null; }
  if (!on) return;
  start();
  const out = ctx.createGain(); out.gain.value = 0.16; out.connect(master);
  let next = ctx.currentTime + 0.05, i = 0;
  const pluck = (m, at) => {
    const f = 440 * 2 ** ((m - 69) / 12), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(f * 10, at); lp.frequency.exponentialRampToValueAtTime(f * 2.5, at + 3);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5, at + 0.04); g.gain.exponentialRampToValueAtTime(0.001, at + 4.2);
    for (const cents of [-3, 3]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents; o.connect(lp); o.start(at); o.stop(at + 4.3); }
    lp.connect(g).connect(out);
  };
  const tick = () => { if (next < ctx.currentTime) next = ctx.currentTime + 0.05; while (next < ctx.currentTime + 1.5) { pluck([sa + 7, sa + 12, sa + 12, sa][i++ % 4], next); next += i % 4 === 0 ? 1.5 : 0.9; } };
  tick();
  const timer = setInterval(tick, 400);
  droneStop = () => { clearInterval(timer); out.gain.setTargetAtTime(0, ctx.currentTime, 0.1); setTimeout(() => out.disconnect(), 800); };
}
