// A newcomer who does what the prompts and arrows say, 0.6 s late, and nothing else, loses no life on level 1 (numbers 9).
import { describe, expect, it } from 'vitest';
import { Geo } from '../../src/game/geo';
import type { Command, State } from '../../src/game/types';
import { learn, prompt, type Learned } from '../../src/guide';
import { makeObedient } from '../../tools/obedient.mjs';
import { R, tune } from './rules/helpers';

type Device = 'mouse' | 'keys' | 'touch';
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1), DEVICES: Device[] = ['mouse', 'keys', 'touch'];
const LANE_KEY = 8, LANE_THUMB = 3, TAP = 12, LIMIT = 60 * 120; // steps: a key tapped once a lane, a thumb's lane, a hold's start, two minutes

/** Level 1 played to its end or to the first lost life. */
function play(seed: number, device: Device, { stray = -1, learned = { move: 0, fire: false, net: false } as Learned } = {}) {
  const G: State = R.create(seed), see = makeObedient(device, stray), asked = new Set<string>();
  let target = -1, next = 0, down = -1, moved = false, best = 0, i = 0;
  for (; i < LIMIT && G.level === 1 && G.lives === tune.lives; i++) {
    const p = prompt(G, learned, device, tune), to = p?.way ? Geo.lane(G.tube, p.way.from + p.way.way * p.way.lanes) : null, text = p ? p.words.join(' ') : ''; if (text) asked.add(text);
    const act = see(i, { text, to, lane: G.craft.lane }), cmd: Command = { net: act.net }, way = act.to === null ? 0 : Math.sign(Geo.delta(G.tube, G.craft.lane, act.to).d);
    if (device === 'mouse') { if (act.to !== null) target = act.to; cmd.target = target; cmd.fire = act.fire; }
    if (device === 'keys') { if (way && i >= next) { cmd.dir = way; cmd.fresh = true; next = i + LANE_KEY; } cmd.fire = act.fire; }
    if (device === 'touch') {
      if (act.down && down < 0) { down = i; moved = false; }
      if (act.down && way && i >= next) { cmd.slide = way; next = i + LANE_THUMB; moved = true; }
      if (!act.down && down >= 0) { down = -1; cmd.slideEnd = true; cmd.net = ['lift', ...act.net]; }
      cmd.fire = down >= 0 && (moved || i - down >= TAP);
    }
    for (const e of R.step(G, cmd)) { learn(learned, e); if (e.type === 'drop') best = Math.max(best, e.n); }
  }
  return { ok: G.level === 2 && G.lives === tune.lives, asked, best, learned, holes: R.holeCount(G), end: `seed ${seed}: ${G.cause || 'level ' + G.level} at ${(i / 60).toFixed(1)} s` };
}
const lost = (runs: ReturnType<typeof play>[]) => runs.filter(r => !r.ok).map(r => r.end);

describe.each(DEVICES)('the first minute by %s', device => {
  it('costs no life to one who does what the prompts say', () => { expect(lost(SEEDS.map(s => play(s, device)))).toEqual([]); });
  it('teaches moving, firing and a net that catches', () => { for (const s of SEEDS) { const r = play(s, device); expect([s, r.learned.move >= tune.promptMoves, r.learned.fire, r.learned.net]).toEqual([s, true, true, true]); } });
  it('costs no life after one stray net press, at any time of the level', () => { expect(lost(SEEDS.map(s => play(s, device, { stray: 30 + (s * 53) % 1800 })))).toEqual([]); });
  it('says at once how to drop a stray thread', () => { for (const s of SEEDS) expect([...play(s, device, { stray: 40 }).asked]).toContain(device === 'touch' ? 'TAP AGAIN TO DROP' : 'PRESS AGAIN TO DROP'); });
  it('costs no life in a second run on the same page, all prompts finished', () => { expect(lost(SEEDS.map(s => play(s, device, { learned: { move: 99, fire: true, net: true }, stray: s % 2 ? -1 : (s * 53) % 1800 })))).toEqual([]); });
});
