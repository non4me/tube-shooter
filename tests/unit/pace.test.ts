// The picture's pace: density goes down when frames are late for two seconds, and never to and fro.
import { describe, expect, it } from 'vitest';
import { makePace } from '../../src/pace';
import { tune } from './rules/helpers';

/** Plays for some seconds; ms(density) is how long a frame takes. Gives the changes. */
const play = (pace: ReturnType<typeof makePace>, seconds: number, ms: (density: number, i: number) => number) => {
  const changes: number[] = [];
  for (let t = 0, i = 0; t < seconds; i++) { const dt = ms(pace.density, i) / 1000; t += dt; const d = pace.frame(dt); if (d) changes.push(Number(d.toFixed(2))); }
  return changes;
};

describe('the pace', () => {
  it('on time: nothing changes, an odd late frame or not', () => expect(play(makePace(tune), 60, (_, i) => i % 10 ? 16.7 : 33)).toEqual([]));
  it('late for two seconds: one step down, and it stays there once that is enough', () => expect(play(makePace(tune), 120, d => d > 0.9 ? 33 : 16.7)).toEqual([0.8]));
  it('late still, but better: two steps, never more', () => expect(play(makePace(tune), 120, d => 60 * d * d)).toEqual([0.8, 0.64]));
  it('a step that does not help is taken back once, and then it rests for good', () => expect(play(makePace(tune), 300, () => 33.3)).toEqual([0.8, 1]));
  it('less than two seconds late is no reason', () => expect(play(makePace(tune), 2, () => 33)).toEqual([]));
  it('a stall does not count, and a pause forgets', () => {
    const p = makePace(tune); expect(play(p, 30, () => 400)).toEqual([]);
    for (let i = 0; i < 20; i++) { expect(play(p, 1.5, () => 33)).toEqual([]); p.rest(); }
  });
});
