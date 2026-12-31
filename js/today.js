// The day's practice: four sessions, a timer that counts only real activity, and a rest now and then.
export const SESSIONS = [['learn', 'Warm up and learn'], ['song', 'Play a song'], ['ear', 'Ear and rhythm games'], ['make', 'Make your own tune']];
export const GOALS = [15, 30, 60, 90, 120];
const MIN = 60000, IDLE = 1.5 * MIN, REST = 5 * MIN, PLAY = 25 * MIN;
/** Which session a page belongs to. Lists and settings belong to none, so no time is counted there. */
export const kindOf = (name, id) => (name === 'compose' && !id ? null : { lesson: 'learn', exercise: 'learn', daily: 'learn', song: 'song', drill: 'ear', compose: 'make' }[name] || null);

/** Counts the time between two actions (a note, a click, a scroll), unless more than IDLE passed: then nobody was there. */
export function clock(onTime) {
  let last = -Infinity, kind = null, since = 0;
  const touch = (now) => {
    const gap = now - last; last = now;
    if (gap >= REST) since = 0;
    if (kind && gap > 0 && gap <= IDLE) { since += gap; onTime(kind, gap); }
  };
  return { touch, page(k, now) { touch(now); kind = k; }, get due() { return since >= PLAY; }, rested() { since = 0; }, later() { since = PLAY - 10 * MIN; } };
}

/** What can be reached, in the usual order. Days are counted in all, never "in a row", so a missed day costs nothing. */
export const milestones = ({ passed, songs, levels, pieces, days, hours }) => [
  ['First exercise passed', passed >= 1], ['One hour played', hours >= 1], ['First level passed', levels >= 1], ['First song at full speed', songs >= 1], ['Seven days played', days >= 7], ['Ten hours played', hours >= 10],
  ['Your own tune', pieces >= 1], ['Halfway: six levels', levels >= 6], ['Five songs at full speed', songs >= 5], ['Fifty hours played', hours >= 50], ['All twelve levels', levels >= 12]];
