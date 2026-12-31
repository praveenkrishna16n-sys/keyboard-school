// Pictures made from the app's own tunes, and the bending edge of the glass menu.
import { SONGS, buildSong } from './content/songs.js';
import { h } from './views.js';

/** How many staff steps a key is above E4, the bottom line of the treble staff. */
const step = (m) => Math.floor(m / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12] - 37;
const opening = (notes, count) => [...notes].filter((n) => n.h !== 'L').sort((a, b) => a.t - b.t || b.m - a.m).filter((n, i, a) => !i || n.t > a[i - 1].t).slice(0, count);

/** A small cover for a song: its own opening notes on a staff. */
export function cover(song, cls = '') {
  const notes = opening(song.notes || buildSong(song).notes, 8), mid = Math.round(notes.reduce((a, n) => a + step(n.m), 0) / notes.length) - 4; // moved to the middle of the staff, whatever its range
  const lines = [20, 26, 32, 38, 44].map((y) => `<path d="M0 ${y}H64"/>`).join('');
  const dots = notes.map((n, i) => { const x = 8 + i * 7, y = Math.max(8, Math.min(56, 44 - (step(n.m) - mid) * 3)); return `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.6" transform="rotate(-20 ${x} ${y})"/>`; }).join('');
  return h('span', { class: `cover c${(song.level || 0) % 4} ${cls}`, 'aria-hidden': 'true', html: `<svg viewBox="0 0 64 64"><g class="lines">${lines}</g>${dots}</svg>` });
}

/** The staff that flows behind every page, carrying the opening of "Ode to Joy". */
function ribbon() {
  const W = 1600, at = (x) => 400 + 96 * Math.sin(x / 250) + 40 * Math.sin(x / 130), gap = 24;
  const lines = [0, 1, 2, 3, 4].map((k) => { let d = ''; for (let x = -20; x <= W + 20; x += 20) d += `${d ? 'L' : 'M'}${x} ${(at(x) - k * gap).toFixed(1)}`; return `<path d="${d}"/>`; }).join('');
  const notes = opening(buildSong(SONGS.find((s) => s.id === 'ode')).notes, 15).map((n, i) => {
    const x = 70 + i * 104, y = at(x) - step(n.m) * gap / 2, tilt = Math.atan((at(x + 5) - at(x - 5)) / 10) * 57.3;
    return `<g transform="translate(${x} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})"><ellipse rx="15" ry="11" transform="rotate(-20)"/><path d="M13 -4V-78"/></g>`;
  }).join('');
  return `<svg class="ribbon" viewBox="0 0 ${W} 900" preserveAspectRatio="xMidYMid slice"><g class="lines">${lines}</g><g class="notes">${notes}</g></svg>`;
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
export function dress() { document.querySelector('.ambient').insertAdjacentHTML('beforeend', ribbon()); lens(document.querySelector('.top')); }
