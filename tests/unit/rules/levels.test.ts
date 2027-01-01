// design/numbers.md section 8: levels, groups, and the mirrored tubes after level 10.
import { describe, expect, it } from 'vitest';
import { Geo } from '../../../src/game/geo';
import { DT, R, TABLES, enemy, of, run } from './helpers';

const start = (level = 1, seed = 1) => { const G = R.create(seed); if (level > 1) R.loadLevel(G, level); return G; };
const sizes = (L: number) => R.levelSpec(L).groups.join('').length;

describe('levels 1 to 10', () => {
  it('f, gap, spits in flight and the number of enemies are the table\'s', () => {
    const rows = Array.from({ length: 10 }, (_, i) => { const s = R.levelSpec(i + 1); return [s.f, s.gap, s.spits, sizes(i + 1)]; });
    expect(rows).toEqual([[1, 2.2, 0, 18], [1.2, 2.05, 2, 25], [1.36, 1.95, 2, 29], [1.5, 1.8, 3, 40], [1.66, 1.6, 3, 40], [1.8, 1.3, 4, 47], [1.9, 1.2, 4, 49], [1.95, 1.25, 5, 56], [1.98, 1.3, 5, 66], [2, 1.4, 6, 76]]);
  });
});

describe('groups', () => {
  it('the first comes 1.0 s into the level', () => {
    const G = start(2);
    expect(of(run(G, 61), 'group')[0].at).toBe(59);
  });
  it('its members take neighbouring lanes up the index, 0.2 s apart', () => {
    const G = start(1); G.nextGroup = 2; G.spec.place = {}; G.groupT = 100;
    const seen = run(G, 30), spawns = of(seen, 'spawn'), first = of(seen, 'group')[0].first;
    expect(spawns.map(s => s.lane)).toEqual([0, 1, 2].map(k => (first + k) % 12));
    expect(spawns.map(s => s.at)).toEqual([0, 12, 24]);
  });
  it('the next comes gap seconds after the last began', () => {
    const G = start(2), far = [] as number[];
    const seen = run(G, 400, () => { for (const e of G.enemies) { e.d = 1; if (!far.includes(e.id)) far.push(e.id); } return {}; });
    const at = of(seen, 'group').map(e => e.at);
    expect((at[1] - at[0]) * DT).toBeCloseTo(2.05, 1);
  });
  it('or 0.5 s after the tube is empty', () => {
    const G = start(2);
    const seen = run(G, 200, () => { G.enemies = []; return {}; }), at = of(seen, 'group').map(e => e.at);
    expect((at[1] - at[0]) * DT).toBeCloseTo(0.5, 1);
  });
  it('with 16 alive or arriving the next one waits', () => {
    const G = start(2); for (let i = 0; i < 16; i++) enemy(G, 'M', 8, 1);
    expect(of(run(G, 100), 'group')).toHaveLength(0);
    G.enemies.pop();
    expect(of(run(G, 1), 'group')).toHaveLength(1);
  });
  it('a group starts at least 3 lanes from the last one', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const G = start(2, seed), seen = run(G, 400, () => { G.enemies = []; return {}; }), first = of(seen, 'group').map(e => e.first);
      for (let i = 1; i < first.length; i++) expect(Math.abs(Geo.delta(G.tube, first[i - 1], first[i]).d)).toBeGreaterThanOrEqual(3);
    }
  });
  it('a group on an open rim fits on it', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const G = start(3, seed);
      for (const s of of(run(G, 600, () => { G.enemies = []; return {}; }), 'spawn')) expect(s.lane).toBeGreaterThanOrEqual(0);
    }
  });
  it('level 1: group 1 starts 2 lanes up from the craft, group 3 on the craft\'s lane then', () => {
    const G = start(1);
    const seen = run(G, 500, () => { G.enemies = []; if (G.nextGroup === 2) G.craft.lane = 9; return {}; }), first = of(seen, 'group').map(e => e.first);
    expect([first[0], first[2]]).toEqual([4, 9]);
  });
  it('the same seed gives the same level', () => {
    const lanes = (seed: number) => of(run(start(2, seed), 600), 'spawn').map(e => e.lane);
    expect(lanes(7)).toEqual(lanes(7));
    expect(lanes(7)).not.toEqual(lanes(8));
  });
});

describe('after level 10', () => {
  it('f, gap and spits go on growing to their limits', () => {
    const of3 = (L: number) => { const s = R.levelSpec(L); return [Number(s.f.toFixed(2)), Number(s.gap.toFixed(2)), s.spits]; };
    expect([of3(11), of3(14), of3(60)]).toEqual([[2.04, 1.32, 6], [2.16, 1.08, 7], [2.8, 0.75, 8]]);
  });
  it('the groups are those of levels 8 to 10 in turn, then min(k, 10) more', () => {
    const groups = (L: number) => R.levelSpec(L).groups.join(' ');
    const late = (row: number) => TABLES.levels[row].groups.split(' ').map((g, i) => i === 5 || i === 13 ? 'C' : i === 2 || i === 8 || i === 12 || i === 16 ? 'E' + g.slice(1) : g).join(' '); // as from level 7
    expect(groups(11)).toBe(late(7) + ' MMM');
    expect(groups(16)).toBe(late(9) + ' MMM SMS WL MLM SWS MMM');
    expect(groups(25)).toBe(late(9) + ' MMM SMS WL MLM SWS MMM SMS WL MLM SWS');
  });
  it('the shapes come round again, mirrored on 11 to 20 and plain again on 21', () => {
    expect([1, 11, 21].map(L => [start(L).tube.name, start(L).tube.mirrored])).toEqual([['Hive', false], ['Hive', true], ['Hive', false]]);
  });
});

describe('a mirrored tube', () => {
  it.each(TABLES.tubes.map((t, i) => [t.name, i] as const))('%s: x and V turned over, the index still rising the same way round', (_, i) => {
    const a = Geo.tube(TABLES.tubes, i, false), b = Geo.tube(TABLES.tubes, i, true);
    expect(b.v).toEqual([-a.v[0], a.v[1]]);
    expect(b.pts).toEqual(a.pts.map(p => [-p[0], p[1]]).reverse());
    const turn = (t: typeof a) => Math.sign(t.pts.reduce((s, p, k) => { const q = t.pts[(k + 1) % t.pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
    if (a.closed) expect(turn(b)).toBe(turn(a));
    // the start is the same place seen in the mirror
    expect(b.mids[b.start][0]).toBeCloseTo(-a.mids[a.start][0], 10);
    expect(b.mids[b.start][1]).toBeCloseTo(a.mids[a.start][1], 10);
  });
});
