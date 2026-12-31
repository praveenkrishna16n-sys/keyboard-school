// One stream of "key down / key up" from USB keyboards, a microphone, the computer's keys and touch.
import * as audio from './audio.js';
import { data } from './store.js';
import { Ear, SPAN, struck } from './ear.js';

const listeners = new Set();
const held = new Map(); // source+note → release function
export const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const midiState = { status: 'off', names: [], error: '' };
let octave = 0;

const soundsHere = (source) => source !== 'mic' && (source !== 'midi' || data.settings.ownSound === 'on');
export function down(m, vel, source, stamp = performance.now()) {
  const id = `${source}:${m}`;
  if (m < 0 || m > 127 || held.has(id)) return;
  audio.unlock();
  held.set(id, soundsHere(source) ? audio.press(m, vel) : () => {});
  emit({ down: true, m, vel, source, time: audio.heard() - Math.max(0, performance.now() - stamp) / 1000 });
}
export function up(m, source, stamp = performance.now()) {
  const id = `${source}:${m}`, stop = held.get(id);
  if (!stop) return;
  held.delete(id); stop();
  emit({ down: false, m, source, time: audio.heard() - Math.max(0, performance.now() - stamp) / 1000 });
}
const emit = (e) => { for (const fn of [...listeners]) fn(e); };
export function releaseAll() { for (const id of [...held.keys()]) { const [s, m] = id.split(':'); up(Number(m), s); } }

// ---- computer keys: two rows, so both hands can play. Positions, not letters, so any layout works. ----
const LOW = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM'];
const HIGH = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
const MAP = new Map([...LOW.map((c, i) => [c, 48 + i]), ...HIGH.map((c, i) => [c, 60 + i])]);
export const keyLetter = (m) => { for (const [c, n] of MAP) if (n + octave * 12 === m) return c.replace(/Key|Digit/, ''); return ''; };
export const shiftOctave = (by) => { releaseAll(); octave = Math.max(-1, Math.min(2, octave + by)); dispatchEvent(new Event('ks-octave')); };
const pressed = new Map();
export const typing = (t) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !/^(range|checkbox|button)$/.test(t.type));

export function init() {
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (e.code === 'Minus' || e.code === 'Equal') { if (!e.repeat) shiftOctave(e.code === 'Minus' ? -1 : 1); return; }
    if (!MAP.has(e.code)) return;
    e.preventDefault();
    if (e.repeat || pressed.has(e.code)) return;
    const m = MAP.get(e.code) + octave * 12;
    pressed.set(e.code, m); down(m, 0.7, 'computer', e.timeStamp);
  });
  // A menu or box keeps the keyboard after it is used, and the letters would stop playing notes.
  addEventListener('change', (e) => { if (typing(e.target)) e.target.blur(); });
  addEventListener('keyup', (e) => { if (pressed.has(e.code)) { up(pressed.get(e.code), 'computer', e.timeStamp); pressed.delete(e.code); } });
  // Keys let go while the window is not looking would sound for ever.
  addEventListener('blur', () => { pressed.clear(); releaseAll(); });
  navigator.permissions?.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') connectMidi(); }, () => {});
}

// ---- microphone: for a piano that is not connected. Sound is only looked at while the app waits for certain notes. ----
export const micState = { on: false, error: '' };
let mic = null, waiting = null, due = [];
export function expect(notes) {
  due = [];
  if (notes && waiting && String(notes) === String(waiting)) return; // starting again would lose a chord that is half heard
  waiting = notes; mic?.ear.expect(notes);
}
/** For playing on the beat: `notes` are [{ m, at, end }] in `audio.heard()` time, each accepted up to `window` seconds early or late. */
export function follow(notes, window) {
  expect(null);
  due = notes.map((n) => ({ ...n, from: n.at - window, to: n.at + window, around: notes.filter((x) => x !== n && x.at <= n.at + 0.01 && x.end > n.at - 0.35).map((x) => x.m) }));
}
function onTheBeat(buf, rate) {
  const end = audio.heard();
  due = due.filter((n) => n.to + 0.45 > end);
  for (const n of due.filter((x) => x.at + 0.05 < end)) {
    const hit = struck(buf, end, rate, n.m, n.from, n.to, n.around);
    if (hit === null || hit < n.from || hit > n.to) continue;
    due = due.filter((x) => x !== n);
    up(n.m, 'mic'); down(n.m, 0.7, 'mic', performance.now() - (end - hit) * 1000);
    setTimeout(up, Math.max(100, (n.end - end) * 900), n.m, 'mic');
  }
}
/** `stream` is only given by the tests. */
export async function startMic(stream) {
  if (mic) return;
  try {
    // Phone-call clean-up would treat a held piano note as noise and remove it.
    stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    micState.error = !navigator.mediaDevices || e.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone was not allowed. Click the icon beside the address bar, allow the microphone, and try again. On a Mac, also look in System Settings, Privacy & Security, Microphone.';
    return changed();
  }
  if (mic) return stream.getTracks().forEach((t) => t.stop()); // pressed twice while the question was open
  const line = audio.tap(stream, 2 * SPAN), ear = new Ear(line.rate), buf = new Float32Array(2 * SPAN);
  const timer = setInterval(() => {
    if (audio.droneOn()) return; // it would hear the drone
    line.node.getFloatTimeDomainData(buf);
    if (due.length) return onTheBeat(buf, line.rate);
    const t = performance.now() / 1000, got = ear.step(buf, t);
    if (got) dispatchEvent(new CustomEvent('ks-heard', { detail: got.length }));
    for (const m of got || []) { up(m, 'mic', ear.struck * 1000); down(m, 0.7, 'mic', ear.struck * 1000); }
    for (const n of ear.released(buf, t)) up(n.m, 'mic', n.at * 1000);
  }, 25);
  mic = { ear, stop() { clearInterval(timer); line.stop(); stream.getTracks().forEach((t) => t.stop()); } };
  ear.expect(waiting);
  stream.getTracks()[0].onended = stopMic;
  Object.assign(micState, { on: true, error: '' }); changed();
}
export function stopMic() { mic?.stop(); mic = null; micState.on = false; for (const id of [...held.keys()]) if (id.startsWith('mic:')) up(Number(id.slice(4)), 'mic'); changed(); }

let access = null;
const changed = () => dispatchEvent(new Event('ks-midi'));
export async function connectMidi() {
  if (!navigator.requestMIDIAccess) { Object.assign(midiState, { status: 'unsupported', error: 'This browser cannot read USB keyboards. Open the app in Chrome or Edge.' }); return changed(); }
  try {
    access ??= await navigator.requestMIDIAccess();
    access.onstatechange = scan;
    scan();
  } catch { access = null; Object.assign(midiState, { status: 'denied', error: 'Permission was not given. Click the icon beside the address bar, allow MIDI devices, and try again.' }); changed(); }
}
function scan() {
  const inputs = [...access.inputs.values()].filter((i) => i.state === 'connected');
  for (const i of inputs) i.onmidimessage = onMidi;
  for (const id of [...held.keys()]) if (id.startsWith('midi:') && !inputs.length) up(Number(id.slice(5)), 'midi');
  Object.assign(midiState, { status: inputs.length ? 'on' : 'waiting', names: inputs.map((i) => i.name || 'USB keyboard'), error: '' });
  changed();
}
export function onMidi({ data: d, timeStamp }) {
  if (!d || d.length < 3) return; // clock and "still here" messages
  const kind = d[0] & 0xf0;
  if ((d[0] & 15) === 9) return; // drums from a Style
  if (kind === 0x90 && d[2] > 0) down(d[1], d[2] / 127, 'midi', timeStamp);
  else if (kind === 0x80 || kind === 0x90) up(d[1], 'midi', timeStamp);
}
