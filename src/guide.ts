// What a prompt says and where its arrow points (design/numbers.md section 9): worked out from the rules' state, drawn by
// screens.ts. Who does only what is said here loses no life on level 1 (tests/unit/first-minute.test.ts).
import { Geo } from './game/geo';
import type { GameEvent, State, Tune } from './game/types';

/** An arrow along the rim: from a lane, which way, how many lanes on. */
export interface Arrow { from: number; way: number; lanes: number }

/** The climbing enemy nearest the rim. Left out is one in another lane and no deeper than late: who sets out now only meets it there. */
const nearest = (G: State, late: number) => G.enemies.filter(e => !e.landed && (e.lane === G.craft.lane || e.d > late)).sort((a, b) => a.d - b.d)[0];
/** From the craft to the lane of the enemy nearest the rim; null when it stands there already, or the tube is empty. */
export function toEnemy(G: State, late = 0): Arrow | null {
  const e = nearest(G, late); if (!e) return null;
  const k = Geo.delta(G.tube, G.craft.lane, e.lane).d;
  return k ? { from: G.craft.lane, way: Math.sign(k), lanes: Math.abs(k) } : null;
}
/** The sweep that catches most of those no deeper than depth (they climb on while the hand sweeps): from the pin, or from a lane (the craft's); clockwise on a tie. Null when it would catch fewer than least. */
export function sweep(G: State, reach: number, depth: number, least = 1, start = G.craft.lane): Arrow | null {
  const from = G.thread ? G.thread.pin : start, seen = G.enemies.filter(e => !e.landed && e.d <= depth).map(e => e.lane);
  let best: Arrow | null = null, most = least - 1;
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

/** What the player has shown to know; kept until the page is reloaded. */
export interface Learned { move: number; fire: boolean; net: boolean }
/** Counts what just happened as learned. One lane dropped on luck is not yet a net. */
export function learn(learned: Learned, e: GameEvent): void {
  if (e.type === 'move') learned.move++;
  if (e.type === 'kill') learned.fire = true;
  if (e.type === 'drop' && e.n && e.lanes.length > 1) learned.net = true;
}

/** ask: what the hand should do. words, one a line; at: the one that is due now, or -1. */
export interface Prompt { ask: 'move' | 'fire' | 'net' | 'drop'; words: string[]; at: number; way: Arrow | null }
/** The one prompt due now, or null. device: whose button it names. */
export function prompt(G: State, learned: Learned, device: 'mouse' | 'keys' | 'touch', tune: Tune): Prompt | null {
  if (G.mode !== 'play') return null;
  const touch = device === 'touch', th = G.thread, near = nearest(G, tune.promptLate), laid = th ? Math.abs(th.off) + 1 : 0;
  const reach = Math.min(tune.promptThread, G.spool + laid), depth = tune.netDepth + tune.promptLead, lesson = learned.move >= tune.promptMoves && learned.fire && !learned.net && G.trioSeen;
  const net = (at: number, way: Arrow | null): Prompt => ({ ask: 'net', words: touch ? ['TAP,', 'SWEEP,', 'LIFT'] : ['HOLD,', 'SWEEP,', 'LET GO'], at, way });
  const fire = (): Prompt => ({ ask: 'fire', words: ['HOLD', 'TO FIRE'], at: -1, way: toEnemy(G, tune.promptLate) });
  if (th) { // the gun is dead: nothing else may be asked for
    const inHand = th.held || touch && th.off !== 0;
    const close = G.level <= tune.promptLevels && near && near.d <= tune.promptHelp;
    if (learned.net && (inHand || !close && (th.off || th.t < tune.promptStray))) return null; // someone who knows nets is at work
    const way = lesson && (th.held || touch) ? sweep(G, reach, depth) : null, late = near && near.lane === G.craft.lane && near.d <= tune.promptDrop;
    if (way && !late) return net(G.craft.lane === Geo.lane(G.tube, way.from + way.way * way.lanes) ? 2 : 1, way);
    return { ask: 'drop', words: inHand && laid >= tune.netMin ? [touch ? 'LIFT' : 'LET GO', 'TO DROP'] : [touch ? 'TAP' : 'PRESS', 'AGAIN', 'TO DROP'], at: -1, way: null };
  }
  if (learned.move < tune.promptMoves && near?.lane !== G.craft.lane) return { ask: 'move', words: [touch ? 'DRAG' : 'MOVE'], at: -1, way: toEnemy(G, tune.promptLate) };
  if (!learned.fire || learned.move < tune.promptMoves) return fire();
  if (lesson && near && G.spool >= tune.promptThread && near.d > tune.promptStart) {
    const way = sweep(G, reach, depth, 2); if (way) return net(0, way);
    if (near.d > depth && sweep(G, reach, 1, 2, near.lane)) return { ask: 'net', words: ['LET THEM', 'CLIMB'], at: -1, way: toEnemy(G, tune.promptLate) };
  }
  return G.level <= tune.promptLevels && near && near.d <= tune.promptHelp ? fire() : null; // the first level never leaves a newcomer alone with one that gets close
}
