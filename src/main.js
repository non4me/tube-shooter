// The game: the one-shot's script, carried over as it was. The grow step splits it
// by what the code does and moves it to TypeScript.
import './config.js';
import './rules.js';
import './sound.js';
import './look.js';

'use strict';
// Input, screens and the loop. The rules are in rules.js, the picture in look.js, the sounds in
// sound.js, every number in config.js.
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.shotSpeed is CONFIG.shotSpeed.value
const STEP = 1 / 60;
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 }; // a check may inject one
const canvas = document.getElementById('game');

// ---- What is kept between visits (numbers 9) ------------------------------------------------
const SAVE = 'hollow-loom.v1';
const settings = { sound: true, reduced: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
let best = 0;
try {
  const s = JSON.parse(localStorage.getItem(SAVE) || '{}');
  if (Number.isFinite(s.best)) best = s.best;
  if (typeof s.sound === 'boolean') settings.sound = s.sound;
  if (typeof s.reduced === 'boolean') settings.reduced = s.reduced;
} catch (e) { /* the game runs without it */ }
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ best, sound: settings.sound, reduced: settings.reduced })); } catch (e) { /* refused */ } }

const rules = makeRules(tune, TABLES), look = makeLook(canvas, tune, TABLES, settings), sound = makeSound(tune);
sound.setOn(settings.sound);
addEventListener('tune', () => sound.refresh()); // the tweak panel (an add-on) moved a value
const text = look.text, size = look.textSize, INK = look.INK;
const DIRS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const FIRE = ['Space', 'KeyZ', 'KeyJ'], NET = ['KeyX', 'KeyK'];

// ---- Game and screens' state --------------------------------------------------------------------
let scene = 'title', G, sceneT = 0, now = 0; // now: seconds of steps, the only clock the input uses
let freeze = 0, resumeT = 0, gnawT = 0, newBest = false, events = [];
const learned = { move: 0, fire: false, net: false }; // prompts finished stay away until the page is reloaded
// The mode is the layout (numbers 3): any fine pointer means a mouse, and a mouse comes first. Use corrects a wrong report.
const finePointer = window.matchMedia ? matchMedia('(any-pointer: fine)') : { matches: true };
const mouseMain = () => !window.matchMedia || matchMedia('(pointer: fine)').matches; // the main pointer is a mouse: a touch never takes the layout from it
let mode = finePointer.matches ? 'mouse' : 'touch', mouseShown = false; // mouseShown: a real mouse has moved or clicked
let device = mode;            // the last one used: 'mouse', 'keys' or 'touch'; only the prompts' wording in mouse mode
function setMode(m) { if (mode === m) return; mode = m; mouse.seen = mouse.seen && m === 'mouse'; fit(); }
if (finePointer.addEventListener) finePointer.addEventListener('change', () => { if (finePointer.matches) { setMode('mouse'); device = 'mouse'; } else mouseShown = false; }); // plugged in or taken away
function newSeed() { return Number(params.get('seed')) || tune.seed || ((Date.now() ^ (performance.now() * 1000)) >>> 0) % 2147483647 + 1; }

// ---- Input (numbers 3) ------------------------------------------------------------------------------
const held = new Set();       // codes down
let dirs = [], fresh = null, steer = null, lastKeyMove = null; // direction keys down in order; steer: { name, way }
const keyMemory = {};         // name -> { way, until }
const mouse = { x: 0, y: 0, seen: false, on: false, wake: null, left: false, right: false };
let target = null;            // the pointer's lane
const thumb = { id: null, x: 0, y: 0, x0: 0, y0: 0, t: 0, moved: false, fire: false, dx: 0, dy: 0, lifted: '', button: null };
let lastTouch = -1e9;         // ms; browsers imitate a mouse after a touch
let netQueue = [];            // 'down' 'up' 'tap' 'lift' 'let', in order
const near = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function keysSteer() { mouse.on = false; mouse.wake = [mouse.x, mouse.y]; target = null; }
function pressDir(name) { fresh = name; keysSteer(); }
function letGo() { // focus lost: every held input counts as let go, without dropping the net
  held.clear(); dirs = []; fresh = null; steer = null; mouse.left = mouse.right = false; thumb.id = null; thumb.fire = false; thumb.dx = thumb.dy = 0; thumb.lifted = 'clear'; netQueue = ['let'];
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  sound.start();
  const c = e.code;
  if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
  if (e.repeat || held.has(c)) return;
  if (!c || /^(Shift|Control|Alt|Meta|Audio|Volume|Browser|Power)/.test(c)) return; // no key of a game
  setMode('mouse'); held.add(c); device = 'keys';
  if (c === 'KeyM') { act('sound'); return; }
  if (c === 'KeyF') { act('flash'); return; }
  if (DIRS[c]) { dirs.push({ c, name: DIRS[c] }); if (scene === 'play') pressDir(DIRS[c]); return; }
  if (scene === 'title') { if (c === 'Enter' || c === 'Space') startRun(); }
  else if (scene === 'play') {
    if (c === 'KeyP' || c === 'Escape') pause();
    else if (NET.includes(c)) netQueue.push('down');
  } else if (scene === 'pause') {
    if (c === 'KeyP' || c === 'Escape') act('resume'); else if (c === 'KeyR') act('restart');
  } else if (scene === 'over' && sceneT >= tune.overLock) { if (c === 'KeyR' || c === 'Enter') startRun(); }
});
addEventListener('keyup', e => {
  const c = e.code; if (!held.delete(c)) return;
  if (NET.includes(c)) netQueue.push('up');
  if (!DIRS[c]) return;
  const top = dirs.length && dirs[dirs.length - 1].c === c;
  dirs = dirs.filter(d => d.c !== c);
  if (!top) return;
  if (steer && steer.name === DIRS[c] && steer.way) keyMemory[DIRS[c]] = { way: steer.way, until: now + tune.keyMemory };
  if (dirs.length && !mouse.on) fresh = dirs[dirs.length - 1].name; // the other key is read as a new press
});
/** True for a mouse that is there; false for one the browser imitates after a touch or sends without movement. */
function realMouse(e, pressed) {
  if (e.timeStamp - lastTouch < 1000) return false;
  const went = mouse.at && (mouse.at[0] !== e.clientX || mouse.at[1] !== e.clientY); mouse.at = [e.clientX, e.clientY];
  if (went || pressed) { mouseShown = true; if (mode === 'touch') { setMode('mouse'); device = 'mouse'; } }
  return mode === 'mouse';
}
function moved(x, y) {
  mouse.x = x; mouse.y = y;
  if (!mouse.on && (!mouse.wake || near(x, y, mouse.wake[0], mouse.wake[1]) >= tune.pointerWakePx)) { mouse.on = true; device = 'mouse'; steer = null; }
  mouse.seen = true;
}
addEventListener('mousemove', e => { if (realMouse(e)) moved(e.clientX, e.clientY); });
addEventListener('mousedown', e => {
  sound.start(); const b = buttonAt(e.clientX, e.clientY); // as it was drawn, before the layout may change
  if (!realMouse(e, true)) return;
  device = 'mouse'; mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; if (!mouse.wake) mouse.on = true;
  if (b) { if (e.button === 0) act(b.id); return; }
  if (scene === 'title') { if (e.button === 0) { startRun(); mouse.left = true; } return; }
  const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
  if (right) { mouse.right = true; if (scene === 'play') netQueue.push('down'); } else if (e.button === 0) mouse.left = true;
});
addEventListener('mouseup', e => {
  if (mouse.right && (e.button === 2 || (e.button === 0 && !mouse.left))) { mouse.right = false; netQueue.push('up'); return; }
  if (e.button === 0) mouse.left = false;
});
addEventListener('contextmenu', e => e.preventDefault());
for (const type of ['dragstart', 'selectstart', 'dblclick', 'gesturestart', 'gesturechange']) addEventListener(type, e => e.preventDefault(), { passive: false }); // no selection; no pinch on iOS
const touchOf = e => { for (const t of e.changedTouches) if (t.identifier === thumb.id) return t; return null; };
addEventListener('touchstart', e => {
  sound.start(); e.preventDefault(); device = 'touch'; lastTouch = e.timeStamp;
  if (thumb.id !== null && [...e.touches].some(t => t.identifier === thumb.id)) return; // one thumb
  const t = e.changedTouches[0], b = buttonAt(t.clientX, t.clientY); // as it was drawn, before the layout may change
  if (!mouseShown && !mouseMain()) setMode('touch'); // a phone that reports a mouse it has not got
  if (b && scene !== 'play') { act(b.id); return; }
  if (scene === 'title') { startRun(); return; }
  if (scene !== 'play') return;
  keysSteer(); steer = null; fresh = null;
  Object.assign(thumb, { id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t: now, at: e.timeStamp, moved: false, fire: false, button: b ? b.id : null }); // in play a button waits for the lift: a drag that begins on it steers
}, { passive: false });
addEventListener('touchmove', e => {
  e.preventDefault(); lastTouch = e.timeStamp; const t = touchOf(e); if (!t) return;
  follow(t);
}, { passive: false });
function follow(t) {
  thumb.dx += t.clientX - thumb.x; thumb.dy += t.clientY - thumb.y; thumb.x = t.clientX; thumb.y = t.clientY;
  if (near(t.clientX, t.clientY, thumb.x0, thumb.y0) >= tune.tapMove) thumb.moved = true;
}
function lift(e, cancelled) {
  sound.start(); lastTouch = e.timeStamp; const t = touchOf(e); if (!t) return;
  if (!cancelled) follow(t); // the last stretch of a quick sweep counts too
  const onButton = thumb.button && !thumb.moved;
  if (!onButton) netQueue.push(cancelled ? 'let' : !thumb.moved && e.timeStamp - thumb.at < tune.tapTime * 1000 ? 'tap' : 'lift'); // by the events' own time: a slow frame must not turn a tap into a hold
  thumb.id = null; thumb.fire = false; thumb.lifted = cancelled ? 'clear' : 'end';
  if (onButton && !cancelled && scene === 'play') act(thumb.button);
}
addEventListener('touchend', e => lift(e, false));
addEventListener('touchcancel', e => lift(e, true));
addEventListener('blur', () => { letGo(); if (scene === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { letGo(); if (scene === 'play') pause(); } });

/** The way round for a direction key, as seen on screen, decided on the press. */
function wayFor(name) {
  const m = keyMemory[name]; if (m && now <= m.until) return m.way;
  const t = G.tube.tangents[G.craft.lane], dot = t[0] * WAYS[name][0] + t[1] * WAYS[name][1];
  if (Math.abs(dot) >= tune.keyDot) return Math.sign(dot);
  return lastKeyMove && lastKeyMove.name === name ? lastKeyMove.way : 0;
}
function pointerLane() { // nearest lane middle, but only when it is clearly nearer than the present one
  if (!mouse.seen || !mouse.on) return -1;
  let nearest = -1, d0 = Infinity; const at = i => { const p = look.middle(i, 0); return near(p[0], p[1], mouse.x, mouse.y); };
  for (let i = 0; i < G.tube.n; i++) { const d = at(i); if (d < d0) { d0 = d; nearest = i; } }
  if (G.tube.closed && d0 > tune.pointerDeadU * look.U && insideRim()) return target === null ? -1 : target;
  if (target === null || d0 < at(target) * (1 - tune.pointerNearer)) target = nearest;
  return target;
}
function insideRim() {
  let inside = false; const n = G.tube.pts.length;
  for (let i = 0, j = n - 1; i < n; j = i++) { const a = look.edge(i, 0), b = look.edge(j, 0); if ((a[1] > mouse.y) !== (b[1] > mouse.y) && mouse.x < (b[0] - a[0]) * (mouse.y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
  return inside;
}
/** What the player asks of the rules in this step. */
function command() {
  const cmd = { target: -1, net: netQueue, slideClear: thumb.lifted === 'clear', slideEnd: thumb.lifted === 'end' };
  netQueue = [];
  if (fresh) { steer = { name: fresh, way: wayFor(fresh) }; cmd.dir = steer.way; cmd.fresh = true; fresh = null; }
  else if (dirs.length && steer && !mouse.on) cmd.dir = steer.way;
  if (thumb.id !== null || cmd.slideEnd) {
    const t = G.tube.tangents[G.craft.lane], lane = Math.max(tune.touchLaneMin, Math.min(tune.touchLaneMax, tune.touchLane * Math.min(look.W, look.H)));
    cmd.slide = (thumb.dx * t[0] + thumb.dy * t[1]) / lane; thumb.dx = thumb.dy = 0;
    if (thumb.id === null) { /* lifted: no fire */ } else if (thumb.moved || !thumb.button && now - thumb.t >= tune.tapTime) thumb.fire = true;
  } else if (!cmd.dir) cmd.target = pointerLane();
  thumb.lifted = '';
  cmd.fire = mouse.left || thumb.fire || FIRE.some(c => held.has(c));
  return cmd;
}

// ---- Buttons on the screen: listed again with every picture ---------------------------------------------
let buttons = [];
const buttonAt = (x, y) => buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
function act(id) {
  sound.start();
  if (id === 'sound') { settings.sound = !settings.sound; sound.setOn(settings.sound); save(); }
  if (id === 'flash') { settings.reduced = !settings.reduced; save(); }
  sound.play('button');
  if (id === 'pause' && scene === 'play') pause();
  if (id === 'resume') { scene = 'play'; sceneT = 0; resumeT = tune.resumeTime; if (dirs.length) fresh = dirs[dirs.length - 1].name; }
  if (id === 'restart') { keepBest(); startRun(); }
  if (id === 'again' && sceneT >= tune.overLock) startRun();
}
function pause() { scene = 'pause'; sceneT = 0; netQueue = ['let']; mouse.right = false; }
function keepBest() { newBest = G.score > best; if (newBest) { best = G.score; save(); } }
function startRun() {
  G = rules.create(newSeed()); look.fx.scraps.length = look.fx.pops.length = 0; look.setTube(G);
  scene = 'play'; sceneT = 0; freeze = 0; resumeT = 0; gnawT = 0; target = null; netQueue = []; thumb.id = null; thumb.fire = false; thumb.dx = thumb.dy = 0; thumb.lifted = 'clear'; fresh = null; steer = null; lastKeyMove = null;
  if (dirs.length) fresh = dirs[dirs.length - 1].name;
  look.warm(); sound.play('tube');
}

// ---- What happened: sounds, prompts ------------------------------------------------------------------------
function heard(e, cmd) {
  look.onEvent(e, G); if (events.length < 4000) events.push(e);
  const note = k => TABLES.kinds[k].note;
  switch (e.type) {
    case 'sideshot': case 'shot': sound.play('shot'); break;
    case 'kill': sound.play('kill', { note: note(e.kind) }); learned.fire = true; break;
    case 'bounce': sound.play('kill', { note: note(e.kind) }); break;
    case 'light': sound.play('light', { time: e.time }); break;
    case 'stretch': case 'giveback': sound.play('string', { laid: e.laid }); break;
    case 'drop': sound.play('drop'); if (e.n) { sound.play('catch', { notes: e.kinds.map(note) }); learned.net = true; } if (e.n >= tune.bigCatch && !settings.reduced) freeze = Math.round(tune.freeze / STEP); break;
    case 'move': learned.move++; lastKeyMove = cmd.dir ? { name: steer.name, way: e.dir } : null; break;
    case 'tube': target = null; lastKeyMove = null; for (const k in keyMemory) delete keyMemory[k]; if (dirs.length && !mouse.on) fresh = dirs[dirs.length - 1].name; sound.play('tube'); break;
    case 'over': keepBest(); scene = 'over'; sceneT = 0; sound.play('over'); break;
    case 'land': gnawT = 0; break;
    default: if (sound.SOUNDS[e.type]) sound.play(e.type); // hit dodge spit pin taut dry cut hole mend death extra clear
  }
}
function playStep() {
  if (resumeT > 0) { resumeT -= STEP; return; }
  if (freeze > 0) { freeze--; return; } // the picture holds; what the hands do waits for the next step
  if (G.mode !== 'play') { if (!dirs.length) fresh = null; }
  let cmd = {};
  if (G.mode === 'play') cmd = command(); else { netQueue = []; thumb.dx = thumb.dy = 0; thumb.lifted = 'clear'; } // the net needs a new press
  for (const e of rules.step(G, cmd)) heard(e, cmd);
  look.step(G);
  if (G.mode === 'play' && G.enemies.some(e => e.landed)) { if (gnawT <= 0) { sound.play('crackle'); gnawT = 0.3; } gnawT -= STEP; }
}
function titleState() { // tube 1, the craft, two drifting millers; drawn, never stepped by the rules
  G = rules.create(1); look.setTube(G);
  for (const l of [5, 0]) G.enemies.push({ id: l, kind: 'M', lane: l, d: 0.4, pd: 0.4, hp: 1, slideT: 0, slideFor: 1, slideDir: 0, phase: '' });
}
function step() {
  now += STEP; sceneT += STEP;
  if (scene === 'play') playStep();
  else if (scene === 'over') look.step(null);
  else if (scene === 'title' || scene === 'figures') { look.step(G); G.enemies.forEach((e, i) => { e.pd = e.d; e.d = 0.15 + 0.07 * Math.sin(now * (0.5 + i * 0.13) + i * 2.4); }); }
}

// ---- Screens' pictures ------------------------------------------------------------------------------------------
const ctx = look.ctx;
const buttonH = () => mode === 'touch' ? 54 : 44;
function button(id, label, x, y, o) { // x, y: its centre
  o = o || {}; const s = size(o.big ? 1.15 : 1), h = Math.max(buttonH(), s * 2.2), w = o.w || Math.max(buttonH(), label.length * s * 0.68 + s * 1.8), hot = mouse.seen && device === 'mouse' && mouse.x >= x - w / 2 && mouse.x <= x + w / 2 && mouse.y >= y - h / 2 && mouse.y <= y + h / 2;
  buttons.push({ id, x: x - w / 2, y: y - h / 2, w, h });
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 9); ctx.fillStyle = hot ? '#2B3468' : 'rgba(23,28,58,0.94)'; ctx.fill(); ctx.strokeStyle = o.big ? INK.thread : hot ? INK.notch : '#5A659C'; ctx.lineWidth = o.big ? 2 : 1.4; ctx.stroke();
  ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(201,185,138,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8, 6); ctx.stroke(); ctx.setLineDash([]); // stitched on
  if (label) text(label, x, y + 1, s, INK.text, 'center', 700, 0.5);
  return w;
}
const soundLabel = () => `SOUND: ${settings.sound ? 'ON' : 'OFF'}`, flashLabel = () => `FLASHING: ${settings.reduced ? 'LESS' : 'FULL'}`;
function twoButtons(y, corners) { // corners: out of the tube's way
  const s = size(1), a = 10 * s * 0.68 + s * 1.8, b = 14 * s * 0.68 + s * 1.8, gap = 14, x = look.W / 2 - (a + b + gap) / 2;
  if (corners) { button('sound', soundLabel(), look.pad.left + 24 + a / 2, y, { w: a }); button('flash', flashLabel(), look.W - look.pad.right - 24 - b / 2, y, { w: b }); return; }
  button('sound', soundLabel(), x + a / 2, y, { w: a }); button('flash', flashLabel(), x + a + gap + b / 2, y, { w: b });
}
function veil(a) { ctx.fillStyle = `rgba(7,8,19,${a})`; ctx.fillRect(0, 0, look.W, look.H); }
let logo = null;
function wordmark(s, x, y, px) { // the name, woven: warm silk letters with the weave showing in them
  const key = s + px + look.R; if (!logo || logo.key !== key) {
    const c = look.mk(px * s.length * 0.95 * look.R, px * 1.7 * look.R), g = c.getContext('2d'), w = c.width / look.R, h = c.height / look.R; g.scale(look.R, look.R);
    g.font = `900 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = px * 0.06 + 'px';
    const f = g.createLinearGradient(0, h * 0.2, 0, h * 0.8); f.addColorStop(0, '#FFF9E8'); f.addColorStop(0.55, '#FFE0A6'); f.addColorStop(1, '#E59A58'); g.fillStyle = f; g.fillText(s, w / 2, h / 2);
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(70,30,40,0.34)'; g.lineWidth = Math.max(0.8, px * 0.014); g.beginPath(); for (let k = -h; k < w; k += px * 0.085) { g.moveTo(k, h); g.lineTo(k + h, 0); g.moveTo(k, 0); g.lineTo(k + h, h); } g.stroke();
    g.fillStyle = INK.thread; g.fillRect(0, h * 0.5 - px * 0.018, w, px * 0.036);
    logo = { key, c, w, h };
  }
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 16 * look.R; ctx.shadowOffsetY = 3 * look.R; ctx.drawImage(logo.c, x - logo.w / 2, y - logo.h / 2, logo.w, logo.h); ctx.restore();
  return logo.w;
}
const pulse = () => settings.reduced ? 1 : 0.86 + 0.14 * Math.sin(now * Math.PI * 1.6);
const CONTROLS = [['MOUSE', 'point to move', 'hold left: fire', 'hold right: net'], ['KEYS', 'arrows or WASD', 'Space: fire', 'hold X: net']];
const THUMB = [['DRAG', 'to move'], ['HOLD', 'to fire'], ['TAP', 'to pin the net'], ['SWEEP, LIFT', 'to drop it']];
function drawTitle() {
  const W = look.W, H = look.H, P = look.pad, tall = W < H, s = size(1);
  look.play(G, rules, 1, {}); veil(0.34 + 0.56 * (1 - look.ease(sceneT / 2.4))); // the lamp comes up slowly
  const px = Math.min((W - P.left - P.right) * 0.105, H * 0.15), ty = mode === 'touch' ? P.top + 14 + px * 0.55 : H * (tall ? 0.14 : 0.135); wordmark('HOLLOW LOOM', W / 2, ty, px);
  text(`BEST ${best}`, W / 2, ty + px * 0.95, size(1.15), INK.craft, 'center', 700, 1);
  const start = (t, y) => { ctx.globalAlpha = pulse(); text(t, W / 2, y, size(1.35), INK.craft, 'center', 800, 1.5); ctx.globalAlpha = 1; };
  if (mode === 'touch') { // one thumb's four lines, large
    const yb = H - P.bottom - 14 - buttonH() / 2, above = yb - buttonH() / 2, f = Math.max(16, Math.min(30, W * 0.056, H * 0.05)), row = f * 1.65, ph = row * 4 + f * 0.7, lw = Math.min(W - 24, f * 15.5);
    const top = tall ? Math.min(above - ph - 10, (look.tubeBox().y1 + above - ph) / 2) : ty + px * 0.95 + s * 1.3;
    look.plate(W / 2, top + ph / 2, lw, ph, 0.82);
    THUMB.forEach((c, i) => { const y = top + f * 0.35 + row * (i + 0.5); text(c[0], W / 2 - lw / 2 + f, y, f, INK.thread, 'left', 800); text(c[1], W / 2 - lw / 2 + f * 8, y, f, INK.text, 'left', 600); });
    start('TAP TO START', tall ? look.cy : (top + ph + H - P.bottom) / 2); twoButtons(yb, !tall); return;
  }
  const lw = Math.min(W - 20, s * 42), stack = lw < s * 40, row = s * 1.95, ph = stack ? s * 7.6 : row * 2 + s * 0.8, yb = H - (tall ? 40 : 48), top = tall ? Math.min(look.cy + look.U * 1.18, yb - 30 - ph) : H * 0.40, left = W / 2 - lw / 2;
  look.plate(W / 2, top + ph / 2, lw, ph, 0.82);
  CONTROLS.forEach((c, i) => c.forEach((t, k) => { // side by side where a line has no room for all of it
    const x = stack ? left + s + i * lw / 2 : left + (k ? lw * (0.19 + (k - 1) * 0.28) : s * 1.2), y = stack ? top + s * (1.4 + k * 1.6) : top + s * 0.4 + row * (i + 0.5);
    text(t, x, y, s, k ? INK.text : INK.thread, 'left', k ? 500 : 800, k ? 0 : 1);
  }));
  start('PRESS ENTER OR CLICK', tall ? look.cy : Math.max(H * 0.72, top + ph + s * 2)); twoButtons(tall ? Math.min(yb, top + ph + s * 3.4) : yb, !tall);
}
function drawHud(hidePause) {
  const W = look.W, H = look.H, P = look.pad, s = size(1), pad = Math.max(12, s * 0.9), top = P.top + pad, lx = P.left + pad, live = Math.max(best, G.score), touch = mode === 'touch', tall = W < H;
  text('SCORE', lx, top + s * 0.3, s, INK.dim, 'left', 700, 1); text(String(G.score), lx, top + s * 1.75, size(1.55), INK.text, 'left', 800);
  text(`BEST ${live}`, lx, top + s * 3.2, s, INK.dim, 'left', 600, 0.5);
  if (touch && !tall) text(`LEVEL ${G.level}`, lx, top + s * 4.8, size(1.1), INK.text, 'left', 800, 1); // the tube has the whole height
  else text(`LEVEL ${G.level}`, W / 2, top + s * 0.75, size(1.2), INK.text, 'center', 800, 1.5);
  const b = touch ? 54 : 44, low = touch && tall, small = touch || W < 520; // low: the thumb's own corner on a phone held upright
  const bx = W - P.right - (touch ? 10 : pad - 6) - b / 2, by = low ? H - P.bottom - 10 - b / 2 : P.top + (touch ? 10 : pad - 4) + b / 2;
  if (!hidePause) { button('pause', '', bx, by, { w: b }); ctx.fillStyle = INK.text; for (const k of [-1, 1]) ctx.fillRect(bx + k * 5 - 2.5, by - 9, 5, 18); }
  const lw = Math.min(small ? 17 : 34, W * 0.03 + 6), n = G.lives, ly = low ? top + s * 0.75 : small ? by + b / 2 + 14 : by, right = small ? bx + b / 2 : bx - 34; // lives: small shuttles, the one in play among them
  for (let i = 0; i < n; i++) { ctx.save(); ctx.translate(right - lw / 2 - i * (lw + 5), ly); ctx.rotate(-0.5); const big = look.fx.lifeT > 0 && i === n - 1 ? 1.4 : 1; ctx.scale(big, big); look.shuttle(ctx, lw * 1.1, lw * 0.38, { nozzle: false, thread: 8 }); ctx.restore(); }
  drawSpool(lx, H - P.bottom - pad);
}
function drawSpool(x, y) { // the bobbin: eight turns of thread
  const s = size(1), t = Math.max(8, s * 0.55), h = s * 1.5, laid = rules.laid(G), w = t * tune.spoolMax + 14, y0 = y - h;
  text('THREAD', x, y0 - s * 0.85, s, G.spool ? INK.dim : INK.amber, 'left', 700, 1);
  ctx.fillStyle = '#B98A4E'; for (const fx of [x, x + w - 6]) { ctx.beginPath(); ctx.roundRect(fx, y0 - 3, 6, h + 6, 2); ctx.fill(); }
  ctx.fillStyle = '#1A1630'; ctx.fillRect(x + 6, y0 + 2, w - 12, h - 4);
  for (let i = 0; i < tune.spoolMax; i++) { const px = x + 7 + i * t, full = i < G.spool; ctx.beginPath(); ctx.roundRect(px + 1, y0 + 2, t - 2, h - 4, t * 0.35); if (full) { const g = ctx.createLinearGradient(0, y0, 0, y); g.addColorStop(0, '#9AFBEA'); g.addColorStop(0.35, INK.thread); g.addColorStop(1, '#127A70'); ctx.fillStyle = g; ctx.fill(); } else { ctx.strokeStyle = i < G.spool + laid ? INK.thread : look.fx.dryT > 0 ? INK.amber : '#4A5080'; ctx.lineWidth = 1.2; ctx.stroke(); } }
}
function icon(what, x, y, s, side) { // the button a prompt asks for
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = Math.max(2, s * 0.06); ctx.strokeStyle = INK.text; ctx.lineJoin = 'round';
  if (what === 'mouse') {
    const w = s * 0.62, h = s; if (side) { ctx.save(); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, w / 2); ctx.clip(); ctx.fillStyle = side === 'right' ? INK.thread : INK.shot; ctx.fillRect(side === 'right' ? 0 : -w / 2, -h / 2, w / 2, h * 0.45); ctx.restore(); }
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, w / 2); ctx.moveTo(-w / 2, -h * 0.05); ctx.lineTo(w / 2, -h * 0.05); ctx.moveTo(0, -h / 2); ctx.lineTo(0, -h * 0.05); ctx.stroke();
    if (!side) for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * w * 0.85, -s * 0.14); ctx.lineTo(k * w * 1.15, 0); ctx.lineTo(k * w * 0.85, s * 0.14); ctx.stroke(); }
  } else if (what === 'thumb') {
    ctx.fillStyle = side === 'right' ? INK.thread : INK.craft; ctx.rotate(-0.25); ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.55); ctx.lineTo(-s * 0.2, -s * 0.22); ctx.bezierCurveTo(-s * 0.2, -s * 0.52, s * 0.2, -s * 0.52, s * 0.2, -s * 0.22); ctx.lineTo(s * 0.2, s * 0.0); ctx.quadraticCurveTo(s * 0.42, s * 0.14, s * 0.4, s * 0.55); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#0B0E1F'; ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -s * 0.24, s * 0.1, s * 0.12, 0, 0, 7); ctx.stroke();
  } else { // a key cap with its word
    const w = Math.max(s * 0.8, what.length * s * 0.34 + s * 0.4), h = s * 0.8; ctx.fillStyle = side === 'right' ? INK.thread : INK.craft; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, s * 0.14); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.roundRect(-w / 2, h * 0.28, w, h * 0.22, s * 0.1); ctx.fill(); text(what, 0, -s * 0.04, Math.max(14, s * 0.42), '#14162C', 'center', 800);
  }
  ctx.restore();
}
function promptNow() {
  if (G.mode !== 'play') return null;
  if (learned.move < tune.promptMoves) return 'move';
  if (!learned.fire) return 'fire';
  if (!learned.net && G.trioSeen && G.spool + rules.laid(G) >= tune.promptThread) return 'net';
  return null;
}
/** The prompt stands where nothing plays: beside the tube, or above it when the window is too narrow (numbers 9). */
function drawPrompt() {
  const what = promptNow(); if (!what) return;
  const s = size(1.25), side = what === 'move' ? '' : what === 'fire' ? 'left' : 'right', box = look.tubeBox(), P = look.pad;
  const words = what === 'move' ? [device === 'touch' ? 'DRAG' : 'MOVE'] : what === 'fire' ? ['HOLD', 'TO FIRE'] : device === 'touch' ? ['TAP,', 'SWEEP,', 'LIFT'] : ['HOLD,', 'SWEEP,', 'LET GO'];
  const name = device === 'mouse' ? 'mouse' : device === 'touch' ? 'thumb' : what === 'move' ? 'ARROWS' : what === 'fire' ? 'SPACE' : 'X';
  const at = what !== 'net' ? 0 : !G.thread ? 0 : rules.laid(G) < 3 ? 1 : 2, ink = k => what === 'net' && k === at ? INK.thread : INK.text;
  const tall = s * 2.1, wide = name === 'mouse' || name === 'thumb' ? tall * (side ? 0.8 : 1.5) : Math.max(tall * 0.8, name.length * tall * 0.34 + tall * 0.4);
  const column = Math.max(wide, s * 4.9) + s * 1.2, h = tall + words.length * s * 1.4 + s * 1.2;
  if (box.x0 - P.left - 12 >= column) { // beside it, one word a line
    const x = box.x0 - 6 - column / 2, y0 = look.H / 2 - h / 2; look.plate(x, look.H / 2, column, h, 0.66); icon(name, x, y0 + s * 0.6 + tall / 2, tall, side);
    words.forEach((t, k) => text(t, x, y0 + s * 1.4 + tall + k * s * 1.4, s, ink(k), 'center', 800));
  } else {
    const gap = s * 0.32, w = wide + s * 1.8 + words.reduce((n, t) => n + look.textWidth(t, s, 800) + gap, -gap), hud = P.top + Math.max(12, size(1) * 0.9) + size(1) * 3.9 + (mode === 'mouse' && look.W < 520 ? 10 : 0), y = Math.max(hud + s * 1.3, box.y0 - s * 1.45);
    look.plate(look.W / 2, y, w, s * 2.6, 0.66); icon(name, look.W / 2 - w / 2 + s * 0.6 + wide / 2, y, tall, side); let px = look.W / 2 - w / 2 + wide + s * 1.2;
    words.forEach((t, k) => { px += text(t, px, y + 1, s, ink(k), 'left', 800) + gap; });
  }
  if (what === 'net') { // the way to sweep: clockwise along the rim from the pin
    const from = G.thread ? G.thread.pin : G.craft.lane, pts = []; for (let k = 0; k <= 2; k++) pts.push(look.middle(Geo.lane(G.tube, from + k), 0.1));
    ctx.globalAlpha = 0.8; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const a = Math.atan2(pts[2][1] - pts[1][1], pts[2][0] - pts[1][0]), h = look.U * 0.085, e = pts[2];
    for (const pass of [['#06211F', h * 0.75], [INK.thread, h * 0.36]]) { ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1]; ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.moveTo(e[0] + Math.cos(a + 2.5) * h, e[1] + Math.sin(a + 2.5) * h); ctx.lineTo(e[0], e[1]); ctx.lineTo(e[0] + Math.cos(a - 2.5) * h, e[1] + Math.sin(a - 2.5) * h); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
function drawChange() {
  if (G.mode !== 'change') return;
  const x = look.W / 2, y = look.cy, t = G.modeT, big = size(2.6);
  if (G.bonus) look.outlined(`WHOLE CLOTH +${G.bonus}`, x, y + big * 0.95, size(1.3), INK.thread);
  if (G.switched) { ctx.globalAlpha = Math.min(1, (t - tune.changeHold) / 0.2); look.outlined(`LEVEL ${G.level}`, x, y, big, INK.craft); ctx.globalAlpha = 1; }
}
function drawPlay(al) { look.play(G, rules, resumeT > 0 || freeze > 0 || scene !== 'play' ? 1 : al, { prompt: scene === 'play' ? drawPrompt : null }); drawChange(); }
function drawPause() {
  drawPlay(1); drawHud(true); veil(0.66);
  const x = look.W / 2, s = size(1), bh = Math.max(buttonH(), s * 2.5), gap = Math.max(10, s * 0.6), keys = mode === 'mouse', h = s * 4.6 + bh * 3 + gap * 2 + (keys ? s * 3 : s * 1.2); let y = (look.H - h) / 2;
  look.plate(x, look.H / 2, Math.min(look.W - 16, s * 26), h, 0.86);
  text('PAUSED', x, y + s * 2.5, size(2.2), INK.craft, 'center', 800, 3); y += s * 4.6 + bh / 2;
  button('resume', 'RESUME', x, y, { big: true, w: s * 15 }); button('restart', 'RESTART', x, y += bh + gap, { w: s * 15 }); twoButtons(y += bh + gap);
  if (keys) text('P: resume    R: restart', x, y + bh / 2 + s * 1.5, s, INK.dim, 'center', 500);
}
function drawOver() {
  look.play(G, rules, 1, {}); veil(0.42); const x = look.W / 2, s = size(1), y = look.H * 0.48, w = Math.min(look.W - 24, s * 30); look.plate(x, y, w, s * 20.5, 0.84);
  text('GAME OVER', x, y - s * 7.7, size(2.2), INK.craft, 'center', 800, 3);
  text('SCORE', x, y - s * 5.2, s, INK.dim, 'center', 700, 1); text(String(G.score), x, y - s * 3.2, size(2.5), INK.text, 'center', 800);
  if (newBest) text('NEW BEST', x, y - s * 0.9, size(1.25), INK.thread, 'center', 800, 2); else text(`BEST ${best}`, x, y - s * 0.9, size(1.1), INK.dim, 'center', 700, 1);
  text(`LEVEL ${G.level}`, x - w * 0.24, y + s * 1.4, size(1.15), INK.text, 'center', 700); text(`BIGGEST NET \u00d7${G.biggest}`, x + w * 0.19, y + s * 1.4, size(1.15), INK.text, 'center', 700);
  button('again', 'PLAY AGAIN', x, y + s * (mode === 'touch' ? 6 : 4.8), { big: true, w: s * 15 });
  if (mode === 'mouse') text('PRESS R TO PLAY AGAIN', x, y + s * 8.4, s, INK.dim, 'center', 600, 0.5);
}
function drawFigures() {
  ctx.setTransform(look.R, 0, 0, look.R, 0, 0); ctx.fillStyle = '#14183A'; ctx.fillRect(0, 0, look.W, look.H); const all = look.kinds.concat(['craft', 'spit']), w = look.W / all.length, y = look.H * 0.4, k = Math.min(w * 0.78, look.H * 0.4);
  all.forEach((id, i) => {
    const x = w * (i + 0.5), name = TABLES.kinds[id] ? TABLES.kinds[id].name : id === 'craft' ? 'Shuttle' : 'Spit';
    if (id === 'craft') { ctx.save(); ctx.translate(x, y); look.shuttle(ctx, k, k * 0.33, { thread: 5 }); ctx.restore(); } else if (id === 'spit') look.spark(ctx, x, y, k * 0.25, 0); else { look.figure(ctx, id, x, y, k, 0, now, { hp: TABLES.kinds[id].hits }); look.figure(ctx, id, x - 40, y + k * 0.95, 34, 0, now, { hp: 4 }); look.figure(ctx, id, x + 30, y + k * 0.95, 60, 0, now + 0.3, { hp: 4, lit: id === 'L' }); }
    text(name, x, look.H * 0.85, size(1.2), INK.text, 'center', 700);
  });
}
function drawFrame(al) {
  buttons = [];
  if (scene === 'title') drawTitle(); else if (scene === 'pause') drawPause(); else if (scene === 'over') drawOver(); else if (scene === 'figures') drawFigures();
  else { drawPlay(al); drawHud(); }
  const over = mouse.seen && buttonAt(mouse.x, mouse.y); canvas.style.cursor = over ? 'pointer' : scene === 'play' ? 'crosshair' : 'default';
}

// ---- Loop: fixed step, frame time clamped ---------------------------------------------------------------------------
let last, acc = 0;
function tick() {
  const t = clock.now(); acc += Math.min(t - last, 0.25); last = t; // a stall never fast-forwards the game
  while (acc >= STEP) { step(); acc -= STEP; }
  drawFrame(acc / STEP);
}
function frame() { tick(); requestAnimationFrame(frame); }
// A headless browser on a time budget runs timers but almost no animation frames: a timer ticks
// when no frame has come for 100 ms on a visible page; a hidden tab stays paused.
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }
let fitted = '';
/** Lays everything out for the window, the mode and the notch; play goes on. */
function fit() {
  const c = getComputedStyle(document.getElementById('safe')), px = v => parseFloat(v) || 0, pad = { top: px(c.paddingTop), right: px(c.paddingRight), bottom: px(c.paddingBottom), left: px(c.paddingLeft) };
  const now = [innerWidth, innerHeight, devicePixelRatio, mode, ...Object.values(pad)].join(); if (now === fitted) return;
  fitted = now; look.fit(innerWidth, innerHeight, devicePixelRatio, G, { touch: mode === 'touch', pad }); target = null;
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => { fit(); for (const ms of [100, 400]) setTimeout(fit, ms); }); // some phones tell the new size late

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) ----------------------------------
const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
window.game = {
  get scene() { return scene; },
  /** 'mouse' or 'touch': the layout. */
  get mode() { return mode; },
  /** The buttons now on the screen: id, x, y, w, h in CSS px. */
  get buttons() { return buttons; },
  /** The whole state of the rules: see create() in rules.js. */
  get state() { return G; },
  press(code) { key('keydown', code); key('keyup', code); },
  hold(code, on) { key(on ? 'keydown' : 'keyup', code); },
  get events() { return events; }, // the rules' events; a check empties it
  /** For simulated players: the rules, and a new run on a seed or from a level. */
  rules, tables: TABLES,
  start(seed, level) { startRun(); G = rules.create(seed || newSeed()); if (level > 1) rules.loadLevel(G, level); look.setTube(G); return G; },
  step(n = 1, draw = true, alpha = 1) { for (let i = 0; i < n; i++) step(); if (draw) drawFrame(alpha); },
};

fit(); titleState();
scene = params.get('scene') === 'play' ? 'title' : params.get('scene') || 'title';
if (params.get('scene') === 'play') startRun();
last = clock.now();
if (params.get('manual') === '1') drawFrame(1);
else { requestAnimationFrame(frame); setInterval(timer, 50); }
