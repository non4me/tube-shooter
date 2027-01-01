// The page: takes the events, runs the fixed step, turns the rules' events into sounds and prompts,
// fits the window, and installs the hook a check drives the game by.
import { makeAwake } from './awake';
import { TABLES, tune } from './config';
import type { Command, GameEvent, KindId, State } from './game/types';
import { clock, install, manual, params, type GameHook } from './hook';
import { command, forgetTarget, ignore, listen, moved, newTube } from './input';
import { makePace } from './pace';
import { act, drawFrame, keepBest, newSeed, pause, startRun, titleState } from './screens';
import { app, kept, look, music, rules, settings, sound, STEP, type Scene } from './session';

// ---- What happened: sounds, prompts -------------------------------------------------------------------
function heard(e: GameEvent, cmd: Command): void {
  look.onEvent(e, app.G); if (app.events.length < 4000) app.events.push(e);
  const note = (k: KindId) => TABLES.kinds[k].note;
  switch (e.type) {
    case 'sideshot': sound.play('shot'); break;
    case 'shot': sound.play(app.G.reedT > 0 ? 'reedshot' : 'shot'); break;
    case 'warn': sound.play('warn', { time: e.time }); break;
    case 'hole': if (e.kind !== 'C') sound.play('hole'); break; // a cocoon's three holes have one sound: eat
    case 'kill': sound.play('kill', { note: note(e.kind) }); app.learned.fire = true; break;
    case 'bounce': sound.play('kill', { note: note(e.kind) }); break;
    case 'light': sound.play('light', { time: e.time }); break;
    case 'stretch': case 'giveback': sound.play('string', { laid: e.laid }); break;
    case 'drop': sound.play('drop'); if (e.n) { sound.play('catch', { notes: e.kinds.map(note) }); app.learned.net = true; } if (e.n >= tune.bigCatch && !settings.reduced) app.freeze = Math.round(tune.freeze / STEP); break;
    case 'move': app.learned.move++; moved(cmd, e.dir); break;
    case 'tube': newTube(); sound.play('tube'); break;
    case 'over': keepBest(); app.scene = 'over'; app.sceneT = 0; sound.play('over'); break;
    case 'land': app.gnawT = 0; break;
    default: if (sound.SOUNDS[e.type]) sound.play(e.type); // hit dodge spit pin taut dry cut mend death extra clear call fall eat reed reedEnd
  }
}
function playStep(): void {
  const G = app.G;
  if (app.resumeT > 0) { app.resumeT -= STEP; return; }
  if (app.freeze > 0) { app.freeze--; return; } // the picture holds; what the hands do waits for the next step
  let cmd: Command = {};
  if (G.mode === 'play') cmd = command(); else ignore();
  for (const e of rules.step(G, cmd)) heard(e, cmd);
  look.step(G);
  if (G.mode === 'play' && G.enemies.some(e => e.landed)) { if (app.gnawT <= 0) { sound.play('crackle'); app.gnawT = 0.3; } app.gnawT -= STEP; }
}
function step(): void {
  app.now += STEP; app.sceneT += STEP;
  if (app.scene === 'play') playStep();
  else if (app.scene === 'over') look.step(null);
  else if (app.scene === 'title' || app.scene === 'figures') { look.step(app.G); app.G.enemies.forEach((e, i) => { e.pd = e.d; e.d = 0.15 + 0.07 * Math.sin(app.now * (0.5 + i * 0.13) + i * 2.4); }); }
}

// ---- Loop: fixed step, frame time clamped -------------------------------------------------------------
let last = 0, acc = 0;
function tick(): void {
  const t = clock.now(); acc += Math.min(t - last, 0.25); last = t; // a stall never fast-forwards the game
  while (acc >= STEP) { step(); acc -= STEP; }
  hum(); awake.want(app.scene === 'play'); drawFrame(acc / STEP);
}
const awake = makeAwake(navigator as Parameters<typeof makeAwake>[0]);
/** The loom beats while a run is played. */
const hum = () => music.update({ playing: app.scene === 'play', level: app.G.level, thread: !!app.G.thread });
const pace = makePace(tune);
let drawn = 0, paced = false;
/** A frame of the browser's: the time between two of them in play is the pace; the timer below is no frame. */
function frame(): void {
  const t = clock.now(), plays = app.scene === 'play' && app.resumeT <= 0;
  if (plays && paced) { const d = pace.frame(t - drawn); if (d) look.setDensity(d, devicePixelRatio, app.G); } else if (!plays && paced) pace.rest();
  drawn = t; paced = plays; tick(); requestAnimationFrame(frame);
}
// A headless browser on a time budget runs timers but almost no animation frames: a timer ticks
// when no frame has come for 100 ms on a visible page; a hidden tab stays paused.
function timer(): void { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

let fitted = '';
/** Lays everything out for the window, the mode and the notch; play goes on. */
function fit(): void {
  const c = getComputedStyle(document.getElementById('safe')!), px = (v: string) => parseFloat(v) || 0, pad = { top: px(c.paddingTop), right: px(c.paddingRight), bottom: px(c.paddingBottom), left: px(c.paddingLeft) };
  const now = [innerWidth, innerHeight, devicePixelRatio, app.mode, ...Object.values(pad)].join(); if (now === fitted) return;
  fitted = now; look.fit(innerWidth, innerHeight, devicePixelRatio, app.G ?? undefined, { touch: app.mode === 'touch', pad }); forgetTarget();
}
listen({ act, pause, startRun, fit });
addEventListener('resize', fit);
addEventListener('orientationchange', () => { fit(); for (const ms of [100, 400]) setTimeout(fit, ms); }); // some phones tell the new size late

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) -----------------
const key = (type: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
const hook = {
  get scene() { return app.scene; },
  /** 'mouse' or 'touch': the layout. */
  get mode() { return app.mode; },
  /** The buttons now on the screen: id, x, y, w, h in CSS px. */
  get buttons() { return app.buttons; },
  /** The whole state of the rules: see State in game/types.ts. */
  get state() { return app.G; },
  set state(G: State) { app.G = G; },
  press(code: string) { key('keydown', code); key('keyup', code); },
  hold(code: string, on: boolean) { key(on ? 'keydown' : 'keyup', code); },
  get events() { return app.events; }, // the rules' events; a check empties it
  /** For simulated players: the rules, and a new run on a seed or from a level. */
  rules, tables: TABLES,
  start(seed?: number, level = 1) { startRun(); app.G = rules.create(seed || newSeed()); if (level > 1) rules.loadLevel(app.G, level); look.setTube(app.G); return app.G; },
  step(n = 1, draw = true, alpha = 1) { for (let i = 0; i < n; i++) step(); hum(); if (draw) drawFrame(alpha); },
  // For the browser check (npm run check): the picture and the screens.
  look, music, pace, settings, kept, app, learned: app.learned, draw: drawFrame,
  get sceneT() { return app.sceneT; },
} satisfies GameHook & Record<string, unknown>;
install(hook);

fit(); titleState();
const asked = params.get('scene');
app.scene = asked === 'play' ? 'title' : (asked as Scene) || 'title';
if (asked === 'play') startRun();
last = clock.now();
if (manual) drawFrame(1);
else { requestAnimationFrame(frame); setInterval(timer, 50); }
