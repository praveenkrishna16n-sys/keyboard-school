import { LEVELS, EXERCISES } from './content/levels.js';
import { SONGS, buildSong } from './content/songs.js';
import { ABOUT, ROOM_WHY, SONG_WHY } from './content/notes.js';
import { ROOMS, makeDrill, dailyMix } from './content/drills.js';
import { PSR, FUNCTIONS } from './content/keyboards.js';
import { PICKS } from './content/videos.js';
import { VIDEO_INFO } from './content/video-info.js';
import { h, keyboard, staff } from './views.js';
import { run, button, select, micButton, PASS } from './runner.js';
import { demoNotes } from './fingers.js';
import { composer, newPiece, saveFile } from './compose.js';
import { parseTune, readMidi, songFromParts, noteName, sargam, toSteps, usesFlats, beats } from './theory.js';
import { cover, scene, backdrop, celebrate, dress } from './look.js';
import { SESSIONS, GOALS, kindOf, clock, milestones } from './today.js';
import * as store from './store.js';
import * as audio from './audio.js';
import * as input from './input.js';

const $ = (s) => document.querySelector(s), main = $('#main');
const pct = (x) => `${Math.round(x * 100)}%`;
const best = (id) => store.data.best[id];
const passed = (id) => (best(id) ?? 0) >= PASS;
const link = (href, text, cls = '', props = {}) => h('a', { href, class: cls, ...props }, text);
const cta = (href, text, kind = 'primary') => link(href, text, `glass-btn glass-btn--auto glass-btn--${kind}`);
const songKey = (id, part) => `S.${id}.${part}`;
const songNeed = (s) => (s.goal ? 0.9 : PASS);
const songSteps = (s) => (s.hands === 2 ? ['R', 'L', 'B', 'F'] : ['B', 'F']);
const levelDone = (l) => l.exercises.filter((e) => passed(e.id)).length;
const levelPassed = (l) => levelDone(l) === l.exercises.length;
/** Finished at least once, passed or not. */
const did = (id) => best(id) !== undefined || !!store.data.played[id];
const levelDid = (l) => l.lessons.filter((x) => store.data.lessons[x.id]).length + l.exercises.filter((x) => did(x.id)).length + did(songKey(l.song, 'F'));
const levelAll = (l) => l.lessons.length + l.exercises.length + 1;
const levelLine = (l) => (levelPassed(l) ? `Level ${l.n} passed` : `Level ${l.n}: ${levelDid(l)} of ${levelAll(l)} done`);
/** Passed, or played where the app could not hear it: either way, time for the next thing. */
const past = (id, need = PASS) => (best(id) ?? 0) >= need || !!store.data.played[id];
const levelNext = (l) => l.exercises.find((x) => !past(x.id)) || l.exercises.find((x) => !passed(x.id));
const songDid = (id) => ['R', 'L', 'B', 'F'].filter((k) => did(songKey(id, k))).length;
/** Saves one finished run. No score means it was played, but not heard or not in the way that counts. */
const finished = (id, score, need = PASS) => {
  const before = LEVELS.filter(levelPassed).length;
  score === null ? store.played(id) : store.record(id, score);
  if (LEVELS.filter(levelPassed).length > before) celebrate(true); else if (score >= need && score !== null) celebrate();
  reached();
};
const fullSongs = () => SONGS.filter((s) => (best(songKey(s.id, 'F')) ?? 0) >= songNeed(s)).length;
const milestoneList = () => milestones({ passed: EXERCISES.filter((e) => passed(e.id)).length, songs: fullSongs(), levels: LEVELS.filter(levelPassed).length, pieces: store.data.pieces.filter((p) => p.melody.length > 7).length, days: new Set([...Object.keys(store.data.days), ...Object.keys(store.data.time).filter((d) => store.minutes(d) >= 1)]).size, hours: Object.keys(store.data.time).reduce((a, d) => a + store.minutes(d), 0) / 60 });
/** Says so once, when a milestone is reached. */
function reached() {
  const now = milestoneList().filter((x) => x[1]).map((x) => x[0]), fresh = reached.seen && now.filter((x) => !reached.seen.includes(x)); reached.seen = now;
  if (fresh?.length) { celebrate(true); toast(`Milestone: ${fresh.join(', ')}.`); }
}
/** What to show beside anything that can be finished. */
const mark = (id, fresh = 'New', need = PASS) => { const b = best(id), ok = b >= need; return h('span', { class: `state ${ok ? 'done' : did(id) ? 'tried' : ''}` }, ok ? `✓ Passed ${pct(b)}` : b !== undefined ? `Played ${pct(b)}` : did(id) ? 'Played' : fresh); };
const dailyNow = () => (store.data.daily?.day === store.today() ? store.data.daily : { at: 0, done: 0 });
const dailyText = (text) => { const m = dailyNow(); return m.at ? `${m.done >= 6 ? '✓ ' : ''}${m.done || 0} of 6 played today.` : text; };
const page = (title, lead, ...kids) => h('div', { class: 'page' }, h('header', { class: 'head' }, h('h1', {}, title), lead && h('p', { class: 'lead' }, lead)), ...kids);
const crumb = (...parts) => h('nav', { class: 'crumb', 'aria-label': 'Where you are' }, parts.map(([href, t], i) => [i > 0 && ' / ', link(href, t)]));
const meter = (v, label) => h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(Math.round(v * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': label }, (() => { const i = h('i'); i.style.width = pct(v); return i; })());

function toast(text) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 6000); }
addEventListener('ks-toast', (e) => toast(e.detail));

/** The first thing not yet passed or played, in course order. */
function nextUp(songsToo = true) {
  for (const l of LEVELS) {
    const x = l.lessons.find((v) => !store.data.lessons[v.id]); if (x && !levelPassed(l)) return { href: `#/lesson/${x.id}`, text: x.title, level: l };
    const e = l.exercises.find((v) => !past(v.id)); if (e) return { href: `#/exercise/${e.id}`, text: e.title, level: l };
    const s = SONGS.find((v) => v.id === l.song); if (songsToo && !past(songKey(s.id, 'F'), songNeed(s))) return { href: `#/song/${s.id}`, text: s.title, level: l };
  }
  return { href: '#/compose', text: 'Write something new', level: LEVELS[11] };
}

// ---------- today ----------
const goal = () => store.data.settings.goal;
/** Where each session goes: always the next useful thing. */
function sessionNext(kind) {
  if (kind === 'learn') { const n = nextUp(false); return [n.href, n.text]; }
  if (kind === 'song') { const l = nextUp().level.n, s = LEVELS.slice(0, l).map((x) => SONGS.find((v) => v.id === x.song)).reverse().find((v) => !past(songKey(v.id, 'F'), songNeed(v))); return s ? [`#/song/${s.id}`, s.title] : ['#/songs', 'Choose from the song book']; }
  if (kind === 'ear') { for (let d = 0; d < 4; d++) for (const id of ['ear', 'rhythm']) { const x = ROOMS.find((r) => r.id === id); if (x.levels[d] && !past(`D.${id}.${d}`)) return [`#/drill/${id}/${d}`, `${x.title}: ${x.levels[d]}`]; } return ['#/practice', 'Choose a practice room']; }
  const p = [...store.data.pieces].sort((a, b) => b.updated - a.updated)[0]; return p ? [`#/compose/${p.id}`, `Carry on with "${p.title}"`] : ['#/compose/new', 'Start a new piece'];
}
const share = () => goal() / SESSIONS.length;
const sessionDone = (kind) => store.minutes(store.today(), kind) >= share();
const nextSession = () => SESSIONS.find(([k]) => !sessionDone(k)) || SESSIONS[0];
const mins = (x) => `${Math.floor(x)} min`;
function ring() {
  const m = store.minutes(), part = Math.min(1, m / goal()), len = 2 * Math.PI * 52;
  return h('div', { class: 'ring', role: 'img', 'aria-label': `${Math.floor(m)} of ${goal()} minutes played today`, html: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/>${part > 0 ? `<circle class="fill" cx="60" cy="60" r="52" stroke-dasharray="${part * len} ${len}" transform="rotate(-90 60 60)"/>` : ''}</svg><p><b>${Math.floor(m)}</b><span>of ${goal()} min</span></p>` });
}
const ICON = { learn: '<path d="M4 6c3-1.5 6-1.5 8 0 2-1.5 5-1.5 8 0v12c-3-1.5-6-1.5-8 0-2-1.5-5-1.5-8 0zM12 6v12"/>', song: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', ear: '<path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/>', make: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>' };
function plan() {
  return h('ol', { class: 'plan' }, SESSIONS.map(([k, title]) => { const [href, text] = sessionNext(k), m = store.minutes(store.today(), k), ok = sessionDone(k);
    return h('li', {}, link(href, [h('span', { class: 'icon', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${ICON[k]}</svg>` }), h('strong', {}, title), h('span', { class: 'muted' }, text), meter(Math.min(1, m / share()), `${title} today`), h('span', { class: `state ${ok ? 'done' : ''}` }, ok ? `✓ ${mins(m)}` : `${Math.floor(m)} of ${Math.round(share())} min`)], `session ${k}`)); }));
}
function week() {
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d, store.minutes(store.today(d))]; }), top = Math.max(goal(), ...days.map((d) => d[1]));
  return h('ul', { class: 'week' }, days.map(([d, m], i) => { const bar = h('i'); bar.style.height = `${m / top * 100}%`; const name = d.toLocaleDateString('en', { weekday: 'long' }); return h('li', { class: i === 6 ? 'now' : '', title: `${name}: ${Math.floor(m)} minutes` }, h('span', { class: 'n' }, m >= 1 ? String(Math.floor(m)) : ''), h('span', { class: 'col', 'aria-hidden': 'true' }, bar), h('span', {}, i === 6 ? 'Today' : name.slice(0, 3))); }));
}

// ---------- home ----------
function home() {
  const n = nextUp(), begun = Object.keys(store.data.best).length + Object.keys(store.data.played).length + Object.keys(store.data.lessons).length > 0;
  const wide = innerWidth, kb = keyboard(wide > 1100 ? { lo: 48, hi: 95 } : wide > 640 ? { lo: 48, hi: 83 } : { lo: 60, hi: 83 });
  const m = store.minutes(), full = m >= goal(), [kind, title] = nextSession(), [href, text] = sessionNext(kind), hour = new Date().getHours();
  const hello = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}`, all = milestoneList(), got = all.filter((x) => x[1]), ahead = all.filter((x) => !x[1]).slice(0, 5);
  const el = h('div', {},
    h('section', { class: 'hero' }, scene(n.level.n - 1, { W: 1440, H: 560 }),
      h('div', { class: 'hero-copy' }, h('h1', {}, begun ? hello : 'Play a whole song. Then write your own.'),
        h('p', { class: 'lead' }, !begun ? 'Twelve levels from the first key to a finished piece. Connect your keyboard and the app listens to every note.' : full ? 'You reached today\'s goal. Rest your hands, or play something just for fun.' : m >= 1 ? `${mins(m)} played today. Next: ${title.toLowerCase()}.` : 'Ready to play? Start with a warm-up.'),
        h('div', { class: 'row' }, begun ? cta(href, full ? 'Play for fun' : `Start: ${text}`) : cta(n.href, 'Start level 1'), input.midiState.status !== 'on' && cta('#/keyboards/computer', 'Connect a keyboard', 'secondary'))),
      h('aside', { class: 'hero-card g3' }, ring(), h('p', {}, h('strong', {}, `Level ${n.level.n}`), ` ${n.level.title}`), meter(levelDid(n.level) / levelAll(n.level), `Level ${n.level.n} progress`), h('p', { class: 'small' }, `${levelDid(n.level)} of ${levelAll(n.level)} done in this level`)),
      h('div', { class: 'hero-keys' }, kb.el)),
    h('div', { class: 'page' },
      h('section', { class: 'stack' }, h('header', { class: 'head' }, h('h2', { class: 'section-title' }, 'Today\'s plan'), h('p', { class: 'muted' }, `Four short sessions, ${goal()} minutes in all, with a rest between them. Play them in any order. `, link('#/settings', 'Change the goal'))), plan()),
      h('div', { class: 'split' }, h('section', { class: 'g1 pad' }, h('h2', {}, 'Your week'), h('p', { class: 'muted small' }, 'Minutes played each day'), week()),
        h('section', { class: 'g1 pad' }, h('h2', {}, 'Milestones'), h('ul', { class: 'stones' }, got.map(([t]) => h('li', { class: 'got' }, t)), ahead.map(([t]) => h('li', {}, t))))),
      h('section', { class: 'stack' }, h('h2', { class: 'section-title' }, 'The course'), levelList()),
      h('section', { class: 'g1 pad feature' }, h('div', {}, h('h2', {}, 'Own a PSR-I500?'), h('p', {}, 'Every button, socket and setting, and how to connect it to a computer.')), cta('#/keyboards', 'Open the guide', 'secondary'))));
  return { el, destroy: kb.destroy };
}
function levelList() {
  const current = nextUp().level.n;
  return h('ol', { class: 'levels' }, LEVELS.map((l) => {
    const d = levelDid(l), ready = l.n === 1 || levelPassed(LEVELS[l.n - 2]) || d > 0;
    return h('li', {}, link(`#/level/${l.n}`, [scene(l.n - 1), h('span', { class: 'body' }, h('strong', {}, `${l.n}. ${l.title}`), h('span', { class: 'muted' }, l.goal)), meter(d / levelAll(l), `Level ${l.n} progress`), h('span', { class: `state ${levelPassed(l) ? 'done' : d ? 'tried' : ''}` }, levelPassed(l) ? '✓ Passed' : d ? `${d} of ${levelAll(l)} done` : ready ? 'Open' : `After level ${l.n - 1}`)], `level g2 ${l.n === current ? 'current' : ''}`));
  }));
}
const learn = () => ({ el: page('Learn', 'Each level has five short lessons, ten checked exercises and a song. Finish them in order, or open any level you like.', levelList()) });

function level(n) {
  const l = LEVELS[n - 1]; if (!l) return missing();
  const s = SONGS.find((x) => x.id === l.song), before = LEVELS[n - 2];
  const les = l.lessons.find((x) => !store.data.lessons[x.id]), exr = levelNext(l);
  const go = les && !levelPassed(l) ? [`#/lesson/${les.id}`, les.title] : exr && [`#/exercise/${exr.id}`, exr.title];
  const row = (href, title, state, sub) => h('li', {}, link(href, [h('span', { class: 'body' }, h('strong', {}, title), sub && h('span', { class: 'muted' }, sub)), state], 'item'));
  return { el: page(`Level ${n}: ${l.title}`, l.goal, scene(n - 1, { W: 1200, H: 180, cls: 'banner' }),
    before && !levelPassed(before) && !levelDone(l) && h('p', { class: 'note' }, `Level ${n - 1} is not finished yet. You can carry on here anyway.`),
    h('div', { class: 'progress' }, h('p', { class: `state ${levelPassed(l) ? 'done' : ''}` }, `${levelPassed(l) ? '✓ ' : ''}${levelLine(l)}`), meter(levelDid(l) / levelAll(l), `Level ${n} progress`)),
    go && h('div', {}, cta(go[0], `Next: ${go[1]}`)),
    h('div', { class: 'split wide' },
      h('div', { class: 'stack' },
        h('section', { class: 'g1 pad' }, h('h2', {}, 'Lessons'), h('ul', { class: 'list' }, l.lessons.map((x) => row(`#/lesson/${x.id}`, x.title, h('span', { class: `state ${store.data.lessons[x.id] ? 'done' : ''}` }, store.data.lessons[x.id] ? '✓ Read' : 'New'))))),
        h('section', { class: 'g1 pad' }, h('h2', {}, 'Exercises'), h('ul', { class: 'list' }, l.exercises.map((x) => row(`#/exercise/${x.id}`, x.title, mark(x.id), x.tip))))),
      h('div', { class: 'stack' },
        h('section', { class: 'g2 pad' }, h('h2', {}, 'Song for this level'), cover(s, 'large'), h('p', { class: 'big' }, s.title), did(songKey(s.id, 'F')) && mark(songKey(s.id, 'F'), '', songNeed(s)), h('p', { class: 'muted' }, s.by), h('p', {}, s.about), cta(`#/song/${s.id}`, 'Learn this song', go ? 'secondary' : 'primary')),
        videos(n)))) };
}

// ---------- videos: nothing is asked of YouTube until a video is opened ----------
const LANG = { en: 'English', ta: 'Tamil', hi: 'Hindi', mr: 'Marathi' };
function videos(key, title = 'Watch') {
  const box = h('div', { class: 'player' });
  return h('section', { class: 'g1 pad' }, h('h2', {}, title), box, h('ul', { class: 'list' }, PICKS[key].filter(([id]) => VIDEO_INFO[id]).map(([id, lang]) => {
    const v = VIDEO_INFO[id];
    return h('li', { class: 'video' }, h('button', { type: 'button', class: 'item', onclick: () => { box.replaceChildren(h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, title: v.title, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' })); box.scrollIntoView({ block: 'nearest' }); } }, h('span', { class: 'body' }, h('strong', {}, v.title), h('span', { class: 'muted' }, [v.by, LANG[lang]].filter(Boolean).join(' · ')))),
      link(`https://www.youtube.com/watch?v=${id}`, 'YouTube', 'out', { target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open on YouTube: ${v.title}` }));
  })), h('p', { class: 'muted small' }, 'Videos play from YouTube and need the internet.'));
}

// ---------- lesson ----------
function lesson(id) {
  const l = LEVELS.find((x) => x.lessons.some((y) => y.id === id)); if (!l) return missing();
  const k = l.lessons.findIndex((x) => x.id === id), x = l.lessons[k], after = l.lessons[k + 1];
  const href = after ? `#/lesson/${after.id}` : `#/exercise/${l.exercises[0].id}`;
  let kb, session, demo = null;
  if (x.demo) {
    const notes = demoNotes(x), ms = notes.map((n) => n.m), lo = Math.min(48, Math.floor(Math.min(...ms) / 12) * 12);
    kb = keyboard({ lo, hi: 83, labels: x.labels || undefined, flats: usesFlats(x.demo) });
    const names = x.labels === 'sargam' || store.data.settings.labels === 'sargam' ? sargam : (m) => noteName(m, usesFlats(x.demo));
    const rest = () => { session = null; b.textContent = 'Hear and see it'; kb.keys.forEach((e) => e.classList.remove('demo')); kb.all(notes); };
    const even = new Set(notes.map((n) => n.d)).size === 1;
    const order = ['R', 'L'].filter((s) => notes.some((n) => n.h === s)).map((s) => h('p', { class: 'order' }, h('i', { class: s === 'L' ? 'left' : '' }, `${s === 'L' ? 'Left' : 'Right'} hand, key and finger`), toSteps(notes.filter((n) => n.h === s)).map((y) => h('span', {}, y.notes.map((n, i) => [i > 0 && ' + ', names(n.m), h('small', {}, `(${n.f})`)]), !even && h('small', { class: 'long' }, beats(Math.max(...y.notes.map((n) => n.d))))))));
    order.push(even ? h('p', { class: 'muted small' }, `Hold each one for ${beats(notes[0].d)}.`) : h('p', { class: 'muted small' }, 'The finger is in brackets, then how long to hold.'));
    const b = button('Hear and see it', async () => { if (session) { session.stop(); return rest(); } b.textContent = 'Stop'; kb.want(); kb.lift(); const mine = session = audio.playNotes(notes, 84, { onNote: (n, on) => { kb.play(n.m, on, n.h); if (on) kb.hands(notes.filter((y) => y.t === n.t)); }, onEnd: () => { if (session === mine) rest(); } }); mine.ready.catch((e) => { rest(); toast(e.message); }); }, 'secondary');
    rest();
    demo = h('section', { class: 'stack' }, h('div', { class: 'row' }, b, x.drone && h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => audio.drone(e.target.checked) }), 'Drone')), h('div', { class: 'stage' }, kb.el), order);
  }
  const paper = x.staff && h('div', { class: 'paper', role: 'img', 'aria-label': `On the ${x.staff[0]} staff: ${x.staff[1]}` });
  if (paper) requestAnimationFrame(() => { const names = x.staff[1].split(' '); staff(paper, names.map((n, i) => ({ t: i * 4, d: 4, m: parseTune(n).notes[0].m, h: x.staff[0] === 'bass' ? 'L' : 'R' })), { count: names.length, width: Math.min(640, paper.clientWidth) }).catch((e) => { paper.textContent = e.message; }); });
  const el = h('div', { class: 'page narrow' }, crumb([`#/level/${l.n}`, `Level ${l.n}: ${l.title}`]), h('header', { class: 'head' }, h('h1', {}, x.title), h('p', { class: `state ${store.data.lessons[id] ? 'done' : ''}` }, `${store.data.lessons[id] ? '✓ Read' : `Lesson ${k + 1} of ${l.lessons.length}`} · ${levelLine(l)}`)),
    h('div', { class: 'prose' }, x.body.split('|').map((p) => h('p', { html: p }))), paper, demo,
    h('div', { class: 'row end' }, h('a', { href, class: 'glass-btn glass-btn--auto glass-btn--primary', onclick: () => { store.data.lessons[id] = 1; store.save(); } }, after ? `Next: ${after.title}` : 'Start the exercises')));
  return { el, destroy() { session?.stop(); kb?.destroy(); audio.drone(false); } };
}

// ---------- exercise, drill, song ----------
const about = (what, why, tip) => h('div', { class: 'about' }, h('p', {}, h('b', {}, 'What it is '), what), h('p', {}, h('b', {}, 'Why it matters '), why), tip && h('p', { class: 'hint' }, h('b', {}, 'Tip '), tip));
/** An exercise on one screen: the note, the controls and the keys. Anything `below` is extra and needs scrolling. */
const playPage = (top, title, note, r, ...below) => ({ el: h('div', { class: 'page play' }, h('div', { class: 'fit' }, h('header', { class: 'top-line' }, h('h1', {}, title), top), note, r.el), r.below, ...below), destroy: r.destroy });
function exercise(id) {
  const ex = EXERCISES.find((e) => e.id === id); if (!ex) return missing();
  const l = LEVELS[ex.level - 1], nx = l.exercises[l.exercises.indexOf(ex) + 1];
  const opts = { onResult: (s) => { finished(id, s); return levelLine(l); }, next: () => { location.hash = nx ? `#/exercise/${nx.id}` : `#/song/${l.song}`; }, nextLabel: nx ? 'Next exercise' : 'Now the song' };
  const where = crumb([`#/level/${l.n}`, `Level ${l.n}: ${l.title}`]), note = about(...ABOUT[id], ex.tip);
  if (ex.kind === 'compose') {
    let piece = store.data.pieces.find((p) => p.brief === id);
    if (!piece) { piece = newPiece(ex.start); piece.brief = id; piece.title = ex.title === 'Your finished piece' ? 'Untitled' : ex.title; }
    const r = composer(piece, { ex, ...opts });
    return { el: h('div', { class: 'page' }, where, h('header', { class: 'head' }, h('h1', {}, ex.title)), note, r.el), destroy: r.destroy };
  }
  return playPage(where, ex.title, note, run(ex, opts));
}
const roomLine = (x) => `${x.title}: ${x.levels.filter((_, i) => did(`D.${x.id}.${i}`)).length} of ${x.levels.length} done`;
function drill(room, d) {
  const x = ROOMS.find((y) => y.id === room); d = Number(d); if (!x || !x.levels[d]) return missing();
  const ex = makeDrill(room, d, Math.floor(Math.random() * 2 ** 31));
  const again = () => route(true);
  const r = run(ex, { onResult: (s) => { finished(ex.id, s); return roomLine(x); }, next: again, nextLabel: 'New one' });
  return playPage([crumb(['#/practice', 'Practice']), h('div', { class: 'row tabs' }, x.levels.map((t, i) => link(`#/drill/${room}/${i}`, t, `chip ${i === d ? 'on' : ''}`, i === d ? { 'aria-current': 'page' } : {})))], x.title, about(x.text, ROOM_WHY[room], ex.tip !== x.text && ex.tip), r);
}
function practice() {
  return { el: page('Practice', 'Nine rooms, open at any time. Each drill is newly made, so you cannot learn it by heart.',
    h('section', { class: 'g2 pad feature' }, h('div', {}, h('h2', {}, 'Daily 15 minutes'), h('p', {}, dailyText('Your weakest exercises first, then something new, then a few drills.'))), cta('#/daily', dailyNow().at >= 6 ? 'Open' : dailyNow().at ? 'Continue' : 'Start')),
    h('ul', { class: 'rooms' }, ROOMS.map((x, i) => h('li', { class: 'g2 room' }, scene(i + 1), h('h2', {}, x.title), h('p', { class: 'muted' }, x.text), x.levels.some((_, i) => did(`D.${x.id}.${i}`)) && h('p', { class: 'state' }, roomLine(x).slice(x.title.length + 2)), h('div', { class: 'chips' }, x.levels.map((t, i) => link(`#/drill/${x.id}/${i}`, [t, did(`D.${x.id}.${i}`) && mark(`D.${x.id}.${i}`)], 'chip'))))))) };
}
function daily() {
  const day = Number(store.today().replaceAll('-', '')), key = store.today();
  if (store.data.daily?.day !== key) { store.data.daily = { day: key, picks: dailyMix(store.data.best, EXERCISES, day, store.data.played), at: 0 }; store.save(); }
  const m = store.data.daily, at = m.at, id = m.picks[at];
  if (!id) return { el: page('Done for today', `${m.done || 0} of 6 played. Come back tomorrow, or keep going in any room.`, h('div', { class: 'row' }, cta('#/practice', 'Open practice'), cta('#/songs', 'Play a song', 'secondary'))) };
  const ex = id.startsWith('D.') ? makeDrill(...id.split('.').slice(1).map((v, i) => (i ? Number(v) : v)), day + at) : EXERCISES.find((e) => e.id === id);
  if (!ex) { m.at++; store.save(); return daily(); }
  const next = () => { store.data.daily.at = at + 1; store.save(); route(true); };
  // Counted as soon as it is finished, so leaving the page does not lose it.
  const onResult = (s) => { const m = store.data.daily; if (m.at === at) { m.at = at + 1; m.done = (m.done || 0) + 1; } finished(id, s); return `Today's mix: ${m.done} of 6 played`; };
  const top = [crumb(['#/', 'Home']), h('p', { class: 'muted small' }, `Today's mix, ${at + 1} of 6`), button('Skip this one', next, 'tertiary')], note = id.startsWith('D.') ? about(ROOMS.find((x) => x.id === id.split('.')[1]).text, ROOM_WHY[id.split('.')[1]], ex.tip) : about(...ABOUT[id], ex.tip);
  return playPage(top, ex.title, note, run(ex, { onResult, next, nextLabel: at === 5 ? 'Finish' : 'Next' }));
}

function songs() {
  const card = (s, href, sub, last) => h('li', {}, link(href, [cover(s), h('span', { class: 'body' }, h('strong', {}, s.title), h('span', { class: 'muted' }, sub)), did(songKey(s.id, 'F')) ? mark(songKey(s.id, 'F'), '', songNeed(s)) : songDid(s.id) ? h('span', { class: 'state tried' }, `${songDid(s.id)} ${songDid(s.id) === 1 ? 'step' : 'steps'} done`) : h('span', { class: 'state' }, last)], 'item'));
  const own = store.data.songs;
  const file = h('input', { type: 'file', accept: '.mid,.midi,audio/midi', hidden: true, onchange: () => { if (file.files[0]) importMidi(file.files[0]); file.value = ''; } });
  return { el: page('Songs', 'Learn each one the same way: listen, one hand, the other hand, both slowly, then full speed.',
    h('section', { class: 'g2 pad feature' }, h('div', {}, h('h2', {}, 'Bring your own song'), h('p', {}, 'Open a MIDI file of a film song or any favourite, and it becomes a practice song. Quick or crowded files can be hard to play.')), button('Open a MIDI file', () => file.click(), 'primary'), file),
    own.length > 0 && h('section', { class: 'g1 pad' }, h('h2', {}, 'Your songs'), h('ul', { class: 'list' }, own.map((s) => card(s, `#/song/${s.id}`, 'From a MIDI file', 'New')))),
    h('section', { class: 'g1 pad' }, h('h2', {}, 'Song book'), h('ul', { class: 'list' }, [...SONGS].sort((a, b) => a.level - b.level).map((s) => card(s, `#/song/${s.id}`, `${s.by} · ${s.key}`, `Level ${s.level}`))))) };
}
async function importMidi(f) {
  try {
    if (f.size > 2e6) throw new Error('This file is too large for a practice song (the limit is 2 MB).');
    const mid = readMidi(new Uint8Array(await f.arrayBuffer()));
    const parts = mid.parts.map((p, i) => [String(i), `${p.name || `Part ${i + 1}`}: ${p.notes.length} notes, around ${noteName(Math.round(p.mean))}`]).concat([['none', 'Nothing']]);
    const byMean = mid.parts.map((p, i) => [p.mean, i]).sort((a, b) => b[0] - a[0]);
    const busy = byMean.filter(([, i]) => mid.parts[i].notes.length > 8);
    const R = String((busy[0] || byMean[0])[1]), only = mid.parts.length === 1;
    const right = select('Right hand', parts, R, () => {}), left = select('Left hand', parts, only ? R : String((busy.at(-1) || byMean.at(-1))[1]), () => {});
    const title = h('input', { class: 'glass-input', value: f.name.replace(/\.midi?$/i, '').slice(0, 80), maxLength: 80 });
    const err = h('p', { class: 'note', role: 'alert', hidden: true });
    const dlg = h('dialog', { class: 'dialog g3', 'aria-label': 'Choose the parts to play' }, h('h2', {}, 'Which parts do you want to play?'), h('p', { class: 'muted' }, 'The highest part is usually the tune. Choose the same part twice to split it at middle C.'), h('label', { class: 'field' }, h('span', {}, 'Title'), title), right, left, err,
      h('div', { class: 'row' }, button('Make a practice song', () => {
        const get = (s) => (s.lastChild.value === 'none' ? null : mid.parts[s.lastChild.value].notes);
        const stop = (text) => { err.textContent = text; err.hidden = false; }, R = get(right), L = get(left);
        if (!R && !L) return stop('Choose at least one part.');
        if ((R?.length || 0) + (L?.length || 0) > 5000) return stop('These parts have more than 5,000 notes, too many for one practice song. Choose a simpler part.');
        const bar = store.BARS.includes(mid.bar) ? mid.bar : 4, notes = songFromParts(R, L, { bar });
        const s = { id: `m${Date.now().toString(36)}`, title: title.value.trim() || 'My song', bpm: Math.max(30, Math.min(240, mid.bpm)), bar, notes };
        store.data.songs.unshift(s);
        if (!store.save()) { store.data.songs.shift(); return; }
        dlg.close(); location.hash = `#/song/${s.id}`;
      }, 'primary'), button('Cancel', () => dlg.close())));
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal();
  } catch (e) { toast(e.message); }
}
function song(id) {
  const base = SONGS.find((s) => s.id === id), own = store.data.songs.find((s) => s.id === id); if (!base && !own) return missing();
  const s = base ? buildSong(base) : { ...own, own: true, hands: new Set(own.notes.map((n) => n.h)).size, about: 'Imported from a MIDI file.', by: 'Your file' };
  const lv = LEVELS.find((l) => l.song === id);
  const NAME = { listen: 'Listen', R: 'Right hand', L: 'Left hand', B: s.hands === 2 ? 'Both, slowly' : 'Slowly', F: 'Full speed' };
  const chips = h('div', { class: 'steps', role: 'group', 'aria-label': 'Steps for learning this song' });
  const ex = { kind: 'play', title: s.title, notes: s.notes, bar: s.bar, pulse: s.pulse, bpm: s.bpm, flats: s.flats, mode: 'wait', labels: lv?.songLabels, drone: lv?.drone };
  const r = run(ex, { song: { pass: songNeed(s), finished({ hand, timed, speed, score }) {
    const part = hand !== 'B' && s.hands === 2 ? hand : timed && speed >= 0.995 ? 'F' : 'B';
    finished(songKey(id, part), score, part === 'F' ? songNeed(s) : PASS); paint();
    if (part === 'F' && s.goal && score >= songNeed(s)) toast('You did it. A complete song, both hands, at full speed.');
    return `${NAME[part]} done: ${songSteps(s).filter((k) => did(songKey(id, k))).length} of ${songSteps(s).length} steps${lv ? ` · ${levelLine(lv)}` : ''}`;
  } }, next: () => { location.hash = lv && lv.n < 12 ? `#/level/${lv.n + 1}` : '#/songs'; }, nextLabel: lv && lv.n < 12 ? `On to level ${lv.n + 1}` : 'More songs' });
  const paint = () => chips.replaceChildren(...['listen', ...songSteps(s)].map((k, i) => { const b = best(songKey(id, k)), need = k === 'F' ? songNeed(s) : PASS; return h('button', { type: 'button', class: `step ${b >= need ? 'done' : ''}`, onclick: () => { if (k === 'listen') return r.listen(); r.set({ hand: k === 'R' || k === 'L' ? k : 'B', mode: k === 'F' ? 'timed' : 'wait', speed: 1, from: 1, to: Math.ceil(Math.max(...s.notes.map((n) => n.t + n.d)) / s.bar - 0.01) }); } }, h('b', {}, String(i + 1)), h('span', {}, NAME[k]), b !== undefined ? h('small', {}, `${b >= need ? '✓ ' : ''}${pct(b)}`) : did(songKey(id, k)) && h('small', {}, 'Played')); }));
  paint();
  return playPage([crumb(['#/songs', 'Songs'], ...(lv ? [[`#/level/${lv.n}`, `Level ${lv.n}`]] : [])), h('p', { class: 'muted small' }, [s.by, s.key, `${s.bpm} BPM`, s.goal && 'Course goal: 90% at full speed'].filter(Boolean).join(' · ')), chips],
    s.title, about(s.about, SONG_WHY[id] || 'You learn fastest with music you already love.'), r,
    s.own && h('div', { class: 'row' }, button('Remove this song', () => { if (confirm(`Remove "${s.title}"? The original MIDI file is not touched.`)) { store.data.songs = store.data.songs.filter((x) => x.id !== id); store.save(); location.hash = '#/songs'; } }, 'tertiary')));
}

// ---------- composing ----------
function compose(id) {
  if (id) {
    let p = store.data.pieces.find((x) => x.id === id);
    if (id === 'new') p = newPiece({ bars: 8 });
    if (!p) return missing();
    const r = composer(p, { onFirstSave: () => history.replaceState(null, '', `#/compose/${p.id}`), /* so Back and reload open this piece, not another empty one */ onDelete: () => { store.data.pieces = store.data.pieces.filter((x) => x.id !== p.id); store.save(); location.hash = '#/compose'; } });
    return { el: h('div', { class: 'page' }, crumb(['#/compose', 'Compose']), h('header', { class: 'head' }, h('h1', {}, 'Composing desk')), r.el), destroy: r.destroy };
  }
  const list = store.data.pieces;
  return { el: page('Compose', 'Choose chords, draw or record a melody, and take it away as a MIDI file.', h('div', { class: 'row' }, cta('#/compose/new', 'Start a new piece'), !levelDone(LEVELS[10]) && cta('#/level/11', 'Learn how in level 11', 'secondary')),
    h('section', { class: 'g1 pad' }, h('h2', {}, 'Your pieces'), list.length ? h('ul', { class: 'list' }, [...list].sort((a, b) => b.updated - a.updated).map((p) => h('li', {}, link(`#/compose/${p.id}`, [h('span', { class: 'body' }, h('strong', {}, p.title), h('span', { class: 'muted' }, `${p.bars} bars · ${p.melody.length} notes · ${p.bpm} BPM`)), h('span', { class: 'state' }, new Date(p.updated).toLocaleDateString())], 'item')))) : h('p', { class: 'muted' }, 'Nothing here yet. Your pieces save themselves as you work.'))) };
}

// ---------- keyboards ----------
function table(t) { return h('div', { class: 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': t.head.join(', ') }, h('table', {}, h('thead', {}, h('tr', {}, t.head.map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, t.rows.map((r) => h('tr', {}, r.map((x, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, String(x)))))))); }
const src = (p) => h('p', { class: 'muted small' }, `Owner's Manual, page ${p}`);
function block(b) {
  if (b.text) return h('p', { class: 'lead' }, b.text);
  if (b.note) return h('p', { class: 'note' }, b.note);
  if (b.stats) return h('dl', { class: 'stats' }, b.stats.map(([n, t]) => h('div', {}, h('dt', {}, t), h('dd', {}, n))));
  if (b.table) return h('section', { class: 'g1 pad' }, table(b.table), src(b.table.p));
  return h('section', { class: 'g1 pad guide' }, h('h2', {}, b.title), h('ol', {}, b.steps.map((x) => h('li', {}, x))), b.notes.length > 0 && h('ul', { class: 'muted' }, b.notes.map((x) => h('li', {}, x))), src(b.p));
}
function keyboards(id = 'overview') {
  const s = PSR.sections.find((x) => x.id === id); if (!s) return missing();
  let test, fn;
  if (s.live) test = liveTest();
  if (s.functions) {
    const box = h('div', { class: 'stack' }), q = h('input', { type: 'search', class: 'glass-input', placeholder: 'Search: split, 052, reverb…', 'aria-label': 'Search Function settings', oninput: () => fill() });
    const fill = () => { const w = q.value.trim().toLowerCase(), hit = FUNCTIONS.map(([g, rows]) => [g, rows.filter((r) => `${String(r[0]).padStart(3, '0')} ${r.join(' ')} ${g}`.toLowerCase().includes(w))]).filter(([, r]) => r.length); box.replaceChildren(...(hit.length ? hit.map(([g, rows]) => h('section', { class: 'g1 pad' }, h('h2', {}, g), table({ head: ['No.', 'Display', 'What it does', 'Range', 'Default'], rows: rows.map((r) => [String(r[0]).padStart(3, '0'), ...r.slice(1)]) }))) : [h('p', { class: 'muted' }, 'No setting matches that.')])); };
    fill(); fn = h('div', { class: 'stack' }, q, h('p', { class: 'muted small' }, 'Owner\'s Manual, pages 66 to 70. "auto" means it follows the voice, Style, Song, Riyaz or arpeggio.'), box);
  }
  const el = page(PSR.name, PSR.tag, h('div', { class: 'guide-grid' },
    h('nav', { class: 'side g3', 'aria-label': 'PSR-I500 guide' }, PSR.sections.map((x) => link(x.id === 'overview' ? '#/keyboards' : `#/keyboards/${x.id}`, x.title, x.id === id ? 'on' : '', x.id === id ? { 'aria-current': 'page' } : {}))),
    h('div', { class: 'stack' }, h('h2', { class: 'section-title' }, s.title), test?.el, s.blocks.map(block), fn, id === 'overview' && videos('psr', 'Watch it in use'), s.live && videos('pc', 'Watch it done'),
      h('p', { class: 'muted small' }, 'Written for this app from Yamaha\'s own documents. ', link(PSR.manual, 'Owner\'s Manual (PDF)', '', { target: '_blank', rel: 'noopener noreferrer' }), ' · ', link(PSR.support, 'Drivers and support', '', { target: '_blank', rel: 'noopener noreferrer' })))));
  return { el, destroy: test?.destroy };
}
function liveTest() {
  const micRow = micButton(), kb = keyboard({ lo: 36, hi: 96 }), text = h('p', { class: 'status big', role: 'status' }), seen = new Set(), act = h('div', { class: 'row' });
  const show = () => { const m = input.midiState; act.replaceChildren(m.status !== 'on' ? button('Look for my keyboard', () => { audio.unlock(); input.connectMidi(); }, 'primary') : h('span')); text.textContent = { off: 'Connect the USB cable, turn the keyboard on, then press the button. No cable yet? Let the app listen through the microphone and play one key at a time.', waiting: 'Permission is given, but no keyboard was found. Check the cable, the power and, on Windows, the driver. It will appear here by itself.', on: `Connected: ${m.names.join(', ')}. Now play some keys.` }[m.status] || m.error; };
  const off = input.listen((e) => { if (!e.down || !['midi', 'mic'].includes(e.source)) return; seen.add(e.m); text.textContent = e.source === 'mic' ? `Heard ${noteName(e.m)}. ${seen.size} different keys so far.` : `${noteName(e.m)} (key ${e.m}), strength ${Math.round(e.vel * 127)} of 127. ${seen.size} different keys so far.`; });
  addEventListener('ks-midi', show); show(); input.expect([]);
  const inner = h('div', { class: 'stage-inner' }, kb.el); inner.style.setProperty('--whites', 36);
  return { el: h('section', { class: 'g2 pad live' }, h('h2', {}, 'Live test'), text, act, h('div', { class: 'row' }, micRow.b, micRow.text), h('div', { class: 'stage' }, inner)), destroy() { input.expect(null); micRow.destroy(); off(); removeEventListener('ks-midi', show); kb.destroy(); } };
}

// ---------- settings and sources ----------
function settings() {
  const s = store.data.settings, set = (k) => (v) => { store.data.settings[k] = v; store.save(); };
  const vol = h('input', { type: 'range', class: 'glass-range', min: '0', max: '1', step: '0.05', value: String(s.volume), 'aria-label': 'Volume', oninput: () => { store.data.settings.volume = Number(vol.value); audio.setVolume(); }, onchange: () => store.save() });
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const d = store.validate(JSON.parse(await f.text())); if (!confirm('This replaces the progress, songs and pieces saved in this browser. Continue?')) return; if (store.replaceAll(d)) { audio.setVolume(); setLook(store.data.settings.look); reached.seen = null; reached(); toast('Backup restored.'); route(true); } } catch (e) { toast(e instanceof SyntaxError ? 'This is not a Keyboard School backup.' : e.message); } } });
  return { el: h('div', { class: 'page narrow' }, h('header', { class: 'head' }, h('h1', {}, 'Settings')),
    h('section', { class: 'g1 pad stack' }, h('h2', {}, 'Sound and names'), h('label', { class: 'field' }, h('span', {}, 'Volume'), vol), select('Names on the keys', [['letters', 'C D E'], ['sargam', 'Sa Re Ga (Sa is C)'], ['none', 'Hidden']], s.labels, set('labels')), select('Find, listen and reading exercises', [['all', 'Show me the keys'], ['test', 'Hide them and test me']], s.show, set('show')), select('Notes from a USB keyboard', [['auto', 'Silent here: the keyboard makes its own sound'], ['on', 'Also play them in this app']], s.ownSound, set('ownSound')),
      h('p', { class: 'muted' }, 'Playing with the computer: Z to M is the lower octave, Q to P the upper one. Minus and equals shift both. Space starts and stops.')),
    h('section', { class: 'g1 pad stack' }, h('h2', {}, 'Look and daily goal'), select('Look', [['day', 'Day: light and soft'], ['evening', 'Evening: dark and calm']], s.look, setLook), select('Daily goal', GOALS.map((g) => [String(g), g === 120 ? '2 hours' : `${g} minutes`]), String(s.goal), (v) => set('goal')(Number(v))), h('p', { class: 'muted' }, 'Time is counted only while you play or work on a lesson. After 25 minutes the app suggests a short rest. If your hands hurt, stop for the day.')),
    h('section', { class: 'g1 pad stack' }, h('h2', {}, 'Your data'), h('p', {}, 'Progress, songs and compositions are kept only in this browser. Clearing its data deletes them, so save a backup now and then.'), h('div', { class: 'row' }, button('Save a backup', () => saveFile(`keyboard-school-${store.today()}.json`, JSON.stringify(store.data), 'application/json'), 'primary'), button('Restore a backup', () => file.click()), file)),
    h('p', {}, link('#/sources', 'Sources and licences'))) };
}
function sources() {
  const a = (href, t) => link(href, t, '', { target: '_blank', rel: 'noopener noreferrer' });
  const vids = Object.entries(PICKS).flatMap(([, v]) => v).filter(([id], i, all) => VIDEO_INFO[id] && all.findIndex((x) => x[0] === id) === i);
  return { el: h('div', { class: 'page narrow' }, h('header', { class: 'head' }, h('h1', {}, 'Sources')),
    h('section', { class: 'g1 pad' }, h('h2', {}, 'Code and sound in this app'), h('ul', { class: 'plain' },
      h('li', {}, a('https://github.com/JUNGHERZ/GlassKit', 'GlassKit 1.52.1'), ', glass surfaces and controls. MIT licence.'), h('li', {}, a('https://github.com/vexflow/vexflow', 'VexFlow 5.12.0'), ', written music. MIT licence. Its Bravura and Academico fonts are under the SIL Open Font Licence.'),
      h('li', {}, a('https://github.com/gleitz/midi-js-soundfonts', 'midi-js-soundfonts'), ' by Benjamin Gleitzman, MIT licence. The grand piano comes from FluidR3 GM by Frank Wen, ', a('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0'), '.'))),
    h('section', { class: 'g1 pad' }, h('h2', {}, 'PSR-I500 facts'), h('ul', { class: 'plain' }, h('li', {}, a(PSR.manual, 'PSR-I500 Owner\'s Manual'), ', Yamaha.'), h('li', {}, a('https://au.yamaha.com/en/musical-instruments/keyboards/products/region-specific-keyboards/psr-i500/specs.html', 'PSR-I500 specifications'), ', Yamaha.'), h('li', {}, a(PSR.support, 'PSR-I500 support page'), ', Yamaha.')), h('p', { class: 'muted' }, 'This app is not made or endorsed by Yamaha.')),
    h('section', { class: 'g1 pad' }, h('h2', {}, 'Music'), h('p', {}, 'The tunes are traditional or by composers whose work is out of copyright, arranged for this app. "Morning in Bhairav" and "First Light" were written for it.')),
    h('section', { class: 'g1 pad' }, h('h2', {}, `Videos (${vids.length})`), h('p', { class: 'muted' }, 'Each belongs to its channel and plays from YouTube. They were checked to be available on 31 December 2026, but not watched in full.'), h('ul', { class: 'plain' }, vids.map(([id]) => h('li', {}, a(`https://www.youtube.com/watch?v=${id}`, VIDEO_INFO[id].title), `, ${VIDEO_INFO[id].by}`))))) };
}
const missing = () => ({ el: page('Not found', 'That page does not exist.', cta('#/', 'Go home')) });

// ---------- frame ----------
const ROUTES = { '': home, learn, level: (n) => level(Number(n)), lesson, exercise, practice, drill, daily, songs, song, compose, keyboards, settings, sources };
const NAV = [['learn', 'Learn', ['learn', 'level', 'lesson', 'exercise']], ['practice', 'Practice', ['practice', 'drill', 'daily']], ['songs', 'Songs', ['songs', 'song']], ['compose', 'Compose', ['compose']], ['keyboards', 'Keyboards', ['keyboards']]];
let current = null;
function route(keep) {
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  current?.destroy?.(); input.releaseAll(); timer.page(kindOf(name, args[0]), performance.now()); keepTime();
  current = (Object.hasOwn(ROUTES, name) ? ROUTES[name] : missing)(...args);
  main.replaceChildren(current.el);
  const tab = main.querySelector('.side .on'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - 48;
  document.body.classList.toggle('at-home', name === '');
  backdrop((name === 'level' && LEVELS[args[0] - 1] ? args[0] : LEVELS.find((l) => name === 'lesson' && l.lessons.some((x) => x.id === args[0]) || name === 'exercise' && l.exercises.some((x) => x.id === args[0]) || name === 'song' && l.song === args[0])?.n || nextUp().level.n) - 1);
  $('#rest') && !kindOf(name, args[0]) && $('#rest').remove();
  document.title = name === '' ? 'Keyboard School' : `${main.querySelector('h1')?.textContent || ''} · Keyboard School`;
  $('#nav').replaceChildren(...NAV.map(([id, t, on]) => link(`#/${id}`, t, on.includes(name) ? 'on' : '', on.includes(name) ? { 'aria-current': 'page' } : {})));
  if (keep !== true) { scrollTo(0, 0); if (route.ran) main.focus({ preventScroll: true }); }
  route.ran = true;
}
function setLook(look) {
  const s = store.data.settings; if (s.look !== look) { s.look = look; store.save(); }
  document.documentElement.dataset.theme = look === 'evening' ? 'dark' : 'light'; dispatchEvent(new Event('ks-look')); device();
}

// ---------- practice time and rests ----------
let unsaved = 0;
const keepTime = () => { if (unsaved) { unsaved = 0; store.save(); } };
const timer = clock((kind, ms) => {
  const before = store.minutes(); store.addTime(kind, ms / 1000); unsaved += ms;
  if (before < goal() && store.minutes() >= goal()) { celebrate(true); toast(`${goal()} minutes played today. That is your goal: well done.`); }
  if (unsaved < 10000) return;
  keepTime(); reached();
  if (timer.due && !$('#rest') && !$('.running')) offerRest();
});
const awake = () => timer.touch(performance.now());
for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']) addEventListener(e, awake, { passive: true, capture: true });
function offerRest() {
  const close = () => { clearInterval(tick); box.remove(); }, text = h('p', {}, 'Let go of the keys, drop your shoulders, shake out your hands and look at something far away.'), title = h('h2', {}, 'Time for a short rest');
  let tick, resting = false; const later = button('In 10 minutes', () => { if (!resting) timer.later(); close(); });
  const go = button('Rest for 5 minutes', () => {
    const end = Date.now() + 300000, show = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); title.textContent = s ? `Resting: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Ready when you are'; if (!s) { clearInterval(tick); later.textContent = 'Back to playing'; } };
    timer.rested(); go.remove(); later.textContent = 'End the rest'; resting = true; tick = setInterval(show, 1000); show();
  }, 'primary');
  const box = h('section', { id: 'rest', class: 'g3', 'aria-label': 'Rest' }, title, text, h('div', { class: 'row' }, go, later)); document.body.append(box);
}
function device() {
  const m = input.midiState, usb = m.status === 'on', on = usb || input.micState.on, name = usb ? m.names[0] : on ? 'Microphone' : 'No keyboard';
  $('#device').replaceChildren(link(on ? '#/settings' : '#/keyboards/computer', [h('i', { class: `led ${on ? 'on' : ''}`, 'aria-hidden': 'true' }), h('span', {}, name)], 'device', { 'aria-label': name }), h('button', { type: 'button', class: 'cog', onclick: () => setLook(store.data.settings.look === 'day' ? 'evening' : 'day') }, store.data.settings.look === 'day' ? 'Evening' : 'Day'), link('#/settings', 'Settings', 'cog'));
}
/** Light rises where a note is played: higher notes to the right, left hand cooler. */
input.listen((e) => {
  awake();
  if (!e.down || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const b = h('span', { class: e.m < 60 ? 'cool' : '' }); b.style.left = `${Math.max(2, Math.min(98, (e.m - 36) / 60 * 100))}%`; b.style.opacity = 0.35 + e.vel * 0.5;
  const box = $('#bloom'); box.append(b); if (box.childElementCount > 12) box.firstChild.remove(); b.addEventListener('animationend', () => b.remove());
});
// Handled here, because a real jump to #main would look like a page address.
$('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
store.load(); input.init(); setLook(store.data.settings.look); reached();
audio.warm([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]).catch((e) => toast(e.message)); // the middle of the keyboard, so the first key sounds at once
addEventListener('ks-midi', device); addEventListener('hashchange', () => route());
route(); if (store.problem) toast(store.problem);
dress();
