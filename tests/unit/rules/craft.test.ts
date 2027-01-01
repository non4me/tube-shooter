// design/numbers.md section 3: how the craft moves. (Keys as seen on screen and the mouse's 10% live in
// src/input.ts and are the browser check's: npm run check.)
import { describe, expect, it } from 'vitest';
import { go, landed, press, quiet, run } from './helpers';

const moveSteps = (list: { type: string; at: number }[]) => list.filter(e => e.type === 'move').map(e => e.at);

describe('craft', () => {
  it('a held key moves on the press, again after 7 steps, then every 4', () => {
    const G = quiet();
    expect(moveSteps(run(G, 20, i => ({ dir: 1, fresh: i === 0 })))).toEqual([0, 7, 11, 15, 19]);
  });
  it('a pointer moves one lane every 2 steps and stops on its lane', () => {
    const G = quiet();
    expect(moveSteps(run(G, 20, { target: 5 }))).toEqual([0, 2, 4]);
    expect(G.craft.lane).toBe(5);
  });
  it('a pointer takes the way with fewer lanes, round a closed tube', () => {
    const G = quiet();
    run(G, 1, { target: 11 });
    expect(G.craft.lane).toBe(1);
  });
  it('on a tie a pointer goes the way the craft last moved, or up the index when it has not', () => {
    const fresh = quiet(); run(fresh, 1, { target: 8 });
    expect(fresh.craft.lane).toBe(3);
    const G = quiet(); go(G, -1); run(G, 9); run(G, 1, { target: 7 });
    expect(G.craft.lane).toBe(0);
  });
  it('skips holes when no thread is out', () => {
    const G = quiet(); G.holes[3] = G.holes[4] = true;
    go(G, 1);
    expect(G.craft.lane).toBe(5);
  });
  it('stops beside a landed enemy', () => {
    const G = quiet(); landed(G, 3);
    go(G, 1);
    expect(G.craft.lane).toBe(2);
  });
  it('stops at the end of an open rim', () => {
    const G = quiet(3); G.craft.lane = 11;
    go(G, 1);
    expect(G.craft.lane).toBe(11);
  });
  it('a pointer on a hole means the nearest whole lane', () => {
    const G = quiet(); G.holes[6] = true;
    run(G, 30, { target: 6 });
    expect([5, 7]).toContain(G.craft.lane);
  });
  it('a pointer on a threaded lane goes back along the thread, however far', () => {
    const G = quiet(); G.spool = 8; press(G, 'tap');
    for (let i = 0; i < 7; i++) go(G, 1);
    run(G, 9);
    run(G, 1, { target: 3 }); // 6 lanes back along the thread, 6 the other way round
    expect(G.craft.lane).toBe(8);
  });
  it('a thumb can be at most 4 lanes ahead', () => {
    const G = quiet();
    run(G, 1, { slide: 9 }); run(G, 30);
    expect(G.craft.lane).toBe(6);
  });
  it('a stop empties what the thumb was owed, and turning back answers at once', () => {
    const G = quiet(3); G.craft.lane = 10;
    run(G, 1, { slide: 4 }); run(G, 10);
    expect([G.craft.lane, G.craft.slide]).toEqual([11, 0]);
    run(G, 1, { slide: -1 });
    expect(G.craft.lane).toBe(10);
  });
  it('the lift pays the whole lanes still owed, one by one, before the net drops', () => {
    const G = quiet(); press(G, 'tap');
    const seen = run(G, 1, { slide: 3.4, slideEnd: true, net: ['lift'] });
    expect(seen.map(e => e.type)).toEqual(['stretch', 'move', 'stretch', 'move', 'stretch', 'move', 'drop']);
  });
  it('a cancelled touch forgets what was owed', () => {
    const G = quiet();
    run(G, 1, { slide: 4 }); run(G, 1, { slideClear: true }); run(G, 10);
    expect(G.craft.lane).toBe(3);
  });
});
