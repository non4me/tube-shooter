// A prompt's arrow points where the enemies are.
import { describe, expect, it } from 'vitest';
import { sweep, toEnemy } from '../../src/guide';
import { enemy, landed, quiet } from './rules/helpers';

describe('the way to the enemy', () => {
  it('goes the shorter way to the one nearest the rim, past no landed one', () => {
    const G = quiet(); G.craft.lane = 1; enemy(G, 'M', 11, 0.4); enemy(G, 'M', 4, 0.8); landed(G, 3); expect(toEnemy(G)).toEqual({ from: 1, way: -1, lanes: 2 });
  });
  it('is not shown in its own lane or in an empty tube', () => { const G = quiet(); expect(toEnemy(G)).toBeNull(); enemy(G, 'M', G.craft.lane, 0.5); expect(toEnemy(G)).toBeNull(); });
});
describe('the sweep', () => {
  it('level 1\'s trio: clockwise over three lanes, and none before they are in the net\'s reach', () => { const G = quiet(); G.craft.lane = 5; const all = [5, 6, 7].map(l => enemy(G, 'M', l, 0.7)); expect(sweep(G, 5, 0.6)).toBeNull(); for (const e of all) e.d = 0.6; expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: 1, lanes: 2 }); });
  it('goes the other way when more are there', () => { const G = quiet(); G.craft.lane = 5; for (const l of [6, 4, 3]) enemy(G, 'M', l, 0.5); expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: -1, lanes: 2 }); });
  it('is as long as the thread allows, and none when nothing is in reach', () => { const G = quiet(); G.craft.lane = 5; enemy(G, 'M', 9, 0.5); expect(sweep(G, 4, 0.6)).toBeNull(); expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: 1, lanes: 4 }); });
  it('a thread already stretched keeps its way, from the pin', () => { const G = quiet(); G.thread = { pin: 5, off: -1, held: true, t: 0 }; G.craft.lane = 4; for (const l of [6, 7, 3]) enemy(G, 'M', l, 0.5); expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: -1, lanes: 2 }); });
});
