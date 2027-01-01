// design/numbers.md section 7: lives, rim and score.
import { describe, expect, it } from 'vitest';
import { R, enemy, go, of, press, quiet, run } from './helpers';

const kill = (G: ReturnType<typeof quiet>) => { G.shots = []; G.gunT = 0; enemy(G, 'M', G.craft.lane, 0.05); run(G, 3, { fire: true }); };

describe('score and extra lives', () => {
  it.each([[19950, 4], [49950, 4], [99950, 4]])('an extra life as the score passes from %i', (from, lives) => {
    const G = quiet(); G.score = from; G.nextExtra = from + 50; kill(G);
    expect(G.lives).toBe(lives);
  });
  it('they come at 50,000, 100,000 and every 100,000 after', () => {
    const G = quiet(), marks: number[] = [G.nextExtra];
    for (let i = 0; i < 3; i++) { G.score = G.nextExtra - 50; kill(G); marks.push(G.nextExtra); }
    expect(marks).toEqual([50000, 100000, 200000, 300000]);
  });
  it('never more than 6 lives', () => {
    const G = quiet(); G.lives = 6; G.score = 49950; kill(G);
    expect(G.lives).toBe(6);
  });
});

describe('a life lost', () => {
  it('one step never takes two', () => {
    const G = quiet(); enemy(G, 'M', 2, 0.001); enemy(G, 'M', 2, 0.001); G.spits.push({ id: 90, lane: 2, d: 0.001, pd: 0.001 });
    expect(of(run(G, 1), 'death')).toHaveLength(1);
    expect(G.lives).toBe(2);
  });
  it('the thread and the spits go, the enemies stay', () => {
    const G = quiet(); press(G, 'tap'); go(G, 1); const e = enemy(G, 'M', 8, 0.5);
    G.spits.push({ id: 90, lane: 3, d: 0.001, pd: 0.001 }, { id: 91, lane: 9, d: 0.9, pd: 0.9 });
    run(G, 1);
    expect([G.thread, G.spits.length, G.enemies]).toEqual([null, 0, [e]]);
  });
  it('everything stops for 0.9 s, then the craft is back with at least 4 thread, safe for 2 s', () => {
    const G = quiet(); G.spool = 0; const e = enemy(G, 'M', 8, 0.5); enemy(G, 'M', 2, 0.001);
    run(G, 1); const d = e.d;
    expect(of(run(G, 54), 'back')[0].at).toBe(53);
    expect([e.d, G.mode, G.safeT, G.spool]).toEqual([d, 'play', 2, 4]);
  });
  it('while safe a spit passes and an enemy bursts for no points and no thread', () => {
    const G = quiet(); G.safeT = 2; G.spits.push({ id: 90, lane: 2, d: 0.001, pd: 0.001 }); enemy(G, 'M', 2, 0.001);
    const seen = run(G, 1);
    expect([of(seen, 'pass').length, of(seen, 'bounce').length, G.lives, G.score, G.spool, G.enemies.length]).toEqual([1, 1, 3, 0, 4, 0]);
  });
  it('after the last life the game is over', () => {
    const G = quiet(); G.lives = 1; enemy(G, 'M', 2, 0.001);
    expect(of(run(G, 60), 'over')).toHaveLength(1);
    expect(G.mode).toBe('over');
  });
});

describe('the rim', () => {
  const holes = (G: ReturnType<typeof quiet>, n: number) => { for (let i = 0; i < n; i++) G.holes[5 + i] = true; };
  it('gives way at three tenths of the lanes: a life, and every hole mended', () => {
    const G = quiet(); holes(G, 3); run(G, 1);
    expect(G.lives).toBe(3);
    holes(G, 4);
    expect(of(run(G, 1), 'death')[0].cause).toBe('THE RIM GAVE WAY');
    expect([G.lives, R.holeCount(G)]).toEqual([2, 0]);
  });
  it('a part of a lane is rounded up', () => {
    const G = quiet(); G.tube = { ...G.tube, n: 13 };
    expect(R.holesMax(G)).toBe(4);
  });
  it('gives way even while the craft is safe', () => {
    const G = quiet(); G.safeT = 2; holes(G, 4); run(G, 1);
    expect(G.lives).toBe(2);
  });
  it('another death with that much of the rim holed mends it at no extra cost', () => {
    const G = quiet(); holes(G, 4); enemy(G, 'M', 2, 0.001); run(G, 1);
    expect([G.lives, R.holeCount(G)]).toEqual([2, 0]);
  });
});

describe('level end', () => {
  const finish = (level: number, set: (G: ReturnType<typeof quiet>) => void = () => {}) => {
    const G = quiet(level); G.nextGroup = G.spec.groups.length; set(G);
    return { G, clear: of(run(G, 1), 'clear')[0] };
  };
  it('whole cloth pays 500 + 100 × level', () => {
    const { G, clear } = finish(3);
    expect([clear.bonus, G.score]).toEqual([800, 800]);
  });
  it('a hole, or a rim that once collapsed, pays nothing', () => {
    expect(finish(3, G => { G.holes[0] = true; }).clear.bonus).toBe(0);
    expect(finish(3, G => { G.collapsed = true; }).clear.bonus).toBe(0);
  });
  it('waits for the last enemy', () => {
    expect(finish(1, G => { enemy(G, 'M', 8, 0.9); }).clear).toBeUndefined();
  });
  it('is checked when the craft comes back from a death', () => {
    const G = quiet(); G.nextGroup = G.spec.groups.length; enemy(G, 'M', 2, 0.001);
    expect(of(run(G, 60), 'clear')).toHaveLength(1);
  });
  it('brings a new tube: no holes, no spits, the craft at its start', () => {
    const { G } = finish(1, G => { G.holes[0] = true; G.craft.lane = 9; });
    run(G, 130);
    expect([G.level, G.tube.name, G.craft.lane, R.holeCount(G), G.spits.length, G.mode]).toEqual([2, 'Drop', G.tube.start, 0, 0, 'play']);
  });
});
