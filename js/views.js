// Drawing: the keyboard, falling notes and written music.
import { isBlack, noteName, sargam, toSteps } from './theory.js';
import * as input from './input.js';
import { data } from './store.js';

/** Small element builder. Strings become text, never HTML; use {html} only for the app's own lesson text. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && typeof v !== 'string' && k !== 'style') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

/** The range to show: whole octaves around the notes, at least two. */
export function rangeFor(ms) {
  let lo = Math.floor(Math.min(...ms) / 12) * 12, hi = Math.ceil((Math.max(...ms) + 1) / 12) * 12 - 1;
  while (hi - lo < 23) { if (hi < 83) hi += 12; else lo -= 12; }
  return [Math.max(24, lo), Math.min(107, hi)];
}
function geometry(lo, hi) {
  const whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
  const w = 1 / whites.length, at = new Map();
  whites.forEach((m, i) => at.set(m, [i * w, w]));
  for (let m = lo; m <= hi; m++) if (isBlack(m)) { const [x] = at.get(m - 1) || [-w]; at.set(m, [x + w * 0.7, w * 0.6]); }
  return { at, count: whites.length };
}

export function keyboard({ lo = 48, hi = 83, labels = data.settings.labels, flats = false } = {}) {
  const { at, count } = geometry(lo, hi), keys = new Map();
  const el = h('div', { class: `keys ${count > 21 ? 'dense' : ''}`, role: 'group', 'aria-label': 'Playable keyboard. Computer keys Z to M and Q to P also play it.' });
  el.style.setProperty('--whites', count);
  for (const [m, [x, w]] of [...at].sort((a, b) => isBlack(a[0]) - isBlack(b[0]))) {
    const k = h('span', { class: `key ${isBlack(m) ? 'black' : 'white'}`, 'data-m': String(m) }, h('i', { class: 'name' }), h('i', { class: 'pc' }));
    k.style.left = `${x * 100}%`; k.style.width = `${w * 100}%`;
    keys.set(m, k); el.append(k);
  }
  const name = (m) => (labels === 'none' ? '' : labels === 'sargam' ? sargam(m) : m % 12 === 0 ? noteName(m) : noteName(m, flats).slice(0, -1));
  const relabel = () => { const usePc = input.midiState.status !== 'on' && matchMedia('(pointer: fine)').matches; for (const [m, k] of keys) { k.children[0].textContent = name(m); k.children[1].textContent = usePc ? input.keyLetter(m) : ''; } };
  relabel();
  // Touch and mouse, with sliding from key to key and several fingers at once.
  const fingers = new Map();
  const keyAt = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.key'); return k && el.contains(k) ? Number(k.dataset.m) : null; };
  const move = (e, m) => { const was = fingers.get(e.pointerId); if (was === m) return; if (was != null) input.up(was, `p${e.pointerId}`, e.timeStamp); fingers.set(e.pointerId, m); if (m != null) { input.down(m, 0.7, `p${e.pointerId}`, e.timeStamp); } };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); move(e, keyAt(e)); });
  el.addEventListener('pointermove', (e) => { if (fingers.has(e.pointerId)) move(e, keyAt(e)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => { if (fingers.has(e.pointerId)) { move(e, null); fingers.delete(e.pointerId); } });
  const tips = { R: null, L: null };
  /** Rests five fingertips of each hand on the keys and presses the ones that play. Notes need a finger `f`. */
  const hands = (notes) => {
    for (const side of ['R', 'L']) {
      const on = notes.filter((n) => (n.h || 'R') === side && n.f && at.has(n.m)).sort((a, b) => a.f - b.f);
      if (!on.length) { tips[side]?.forEach((d) => d.classList.remove('on')); continue; }
      tips[side] ??= [1, 2, 3, 4, 5].map((f) => { const d = h('b', { class: `tip f${f} ${side === 'L' ? 'left' : ''}`, 'aria-hidden': 'true' }, String(f)); el.append(d); return d; });
      const step = (side === 'L' ? -1 : 1) / count, mid = (n) => { const [x, w] = at.get(n.m); return x + w / 2; };
      tips[side].forEach((d, i) => {
        const f = i + 1, a = on.filter((n) => n.f <= f).at(-1), b = on.find((n) => n.f >= f);
        const x = a && b ? (a === b ? mid(a) : mid(a) + (mid(b) - mid(a)) * (f - a.f) / (b.f - a.f)) : a ? mid(a) + step * (f - a.f) : mid(b) - step * (b.f - f);
        d.style.left = `${x * 100}%`; d.classList.toggle('on', a === b); d.classList.toggle('high', a === b && isBlack(a.m));
      });
    }
  };
  const lift = () => { for (const s of ['R', 'L']) { tips[s]?.forEach((d) => d.remove()); tips[s] = null; } };
  /** Lights every key of a tune at once, each with its finger; a key played by different fingers lists them in order. */
  const all = (notes) => {
    lift(); for (const k of keys.values()) k.classList.remove('want', 'left');
    for (const m of new Set(notes.map((n) => n.m))) {
      const k = keys.get(m), mine = notes.filter((n) => n.m === m), left = mine[0].h === 'L'; if (!k) continue;
      k.classList.add('want'); k.classList.toggle('left', left);
      const [x, w] = at.get(m), d = h('b', { class: `tip on each ${left ? 'left' : ''} ${isBlack(m) ? 'high' : ''}`, 'aria-hidden': 'true' }, [...new Set(mine.map((n) => n.f))].map((f) => h('span', {}, String(f))));
      d.style.left = `${(x + w / 2) * 100}%`; el.append(d); (tips.R ??= []).push(d);
    }
  };
  const off = input.listen((e) => keys.get(e.m)?.classList.toggle('down', e.down));
  addEventListener('ks-octave', relabel); addEventListener('ks-midi', relabel);
  return {
    el, at, keys, name, hands, all, lift,
    /** notes: [{m,h,f}] to light as "play these". */
    want(notes = []) { for (const k of keys.values()) { k.classList.remove('want', 'left', 'keep'); } for (const n of notes) { const k = keys.get(n.m); if (k) { k.classList.add('want'); k.classList.toggle('left', n.h === 'L'); } } if (notes.length && !notes.some((n) => n.f)) lift(); else hands(notes); },
    /** Marks keys that stay down from before. */
    keep(notes) { for (const n of notes) keys.get(n.m)?.classList.add('keep', ...(n.h === 'L' ? ['left'] : [])); },
    flash(m, cls) { const k = keys.get(m); if (!k) return; k.classList.remove(cls); void k.offsetWidth; k.classList.add(cls); setTimeout(() => k.classList.remove(cls), 350); },
    play(m, on, hand) { const k = keys.get(m); if (k) { k.classList.toggle('demo', on); k.classList.toggle('left', on && hand === 'L'); } },
    destroy() { off(); removeEventListener('ks-octave', relabel); removeEventListener('ks-midi', relabel); },
  };
}

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** Notes falling onto the keys. `draw(beat)` paints one moment. */
export function falling(notes, kb, { bar = 4, beats = 6 } = {}) {
  const cv = h('canvas', { class: 'falling', 'aria-hidden': 'true' }), c = cv.getContext('2d');
  let col; const dye = () => { col = { R: css('--right'), L: css('--left'), ok: css('--good'), bad: css('--bad'), line: css('--line-strong'), ink: css('--ink') }; }; dye();
  const last = Math.max(...notes.map((n) => n.t + n.d));
  let beat = 0, W = 0, H = 0;
  /** Fits the picture to its place on the page. Checked at every drawing: after "Try again" the browser may report the new size late, or not at all. */
  const fit = () => {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (w && h && (w !== W || h !== H)) { W = w; H = h; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
    return w && h;
  };
  const draw = (b = beat) => {
    beat = b;
    if (!fit()) return;
    const py = H / beats;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = col.line; c.lineWidth = 1;
    for (let t = Math.ceil(b / bar) * bar; t < b + beats && t <= last + 0.01; t += bar) { const y = Math.round(H - (t - b) * py) + 0.5; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (const n of notes) {
      if (n.t > b + beats || n.t + n.d < b) continue;
      const pos = kb.at.get(n.m); if (!pos) continue;
      const x = pos[0] * W + 1, w = pos[1] * W - 2, y1 = H - (n.t - b) * py, y0 = y1 - n.d * py + 3;
      c.fillStyle = n.cut ? col.bad : n.done ? col.ok : col[n.h || 'R']; // green while it is held, red once it is let go too soon
      c.beginPath(); c.roundRect(x, y0, w, Math.max(6, y1 - y0), Math.min(8, w / 3)); c.fill();
      const foot = Math.min(H, y1), room = foot - Math.max(0, y0);
      c.fillStyle = col.ink; c.textAlign = 'center'; c.font = '600 14px system-ui';
      let text = kb.name(n.m); if (w < c.measureText(text).width + 2) text = text.replace(/\d/, '');
      const both = n.f && room > 36, fits = text && w >= c.measureText(text).width + 2;
      if (fits && room > 16) c.fillText(text, x + w / 2, foot - (both ? 24 : 6));
      if (n.f && w > 13 && (both || !fits && room > 16)) c.fillText(n.f, x + w / 2, foot - 6);
    }
  };
  const ro = new ResizeObserver(() => draw());
  ro.observe(cv);
  const look = () => { dye(); draw(); }; addEventListener('ks-look', look); // day or evening was chosen
  return { el: cv, draw, destroy: () => { ro.disconnect(); removeEventListener('ks-look', look); } };
}

// ---- written music ----
const PIECES = [[4, 'w', 0], [3, 'h', 1], [2, 'h', 0], [1.5, 'q', 1], [1, 'q', 0], [0.75, '8', 1], [0.5, '8', 0], [0.25, '16', 0]];
const split = (d) => { const out = []; let left = Math.round(d * 4) / 4; while (left > 0.01) { const p = PIECES.find((x) => x[0] <= left + 0.001); out.push(p); left -= p[0]; } return out; };
const SIG = { 1.5: '3/8', 2: '2/4', 3: '3/4', 4: '4/4', 6: '6/4' };
let notation = null;
export function loadNotation() {
  notation ??= new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'vendor/vexflow/vexflow-bravura.js'; s.onload = async () => { window.VexFlow.setFonts('Bravura', 'Academico'); await document.fonts.ready; ok(window.VexFlow); }; s.onerror = () => { notation = null; bad(new Error('Written music could not be loaded.')); }; document.head.append(s); });
  return notation;
}

/** Draws `count` bars from bar `from`. Returns elements by "beat/hand" so the current note can be lit. */
export async function staff(el, notes, { bar = 4, sig, from = 0, count = 2, flats = false, clefs, width, scale = 1 } = {}) {
  if (!window.VexFlow) el.textContent = 'Loading the music…';
  const V = await loadNotation();
  const W = (width || Math.max(260, el.clientWidth)) / scale;
  const hands = clefs || ['R', 'L'].filter((x) => notes.some((n) => (n.h || 'R') === x));
  const holder = h('div'), r = new V.Renderer(holder, V.Renderer.Backends.SVG), ctx = r.getContext();
  r.resize(W * scale, (hands.length * 96 + 24) * scale); ctx.scale(scale, scale);
  const marks = new Map(), left = hands.length > 1 ? 24 : 8, first = 72, bw = (W - first - left - 8) / count;
  const key = (m) => { const n = noteName(m, flats); return `${n.slice(0, -1).toLowerCase()}/${n.slice(-1)}`; };
  for (let b = 0; b < count; b++) {
    const x = b ? left + first + b * bw : left, w = b ? bw : bw + first, staves = [], voices = [], ties = [], beams = [];
    hands.forEach((hand, i) => {
      const s = new V.Stave(x, 8 + i * 96, w), clef = hand === 'L' ? 'bass' : 'treble';
      if (!b) { s.addClef(clef); s.addTimeSignature(sig || SIG[bar] || '4/4'); }
      s.setContext(ctx).draw(); staves.push(s);
      const t0 = (from + b) * bar, mine = notes.filter((n) => (n.h || 'R') === hand), out = [];
      const put = (ms, d, at) => {
        let prev = null;
        for (const [, dur, dots] of split(d)) {
          const n = new V.StaveNote({ keys: ms ? ms.map(key) : [clef === 'bass' ? 'd/3' : 'b/4'], duration: dur + 'd'.repeat(dots) + (ms ? '' : 'r'), clef, autoStem: !!ms });
          if (dots) V.Dot.buildAndAttach([n], { all: true });
          if (prev && ms) ties.push(new V.StaveTie({ firstNote: prev, lastNote: n, firstIndexes: ms.map((_, j) => j), lastIndexes: ms.map((_, j) => j) }));
          out.push(n); prev = n;
          if (ms) (marks.get(`${at}/${hand}`) || marks.set(`${at}/${hand}`, []).get(`${at}/${hand}`)).push(n);
        }
      };
      const carried = mine.filter((n) => n.t < t0 - 0.01 && n.t + n.d > t0 + 0.01);
      const steps = toSteps(mine.filter((n) => n.t > t0 - 0.01 && n.t < t0 + bar - 0.01));
      if (carried.length && !steps.some((s) => s.t < t0 + 0.01)) steps.unshift({ t: t0, notes: carried.map((n) => ({ ...n, d: n.t + n.d - t0 })), from: carried[0].t });
      let t = t0;
      steps.forEach((s, j) => {
        if (s.t > t + 0.01) put(null, s.t - t, t);
        const next = j + 1 < steps.length ? steps[j + 1].t : t0 + bar, d = Math.min(next - s.t, Math.max(...s.notes.map((n) => n.d)));
        put(s.notes.map((n) => n.m).sort((p, q) => p - q), d, s.from ?? s.t); t = s.t + d;
      });
      if (t < t0 + bar - 0.01) put(null, t0 + bar - t, t);
      const v = new V.Voice({ numBeats: bar * 4, beatValue: 16 }).setMode(V.Voice.Mode.SOFT).addTickables(out);
      V.Accidental.applyAccidentals([v], 'C');
      beams.push(...V.Beam.generateBeams(out.filter((n) => !n.isRest())));
      voices.push(v);
    });
    const f = new V.Formatter(); voices.forEach((v) => f.joinVoices([v]));
    const start = Math.max(...staves.map((s) => s.getNoteStartX())); staves.forEach((s) => s.setNoteStartX(start));
    f.format(voices, x + w - start - 16);
    voices.forEach((v, i) => v.draw(ctx, staves[i])); beams.forEach((z) => z.setContext(ctx).draw()); ties.forEach((z) => z.setContext(ctx).draw());
    if (hands.length > 1 && !b) new V.StaveConnector(staves[0], staves[1]).setType('brace').setContext(ctx).draw();
  }
  el.replaceChildren(...holder.childNodes);
  el.querySelector('svg')?.setAttribute('aria-hidden', 'true');
  return (t, on = true) => { for (const hand of hands) for (const n of marks.get(`${t}/${hand}`) || []) n.getSVGElement()?.classList.toggle('now', on); };
}
