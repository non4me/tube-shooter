// design/numbers.md sections 5, 6 and 8, the later stage: Triple Reed, earwig, cocoon, and the levels that bring them in.
import { describe, expect, it } from 'vitest';
import { DT, R, TABLES, enemy, landed, of, press, quiet, run } from './helpers';
import type { State } from '../../../src/game/types';

const secs = (s: number) => Math.round(s / DT);
/** A thread from the craft's lane over k lanes up the index. */
const thread = (G: State, pin: number, k: number) => { G.craft.lane = (pin + k - 1) % G.tube.n; G.thread = { pin, off: k - 1, held: true, t: 0 }; };
const holes = (G: State) => G.holes.flatMap((h, i) => h ? [i] : []);

describe('the levels that bring them in', () => {
  const at = (L: number, g: number) => R.levelSpec(L).groups[g - 1];
  it('to level 5 there is no earwig and no cocoon', () => { for (let L = 1; L <= 5; L++) expect(R.levelSpec(L).groups.join('')).not.toMatch(/[EC]/); });
  it('level 6: groups 3, 9, 13 and 17 begin with an earwig, no cocoon yet', () => {
    expect([at(6, 3), at(6, 9)]).toEqual(['ES', 'EL']);
    expect([at(6, 13), at(6, 17)]).toEqual(['EMMM', 'EMM']);
    expect(R.levelSpec(6).groups.join('').replace(/[^EC]/g, '')).toBe('EEEE');
  });
  it('from level 7 groups 6 and 14 are a single cocoon as well', () => {
    expect([at(7, 3), at(7, 6), at(7, 9), at(7, 14)]).toEqual(['EL', 'C', 'ESM', 'C']);
    for (let L = 7; L <= 40; L++) { expect([at(L, 6), at(L, 14)]).toEqual(['C', 'C']); expect(at(L, 3)[0] + at(L, 9)[0]).toBe('EE'); }
  });
  it('the table itself is left alone', () => { R.levelSpec(7); expect(TABLES.levels[6].groups.split(' ')[5]).toBe('SS'); });
});

describe('Triple Reed', () => {
  const caught = (level: number, n: number) => { const G = quiet(level); for (let i = 0; i < n; i++) enemy(G, 'M', 2, 0.5); thread(G, 2, 2); return { G, seen: press(G, 'down') }; };
  it('a catch of 5 starts 8 s of it, a catch of 4 does not', () => {
    const { G, seen } = caught(6, 5); expect(of(seen, 'reed')).toHaveLength(1); expect(G.reedT).toBeCloseTo(8, 5);
    expect(caught(6, 4).G.reedT).toBe(0);
  });
  it('not before level 6', () => expect(caught(5, 5).G.reedT).toBe(0));
  it('each shot goes down three lanes, and the trio is one shot in flight', () => {
    const G = quiet(6); G.craft.lane = 5; G.reedT = 8; const seen = run(G, secs(0.35), { fire: true });
    expect(of(seen, 'shot')).toHaveLength(3); // 3 in flight, as with single shots
    expect(G.shots.map(s => s.lane)).toEqual([4, 5, 6, 4, 5, 6, 4, 5, 6]);
  });
  it('at the end of an open rim the missing neighbour is left out', () => {
    const G = quiet(6); G.craft.lane = 0; G.reedT = 8; run(G, 1, { fire: true }); expect(G.shots.map(s => s.lane)).toEqual([0, 1]);
  });
  it('kills in a neighbouring lane', () => { const G = quiet(6); G.craft.lane = 5; G.reedT = 8; enemy(G, 'M', 6, 0.1); expect(of(run(G, 10, { fire: true }), 'kill')[0].lane).toBe(6); });
  it('runs out after 8 s, a thread out or not, and the gun is single again', () => {
    const G = quiet(6); G.reedT = 8; thread(G, 2, 2); const seen = run(G, secs(8) + 2);
    expect(of(seen, 'reedEnd')[0].at).toBe(secs(8) - 1); expect(G.reedT).toBe(0);
    G.thread = null; run(G, 1, { fire: true }); expect(G.shots).toHaveLength(1);
  });
  it('a second catch of 5 sets it back to 8 s', () => { const { G } = caught(6, 5); run(G, secs(3)); for (let i = 0; i < 5; i++) enemy(G, 'M', 2, 0.5); thread(G, 2, 2); press(G, 'down'); expect(G.reedT).toBeCloseTo(8, 5); });
});

describe('earwig', () => {
  const waiting = (lane = 4, level = 1) => { const G = quiet(level), e = enemy(G, 'E', lane, 0.7); run(G, 1); return { G, e }; };
  it('climbs at 0.10 f to 0.7 and waits there', () => {
    const G = quiet(6), e = enemy(G, 'E', 9, 1); run(G, 60); expect(e.d).toBeCloseTo(1 - 0.1 * 1.8, 2); run(G, 200); expect(e.d).toBe(0.7); expect(e.phase).toBe('wait');
  });
  it('a thread out for less than 0.1 s does not call it; at 0.1 s it does', () => {
    const { G } = waiting(4); thread(G, 6, 1); expect(of(run(G, secs(0.1) - 1), 'call')).toHaveLength(0); expect(of(run(G, 1), 'call')).toHaveLength(1);
  });
  it('a thread 4 lanes away does not call it, one 3 lanes away does', () => {
    for (const [pin, calls] of [[8, 0], [7, 1]]) { const { G } = waiting(4); thread(G, pin, 1); expect(of(run(G, 60), 'call')).toHaveLength(calls); }
  });
  it('opens 0.3 s, goes 0.12 s a lane to the nearest threaded lane, sprints at 0.7 d/s and cuts it', () => {
    const { G, e } = waiting(4); G.safeT = 0; thread(G, 7, 3); // lanes 7 8 9, the craft on 9
    const seen = run(G, 200, () => ({})), called = of(seen, 'call')[0].at, cut = of(seen, 'cut')[0];
    expect(cut.lane).toBe(7); expect(e.landed).toBe(true);
    const ideal = 0.3 + 3 * 0.12 + 0.7 / 0.7, took = (cut.at - called) * DT; // every part ends on a whole step: up to 5 steps more
    expect(took).toBeGreaterThanOrEqual(ideal); expect(took).toBeLessThan(ideal + 5.5 * DT);
  });
  it('sprints on though the thread has gone', () => {
    const { G, e } = waiting(4); thread(G, 6, 2); run(G, secs(0.1 + 0.3 + 0.3) + 4); expect(e.phase).toBe('run'); expect(e.lane).toBe(6);
    G.thread = null; G.craft.lane = 0; const d = e.d; run(G, 10); expect(e.d).toBeCloseTo(d - 0.7 * 10 * DT, 5);
  });
  it('never called in 6 s, it climbs at 0.4 f', () => {
    const { G, e } = waiting(4); G.craft.lane = 9; run(G, secs(6) - 3); expect(e.d).toBe(0.7); run(G, 63); expect(e.d).toBeCloseTo(0.7 - 0.4, 1); expect(e.phase).toBe('late');
  });
});

describe('cocoon', () => {
  /** One step from the rim in lane 5 of the Hive, falling. */
  const falling = (craft: number) => { const G = quiet(1); G.craft.lane = craft; const e = enemy(G, 'C', 5, 0.01, { phase: 'fall' }); return { G, e }; };
  it('climbs at 0.25 f to 0.5, hangs 7 s over f, warns for the last 2, then falls at 1 d/s', () => {
    const G = quiet(6), f = 1.8; G.craft.lane = 0; const e = enemy(G, 'C', 9, 0.501);
    const seen = run(G, secs(8)), warn = of(seen, 'warn')[0], fall = of(seen, 'fall')[0], eat = of(seen, 'eat')[0];
    expect(warn.at * DT).toBeCloseTo(5 / f, 1); expect(warn.lanes).toEqual([8, 9, 10]);
    expect(fall.at * DT).toBeCloseTo(7 / f, 1); expect((eat.at - fall.at) * DT).toBeCloseTo(0.5, 1); expect(G.enemies).not.toContain(e);
  });
  it('takes three shots: 250 points, twice over as shot, and a thread, no lane eaten', () => {
    const G = quiet(1); G.craft.lane = 5; G.spool = 4; enemy(G, 'C', 5, 0.5); const seen = run(G, 60, { fire: true });
    expect(of(seen, 'hit')).toHaveLength(2); expect(of(seen, 'kill')[0].points).toBe(500); expect([G.score, G.spool, holes(G)]).toEqual([500, 5, []]);
  });
  it('at the rim eats its lane and both neighbours, no points', () => { const { G } = falling(0); run(G, 1); expect(holes(G)).toEqual([4, 5, 6]); expect([G.score, G.lives, G.enemies.length]).toEqual([0, 3, 0]); });
  it('at the end of an open rim eats two', () => { const G = quiet(3); G.craft.lane = 6; enemy(G, 'C', 0, 0.01, { phase: 'fall' }); run(G, 1); expect(holes(G)).toEqual([0, 1]); });
  it('a craft in any of the three loses one life; its lane stays, the others go', () => {
    for (const lane of [4, 5, 6]) { const { G } = falling(lane), seen = run(G, 1); expect(of(seen, 'death')[0].cause).toBe('REACHED AT THE RIM'); expect([G.lives, G.killer]).toEqual([2, 'C']); expect(holes(G)).toEqual([4, 5, 6].filter(l => l !== lane)); }
  });
  it('a craft still safe loses nothing, the others are eaten', () => { const { G } = falling(5); G.safeT = 1; run(G, 1); expect(G.lives).toBe(3); expect(holes(G)).toEqual([4, 6]); });
  it('a landed enemy goes with its lane, no points, and nothing else is lost', () => {
    const { G } = falling(0), far = landed(G, 9); landed(G, 4); run(G, 1); expect(G.enemies).toEqual([far]); expect(G.score).toBe(0); expect(holes(G)).toEqual([4, 5, 6]);
  });
  it('a landed enemy about to finish its lane in the same step takes no other enemy with it', () => {
    const { G } = falling(0), far = landed(G, 9); landed(G, 6).gnawT = 1000; run(G, 1); expect(G.enemies).toEqual([far]);
  });
  it('a threaded lane among the three cuts the thread', () => { const { G } = falling(8); thread(G, 6, 3); const seen = run(G, 1); expect(of(seen, 'cut')).toHaveLength(1); expect(G.thread).toBeNull(); expect(G.lives).toBe(3); });
  it('falls past a landed enemy and a hole: it never sidesteps or lands', () => {
    const G = quiet(1); G.craft.lane = 0; G.holes[5] = true; const e = enemy(G, 'C', 5, 0.3, { phase: 'fall' }); run(G, 12); expect(e.lane).toBe(5); run(G, 12); expect(holes(G)).toEqual([4, 5, 6]);
  });
  it('a net on its own lane catches it, a net beside it does not', () => {
    for (const [pin, n] of [[5, 1], [6, 0]]) { const G = quiet(1); enemy(G, 'C', 5, 0.5); thread(G, pin, 2); expect(of(press(G, 'down'), 'drop')[0].n).toBe(n); }
  });
  it('a rim eaten too far by one collapses it once', () => {
    const { G } = falling(5); G.holes[0] = G.holes[9] = true; run(G, 1); expect(G.lives).toBe(2); expect(holes(G)).toEqual([]);
  });
});
