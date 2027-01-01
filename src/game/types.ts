// The rules' types: tables, state, commands and events. No browser in src/game/.

/** A tuning value's name, as in data/config.json. */
export type TuneKey = keyof typeof import('../../data/config.json');
/** Live tuning values: tune.shotSpeed is the value now, not a copy. */
export type Tune = { readonly [K in TuneKey]: number };

export type KindId = 'M' | 'L' | 'S' | 'W' | 'E' | 'C';
export type Brain = 'climb' | 'hover' | 'dodge' | 'lure' | 'hang';
export type Point = [number, number];

/** A line of data/tables.json "kinds". The optional numbers belong to one brain, or to a push. */
export interface Kind {
  name: string; brain: Brain; climb: number; hits: number; gnaw: number; points: number; color: string; note: string;
  push?: number; pushMax?: number;
  hoverAt?: number; rounds?: number; light?: number; sidestep?: number; rest?: number;
  sees?: number; ready?: number;
  calm?: number; reach?: number; open?: number; sprint?: number; patience?: number; late?: number;
  hang?: number; warn?: number; fall?: number; eats?: number;
}
export interface TubeDef { name: string; closed: boolean; v: number[]; start: number; pts: string }
export interface LevelDef { f: number; gap: number; spits: number; groups: string; place?: Record<string, number> }
/** From level `from` on, these groups (counted from 1) get a new first letter, or a whole new token. */
export interface Change { from: number; groups: number[]; first?: KindId; token?: string }
export interface Tables {
  tubes: TubeDef[];
  kinds: Record<KindId, Kind>;
  levels: LevelDef[];
  changes: Change[];
  lateFrom: number;
  lateCycle: number;
  lateGroups: string;
}

/** A tube in shape units, screen y down. */
export interface Tube {
  index: number; name: string; mirrored: boolean; closed: boolean; n: number;
  pts: Point[]; v: Point; start: number; mids: Point[]; tangents: Point[]; widths: number[];
}
/** What a level number decides. */
export interface LevelSpec {
  tube: number; mirrored: boolean; f: number; gap: number; spits: number; groups: string[]; place: Record<string, number>;
}

export interface Craft { lane: number; lastDir: number; cool: number; keyMoves: number; slide: number; stopped: number; tautDir: number }
export interface Thread { pin: number; off: number; held: boolean; t: number }
export interface Enemy {
  id: number; kind: KindId; lane: number; d: number; pd: number; hp: number; landed: boolean;
  slideT: number; slideFor: number; slideDir: number;
  /** light, rest: lacewing; wait, open, seek, run, late: earwig; hang, fall: cocoon. */
  phase: '' | 'light' | 'rest' | 'wait' | 'open' | 'seek' | 'run' | 'late' | 'hang' | 'fall'; phaseT: number; phaseFor: number; round: number; readyT: number; gnawT: number; gnawFor: number;
}
/** volley: the three shots of a Triple Reed share it, and count as one in flight. */
export interface Shot { id: number; lane: number; d: number; pd: number; gone?: boolean; volley?: number }
export interface Spit { id: number; lane: number; d: number; pd: number }
export interface Caught { id: number; kind: KindId; lane: number; d: number; hp: number; burst?: boolean }
export interface Net { id: number; lanes: number[]; t: number; d: number; n: number; sum: number; caught: Caught[] }
export interface Pending { kind: KindId; lane: number; t: number }

export type Mode = 'play' | 'dying' | 'change' | 'over';
export type Cause = '' | 'REACHED AT THE RIM' | 'HIT BY A SHOT' | 'THE RIM GAVE WAY';

/** One run. It moves only through step(). */
export interface State {
  seed: number; rng: number; t: number; mode: Mode; modeT: number; cause: Cause;
  level: number; score: number; lives: number; nextExtra: number;
  spool: number; thread: Thread | null; craft: Craft; gunT: number; safeT: number;
  nets: Net[]; nextId: number; bonus: number; hopDir: number;
  biggest: number; moves: number; gunKills: number; netCatches: number;
  spec: LevelSpec; tube: Tube;
  holes: boolean[]; weave: number[]; enemies: Enemy[]; shots: Shot[]; spits: Spit[]; pending: Pending[];
  nextGroup: number; levelT: number; groupT: number; emptyT: number; lastFirst: number;
  collapsed: boolean; trioSeen: boolean;
  /** Seconds of Triple Reed left. */
  reedT: number;
  /** The kind that took the last life by reaching the rim. */
  killer: KindId | '';
  /** Set at a level's end: the next tube is loaded. */
  switched?: boolean;
}

/** The net's button: 'down', 'up' (button or key), 'tap', 'lift' (thumb), 'let' (let go without dropping). */
export type NetAct = 'down' | 'up' | 'tap' | 'lift' | 'let';

/** What the player asks of one step. Every part is optional. */
export interface Command {
  /** -1, 0 or 1 along the rising index, held on the keys. */
  dir?: number;
  /** dir is a new press. */
  fresh?: boolean;
  /** The lane a pointer asks for, or -1. */
  target?: number;
  /** Lanes the thumb moved in this step (a fraction). */
  slide?: number;
  /** The thumb lifted: whole lanes still owed are paid at once. */
  slideEnd?: boolean;
  /** Forget the lanes owed (focus lost). */
  slideClear?: boolean;
  fire?: boolean;
  /** What the net's button did, in order. */
  net?: NetAct[];
}

export interface EventData {
  tube: { level: number };
  taut: { lane: number };
  stretch: { lane: number; laid: number };
  giveback: { lane: number; laid: number };
  move: { lane: number; dir: number };
  extra: object;
  death: { cause: Cause; lane: number };
  over: object;
  back: object;
  dry: object;
  pin: { lane: number };
  drop: { lanes: number[]; n: number; sum: number; kinds: KindId[] };
  mend: { lanes: number[] };
  kill: { kind: KindId; lane: number; d: number; points: number; side: boolean };
  sideshot: { lane: number; to: number[] };
  hit: { kind: KindId; lane: number; d: number };
  shot: { lane: number };
  land: { kind: KindId; lane: number };
  cut: { lanes: number[]; lane: number };
  reach: { kind: KindId; lane: number };
  bounce: { kind: KindId; lane: number };
  hole: { lane: number; kind: KindId };
  light: { id: number; lane: number; time: number };
  /** An earwig opens its pincers: a thread has called it. */
  call: { id: number; lane: number; time: number };
  /** A cocoon is about to fall on these lanes. */
  warn: { lane: number; time: number; lanes: number[] };
  /** A cocoon lets go. */
  fall: { lane: number };
  /** A cocoon at the rim: the lanes newly eaten. */
  eat: { lane: number; lanes: number[] };
  /** Triple Reed begins, or starts again. */
  reed: { lane: number };
  reedEnd: object;
  spit: { lane: number; d: number };
  dodge: { lane: number };
  pass: { lane: number };
  group: { token: string; first: number };
  spawn: { kind: KindId; lane: number };
  clear: { bonus: number; level: number };
  go: { level: number };
  burst: { kind: KindId; lane: number; d: number };
}
export type EventType = keyof EventData;
export type EventOf<T extends EventType> = { type: T } & EventData[T];
/** What happened in a step, for pictures and sound. */
export type GameEvent = { [T in EventType]: EventOf<T> }[EventType];
