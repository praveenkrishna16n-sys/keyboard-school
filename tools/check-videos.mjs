// Asks YouTube about every chosen video and writes js/content/video-info.js with those that still exist.
// Run: node tools/check-videos.mjs
import { writeFileSync } from 'node:fs';
import { PICKS } from '../js/content/videos.js';
const ids = [...new Set(Object.values(PICKS).flat().map(([id]) => id))], info = {}, dead = [];
let failed = false;
const queue = [...ids];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let id; (id = queue.shift());) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, { signal: AbortSignal.timeout(15000) });
      if (r.ok) { const j = await r.json(); info[id] = { title: j.title, by: j.author_name }; }
      else if ([400, 401, 403, 404].includes(r.status)) dead.push(`${id} (${r.status})`);
      else throw new Error(`status ${r.status}`);
    } catch (e) { failed = true; console.error(`${id}: ${e.message}`); }
  }
}));
console.log(`${Object.keys(info).length} of ${ids.length} videos are live.`, dead.length ? `Gone or not embeddable: ${dead.join(', ')}` : '');
if (failed) { console.error('YouTube could not be reached for some videos, so the list was not changed.'); process.exit(1); }
const sorted = Object.fromEntries(ids.filter((i) => info[i]).map((i) => [i, info[i]]));
writeFileSync(new URL('../js/content/video-info.js', import.meta.url), `// Written by tools/check-videos.mjs on ${new Date().toISOString().slice(0, 10)}.\nexport const VIDEO_INFO = ${JSON.stringify(sorted, null, 1)};\n`);
