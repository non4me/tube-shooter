// design/numbers.md section 5: the net.
import { describe, expect, it } from 'vitest';
import { R, enemy, go, landed, of, press, quiet, run } from './helpers';

/** Pin at lane 2 and stretch n more lanes up the index. */
function threaded(n: number, level = 1) {
  const G = quiet(level); G.spool = 8; press(G, 'tap');
  for (let i = 0; i < n; i++) go(G, 1);
  return G;
}

describe('thread', () => {
  it('a run starts with 4, and a pin takes 1', () => {
    const G = quiet();
    expect(G.spool).toBe(4);
    press(G, 'tap');
    expect([G.spool, R.laid(G)]).toEqual([3, 1]);
  });
  it('with no thread a press is a dry click and nothing else', () => {
    const G = quiet(); G.spool = 0;
    expect(press(G, 'tap').map(e => e.type)).toEqual(['dry']);
    expect(G.thread).toBeNull();
  });
  it('each new lane takes 1, each step back gives 1', () => {
    const G = threaded(3);
    expect([G.spool, R.laid(G)]).toEqual([4, 4]);
    go(G, -1);
    expect([G.spool, R.laid(G)]).toEqual([5, 3]);
  });
  it('going back past the pin stretches the other way', () => {
    const G = threaded(1); go(G, -1); go(G, -1);
    expect(R.threadLanes(G)).toEqual([2, 1]);
  });
  it('at 0 thread it is taut: no further, only back', () => {
    const G = quiet(); G.spool = 2; press(G, 'tap'); go(G, 1);
    expect(go(G, 1).map(e => e.type)).toEqual(['taut']);
    expect(G.craft.lane).toBe(3);
    go(G, -1);
    expect(G.craft.lane).toBe(2);
  });
  it('with a thread out a hole is an ordinary lane', () => {
    const G = quiet(); G.holes[3] = true; press(G, 'tap'); go(G, 1);
    expect(G.craft.lane).toBe(3);
  });
  it('a landed enemy blocks the thread', () => {
    const G = quiet(); landed(G, 4); press(G, 'tap'); go(G, 1); go(G, 1);
    expect(R.laid(G)).toBe(2);
  });
  it('a kill gives 1 thread, a side kill too', () => {
    const G = quiet(); enemy(G, 'M', 2, 0.05); run(G, 3, { fire: true });
    expect(G.spool).toBe(5);
    landed(G, 3); run(G, 10, { fire: true });
    expect(G.spool).toBe(6);
  });
  it('the spool stops at 8', () => {
    const G = quiet(); G.spool = 8; enemy(G, 'M', 2, 0.05); run(G, 3, { fire: true });
    expect(G.spool).toBe(8);
  });
  it('the spool plus the lanes threaded never passes 8: a kill beyond that gives nothing', () => {
    const G = quiet(); G.spool = 8; enemy(G, 'M', 2, 0.9); run(G, 1, { fire: true }); press(G, 'tap'); go(G, 1); go(G, 1);
    expect([G.spool, R.laid(G)]).toEqual([5, 3]);
    expect(of(run(G, 40), 'kill')).toHaveLength(1); // the shot that was already in flight
    expect(G.spool).toBe(5);
  });
  it('a level starts with at least 4', () => {
    const G = quiet(); G.spool = 1; R.loadLevel(G, 2);
    expect(G.spool).toBe(4);
    G.spool = 7; R.loadLevel(G, 3);
    expect(G.spool).toBe(7);
  });
});

describe('drop', () => {
  it('letting go with 2 or more lanes drops the net', () => {
    const G = quiet(); press(G, 'down'); go(G, 1);
    expect(of(press(G, 'up'), 'drop')).toHaveLength(1);
  });
  it('letting go with 1 lane leaves it pinned, and the next press drops it', () => {
    const G = quiet(); press(G, 'down'); press(G, 'up');
    expect(R.laid(G)).toBe(1);
    expect(of(press(G, 'down'), 'drop')).toHaveLength(1);
  });
  it('after a pinning tap any lift drops it', () => {
    const G = quiet(); press(G, 'tap');
    expect(of(press(G, 'lift'), 'drop')).toHaveLength(1);
  });
  it('a lost focus lets go without dropping', () => {
    const G = quiet(); press(G, 'down'); go(G, 1); press(G, 'let'); press(G, 'up');
    expect(R.laid(G)).toBe(2);
  });
  it('catches every enemy on a threaded lane down to depth 0.55, each worth its points × n', () => {
    const G = threaded(2); enemy(G, 'M', 2, 0.54); enemy(G, 'M', 3, 0.5); enemy(G, 'M', 4, 0.1); const other = [enemy(G, 'M', 5, 0.5), enemy(G, 'M', 3, 0.56)]; // beside it, and too deep
    const drop = of(press(G, 'down'), 'drop')[0];
    expect([drop.n, drop.sum, G.score]).toEqual([3, 450, 450]);
    expect(G.enemies).toEqual(other);
  });
  it('the multiplier stops at 8', () => {
    const G = threaded(2); for (let i = 0; i < 9; i++) enemy(G, 'M', 3, 0.1 + i * 0.05);
    expect(of(press(G, 'down'), 'drop')[0].sum).toBe(9 * 50 * 8);
  });
  it('a catch gives no thread back, and spends what was laid', () => {
    const G = threaded(2); enemy(G, 'M', 3, 0.5); press(G, 'down');
    expect([G.spool, G.thread]).toEqual([5, null]);
  });
  it('removes the spits and mends the holes on its lanes only', () => {
    const G = threaded(2); G.holes[3] = G.holes[8] = true;
    G.spits.push({ id: 90, lane: 4, d: 0.7, pd: 0.7 }, { id: 91, lane: 9, d: 0.7, pd: 0.7 });
    press(G, 'down');
    expect([G.holes[3], G.holes[8]]).toEqual([false, true]);
    expect(G.spits.map(s => s.lane)).toEqual([9]);
  });
  it('an enemy that comes onto the lane after the drop is not caught', () => {
    const G = threaded(2); press(G, 'down'); const late = enemy(G, 'M', 3, 0.9); run(G, 30);
    expect(G.enemies).toContain(late);
  });
});

describe('cut', () => {
  it('an enemy that reaches a threaded lane cuts the whole thread and lands', () => {
    const G = threaded(3); const e = enemy(G, 'M', 3, 0.001);
    expect(of(run(G, 1), 'cut')).toHaveLength(1);
    expect([G.thread, G.spool, e.landed, G.lives]).toEqual([null, 4, true, 3]);
  });
  it('a spit that reaches a threaded lane cuts it, and is gone', () => {
    const G = threaded(3); G.spits.push({ id: 90, lane: 3, d: 0.001, pd: 0.001 });
    expect(of(run(G, 1), 'cut')).toHaveLength(1);
    expect([G.thread, G.spits.length]).toEqual([null, 0]);
  });
  it("on the craft's own lane it is a lost life, not a cut", () => {
    const G = threaded(3); enemy(G, 'M', 5, 0.001);
    const seen = run(G, 1);
    expect([of(seen, 'cut').length, G.lives, G.thread]).toEqual([0, 2, null]);
  });
  it("cut while on a hole, the craft hops to the nearest whole lane, the pin's way first", () => {
    const G = quiet(); G.holes[4] = true; press(G, 'tap'); go(G, 1); go(G, 1); enemy(G, 'M', 2, 0.001);
    run(G, 1);
    expect([G.thread, G.craft.lane]).toEqual([null, 3]);
  });
  it('a level that ends with a thread out returns it to the spool in full', () => {
    const G = threaded(3); G.nextGroup = G.spec.groups.length;
    run(G, 1);
    expect([G.mode, G.spool, G.thread]).toEqual(['change', 8, null]);
  });
});
