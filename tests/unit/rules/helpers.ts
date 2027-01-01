// A quiet tube to set one situation up in. The tests run on the game's own data/ files, so they pin
// design/numbers.md: a deliberate tuning change updates that document and its test together.
import config from '../../../data/config.json';
import tables from '../../../data/tables.json';
import { DT, makeRules } from '../../../src/game/rules';
import type { Command, Enemy, GameEvent, KindId, State, Tables, Tune, TuneKey } from '../../../src/game/types';

export const TABLES = tables as unknown as Tables;
export const tune = Object.fromEntries(Object.entries(config).map(([k, v]) => [k, v.value])) as Record<TuneKey, number> satisfies Tune;
export const R = makeRules(tune, TABLES);
export { DT };

/** Level 1 is the Hive: 12 lanes, closed. Level 3 is the River: 12 lanes, open. No group ever comes by itself. */
export function quiet(level = 1): State {
  const G = R.create(1);
  if (level > 1) R.loadLevel(G, level);
  G.levelT = -1e9;
  return G;
}
export function enemy(G: State, kind: KindId, lane: number, d: number, more: Partial<Enemy> = {}): Enemy {
  const e: Enemy = { id: G.nextId++, kind, lane, d, pd: d, hp: TABLES.kinds[kind].hits, landed: false, slideT: 0, slideFor: 1, slideDir: 0,
    phase: '', phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1, ...more };
  G.enemies.push(e);
  return e;
}
export const landed = (G: State, lane: number, kind: KindId = 'M'): Enemy => enemy(G, kind, lane, 0, { landed: true, gnawFor: 1000 });
/** n steps; cmd may depend on the step. Gives all that happened, each with its step. */
export function run(G: State, n: number, cmd: Command | ((i: number) => Command) = {}): (GameEvent & { at: number })[] {
  const out: (GameEvent & { at: number })[] = [];
  for (let i = 0; i < n; i++) for (const e of R.step(G, typeof cmd === 'function' ? cmd(i) : cmd)) out.push({ ...e, at: i });
  return out;
}
export const of = <T extends GameEvent['type']>(list: (GameEvent & { at: number })[], type: T) =>
  list.filter((e): e is Extract<GameEvent, { type: T }> & { at: number } => e.type === type);
/** One step in the direction, as a new key press. */
export const go = (G: State, dir: number) => run(G, 1, { dir, fresh: true });
export const press = (G: State, ...net: NonNullable<Command['net']>) => run(G, 1, { net });
