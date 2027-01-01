// The screens: title, HUD, prompts, pause, game over; their buttons, and what a button does
// (design/numbers.md section 9). The tube and what is in it are look/'s.
import { TABLES, tune } from './config';
import { Geo } from './game/geo';
import type { Enemy, Point } from './game/types';
import { sweep, toEnemy, type Arrow } from './guide';
import { seedFrom } from './hook';
import { freshRun, holdNet, mouse, pressAgain } from './input';
import { app, buttonAt, canvas, kept, look, music, rules, save, settings, sound } from './session';

const text = look.text, size = look.textSize, INK = look.INK;

// ---- What a button or a key does -------------------------------------------------------------------
export const newSeed = (): number => seedFrom(tune.seed || ((Date.now() ^ (performance.now() * 1000)) >>> 0) % 2147483647 + 1);
export function act(id: string): void {
  sound.start();
  if (id === 'sound') { settings.sound = !settings.sound; sound.setOn(settings.sound); save(); }
  if (id === 'music') { settings.music = !settings.music; music.setOn(settings.music); save(); }
  if (id === 'flash') { settings.reduced = kept.reduced = !settings.reduced; save(); }
  sound.play('button');
  if (id === 'pause' && app.scene === 'play') pause();
  if (id === 'resume') { app.scene = 'play'; app.sceneT = 0; app.resumeT = tune.resumeTime; pressAgain(); }
  if (id === 'restart') { keepBest(); startRun(); }
  if (id === 'again' && app.sceneT >= tune.overLock) startRun();
}
export function pause(): void { app.scene = 'pause'; app.sceneT = 0; holdNet(); music.stop(); } // at once: a hidden page gets no more ticks
export function keepBest(): void { app.wasBest = kept.best; app.newBest = app.G.score > kept.best; if (app.newBest) { kept.best = app.G.score; save(); } }
export function startRun(): void {
  app.G = rules.create(newSeed()); look.fx.scraps.length = look.fx.pops.length = 0; look.setTube(app.G);
  app.scene = 'play'; app.sceneT = 0; app.freeze = 0; app.resumeT = 0; app.gnawT = 0; freshRun(); music.restart();
  look.warm(); sound.play('tube');
}
/** Tube 1, the craft, two drifting millers: drawn, never stepped by the rules. */
export function titleState(): void {
  app.G = rules.create(1); look.setTube(app.G);
  for (const l of [5, 0]) app.G.enemies.push({ id: l, kind: 'M', lane: l, d: 0.4, pd: 0.4, hp: 1, slideT: 0, slideFor: 1, slideDir: 0, phase: '' } as Partial<Enemy> as Enemy);
}
// ---- Screens' pictures ------------------------------------------------------------------------------
const ctx = look.ctx;
const buttonH = () => app.mode === 'touch' ? 54 : 44;
function button(id: string, label: string, x: number, y: number, o: { big?: boolean; w?: number } = {}) { // x, y: its centre
  const s = size(o.big ? 1.15 : 1), h = Math.max(buttonH(), s * 2.2), w = o.w || Math.max(buttonH(), label.length * s * 0.68 + s * 1.8), hot = mouse.seen && app.device === 'mouse' && mouse.x >= x - w / 2 && mouse.x <= x + w / 2 && mouse.y >= y - h / 2 && mouse.y <= y + h / 2;
  app.buttons.push({ id, x: x - w / 2, y: y - h / 2, w, h });
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 9); ctx.fillStyle = hot ? '#2B3468' : 'rgba(23,28,58,0.94)'; ctx.fill(); ctx.strokeStyle = o.big ? INK.thread : hot ? INK.notch : '#5A659C'; ctx.lineWidth = o.big ? 2 : 1.4; ctx.stroke();
  ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(201,185,138,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8, 6); ctx.stroke(); ctx.setLineDash([]); // stitched on
  if (label) text(label, x, y + 1, s, INK.text, 'center', 700, 0.5);
  return w;
}
const soundLabel = () => `SOUND: ${settings.sound ? 'ON' : 'OFF'}`, flashLabel = () => `FLASHING: ${settings.reduced ? 'LESS' : 'FULL'}`;
const musicLabel = () => `MUSIC: ${settings.music ? 'ON' : 'OFF'}`;
/** SOUND, MUSIC and FLASHING: widths, and whether they need two rows. */
function switchRow() { const s = size(1), a = 10 * s * 0.68 + s * 1.8, b = 14 * s * 0.68 + s * 1.8, gap = 14, w = a * 2 + b + gap * 2; return { a, b, gap, w, more: w > look.W - look.pad.left - look.pad.right - 24 ? buttonH() + 10 : 0 }; }
/** y: the middle of the lowest row; a second row stands `more` above it. corners: out of the tube's way. */
function switches(y: number, corners?: boolean) {
  const { a, b, gap, w, more } = switchRow(), set = (x: number, at: number) => { button('sound', soundLabel(), x + a / 2, at, { w: a }); button('music', musicLabel(), x + a * 1.5 + gap, at, { w: a }); };
  if (corners) { set(look.pad.left + 24, y); button('flash', flashLabel(), look.W - look.pad.right - 24 - b / 2, y, { w: b }); return; }
  if (more) { set(look.W / 2 - a - gap / 2, y - more); button('flash', flashLabel(), look.W / 2, y, { w: b }); return; }
  const x = (look.W - w) / 2; set(x, y); button('flash', flashLabel(), x + a * 2 + gap * 2 + b / 2, y, { w: b });
}
function veil(a: number) { ctx.fillStyle = `rgba(7,8,19,${a})`; ctx.fillRect(0, 0, look.W, look.H); }
let logo: { key: string; c: HTMLCanvasElement; w: number; h: number } | null = null;
function wordmark(s: string, x: number, y: number, px: number) { // the name, woven: warm silk letters with the weave showing in them
  const key = s + px + look.R; if (!logo || logo.key !== key) {
    const c = look.mk(px * s.length * 0.95 * look.R, px * 1.7 * look.R), g = c.getContext('2d')!, w = c.width / look.R, h = c.height / look.R; g.scale(look.R, look.R);
    g.font = `900 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = px * 0.06 + 'px';
    const f = g.createLinearGradient(0, h * 0.2, 0, h * 0.8); f.addColorStop(0, '#FFF9E8'); f.addColorStop(0.55, '#FFE0A6'); f.addColorStop(1, '#E59A58'); g.fillStyle = f; g.fillText(s, w / 2, h / 2);
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(70,30,40,0.34)'; g.lineWidth = Math.max(0.8, px * 0.014); g.beginPath(); for (let k = -h; k < w; k += px * 0.085) { g.moveTo(k, h); g.lineTo(k + h, 0); g.moveTo(k, 0); g.lineTo(k + h, h); } g.stroke();
    g.fillStyle = INK.thread; g.fillRect(0, h * 0.5 - px * 0.018, w, px * 0.036);
    logo = { key, c, w, h };
  }
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 16 * look.R; ctx.shadowOffsetY = 3 * look.R; ctx.drawImage(logo.c, x - logo.w / 2, y - logo.h / 2, logo.w, logo.h); ctx.restore();
  return logo.w;
}
const pulse = () => settings.reduced ? 1 : 0.86 + 0.14 * Math.sin(app.now * Math.PI * 1.6);
const CONTROLS = [['MOUSE', 'point to move', 'hold left: fire', 'hold right: net'], ['KEYS', 'arrows or WASD', 'Space: fire', 'hold X: net']];
const THUMB = [['DRAG', 'to move'], ['HOLD', 'to fire'], ['TAP', 'to pin the net'], ['SWEEP, LIFT', 'to drop it']];
function drawTitle() {
  const W = look.W, H = look.H, P = look.pad, tall = W < H, s = size(1);
  look.play(app.G, rules, 1, {}); veil(0.34 + 0.56 * (1 - look.ease(app.sceneT / 2.4))); // the lamp comes up slowly
  const px = Math.min((W - P.left - P.right) * 0.105, H * 0.15), ty = app.mode === 'touch' ? P.top + 14 + px * 0.55 : H * (tall ? 0.14 : 0.135); wordmark('HOLLOW LOOM', W / 2, ty, px);
  text(`BEST ${kept.best}`, W / 2, ty + px * 0.95, size(1.15), INK.craft, 'center', 700, 1);
  const start = (t: string, y: number) => { ctx.globalAlpha = pulse(); text(t, W / 2, y, size(1.35), INK.craft, 'center', 800, 1.5); ctx.globalAlpha = 1; };
  if (app.mode === 'touch') { // one thumb's four lines, large
    const yb = H - P.bottom - 14 - buttonH() / 2, above = yb - buttonH() / 2 - (tall ? switchRow().more : 0), f = Math.max(16, Math.min(30, W * 0.056, H * 0.05)), row = f * 1.65, ph = row * 4 + f * 0.7, lw = Math.min(W - 24, f * 15.5);
    const top = tall ? Math.min(above - ph - 10, (look.tubeBox().y1 + above - ph) / 2) : ty + px * 0.95 + s * 1.3;
    look.plate(W / 2, top + ph / 2, lw, ph, 0.82);
    THUMB.forEach((c, i) => { const y = top + f * 0.35 + row * (i + 0.5); text(c[0], W / 2 - lw / 2 + f, y, f, INK.thread, 'left', 800); text(c[1], W / 2 - lw / 2 + f * 8, y, f, INK.text, 'left', 600); });
    start('TAP TO START', tall ? look.cy : (top + ph + H - P.bottom) / 2); switches(yb, !tall); return;
  }
  const lw = Math.min(W - 20, s * 42), stack = lw < s * 40, row = s * 1.95, ph = stack ? s * 7.6 : row * 2 + s * 0.8, yb = H - (tall ? 40 : 48), more = tall ? switchRow().more : 0, top = tall ? Math.min(look.cy + look.U * 1.18, yb - 30 - ph - more) : H * 0.40, left = W / 2 - lw / 2;
  look.plate(W / 2, top + ph / 2, lw, ph, 0.82);
  CONTROLS.forEach((c, i) => c.forEach((t, k) => { // side by side where a line has no room for all of it
    const x = stack ? left + s + i * lw / 2 : left + (k ? lw * (0.19 + (k - 1) * 0.28) : s * 1.2), y = stack ? top + s * (1.4 + k * 1.6) : top + s * 0.4 + row * (i + 0.5);
    text(t, x, y, s, k ? INK.text : INK.thread, 'left', k ? 500 : 800, k ? 0 : 1);
  }));
  start('PRESS ENTER OR CLICK', tall ? look.cy : Math.max(H * 0.72, top + ph + s * 2)); switches(tall ? Math.min(yb, top + ph + s * 3.4 + more) : yb, !tall);
}
function drawHud(hidePause?: boolean) {
  const G = app.G;
  const W = look.W, H = look.H, P = look.pad, s = size(1), pad = Math.max(12, s * 0.9), top = P.top + pad, lx = P.left + pad, live = Math.max(kept.best, G.score), touch = app.mode === 'touch', tall = W < H;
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
function drawSpool(x: number, y: number) {
  const G = app.G; // the bobbin: eight turns of thread
  const s = size(1), t = Math.max(8, s * 0.55), h = s * 1.5, laid = rules.laid(G), w = t * tune.spoolMax + 14, y0 = y - h;
  text('THREAD', x, y0 - s * 0.85, s, G.spool ? INK.dim : INK.amber, 'left', 700, 1);
  ctx.fillStyle = '#B98A4E'; for (const fx of [x, x + w - 6]) { ctx.beginPath(); ctx.roundRect(fx, y0 - 3, 6, h + 6, 2); ctx.fill(); }
  ctx.fillStyle = '#1A1630'; ctx.fillRect(x + 6, y0 + 2, w - 12, h - 4);
  for (let i = 0; i < tune.spoolMax; i++) { const px = x + 7 + i * t, full = i < G.spool; ctx.beginPath(); ctx.roundRect(px + 1, y0 + 2, t - 2, h - 4, t * 0.35); if (full) { const g = ctx.createLinearGradient(0, y0, 0, y); g.addColorStop(0, '#9AFBEA'); g.addColorStop(0.35, INK.thread); g.addColorStop(1, '#127A70'); ctx.fillStyle = g; ctx.fill(); } else { ctx.strokeStyle = i < G.spool + laid ? INK.thread : look.fx.dryT > 0 ? INK.amber : '#4A5080'; ctx.lineWidth = 1.2; ctx.stroke(); } }
}
function icon(what: string, x: number, y: number, s: number, side: string) { // the button a prompt asks for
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
  const G = app.G, learned = app.learned;
  if (G.mode !== 'play') return null;
  if (learned.move < tune.promptMoves) return 'move';
  if (!learned.fire) return 'fire';
  if (!learned.net && G.trioSeen && G.spool + rules.laid(G) >= tune.promptThread) return 'net';
  return null;
}
/** The prompt stands where nothing plays: beside the tube, or above it when the window is too narrow (numbers 9). */
function drawPrompt() {
  const G = app.G, what = promptNow(); if (!what) return;
  const early = what === 'net' && !G.thread && G.enemies.length > 0 && !G.enemies.some(e => !e.landed && e.d <= tune.netDepth + tune.promptLead); // no net reaches them yet
  const s = size(1.25), side = what === 'move' ? '' : what === 'fire' ? 'left' : 'right', box = look.tubeBox(), P = look.pad;
  const words = what === 'move' ? [app.device === 'touch' ? 'DRAG' : 'MOVE'] : what === 'fire' ? ['HOLD', 'TO FIRE'] : early ? ['LET THEM', 'CLIMB'] : app.device === 'touch' ? ['TAP,', 'SWEEP,', 'LIFT'] : ['HOLD,', 'SWEEP,', 'LET GO'];
  const name = app.device === 'mouse' ? 'mouse' : app.device === 'touch' ? 'thumb' : what === 'move' ? 'ARROWS' : what === 'fire' ? 'SPACE' : 'X';
  const at = what !== 'net' ? 0 : !G.thread ? early ? -1 : 0 : rules.laid(G) < 3 ? 1 : 2, ink = (k: number) => what === 'net' && k === at ? INK.thread : INK.text;
  const tall = s * 2.1, wide = name === 'mouse' || name === 'thumb' ? tall * (side ? 0.8 : 1.5) : Math.max(tall * 0.8, name.length * tall * 0.34 + tall * 0.4);
  const column = Math.max(wide, s * 4.9) + s * 1.2, h = tall + words.length * s * 1.4 + s * 1.2;
  if (box.x0 - P.left - 12 >= column) { // beside it, one word a line
    const x = box.x0 - 6 - column / 2, y0 = look.H / 2 - h / 2; look.plate(x, look.H / 2, column, h, 0.66); icon(name, x, y0 + s * 0.6 + tall / 2, tall, side);
    words.forEach((t, k) => text(t, x, y0 + s * 1.4 + tall + k * s * 1.4, s, ink(k), 'center', 800));
  } else {
    const gap = s * 0.32, w = wide + s * 1.8 + words.reduce((n, t) => n + look.textWidth(t, s, 800) + gap, -gap), hud = P.top + Math.max(12, size(1) * 0.9) + size(1) * 3.9 + (app.mode === 'mouse' && look.W < 520 ? 10 : 0), y = Math.max(hud + s * 1.3, box.y0 - s * 1.45);
    look.plate(look.W / 2, y, w, s * 2.6, 0.66); icon(name, look.W / 2 - w / 2 + s * 0.6 + wide / 2, y, tall, side); let px = look.W / 2 - w / 2 + wide + s * 1.2;
    words.forEach((t, k) => { px += text(t, px, y + 1, s, ink(k), 'left', 800) + gap; });
  }
  const net = what === 'net' ? sweep(G, Math.min(tune.promptThread, G.spool + rules.laid(G)), tune.netDepth + tune.promptLead) : null, way = net || (G.thread ? null : toEnemy(G)); if (way) drawArrow(way, net ? INK.thread : INK.shot); // teal: sweep here; ivory: go there first
}
/** Along the rim, just inside it. */
function drawArrow(w: Arrow, ink: string) {
  const pts: Point[] = []; for (let k = 0; k <= w.lanes; k++) pts.push(look.middle(Geo.lane(app.G.tube, w.from + w.way * k), 0.1));
  const e = pts[pts.length - 1], f = pts[pts.length - 2], a = Math.atan2(e[1] - f[1], e[0] - f[0]), h = look.U * 0.085; ctx.save(); ctx.globalAlpha = 0.8; ctx.lineJoin = ctx.lineCap = 'round';
  for (const [color, width] of [['#06211F', h * 0.75], [ink, h * 0.36]] as [string, number][]) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.moveTo(e[0] + Math.cos(a + 2.5) * h, e[1] + Math.sin(a + 2.5) * h); ctx.lineTo(e[0], e[1]); ctx.lineTo(e[0] + Math.cos(a - 2.5) * h, e[1] + Math.sin(a - 2.5) * h); ctx.stroke(); }
  ctx.restore();
}
function drawChange() {
  const G = app.G;
  if (G.mode !== 'change') return;
  const x = look.W / 2, y = look.cy, t = G.modeT, big = size(2.6);
  if (G.bonus) look.outlined(`WHOLE CLOTH +${G.bonus}`, x, y + big * 0.95, size(1.3), INK.thread);
  if (G.switched) { ctx.globalAlpha = Math.min(1, (t - tune.changeHold) / 0.2); look.outlined(`LEVEL ${G.level}`, x, y, big, INK.craft); ctx.globalAlpha = 1; }
}
function drawPlay(al: number) { look.play(app.G, rules, app.resumeT > 0 || app.freeze > 0 || app.scene !== 'play' ? 1 : al, { prompt: app.scene === 'play' ? drawPrompt : null }); drawChange(); }
function drawPause() {
  drawPlay(1); drawHud(true); veil(0.66);
  const x = look.W / 2, s = size(1), bh = Math.max(buttonH(), s * 2.5), gap = Math.max(10, s * 0.6), keys = app.mode === 'mouse', row = switchRow(), h = s * 4.6 + row.more + bh * 3 + gap * 2 + (keys ? s * 3 : s * 1.2); let y = (look.H - h) / 2;
  look.plate(x, look.H / 2, Math.min(look.W - 16, Math.max(s * 26, row.more ? 0 : row.w + s * 3)), h, 0.86);
  text('PAUSED', x, y + s * 2.5, size(2.2), INK.craft, 'center', 800, 3); y += s * 4.6 + bh / 2;
  button('resume', 'RESUME', x, y, { big: true, w: s * 15 }); button('restart', 'RESTART', x, y += bh + gap, { w: s * 15 }); switches(y += bh + gap + row.more);
  const hint = ['P: resume    R: restart', '    M: sound    N: music'], line = hint.join('');
  if (keys) text(look.textWidth(line, s, 500) < look.W - 40 ? line : hint[0], x, y + bh / 2 + s * 1.5, s, INK.dim, 'center', 500);
}
/** How a run ended, and what would have helped: by the cause, or by the kind that reached the rim. */
const ENDS: Record<string, [string, string]> = {
  shot: ['A lacewing\u2019s shot hit you', 'Your gun cannot stop a shot: step aside, or drop a net over it.'],
  rim: ['A third of the rim was eaten', 'Drop a net across the holes: it mends them.'],
  M: ['A miller reached you at the rim', 'Clear your own lane first, or step out of it.'],
  L: ['A lacewing reached you at the rim', 'Shoot it while it hovers and lights up.'],
  S: ['A silverfish reached you at the rim', 'It dodges: shoot, follow it, shoot again. Or net it.'],
  W: ['A weevil reached you at the rim', 'It takes 5 hits but only one net.'],
  E: ['An earwig reached you at the rim', 'It runs at any thread left out: drop yours sooner.'],
  C: ['A cocoon fell on you', 'Hit it 3 times as it hangs, or leave the marked lanes.'],
};
/** Lines no wider than w. */
function wrap(t: string, w: number, s: number, weight: number): string[] { const out = ['']; for (const word of t.split(' ')) { const k = out.length - 1, more = out[k] ? out[k] + ' ' + word : word; if (out[k] && look.textWidth(more, s, weight) > w) out.push(word); else out[k] = more; } return out; }
function drawOver() {
  const G = app.G, W = look.W, H = look.H, s = size(1), P = look.pad, end = ENDS[G.cause === 'HIT BY A SHOT' ? 'shot' : G.cause === 'THE RIM GAVE WAY' ? 'rim' : G.killer] || ENDS.M;
  const press = app.device === 'touch' ? 'tap, sweep, lift' : app.device === 'keys' ? 'hold X, sweep, let go' : 'hold right, sweep, let go';
  const tip = G.biggest ? end[1] : `Try a net next time: ${press}. Three in one pay nine times one.`;
  const short = H < s * 29, keys = app.mode === 'mouse', bh = Math.max(buttonH(), size(1.15) * 2.2), w = Math.min(W - P.left - P.right - 24, s * (short ? 52 : 32)), cw = short ? w / 2 : w, inner = cw - s * 2.4;
  const far = kept.best - G.score, best = app.newBest ? app.wasBest ? `NEW BEST, +${G.score - app.wasBest}` : 'NEW BEST' : far ? `${far} SHORT OF YOUR BEST, ${kept.best}` : `LEVEL WITH YOUR BEST, ${kept.best}`;
  type Row = [string, number, string, number, number]; // words, size, ink, weight, height of the line in text sizes
  const head: Row[] = [['GAME OVER', 2.2, INK.craft, 800, 3.3], ['SCORE', 1, INK.dim, 700, 1.5], [String(G.score), 2.5, INK.text, 800, 2.9], ...wrap(best, inner, size(app.newBest ? 1.25 : 1), 800).map((t): Row => [t, app.newBest ? 1.25 : 1, app.newBest ? INK.thread : INK.craft, 800, 1.5])];
  const story: Row[] = [[`LEVEL ${G.level}   \u00b7   ${G.biggest ? 'BIGGEST NET \u00d7' + G.biggest : 'NO NET'}`, 1.15, INK.text, 700, 2.6], ...wrap(end[0], inner, size(1.15), 800).map((t): Row => [t, 1.15, INK.amber, 800, 1.6]), ...wrap(tip, inner, s, 500).map((t): Row => [t, 1, INK.text, 500, 1.45])];
  const tall = (r: Row[]) => r.reduce((n, q) => n + q[4] * s, 0), foot = s * 1.1 + bh + (keys ? s * 2.1 : s * 0.6), body = short ? Math.max(tall(head), tall(story)) : tall(head) + tall(story), h = s * 1.2 + body + foot;
  look.play(G, rules, 1, {}); veil(0.42); const x = (P.left + W - P.right) / 2, top = (H - h) / 2; look.plate(x, H / 2, w, h, 0.88);
  const rows = (list: Row[], cx: number, y: number) => { for (const [t, k, ink, weight, high] of list) { text(t, cx, y + high * s / 2, size(k), ink, 'center', weight, k > 2 && weight === 800 && ink === INK.craft ? 3 : 0); y += high * s; } return y; };
  if (short) { rows(head, x - w / 4, top + s * 0.8); rows(story, x + w / 4, top + s * 0.8 + Math.max(0, tall(head) - tall(story)) / 2); } else rows(story, x, rows(head, x, top + s * 0.9));
  const y = top + s * 1.9 + body + bh / 2; button('again', 'PLAY AGAIN', x, y, { big: true, w: s * 15 });
  if (keys) text('PRESS R TO PLAY AGAIN', x, y + bh / 2 + s * 1.2, s, INK.dim, 'center', 600, 0.5);
}
function drawFigures() {
  ctx.setTransform(look.R, 0, 0, look.R, 0, 0); ctx.fillStyle = '#14183A'; ctx.fillRect(0, 0, look.W, look.H); const all = [...look.kinds, 'craft', 'spit'] as const, w = look.W / all.length, y = look.H * 0.4, k = Math.min(w * 0.78, look.H * 0.4);
  all.forEach((id, i) => {
    const x = w * (i + 0.5), name = id === 'craft' ? 'Shuttle' : id === 'spit' ? 'Spit' : TABLES.kinds[id].name;
    if (id === 'craft') { ctx.save(); ctx.translate(x, y); look.shuttle(ctx, k, k * 0.33, { thread: 5 }); ctx.restore(); } else if (id === 'spit') look.spark(ctx, x, y, k * 0.25, 0); else { look.figure(ctx, id, x, y, k, 0, app.now, { hp: TABLES.kinds[id].hits }); look.figure(ctx, id, x - 40, y + k * 0.95, 34, 0, app.now, { hp: 2, age: 0.5 }); look.figure(ctx, id, x + 30, y + k * 0.95, 60, 0, app.now + 0.3, { hp: 3, lit: id === 'L' || id === 'E', age: 0.75 }); }
    text(name, x, look.H * 0.85, size(1.2), INK.text, 'center', 700);
  });
}
export function drawFrame(al: number) {
  app.buttons = [];
  if (app.scene === 'title') drawTitle(); else if (app.scene === 'pause') drawPause(); else if (app.scene === 'over') drawOver(); else if (app.scene === 'figures') drawFigures();
  else { drawPlay(al); drawHud(); }
  const over = mouse.seen && buttonAt(mouse.x, mouse.y); canvas.style.cursor = over ? 'pointer' : app.scene === 'play' ? 'crosshair' : 'default';
}
