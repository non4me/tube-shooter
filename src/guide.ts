// Where a prompt's arrow points (design/numbers.md section 9): worked out from the rules' state, drawn by screens.ts.
import { Geo } from './game/geo';
import type { State } from './game/types';

/** An arrow along the rim: from a lane, which way, how many lanes on. */
export interface Arrow { from: number; way: number; lanes: number }

/** From the craft to the lane of the enemy nearest the rim; null when it stands there already, or the tube is empty. */
export function toEnemy(G: State): Arrow | null {
  const e = G.enemies.filter(e => !e.landed).sort((a, b) => a.d - b.d)[0]; if (!e) return null;
  const k = Geo.delta(G.tube, G.craft.lane, e.lane).d;
  return k ? { from: G.craft.lane, way: Math.sign(k), lanes: Math.abs(k) } : null;
}
/** The sweep that catches most of those no deeper than depth (they climb on while the hand sweeps): from the pin, or from the craft; clockwise on a tie. Null when none would be caught. */
export function sweep(G: State, reach: number, depth: number): Arrow | null {
  const from = G.thread ? G.thread.pin : G.craft.lane, seen = G.enemies.filter(e => !e.landed && e.d <= depth).map(e => e.lane);
  let best: Arrow | null = null, most = 0;
  for (const way of G.thread && G.thread.off ? [Math.sign(G.thread.off)] : [1, -1]) {
    let count = 0;
    for (let k = 0; k < reach; k++) {
      const lane = Geo.lane(G.tube, from + way * k); if (lane < 0) break;
      const here = seen.filter(l => l === lane).length; count += here;
      if (here && k && count > most) { most = count; best = { from, way, lanes: k }; }
    }
  }
  return best;
}
