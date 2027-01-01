// Keys, mouse and one thumb (design/numbers.md section 3): what they hold now, and the command the
// rules get in each step. What a press does to the screens comes in through listen().
import { tune } from './config';
import type { Command, NetAct } from './game/types';
import { app, buttonAt, finePointer, look, sound, type Layout } from './session';

/** What the input asks of the screens and the window. */
export interface Actions { act(id: string): void; pause(): void; startRun(): void; fit(): void }
type Way = 'left' | 'right' | 'up' | 'down';

const DIRS: Record<string, Way> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
const WAYS: Record<Way, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const FIRE = ['Space', 'KeyZ', 'KeyJ'], NET = ['KeyX', 'KeyK'];

const held = new Set<string>();       // codes down
const keys = {
  dirs: [] as { c: string; name: Way }[], // direction keys down in order
  fresh: null as Way | null,
  steer: null as { name: Way; way: number } | null,
  lastKeyMove: null as { name: Way; way: number } | null,
};
const keyMemory: Partial<Record<Way, { way: number; until: number }>> = {};
export const mouse = { x: 0, y: 0, seen: false, on: false, wake: null as [number, number] | null, at: undefined as [number, number] | undefined, left: false, right: false };
let target: number | null = null;     // the pointer's lane
const thumb = { id: null as number | null, x: 0, y: 0, x0: 0, y0: 0, t: 0, at: 0, moved: false, fire: false, dx: 0, dy: 0, lifted: '' as '' | 'end' | 'clear', button: null as string | null };
let lastTouch = -1e9;                 // ms; browsers imitate a mouse after a touch
let netQueue: NetAct[] = [];
let actions: Actions;
const near = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

const mouseMain = () => !window.matchMedia || matchMedia('(pointer: fine)').matches; // the main pointer is a mouse: a touch never takes the layout from it
function setMode(m: Layout): void { if (app.mode === m) return; app.mode = m; mouse.seen = mouse.seen && m === 'mouse'; actions.fit(); }

/** The newest direction key still down is read as a new press. */
export function pressAgain(): void { if (keys.dirs.length) keys.fresh = keys.dirs[keys.dirs.length - 1].name; }
/** The layout changed or the run began: the pointer's lane is forgotten. */
export function forgetTarget(): void { target = null; }
/** The net is let go without dropping, as the screen stops. */
export function holdNet(): void { netQueue = ['let']; mouse.right = false; }
/** A new run: nothing is carried over but the keys still held. */
export function freshRun(): void {
  target = null; netQueue = []; thumb.id = null; thumb.fire = false; thumb.dx = thumb.dy = 0; thumb.lifted = 'clear'; keys.fresh = null; keys.steer = null; keys.lastKeyMove = null;
  pressAgain();
}
/** A new tube. */
export function newTube(): void {
  target = null; keys.lastKeyMove = null; for (const k in keyMemory) delete keyMemory[k as Way]; if (keys.dirs.length && !mouse.on) keys.fresh = keys.dirs[keys.dirs.length - 1].name;
}
/** The craft moved one lane: remember it when a key made the move. */
export function moved(cmd: Command, dir: number): void { keys.lastKeyMove = cmd.dir ? { name: keys.steer!.name, way: dir } : null; }
/** A step in which the craft takes no orders: the net needs a new press. */
export function ignore(): void {
  if (!keys.dirs.length) keys.fresh = null;
  netQueue = []; thumb.dx = thumb.dy = 0; thumb.lifted = 'clear';
}

function keysSteer(): void { mouse.on = false; mouse.wake = [mouse.x, mouse.y]; target = null; }
function pressDir(name: Way): void { keys.fresh = name; keysSteer(); }
function letGo(): void { // focus lost: every held input counts as let go, without dropping the net
  held.clear(); keys.dirs = []; keys.fresh = null; keys.steer = null; mouse.left = mouse.right = false; thumb.id = null; thumb.fire = false; thumb.dx = thumb.dy = 0; thumb.lifted = 'clear'; netQueue = ['let'];
}
/** True for a mouse that is there; false for one the browser imitates after a touch or sends without movement. */
function realMouse(e: MouseEvent, pressed?: boolean): boolean {
  if (e.timeStamp - lastTouch < 1000) return false;
  const went = mouse.at && (mouse.at[0] !== e.clientX || mouse.at[1] !== e.clientY); mouse.at = [e.clientX, e.clientY];
  if (went || pressed) { app.mouseShown = true; if (app.mode === 'touch') { setMode('mouse'); app.device = 'mouse'; } }
  return app.mode === 'mouse';
}
function mouseMoved(x: number, y: number): void {
  mouse.x = x; mouse.y = y;
  if (!mouse.on && (!mouse.wake || near(x, y, mouse.wake[0], mouse.wake[1]) >= tune.pointerWakePx)) { mouse.on = true; app.device = 'mouse'; keys.steer = null; }
  mouse.seen = true;
}
const touchOf = (e: TouchEvent): Touch | null => { for (const t of e.changedTouches) if (t.identifier === thumb.id) return t; return null; };
function follow(t: Touch): void {
  thumb.dx += t.clientX - thumb.x; thumb.dy += t.clientY - thumb.y; thumb.x = t.clientX; thumb.y = t.clientY;
  if (near(t.clientX, t.clientY, thumb.x0, thumb.y0) >= tune.tapMove) thumb.moved = true;
}
function lift(e: TouchEvent, cancelled: boolean): void {
  sound.start(); lastTouch = e.timeStamp; const t = touchOf(e); if (!t) return;
  if (!cancelled) follow(t); // the last stretch of a quick sweep counts too
  const onButton = thumb.button && !thumb.moved;
  if (!onButton) netQueue.push(cancelled ? 'let' : !thumb.moved && e.timeStamp - thumb.at < tune.tapTime * 1000 ? 'tap' : 'lift'); // by the events' own time: a slow frame must not turn a tap into a hold
  thumb.id = null; thumb.fire = false; thumb.lifted = cancelled ? 'clear' : 'end';
  if (onButton && !cancelled && app.scene === 'play') actions.act(thumb.button!);
}

/** Takes the page's events. */
export function listen(to: Actions): void {
  actions = to;
  if (finePointer.addEventListener) finePointer.addEventListener('change', () => { if (finePointer.matches) { setMode('mouse'); app.device = 'mouse'; } else app.mouseShown = false; }); // plugged in or taken away
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    sound.start();
    const c = e.code;
    if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
    if (e.repeat || held.has(c)) return;
    if (!c || /^(Shift|Control|Alt|Meta|Audio|Volume|Browser|Power)/.test(c)) return; // no key of a game
    setMode('mouse'); held.add(c); app.device = 'keys';
    if (c === 'KeyM') { actions.act('sound'); return; }
    if (c === 'KeyN') { actions.act('music'); return; }
    if (c === 'KeyF') { actions.act('flash'); return; }
    if (DIRS[c]) { keys.dirs.push({ c, name: DIRS[c] }); if (app.scene === 'play') pressDir(DIRS[c]); return; }
    if (app.scene === 'title') { if (c === 'Enter' || c === 'Space') actions.startRun(); }
    else if (app.scene === 'play') {
      if (c === 'KeyP' || c === 'Escape') actions.pause();
      else if (NET.includes(c)) netQueue.push('down');
    } else if (app.scene === 'pause') {
      if (c === 'KeyP' || c === 'Escape') actions.act('resume'); else if (c === 'KeyR') actions.act('restart');
    } else if (app.scene === 'over' && app.sceneT >= tune.overLock) { if (c === 'KeyR' || c === 'Enter') actions.startRun(); }
  });
  addEventListener('keyup', e => {
    const c = e.code; if (!held.delete(c)) return;
    if (NET.includes(c)) netQueue.push('up');
    if (!DIRS[c]) return;
    const top = keys.dirs.length && keys.dirs[keys.dirs.length - 1].c === c;
    keys.dirs = keys.dirs.filter(d => d.c !== c);
    if (!top) return;
    if (keys.steer && keys.steer.name === DIRS[c] && keys.steer.way) keyMemory[DIRS[c]] = { way: keys.steer.way, until: app.now + tune.keyMemory };
    if (keys.dirs.length && !mouse.on) keys.fresh = keys.dirs[keys.dirs.length - 1].name; // the other key is read as a new press
  });
  addEventListener('mousemove', e => { if (realMouse(e)) mouseMoved(e.clientX, e.clientY); });
  addEventListener('mousedown', e => {
    sound.start(); const b = buttonAt(e.clientX, e.clientY); // as it was drawn, before the layout may change
    if (!realMouse(e, true)) return;
    app.device = 'mouse'; mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; if (!mouse.wake) mouse.on = true;
    if (b) { if (e.button === 0) actions.act(b.id); return; }
    if (app.scene === 'title') { if (e.button === 0) { actions.startRun(); mouse.left = true; } return; }
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
    if (right) { mouse.right = true; if (app.scene === 'play') netQueue.push('down'); } else if (e.button === 0) mouse.left = true;
  });
  addEventListener('mouseup', e => {
    if (mouse.right && (e.button === 2 || (e.button === 0 && !mouse.left))) { mouse.right = false; netQueue.push('up'); return; }
    if (e.button === 0) mouse.left = false;
  });
  addEventListener('contextmenu', e => e.preventDefault());
  for (const type of ['dragstart', 'selectstart', 'dblclick', 'gesturestart', 'gesturechange']) addEventListener(type, e => e.preventDefault(), { passive: false }); // no selection; no pinch on iOS
  addEventListener('touchstart', e => {
    sound.start(); e.preventDefault(); app.device = 'touch'; lastTouch = e.timeStamp;
    if (thumb.id !== null && [...e.touches].some(t => t.identifier === thumb.id)) return; // one thumb
    const t = e.changedTouches[0], b = buttonAt(t.clientX, t.clientY); // as it was drawn, before the layout may change
    if (!app.mouseShown && !mouseMain()) setMode('touch'); // a phone that reports a mouse it has not got
    if (b && app.scene !== 'play') { actions.act(b.id); return; }
    if (app.scene === 'title') { actions.startRun(); return; }
    if (app.scene !== 'play') return;
    keysSteer(); keys.steer = null; keys.fresh = null;
    Object.assign(thumb, { id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t: app.now, at: e.timeStamp, moved: false, fire: false, button: b ? b.id : null }); // in play a button waits for the lift: a drag that begins on it steers
  }, { passive: false });
  addEventListener('touchmove', e => {
    e.preventDefault(); lastTouch = e.timeStamp; const t = touchOf(e); if (!t) return;
    follow(t);
  }, { passive: false });
  addEventListener('touchend', e => lift(e, false));
  addEventListener('touchcancel', e => lift(e, true));
  addEventListener('blur', () => { letGo(); if (app.scene === 'play') actions.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { letGo(); if (app.scene === 'play') actions.pause(); } });
}

/** The way round for a direction key, as seen on screen, decided on the press. */
function wayFor(name: Way): number {
  const m = keyMemory[name]; if (m && app.now <= m.until) return m.way;
  const t = app.G.tube.tangents[app.G.craft.lane], dot = t[0] * WAYS[name][0] + t[1] * WAYS[name][1];
  if (Math.abs(dot) >= tune.keyDot) return Math.sign(dot);
  return keys.lastKeyMove && keys.lastKeyMove.name === name ? keys.lastKeyMove.way : 0;
}
function pointerLane(): number { // nearest lane middle, but only when it is clearly nearer than the present one
  const G = app.G;
  if (!mouse.seen || !mouse.on) return -1;
  let nearest = -1, d0 = Infinity; const at = (i: number) => { const p = look.middle(i, 0); return near(p[0], p[1], mouse.x, mouse.y); };
  for (let i = 0; i < G.tube.n; i++) { const d = at(i); if (d < d0) { d0 = d; nearest = i; } }
  if (G.tube.closed && d0 > tune.pointerDeadU * look.U && insideRim()) return target === null ? -1 : target;
  if (target === null || d0 < at(target) * (1 - tune.pointerNearer)) target = nearest;
  return target;
}
function insideRim(): boolean {
  let inside = false; const n = app.G.tube.pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) { const a = look.edge(i, 0), b = look.edge(j, 0); if ((a[1] > mouse.y) !== (b[1] > mouse.y) && mouse.x < (b[0] - a[0]) * (mouse.y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
  return inside;
}
/** What the player asks of the rules in this step. */
export function command(): Command {
  const cmd: Command = { target: -1, net: netQueue, slideClear: thumb.lifted === 'clear', slideEnd: thumb.lifted === 'end' };
  netQueue = [];
  if (keys.fresh) { keys.steer = { name: keys.fresh, way: wayFor(keys.fresh) }; cmd.dir = keys.steer.way; cmd.fresh = true; keys.fresh = null; }
  else if (keys.dirs.length && keys.steer && !mouse.on) cmd.dir = keys.steer.way;
  if (thumb.id !== null || cmd.slideEnd) {
    const t = app.G.tube.tangents[app.G.craft.lane], lane = Math.max(tune.touchLaneMin, Math.min(tune.touchLaneMax, tune.touchLane * Math.min(look.W, look.H)));
    cmd.slide = (thumb.dx * t[0] + thumb.dy * t[1]) / lane; thumb.dx = thumb.dy = 0;
    if (thumb.id === null) { /* lifted: no fire */ } else if (thumb.moved || !thumb.button && app.now - thumb.t >= tune.tapTime) thumb.fire = true;
  } else if (!cmd.dir) cmd.target = pointerLane();
  thumb.lifted = '';
  cmd.fire = mouse.left || thumb.fire || FIRE.some(c => held.has(c));
  return cmd;
}
