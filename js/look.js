// Pictures made from the app's own tunes, the day and evening looks, and the bending edge of the glass menu.
import { SONGS, buildSong } from './content/songs.js';
import { LEVELS } from './content/levels.js';
import { h } from './views.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How many staff steps a key is above E4, the bottom line of the treble staff. */
const step = (m) => Math.floor(m / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12] - 37;
const opening = (notes, count) => [...notes].filter((n) => n.h !== 'L').sort((a, b) => a.t - b.t || b.m - a.m).filter((n, i, a) => !i || n.t > a[i - 1].t).slice(0, count);
/** Staff steps moved to the middle of the staff, whatever the tune's range. */
const centred = (notes) => { const s = notes.map((n) => step(n.m)), mid = Math.round(s.reduce((a, x) => a + x, 0) / s.length) - 4; return s.map((x) => Math.max(-3, Math.min(11, x - mid))); };

/** A small cover for a song: its own opening notes on a staff. */
export function cover(song, cls = '') {
  const lines = [20, 26, 32, 38, 44].map((y) => `<path d="M0 ${y}H64"/>`).join('');
  const dots = centred(opening(song.notes || buildSong(song).notes, 8)).map((s, i) => { const x = 8 + i * 7, y = 44 - s * 3; return `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.6" transform="rotate(-20 ${x} ${y})"/>`; }).join('');
  return h('span', { class: `cover c${(song.level || 0) % 4} ${cls}`, 'aria-hidden': 'true', html: `<svg viewBox="0 0 64 64"><g class="lines">${lines}</g>${dots}</svg>` });
}

/** Sky top, sky bottom, then hills from far to near. One set for each level. The evening look darkens the same colours in CSS. */
const COLOURS = ['#dff0ec #fdf1dc #b9dfd2 #8cc9b8 #f7c9a8', '#fde3d3 #fdf3e0 #f6c3a6 #ec9f86 #c97f7a', '#d9ebf7 #f3f3ea #b3d3ea #86b5d8 #5f94bd', '#e6e0f6 #fbefef #cfc3ec #ab9bd9 #8577bd', '#e2f0d9 #fbf6dd #c3dfae #9cc787 #74a76a', '#f9dfe6 #fdf2e6 #f2bccb #dd93aa #b56f8e', '#fdeec6 #fdf6e6 #f5d68a #e6b65c #c48f46', '#d3eeee #f0f6ea #a2d9d6 #6fbdbd #45979c', '#fde0bf #fbeee0 #f7bd83 #e39455 #b56a45', '#dfe0f7 #f7eaf3 #b9bdea #9094d3 #6b6eb0', '#d8f2e3 #f9f7e2 #aee0c4 #7fc6a2 #57a184', '#fbd9cf #fdf0d5 #f3a99a #d97f86 #8f5f8c'].map((x) => x.split(' '));
/** A landscape with a tune in its sky. `k` picks the colours and the kind of land; the notes are the opening of that level's song. */
export function scene(k, { W = 400, H = 160, cls = '' } = {}) {
  k = ((k % 12) + 12) % 12;
  const u = H / 160, q = Math.min(u, 1.7) /* big pictures keep small things small */, kind = k % 4, f = (x) => x.toFixed(1), end = `V${H}H0Z`;
  const wave = (y, a, len, p) => { let d = ''; for (let x = 0; x <= W; x += W / 40) d += `${x ? 'L' : 'M'}${f(x)} ${f(y * u + a * u * Math.sin(x / u / len + p + k))}`; return d + end; };
  const peaks = (y, a, n, p) => { let d = `M0 ${f(y * u)}`, snow = ''; for (let i = 0; i < n; i++) { const w = W / n, x = (i + 0.5) * w, top = (y - a * (0.7 + 0.3 * Math.sin(i * 2.4 + p))) * u, t = 0.24; d += `L${f(x)} ${f(top)}L${f((i + 1) * w)} ${f(y * u)}`; const dy = (y * u - top) * t, dx = w / 2 * t; snow += `<path class="snow" d="M${f(x - dx)} ${f(top + dy)}L${f(x)} ${f(top)}L${f(x + dx)} ${f(top + dy)}L${f(x + dx * 0.3)} ${f(top + dy * 0.7)}L${f(x - dx * 0.3)} ${f(top + dy * 1.1)}Z"/>`; } return `<path class="l1" d="${d}${end}"/>${snow}`; };
  const far = kind === 1 ? peaks(118, 58, Math.max(3, Math.round(W / u / 110)), k) : `<path class="l1" d="${kind === 2 ? wave(112, 3, 40, 0) : wave(104, 14, 70, 0)}"/>`;
  const trees = kind === 0 ? (H > 300 ? [0.52, 0.57, 0.66, 0.96] : [0.12, 0.17, 0.62, 0.9]).map((x, i) => { const cx = x * W, cy = (118 + 12 * Math.sin(cx / u / 52 + 2 + k)) * u, s = q * (1 + (i % 2) * 0.4); return `<path class="trunk" stroke-width="${f(2 * q)}" d="M${f(cx)} ${f(cy + 4 * q)}V${f(cy - 14 * s)}"/><ellipse class="l3" cx="${f(cx)}" cy="${f(cy - 20 * s)}" rx="${f(8 * s)}" ry="${f(12 * s)}"/>`; }).join('') : '';
  const boat = kind === 2 ? `<g class="bob" transform="translate(${f(W * 0.68)} ${f(116 * u)}) scale(${f(q)})"><path class="snow" d="M0 -4V-34L20 -4Z"/><path class="l5" d="M-3 -4V-26L-15 -4Z"/><path class="l3" d="M-20 0H26L18 10H-12Z"/></g>` : '';
  const at = (x) => (62 + 12 * Math.sin(x / u / 60 + k)) * u, gap = 7 * q, x0 = W * 0.36, notes = centred(opening(buildSong(SONGS.find((s) => s.id === LEVELS[k].song)).notes, Math.max(6, Math.round((W - x0) / q / 34))));
  const staff = [0, 1, 2, 3, 4].map((n) => { let d = ''; for (let x = x0; x <= W + 1; x += W / 60) d += `${d ? 'L' : 'M'}${f(x)} ${f(at(x) - n * gap)}`; return `<path d="${d}"/>`; }).join('');
  const heads = notes.map((s, i) => { const x = x0 + 18 * q + i * 34 * q; return x > W - 8 * q ? '' : `<g transform="translate(${f(x)} ${f(at(x) - s * gap / 2)}) scale(${f(q)})"><ellipse rx="5" ry="3.8" transform="rotate(-20)"/><path d="M4.4 -1V-23"/></g>`; }).join('');
  const el = h('div', { class: `scene ${cls}`, 'aria-hidden': 'true', html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><circle class="sun" cx="${f(W * (H > 300 ? 0.62 : 0.16 + (k % 5) * 0.03))}" cy="${f(44 * u)}" r="${f(17 * Math.min(u, 2.4))}"/><g class="lines">${staff}</g><g class="heads">${heads}</g>${far}${boat}<path class="l2" d="${kind === 2 ? wave(126, 4, 26, 1) : wave(122, 12, 52, 2)}"/>${trees}<path class="l3" d="${kind === 2 ? wave(142, 4, 22, 3) : wave(143, 8, 80, 4)}"/></svg>` });
  COLOURS[k].forEach((c, i) => el.style.setProperty(`--p${i}`, c));
  return el;
}
/** The land behind every page. */
export function backdrop(k) { const box = document.querySelector('.ambient'); if (box.dataset.k === String(k)) return; box.dataset.k = k; box.querySelector('.scene')?.remove(); box.prepend(scene(k, { W: 1600, H: 900 })); }

/** A short burst of notes. */
export function celebrate(big) {
  if (still()) return;
  const box = h('div', { class: 'party', 'aria-hidden': 'true' });
  for (let i = 0; i < (big ? 44 : 16); i++) { const n = h('i', { class: `n${i % 4}` }, '♪♫♩♬'[i % 4]); n.style.left = `${big ? Math.random() * 100 : 30 + Math.random() * 40}%`; n.style.animationDelay = `${Math.random() * (big ? 0.9 : 0.3)}s`; n.style.setProperty('--x', `${Math.round(Math.random() * 160 - 80)}px`); n.style.setProperty('--r', `${Math.round(Math.random() * 80 - 40)}deg`); box.append(n); }
  document.body.append(box); setTimeout(() => box.remove(), 3600);
}

/** Bends what passes under the edge of `el`, as thick glass does. Only Chrome and Edge can do this; elsewhere the glass is plain blur. */
function lens(el) {
  if (!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium')) return;
  const box = h('div', { 'aria-hidden': 'true', class: 'lens' }); document.body.append(box);
  new ResizeObserver(() => {
    const { width, height } = el.getBoundingClientRect(), W = Math.round(width), H = Math.round(height); if (!W || !H) return;
    const cv = h('canvas', { width: W, height: H }), c = cv.getContext('2d'), img = c.createImageData(W, H), r = Math.min(32, H / 2), band = 18;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = Math.max(r - x, x - (W - 1 - r), 0) * (x < r ? -1 : 1), dy = Math.max(r - y, y - (H - 1 - r), 0) * (y < r ? -1 : 1);
      const far = Math.hypot(dx, dy), pull = Math.min(1, Math.max(0, 1 - (r - far) / band)) ** 2, i = (y * W + x) * 4;
      img.data.set([128 - (far ? dx / far : 0) * pull * 127, 128 - (far ? dy / far : 0) * pull * 127, 128, 255], i);
    }
    c.putImageData(img, 0, 0);
    box.innerHTML = `<svg width="0" height="0"><filter id="lens" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${cv.toDataURL()}" x="0" y="0" width="${W}" height="${H}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="56" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
    el.style.setProperty('--lens', 'url(#lens)');
  }).observe(el);
}
export function dress() { lens(document.querySelector('.top')); }
