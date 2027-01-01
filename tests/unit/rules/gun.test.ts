// design/numbers.md section 4: the gun.
import { describe, expect, it } from 'vitest';
import { enemy, landed, of, press, quiet, run } from './helpers';

describe('gun', () => {
  it('held fire shoots every 0.10 s, at most 4 in flight', () => {
    const G = quiet();
    expect(of(run(G, 31, { fire: true }), 'shot').map(e => e.at)).toEqual([0, 6, 12, 18]);
    expect(G.shots).toHaveLength(4);
    expect(of(run(G, 30, { fire: true }), 'shot').length).toBeGreaterThan(0); // the first left at d = 1
  });
  it('a shot hits the first enemy in its lane only, and is gone', () => {
    const G = quiet(), far = enemy(G, 'M', 2, 0.8), nearer = enemy(G, 'M', 2, 0.5);
    run(G, 1, { fire: true }); run(G, 20);
    expect(G.enemies).toEqual([far]);
    expect(G.enemies).not.toContain(nearer);
    expect(G.shots).toHaveLength(0);
  });
  it('shots do not touch spits', () => {
    const G = quiet(); G.spits.push({ id: 99, lane: 2, d: 0.6, pd: 0.6 });
    run(G, 1, { fire: true }); run(G, 40);
    expect(G.spits).toHaveLength(1);
  });
  it('a landed enemy on both sides gets a side shot each, instead of a shot down the lane', () => {
    const G = quiet(); landed(G, 1); landed(G, 3);
    const seen = run(G, 1, { fire: true });
    expect(of(seen, 'sideshot')[0].to).toEqual([1, 3]);
    expect(of(seen, 'shot')).toHaveLength(0);
    expect(of(seen, 'kill')).toHaveLength(2);
  });
  it('a side shot looks across holes', () => {
    const G = quiet(); G.holes[3] = true; landed(G, 4);
    expect(of(run(G, 1, { fire: true }), 'kill')).toHaveLength(1);
  });
  it('a side shot ignores the limit of 4 in flight', () => {
    const G = quiet(); run(G, 19, { fire: true }); landed(G, 3);
    expect(of(run(G, 6, { fire: true }), 'sideshot')).toHaveLength(1);
  });
  it('the gun is dead while a thread is out; shots in flight go on', () => {
    const G = quiet(); run(G, 1, { fire: true }); press(G, 'tap');
    const before = G.shots[0].d;
    expect(of(run(G, 10, { fire: true }), 'shot')).toHaveLength(0);
    expect(G.shots[0].d).toBeGreaterThan(before);
  });
});
