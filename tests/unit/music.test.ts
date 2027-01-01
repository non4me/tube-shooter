// design/numbers.md section 10, the music row: layers by level, tempo, and enough change for fifteen minutes.
import { describe, expect, it } from 'vitest';
import { bar, layers, tempo } from '../../src/music';
import { tune } from './rules/helpers';

const line = (n: number, level: number) => JSON.stringify(bar(tune, n, level));
describe('the loom beat', () => {
  it('runs at 96 a minute, 2 more a level, 132 at most', () => expect([1, 2, 10, 19, 40].map(L => tempo(tune, L))).toEqual([96, 98, 114, 132, 132]));
  it('gains the bass at level 3, a plucked line at 6, a drone at 9', () => {
    expect([1, 2, 3, 5, 6, 8, 9].map(L => layers(tune, L).length)).toEqual([3, 3, 4, 4, 5, 5, 6]);
    for (const [L, parts] of [[2, 3], [3, 4], [6, 5], [9, 6]]) expect(new Set(Array.from({ length: 32 }, (_, n) => bar(tune, n, L).map(x => x.part)).flat()).size).toBe(parts);
  });
  it('is the same for the same bar', () => expect(line(37, 9)).toBe(line(37, 9)));
  it('every note is inside its bar and in A minor pentatonic', () => {
    for (let n = 0; n < 400; n++) for (const x of bar(tune, n, 10)) { expect(x.at).toBeGreaterThanOrEqual(0); expect(x.at).toBeLessThan(16); expect([0, 3, 5, 7, 10]).toContain((x.note % 12 + 12) % 12); }
  });
  it('the strings keep below the warnings: bass E1 to A3, pluck no higher than E5', () => {
    for (let n = 0; n < 400; n++) for (const x of bar(tune, n, 10)) { if (x.part === 'bass') { expect(x.note).toBeGreaterThanOrEqual(-29); expect(x.note).toBeLessThanOrEqual(0); } if (x.part === 'pluck') expect(x.note).toBeLessThanOrEqual(19); }
  });
  it('fifteen minutes (400 bars) never repeat a section of 16 bars straight after itself, and hold at least 12 different ones', () => {
    for (const L of [1, 5, 10]) {
      const sections = Array.from({ length: 25 }, (_, s) => Array.from({ length: 16 }, (_, b) => line(s * 16 + b, L)).join());
      sections.forEach((s, i) => { if (i) expect(s).not.toBe(sections[i - 1]); }); expect(new Set(sections).size).toBeGreaterThanOrEqual(12);
    }
  });
});
