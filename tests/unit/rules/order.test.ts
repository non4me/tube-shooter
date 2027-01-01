// Two things in one step: the step's order decides (craft and net, then shots, enemies, spits, spawns,
// rim collapse, level end). A life lost ends the step (design/numbers.md section 7).
import { describe, expect, it } from 'vitest';
import { R, enemy, go, landed, of, press, quiet, run } from './helpers';

describe('two events in one step', () => {
  const threaded = () => { const G = quiet(); press(G, 'tap'); go(G, 1); go(G, 1); return G; };
  it('a drop comes before an arrival: the enemy is caught, the thread is not cut', () => {
    const G = threaded(); enemy(G, 'M', 3, 0.001);
    const seen = press(G, 'down');
    expect([of(seen, 'drop')[0].n, of(seen, 'cut').length, G.enemies.length]).toEqual([1, 0, 0]);
  });
  it('two arrivals on threaded lanes cut it once, and both land', () => {
    const G = threaded(); enemy(G, 'M', 2, 0.001); enemy(G, 'M', 3, 0.001);
    const seen = run(G, 1);
    expect([of(seen, 'cut').length, of(seen, 'land').length, G.enemies.every(e => e.landed)]).toEqual([1, 2, true]);
  });
  it('a shot comes before an arrival: it saves the life', () => {
    const G = quiet(); enemy(G, 'M', 2, 0.001); G.shots.push({ id: 90, lane: 2, d: 0, pd: 0 });
    run(G, 1);
    expect([G.lives, G.score]).toEqual([3, 100]);
  });
  it('a life lost to an enemy leaves a spit arriving with it no second one, and no spawn', () => {
    const G = quiet(); G.levelT = 100; enemy(G, 'M', 2, 0.001); G.spits.push({ id: 90, lane: 2, d: 0.001, pd: 0.001 });
    const seen = run(G, 1);
    expect([of(seen, 'death').length, of(seen, 'group').length]).toEqual([1, 0]);
  });
  it('the last hole that gives way the rim comes before the level end: no bonus after', () => {
    const G = quiet(); G.nextGroup = G.spec.groups.length; for (let i = 0; i < 5; i++) G.holes[5 + i] = true;
    landed(G, 11).gnawFor = 0.01;
    const first = run(G, 1);
    expect([of(first, 'death')[0].cause, of(first, 'clear').length]).toEqual(['THE RIM GAVE WAY', 0]);
    const later = run(G, 60);
    expect([of(later, 'clear')[0].bonus, R.holeCount(G)]).toEqual([0, 0]);
  });
});
