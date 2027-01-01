// The composing desk: chords per bar, a melody grid, recording, playback and MIDI export.
import { PATTERNS, checkBrief, chord, isBlack, noteName, pieceNotes, pc, writeMidi } from './theory.js';
import { h, keyboard } from './views.js';
import { button, select, segmented } from './runner.js';
import * as audio from './audio.js';
import * as input from './input.js';
import { data, save } from './store.js';

const LO = 55, HI = 84, ROW = 16, CELL = 24, STEP = 0.5; // G3 to C6; one cell is half a beat
const COMMON = ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim', 'G7', 'Cmaj7', 'Dm7', 'Am7'];
const ALL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap((r) => ['', 'm', '7', 'maj7', 'm7', 'sus4', 'dim'].map((q) => r + q)).filter((c) => !COMMON.includes(c));

export function newPiece(start = {}) {
  const bars = start.bars || 8;
  return { id: `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, title: 'Untitled', bpm: start.bpm || 84, bar: 4, bars, chords: Array.from({ length: bars }, (_, i) => start.chords?.[i] || ''), pattern: 'block', melody: [], updated: Date.now() };
}
const saveFile = (name, bytes, type) => { const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
export { saveFile };

export function composer(piece, { ex, onResult = () => {}, next, nextLabel, onDelete, onFirstSave } = {}) {
  let session = null, rec = null, raf = 0, len = 1, cur = { row: HI - 72, col: 0 }, undo = [], playCol = -1, dead = false, told = ex && data.best[ex.id] === 1;
  const cv = h('canvas', { class: 'roll', tabIndex: 0, role: 'application', 'aria-label': 'Melody grid. Arrow keys move, Enter adds or removes a note.' }), c = cv.getContext('2d');
  const live = h('p', { class: 'status', role: 'status' }), checks = h('ul', { class: 'checks' }), after = h('div');
  const kb = keyboard({ lo: 48, hi: 83 });
  const cols = () => piece.bars * piece.bar / STEP;
  const snap = () => { undo.push(JSON.stringify([piece.melody, piece.chords])); if (undo.length > 50) undo.shift(); undoBtn.disabled = false; };
  const changed = () => { piece.updated = Date.now(); const i = data.pieces.findIndex((p) => p.id === piece.id); if (i < 0) { data.pieces.unshift(piece); onFirstSave?.(); } else data.pieces[i] = piece; save(); draw(); check(); };

  function check() {
    if (!ex) return;
    const list = checkBrief(piece, ex.brief);
    checks.replaceChildren(...list.map((x) => h('li', { class: x.ok ? 'ok' : '' }, x.text)));
    const done = list.every((x) => x.ok);
    if (done && !after.childNodes.length) { const line = !told && onResult(1); told = true; after.replaceChildren(h('section', { class: 'result g2' }, h('div', {}, h('h2', {}, 'Brief met'), h('p', {}, 'Every point is covered. Keep shaping it until you like it: that part is yours to judge.'), line && h('p', { class: 'state done' }, `✓ ${line}`)), next && button(nextLabel || 'Next', next, 'primary'))); }
    if (!done) { told = false; after.replaceChildren(); }
  }
  function draw() {
    const W = cols() * CELL, H = (HI - LO + 1) * ROW, d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== W * d) { cv.width = W * d; cv.height = H * d; cv.style.width = `${W}px`; cv.style.height = `${H}px`; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    const S = getComputedStyle(document.documentElement), v = (n) => S.getPropertyValue(n).trim();
    for (let r = 0; r <= HI - LO; r++) { if (isBlack(HI - r)) { c.fillStyle = v('--row-dark'); c.fillRect(0, r * ROW, W, ROW); } }
    const bw = piece.bar / STEP * CELL;
    piece.chords.forEach((name, b) => { if (!name) return; const pcs = chord(name).pcs; c.fillStyle = v('--row-chord'); for (let r = 0; r <= HI - LO; r++) if (pcs.includes(pc(HI - r))) c.fillRect(b * bw, r * ROW, bw, ROW); });
    for (let x = 0; x <= cols(); x++) { c.fillStyle = v(x % (piece.bar / STEP) === 0 ? '--line-strong' : x % 2 === 0 ? '--hairline' : '--line-faint'); c.fillRect(x * CELL, 0, 1, H); }
    c.font = '500 12px system-ui'; c.textBaseline = 'middle';
    for (const n of piece.melody) { const y = (HI - n.m) * ROW; c.fillStyle = v('--right'); c.beginPath(); c.roundRect(n.t / STEP * CELL + 1, y + 1, n.d / STEP * CELL - 2, ROW - 2, 4); c.fill(); if (n.d >= 1) { c.fillStyle = v('--ink'); c.fillText(noteName(n.m).slice(0, -1), n.t / STEP * CELL + 6, y + ROW / 2 + 1); } }
    if (document.activeElement === cv) { c.strokeStyle = v('--text'); c.lineWidth = 2; c.strokeRect(cur.col * CELL + 1, cur.row * ROW + 1, CELL - 2, ROW - 2); }
    if (playCol >= 0) { c.fillStyle = v('--text'); c.fillRect(playCol * CELL, 0, 2, H); }
  }
  const total = () => piece.bars * piece.bar;
  function toggle(row, col) {
    const m = HI - row, t = col * STEP, hit = piece.melody.findIndex((n) => n.m === m && t >= n.t - 0.01 && t < n.t + n.d - 0.01);
    snap();
    if (hit >= 0) { piece.melody.splice(hit, 1); live.textContent = `${noteName(m)} removed`; }
    else { const next = Math.min(total(), ...piece.melody.filter((n) => n.m === m && n.t > t).map((n) => n.t)); piece.melody.push({ t, d: Math.min(len, next - t), m }); audio.playNotes([{ t: 0, d: 0.6, m }], 80).ready.catch(() => {}); live.textContent = `${noteName(m)} added in bar ${Math.floor(t / piece.bar) + 1}, beat ${(t % piece.bar) + 1}`; }
    changed();
  }
  cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(), col = Math.floor((e.clientX - r.left) / CELL), row = Math.floor((e.clientY - r.top) / ROW); if (col >= 0 && col < cols() && row >= 0 && row <= HI - LO) { cur = { row, col }; toggle(row, col); } });
  cv.addEventListener('keydown', (e) => {
    const mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (mv) { e.preventDefault(); cur = { row: Math.max(0, Math.min(HI - LO, cur.row + mv[0])), col: Math.max(0, Math.min(cols() - 1, cur.col + mv[1])) }; live.textContent = `${noteName(HI - cur.row)}, bar ${Math.floor(cur.col * STEP / piece.bar) + 1}, beat ${(cur.col * STEP % piece.bar) + 1}`; wrap.scrollTo({ left: cur.col * CELL - wrap.clientWidth / 2, top: cur.row * ROW - wrap.clientHeight / 2 }); draw(); }
    if (e.key === 'Enter') { e.preventDefault(); toggle(cur.row, cur.col); }
  });
  cv.addEventListener('focus', draw); cv.addEventListener('blur', draw);

  function stop() {
    session?.stop(); session = null; cancelAnimationFrame(raf); playCol = -1; playBtn.textContent = 'Play'; recBtn.textContent = 'Record';
    if (rec) { const r = rec; rec = null; for (const m of [...r.open.keys()]) r.close(m, audio.heard()); if (r.got.length) { snap(); piece.melody = piece.melody.filter((n) => !r.got.some((g) => g.m === n.m && g.t < n.t + n.d && n.t < g.t + g.d)).concat(r.got); changed(); }
      live.textContent = (r.got.length ? `${r.got.length} notes recorded.` : 'Nothing was recorded.') + (r.outside ? ` ${r.outside} left out: the melody grid runs from ${noteName(LO)} to ${noteName(HI)}.` : ''); }
    if (!dead) draw();
  }
  async function go(recording) {
    if (session) return stop();
    const lead = recording ? piece.bar : 0, spb = 60 / piece.bpm;
    const all = pieceNotes(piece).filter((n) => n.t < total()).map((n) => ({ ...n, t: n.t + lead, v: n.h === 'L' ? 0.45 : 0.7 }));
    if (!all.length && !recording) { live.textContent = 'Add a few notes or chords first.'; return; }
    const clicks = recording ? Array.from({ length: lead + total() }, (_, i) => ({ t: i, strong: i % piece.bar === 0 })) : [];
    (recording ? recBtn : playBtn).textContent = 'Stop'; live.textContent = recording ? 'Four clicks, then play.' : 'Playing.';
    const mine = session = audio.playNotes(all, piece.bpm, { clicks, delay: 0.25, onNote: (n, on) => kb.play(n.m, on, n.h), onEnd: () => { if (session === mine) stop(); } });
    try { await mine.ready; } catch (e) { stop(); live.textContent = e.message; return; }
    if (session !== mine) return;
    const zero = mine.at + lead * spb;
    if (recording) {
      const q = (x) => Math.round(x * 4) / 4;
      rec = { got: [], outside: 0, open: new Map(), close(m, time) { const at = this.open.get(m); this.open.delete(m); if (at === undefined) return; if (m < LO || m > HI) { this.outside++; return; } const t = Math.max(0, q((at - zero) / spb)), d = Math.max(0.25, q((time - at) / spb)); if (t < total() && !this.got.some((g) => g.m === m && g.t === t)) this.got.push({ t, d: Math.min(d, total() - t), m }); } };
    }
    const tick = () => { const b = (audio.heard() - zero) / spb; playCol = Math.max(-1, b / STEP); if (b > 0) { const x = playCol * CELL; if (x > wrap.scrollLeft + wrap.clientWidth - 48 || x < wrap.scrollLeft) wrap.scrollLeft = x - 48; } draw(); if (session === mine) raf = requestAnimationFrame(tick); };
    tick();
    rec && (rec.zero = zero - 0.3 * spb);
  }
  const off = input.listen((e) => { if (!rec) return; if (e.down && e.time >= rec.zero) rec.open.set(e.m, e.time); else if (!e.down) rec.close(e.m, e.time); });

  const playBtn = button('Play', () => go(false), 'primary'), recBtn = button('Record', () => go(true));
  const undoBtn = button('Undo', () => { const s = undo.pop(); if (s) { [piece.melody, piece.chords] = JSON.parse(s); piece.bars = piece.chords.length; bars.lastChild.value = piece.bars; chordRow(); changed(); } undoBtn.disabled = !undo.length; }, 'secondary', { disabled: true });
  const title = h('input', { class: 'glass-input title', value: piece.title, maxLength: 80, 'aria-label': 'Title', onchange: () => { piece.title = title.value.trim() || 'Untitled'; title.value = piece.title; changed(); } });
  const bpm = h('input', { type: 'number', class: 'glass-input', min: '40', max: '200', value: String(piece.bpm), 'aria-label': 'Beats per minute', onchange: () => { piece.bpm = Math.max(40, Math.min(200, Number(bpm.value) || 84)); bpm.value = piece.bpm; if (session) stop(); changed(); } });
  const bars = select('Bars', [4, 8, 12, 16, 24, 32].map((n) => [String(n), String(n)]), String(piece.bars), (v) => {
    const n = Number(v), lost = piece.melody.filter((x) => x.t >= n * piece.bar).length + piece.chords.slice(n).filter(Boolean).length;
    if (lost && !confirm(`This removes ${lost} notes and chords after bar ${n}. Undo can bring them back.`)) { bars.lastChild.value = piece.bars; return; }
    if (session) stop(); snap(); piece.bars = n; piece.chords = Array.from({ length: n }, (_, i) => piece.chords[i] || ''); piece.melody = piece.melody.filter((x) => x.t < n * piece.bar).map((x) => ({ ...x, d: Math.min(x.d, n * piece.bar - x.t) })); chordRow(); changed();
  });
  const chordsEl = h('div', { class: 'chords' });
  function chordRow() {
    chordsEl.style.width = `${cols() * CELL}px`;
    chordsEl.replaceChildren(...piece.chords.map((name, b) => { const s = h('select', { class: 'glass-select', 'aria-label': `Chord in bar ${b + 1}`, onchange: () => { snap(); piece.chords[b] = s.value; if (s.value) audio.playNotes(pieceNotes({ melody: [], chords: [s.value], pattern: 'block' }), 90).ready.catch(() => {}); changed(); } }, h('option', { value: '' }, `${b + 1}: –`), h('optgroup', { label: 'In C major and A minor' }, COMMON.map((x) => h('option', { value: x }, x))), h('optgroup', { label: 'All chords' }, ALL.map((x) => h('option', { value: x }, x)))); s.value = name; return s; }));
  }
  chordRow();
  const wrap = h('div', { class: 'roll-wrap', tabIndex: -1 }, chordsEl, cv);
  const file = () => piece.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'piece';
  const root = h('div', { class: 'runner composer' },
    ex && h('section', { class: 'brief g2' }, h('h2', {}, 'The brief'), checks),
    h('div', { class: 'controls g3' }, h('div', { class: 'row main' }, playBtn, recBtn, undoBtn, title), h('div', { class: 'row fields' }, h('label', { class: 'field' }, h('span', {}, 'BPM'), bpm), bars, select('Left hand', Object.entries(PATTERNS), piece.pattern, (v) => { piece.pattern = v; if (session) stop(); changed(); }), h('div', { class: 'field' }, h('span', {}, 'New note length'), segmented('New note length', [['0.5', '½'], ['1', '1'], ['2', '2'], ['4', '4']], '1', (v) => { len = Number(v); })))),
    live, wrap, h('p', { class: 'muted' }, 'Tinted rows are notes of that bar\'s chord. They always sound settled on beat 1.'), h('div', { class: 'stage' }, kb.el),
    h('div', { class: 'row' }, button('Export MIDI file', () => { const notes = pieceNotes(piece); if (!notes.length) { live.textContent = 'There is nothing to export yet.'; return; } saveFile(`${file()}.mid`, writeMidi(notes, { bpm: piece.bpm, bar: piece.bar, title: piece.title }), 'audio/midi'); live.textContent = 'MIDI file saved to your downloads.'; }), onDelete && button('Delete piece', () => { if (confirm(`Delete "${piece.title}"? This cannot be undone.`)) { if (session) stop(); onDelete(); } })), after);
  requestAnimationFrame(() => { draw(); wrap.scrollTop = (HI - 79) * ROW; });
  check();
  addEventListener('ks-look', draw);
  return { el: root, destroy() { removeEventListener('ks-look', draw); dead = true; stop(); off(); kb.destroy(); } };
}
