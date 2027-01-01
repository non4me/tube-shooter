// design/numbers.md section 6: each enemy's life.
import { describe, expect, it } from 'vitest';
import { DT, enemy, go, landed, of, press, quiet, run } from './helpers';

describe('all kinds', () => {
  it.each([['M', 0.17], ['L', 0.20], ['S', 0.17], ['W', 0.10]] as const)('%s climbs %f a second times f', (kind, speed) => {
    const G = quiet(2), e = enemy(G, kind, 5, 1); // level 2: f = 1.2
    run(G, 60);
    expect(e.d).toBeCloseTo(1 - speed * 1.2, 10);
  });
  it('at the rim in the craft\'s lane it takes a life and is gone', () => {
    const G = quiet(); enemy(G, 'M', 2, 0.001);
    expect(of(run(G, 1), 'death')[0].cause).toBe('REACHED AT THE RIM');
    expect([G.lives, G.enemies.length]).toEqual([2, 0]);
  });
  it.each([['M', 1.5], ['L', 1.5], ['S', 1], ['W', 2]] as const)('%s lands elsewhere and gnaws %f s over f to a hole, for no points', (kind, gnaw) => {
    const G = quiet(2), e = enemy(G, kind, 5, 0.0001, { round: 3 }); // a lacewing with its rounds done
    run(G, 1);
    expect([e.landed, e.d]).toEqual([true, 0]);
    const seen = run(G, 600);
    expect(of(seen, 'hole')[0].at).toBe(Math.ceil(gnaw / 1.2 / DT - 1e-6) - 1);
    expect([G.holes[5], G.enemies.length, G.score]).toEqual([true, 0, 0]);
  });
  it('a landed enemy is out of reach of shots down its lane', () => {
    const G = quiet(); const e = landed(G, 6); G.shots.push({ id: 90, lane: 6, d: 0, pd: 0 });
    run(G, 5);
    expect(G.enemies).toContain(e);
  });
  it('with no room at d 0.25 it stops climbing and sidesteps to a whole lane', () => {
    const G = quiet(); G.holes[6] = G.holes[7] = true; const e = enemy(G, 'M', 6, 0.25);
    run(G, 40);
    expect([e.lane, e.d < 0.25]).toEqual([5, true]);
  });
});

describe('lacewing', () => {
  it('hovers at 0.5, and three times lights up 0.6 s, spits, and steps toward the craft', () => {
    const G = quiet(2); const e = enemy(G, 'L', 5, 0.5001); // the Drop: the craft is at lane 0
    const seen = run(G, 400);
    const light = of(seen, 'light'), spit = of(seen, 'spit'), f = 1.2;
    expect(light).toHaveLength(3);
    expect(light[0].time).toBeCloseTo(0.6 / f, 10);
    expect(spit.map(s => s.lane)).toEqual([5, 4, 3]);
    expect(spit[0].d).toBe(0.5);
    expect((spit[0].at - light[0].at) * DT).toBeCloseTo(0.6 / f, 1);
    expect((light[1].at - spit[0].at) * DT).toBeCloseTo(1.0 / f + 0.3, 1); // rests while it steps
    expect(e.d).toBeLessThan(0.5); // then climbs on
  });
  it("with the level's spits already in flight it skips the spit and does the rest", () => {
    const G = quiet(); const e = enemy(G, 'L', 7, 0.5); // level 1 allows none
    const seen = run(G, 100);
    expect(of(seen, 'spit')).toHaveLength(0);
    expect(e.lane).toBe(6);
  });
});

describe('spit', () => {
  it('flies at 0.55 × (1 + f) / 2 a second', () => {
    const G = quiet(2); G.spits.push({ id: 90, lane: 8, d: 1, pd: 1 });
    run(G, 60);
    expect(G.spits[0].d).toBeCloseTo(1 - 0.55 * 1.1, 10);
  });
  it("at the rim it takes a life in the craft's lane and is nothing elsewhere", () => {
    const G = quiet(); G.spits.push({ id: 90, lane: 8, d: 0.001, pd: 0.001 });
    run(G, 1);
    expect([G.lives, G.spits.length]).toEqual([3, 0]);
    G.spits.push({ id: 91, lane: 2, d: 0.001, pd: 0.001 });
    expect(of(run(G, 1), 'death')[0].cause).toBe('HIT BY A SHOT');
  });
});

describe('silverfish', () => {
  const chased = (lane: number, d = 0.6) => {
    const G = quiet(), e = enemy(G, 'S', lane, d);
    G.shots.push({ id: 90, lane, d: d - 0.17, pd: d - 0.17 });
    return { G, e };
  };
  it('steps one lane away from the craft from a shot within 0.18', () => {
    const { G, e } = chased(4); run(G, 1);
    expect(e.lane).toBe(5);
  });
  it('takes the other side when that one is the end of an open rim', () => {
    const G = quiet(3); G.craft.lane = 9; const e = enemy(G, 'S', 11, 0.6); G.shots.push({ id: 90, lane: 11, d: 0.45, pd: 0.45 });
    run(G, 1);
    expect(e.lane).toBe(10);
  });
  it('is ready again 1.0 s after its 0.18 s step, not before', () => {
    const dodgesAt = (wait: number) => {
      const { G, e } = chased(4); run(G, 1); G.shots = []; run(G, wait);
      G.shots = [{ id: 91, lane: 5, d: e.d - 0.17, pd: 0 }]; run(G, 1);
      return e.lane !== 5;
    };
    expect([dodgesAt(12), dodgesAt(62), dodgesAt(74)]).toEqual([false, false, true]);
  });
});

describe('weevil', () => {
  it('takes 5 hits for 200 points, twice over as shot', () => {
    const G = quiet(); const e = enemy(G, 'W', 2, 0.5);
    for (let i = 0; i < 4; i++) { G.shots.push({ id: 100 + i, lane: 2, d: e.d - 0.03, pd: 0 }); run(G, 1); }
    expect([e.hp, G.score]).toEqual([1, 0]);
    G.shots.push({ id: 120, lane: 2, d: e.d - 0.03, pd: 0 }); run(G, 1);
    expect([G.enemies.length, G.score]).toEqual([0, 400]);
  });
  it('each hit pushes it back 0.04, never past 0.95', () => {
    const G = quiet(); const e = enemy(G, 'W', 2, 0.5);
    G.shots.push({ id: 90, lane: 2, d: 0.47, pd: 0.47 }); run(G, 1);
    expect(e.d).toBeCloseTo(0.54 - 0.10 * DT, 10);
    e.d = 0.94; G.shots = [{ id: 91, lane: 2, d: 0.91, pd: 0.91 }]; run(G, 1);
    expect(e.d).toBeCloseTo(0.95 - 0.10 * DT, 10);
  });
  it('one net takes it whole', () => {
    const G = quiet(); press(G, 'tap'); go(G, 1); enemy(G, 'W', 3, 0.5); press(G, 'down');
    expect([G.enemies.length, G.score]).toEqual([0, 200]);
  });
});
