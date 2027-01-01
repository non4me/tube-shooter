// A prompt's arrow points where the enemies are.
import { describe, expect, it } from 'vitest';
import { learn, prompt, sweep, toEnemy, type Learned } from '../../src/guide';
import { enemy, landed, press, quiet, run, tune } from './rules/helpers';

describe('the way to the enemy', () => {
  it('goes the shorter way to the one nearest the rim, past no landed one', () => {
    const G = quiet(); G.craft.lane = 1; enemy(G, 'M', 11, 0.4); enemy(G, 'M', 4, 0.8); landed(G, 3); expect(toEnemy(G)).toEqual({ from: 1, way: -1, lanes: 2 });
  });
  it('is not shown in its own lane or in an empty tube', () => { const G = quiet(); expect(toEnemy(G)).toBeNull(); enemy(G, 'M', G.craft.lane, 0.5); expect(toEnemy(G)).toBeNull(); });
});
describe('the prompt', () => {
  const knows = (move = 9, fire = true, net = true): Learned => ({ move, fire, net }), says = (G: ReturnType<typeof quiet>, l: Learned, device: 'mouse' | 'touch' = 'mouse') => prompt(G, l, device, tune)?.words.join(' ') ?? '';
  it('asks for fire, not for more lanes, once the craft stands before the moth', () => { const G = quiet(); enemy(G, 'M', G.craft.lane + 2, 0.8); expect(says(G, knows(0, false, false))).toBe('MOVE'); G.craft.lane += 2; expect(says(G, knows(1, false, false))).toBe('HOLD TO FIRE'); });
  it('speaks of nothing but the drop while a stray thread is out', () => { for (const l of [knows(0, false, false), knows(9, false, false), knows(9, true, false)]) { const G = quiet(); enemy(G, 'M', G.craft.lane, 0.5); press(G, 'down', 'up'); expect([says(G, l), says(G, l, 'touch')]).toEqual(['PRESS AGAIN TO DROP', 'TAP AGAIN TO DROP']); press(G, 'down'); expect(G.thread).toBeNull(); } });
  it('tells someone who knows nets only after a while, and never one who holds the button', () => { const G = quiet(2); press(G, 'down', 'up'); expect(says(G, knows())).toBe(''); run(G, 61); expect(says(G, knows())).toBe('PRESS AGAIN TO DROP'); const H = quiet(2); press(H, 'down'); run(H, 61); expect(says(H, knows())).toBe(''); });
  it('helps again on level 1 only, when one gets close', () => { for (const [level, d, want] of [[1, 0.66, ''], [1, 0.65, 'HOLD TO FIRE'], [2, 0.3, '']] as const) { const G = quiet(level); enemy(G, 'M', G.craft.lane, d); expect(says(G, knows())).toBe(want); } });
  it('leads nobody to a lane where the enemy would be first', () => { const G = quiet(); enemy(G, 'M', G.craft.lane + 1, 0.25); const far = enemy(G, 'M', G.craft.lane + 4, 0.5); expect(prompt(G, knows(), 'mouse', tune)?.way?.lanes).toBe(4); G.enemies.splice(G.enemies.indexOf(far), 1); expect(says(G, knows())).toBe(''); });
  it('takes one lane dropped on luck for no lesson learnt', () => { const l = knows(9, true, false); learn(l, { type: 'drop', lanes: [1], n: 1, sum: 50, kinds: ['M'] }); expect(l.net).toBe(false); learn(l, { type: 'drop', lanes: [1, 2], n: 1, sum: 50, kinds: ['M'] }); expect(l.net).toBe(true); });
});
describe('the sweep', () => {
  it('level 1\'s trio: clockwise over three lanes, and none before they are in the net\'s reach', () => { const G = quiet(); G.craft.lane = 5; const all = [5, 6, 7].map(l => enemy(G, 'M', l, 0.7)); expect(sweep(G, 5, 0.6)).toBeNull(); for (const e of all) e.d = 0.6; expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: 1, lanes: 2 }); });
  it('goes the other way when more are there', () => { const G = quiet(); G.craft.lane = 5; for (const l of [6, 4, 3]) enemy(G, 'M', l, 0.5); expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: -1, lanes: 2 }); });
  it('is as long as the thread allows, and none when nothing is in reach', () => { const G = quiet(); G.craft.lane = 5; enemy(G, 'M', 9, 0.5); expect(sweep(G, 4, 0.6)).toBeNull(); expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: 1, lanes: 4 }); });
  it('a thread already stretched keeps its way, from the pin', () => { const G = quiet(); G.thread = { pin: 5, off: -1, held: true, t: 0 }; G.craft.lane = 4; for (const l of [6, 7, 3]) enemy(G, 'M', l, 0.5); expect(sweep(G, 5, 0.6)).toEqual({ from: 5, way: -1, lanes: 2 }); });
});
