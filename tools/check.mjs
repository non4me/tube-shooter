// The browser check of the built game: npm run check (which builds first), or
// node tools/check.mjs [--shots DIR] [--page other/index.html] [--only computer|laptop|phone|oddPhone]
// Needs Node and a Chromium headless shell (studio/chrome.sh, or PAGE_SHOT_BROWSER). It opens the single file
// (dist-single/index.html) by file:// over the DevTools protocol (a pipe, no port), sends real input events, then
// serves the folder build (dist/) on 127.0.0.1 under deploy/default.conf's own policy. It ends with code 1 when
//   the page logs an error, the picture does not fill the canvas at any ratio, the mode is wrong for
//   a kind of device, a tap, click or key does not do its job, or the page asks for anything but its own files.
// Another script may import open() and DEVICES to drive the game the same way.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? resolve(process.argv[i + 1]) : ''; };
const PAGE = pathToFileURL(option('--page') || join(HERE, '../dist-single/index.html')).href, SHOTS = option('--shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// What Chrome is told about the pointers it has: 2 is coarse (a finger), 4 is fine (a mouse), 6 both.
export const DEVICES = {
  computer: { flags: ['--blink-settings=primaryPointerType=4,availablePointerTypes=4'], touch: false, mode: 'mouse' },
  laptop: { flags: ['--blink-settings=primaryPointerType=4,availablePointerTypes=6', '--touch-events=enabled'], touch: false, mode: 'mouse' },
  oddPhone: { flags: ['--blink-settings=primaryPointerType=2,availablePointerTypes=6', '--touch-events=enabled'], touch: true, mode: 'mouse' }, // reports a mouse it has not got
  phone: { flags: ['--blink-settings=primaryPointerType=2,availablePointerTypes=2', '--touch-events=enabled'], touch: true, mode: 'touch' },
};

/** One browser of a kind of device. Close it, always. */
export async function launch(kind) {
  const dir = mkdtempSync(join(tmpdir(), 'hollow-loom-'));
  const child = spawn(process.env.PAGE_SHOT_BROWSER || resolve(HERE, '../studio/chrome.sh'), ['--remote-debugging-pipe', `--user-data-dir=${dir}`, '--hide-scrollbars', '--mute-audio', '--no-first-run',
    '--allow-file-access-from-files', ...DEVICES[kind].flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  let stderr = '', id = 0, rest = Buffer.alloc(0), gone = false;
  const waiting = new Map(), listeners = new Set();
  child.stderr.on('data', d => { stderr = (stderr + d).slice(-3000); });
  child.on('exit', () => { gone = true; for (const w of waiting.values()) w.fail(new Error('Chrome went away: ' + stderr)); waiting.clear(); });
  child.stdio[3].on('error', () => {});
  child.stdio[4].on('data', d => {
    rest = Buffer.concat([rest, d]);
    for (let end; (end = rest.indexOf(0)) >= 0;) {
      const m = JSON.parse(rest.subarray(0, end).toString()); rest = rest.subarray(end + 1);
      if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (w) { if (m.error) w.fail(new Error(`${w.method}: ${m.error.message}`)); else w.done(m.result); } } else for (const l of listeners) l(m);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    if (gone) { fail(new Error('Chrome went away: ' + stderr)); return; }
    const n = ++id, clock = setTimeout(() => { waiting.delete(n); fail(new Error(`${method}: no answer in 20 s`)); }, 20000);
    waiting.set(n, { method, done: r => { clearTimeout(clock); done(r); }, fail: e => { clearTimeout(clock); fail(e); } });
    child.stdio[3].write(JSON.stringify({ id: n, method, params, sessionId }) + '\0');
  });
  const close = async () => {
    if (!gone) { send('Browser.close').catch(() => {}); for (let i = 0; i < 30 && !gone; i++) await sleep(100); if (!gone) child.kill('SIGKILL'); }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  return { kind, send, listeners, close };
}

/** The game on a fresh tab. size: [w, h, ratio]; query: '?seed=3'; insets: a notch. */
export async function open(browser, size, query = '?seed=3', insets, url = PAGE) {
  const touch = DEVICES[browser.kind].touch, errors = [], requests = [], { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => browser.send(m, p, sessionId);
  const listener = m => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(m.params.type)) errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  browser.listeners.add(listener);
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable');
  const resize = (w, h, ratio) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: ratio, mobile: touch,
    screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
  await resize(...size);
  if (insets) await send('Emulation.setSafeAreaInsetsOverride', { insets });
  const run = async code => { const r = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await send('Page.navigate', { url: url + query });
  const until = async (code, what, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await run(code).catch(() => false)) return true; await sleep(25); } throw new Error(`waited in vain: ${what || code}`); };
  await until('typeof window.game?.step === "function" && document.readyState === "complete"', 'the game to load');
  // The checks below speak of the game's parts by name: here they are, from its hook (src/main.ts).
  if (await run('!!game.look')) await run(`Object.defineProperties(window, { G: { get: () => game.state, set: v => { game.state = v; } }, sceneT: { get: () => game.sceneT }, buttons: { get: () => game.buttons } });
    Object.assign(window, { rules: game.rules, look: game.look, learned: game.learned, ctx: game.look.ctx, drawFrame: game.draw }); 0`);
  await sleep(150);
  const mouse = (type, x, y, button = 'none', buttons = 0) => send('Input.dispatchMouseEvent', { type, x, y, button, buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const key = (type, code) => { const k = { Enter: ['Enter', 13], Space: [' ', 32], Escape: ['Escape', 27], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39] }[code] || [code.slice(3).toLowerCase(), code.charCodeAt(3)]; return send('Input.dispatchKeyEvent', { type, code, key: k[0], windowsVirtualKeyCode: k[1] }); };
  const touchTo = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p[0], y: p[1], id: p[2] ?? i })) });
  const page = {
    size, errors, requests, send, run, until, resize, mouse, key, touch: touchTo,
    async move(x, y) { await mouse('mouseMoved', x - 9, y - 9); await mouse('mouseMoved', x, y); },
    async click(x, y, button = 'left') { await mouse('mousePressed', x, y, button, button === 'left' ? 1 : 2); await mouse('mouseReleased', x, y, button); },
    async press(code, ms = 40) { await key('keyDown', code); await sleep(ms); await key('keyUp', code); },
    async tap(x, y, ms = 40) { const down = touchTo('touchStart', [[x, y]]); await sleep(ms); await Promise.all([down, touchTo('touchEnd', [])]); },
    async drag(x0, y0, x1, y1, n = 6, ms = 16) { await touchTo('touchStart', [[x0, y0]]); for (let i = 1; i <= n; i++) { await sleep(ms); await touchTo('touchMove', [[x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]]); } },
    async png(file) { const d = Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'); if (file) writeFileSync(file, d); return d; },
    async close() { browser.listeners.delete(listener); await browser.send('Target.closeTarget', { targetId }); },
  };
  return page;
}

/** A PNG from Chrome as { w, h, at(x, y) -> [r, g, b] }. */
export function pixels(png) {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), n = png[25] === 6 ? 4 : 3, parts = [];
  for (let p = 8; p < png.length;) { const len = png.readUInt32BE(p); if (png.toString('latin1', p + 4, p + 8) === 'IDAT') parts.push(png.subarray(p + 8, p + 8 + len)); p += len + 12; }
  const raw = inflateSync(Buffer.concat(parts)), row = w * n, out = Buffer.alloc(row * h);
  for (let y = 0, i = 0; y < h; y++) {
    const filter = raw[i++];
    for (let x = 0; x < row; x++, i++) {
      const a = x >= n ? out[y * row + x - n] : 0, b = y ? out[(y - 1) * row + x] : 0, c = x >= n && y ? out[(y - 1) * row + x - n] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      out[y * row + x] = raw[i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
  }
  return { w, h, at: (x, y) => { const k = (Math.min(h - 1, Math.round(y)) * w + Math.min(w - 1, Math.round(x))) * n; return [out[k], out[k + 1], out[k + 2]]; } };
}

// ---- The checks ----------------------------------------------------------------------------------
let passed = 0; const failed = [];
const ok = (good, what) => { if (good) passed++; else { failed.push(what); console.log('FAIL  ' + what); } };
const settle = () => sleep(120);
/** Play undisturbed: nothing that comes can take a life while the input is being tried. */
const calm = p => p.run('G.safeT = 600; G.spool = 8; learned.move = 9; 0');
const centre = (p, id) => p.run(`(b => b && [b.x + b.w / 2, b.y + b.h / 2])(game.buttons.find(b => b.id === ${JSON.stringify(id)}))`);
const lane = p => p.run('G.craft.lane');

/** The picture reaches every edge, and the rim is drawn where the input thinks it is. */
async function fills(p, where) {
  const [w, h, ratio] = p.size, png = await p.png(), pic = pixels(png), bare = [];
  ok(pic.w === Math.round(w * ratio) && pic.h === Math.round(h * ratio), `${where}: the screenshot is ${pic.w}x${pic.h}`);
  for (let k = 1; k < 20; k++) for (const [x, y] of [[k / 20, 0.995], [0.995, k / 20], [k / 20, 0.6], [0.6, k / 20]]) { const c = pic.at(x * pic.w, y * pic.h); if (c[0] + c[1] + c[2] < 6) bare.push([x, y]); }
  const rim = await p.run('Array.from({ length: G.tube.n }, (_, i) => look.middle(i, 0))');
  const light = rim.filter(q => { let best = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const c = pic.at((q[0] + a) * ratio, (q[1] + b) * ratio); best = Math.max(best, c[0] + c[1] + c[2]); } return best > 330; }).length;
  ok(bare.length < 8, `${where}: the picture does not fill the canvas (${bare.length} of 76 places are bare)`); // the tube's far end is nearly black too
  ok(light >= rim.length * 0.8, `${where}: the rim is not where the input has it (${light} of ${rim.length} lanes)`);
}
/** Every word on the screen: inside it, and over no other word and no foreign button. */
async function words(p, where) {
  const got = await p.run(`(() => { const list = [], was = ctx.fillText; ctx.fillText = function (s, x, y) { const m = this.measureText(s), t = this.getTransform(), q = t.transformPoint(new DOMPoint(x, y)), k = t.a / look.R;
      list.push({ s: String(s), x0: q.x / look.R - m.actualBoundingBoxLeft * k, x1: q.x / look.R + m.actualBoundingBoxRight * k, y0: q.y / look.R - m.actualBoundingBoxAscent * k, y1: q.y / look.R + m.actualBoundingBoxDescent * k }); return was.apply(this, arguments); };
    look.fx.pops.length = 0; drawFrame(1); delete ctx.fillText; return { list, buttons, W: look.W, H: look.H }; })()`);
  const bad = [], { list, buttons, W, H } = got;
  list.forEach((a, i) => {
    if (a.x0 < 0 || a.x1 > W || a.y0 < 0 || a.y1 > H) bad.push(`"${a.s}" leaves the screen`);
    for (const b of list.slice(i + 1)) if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) bad.push(`"${a.s}" over "${b.s}"`);
    for (const b of buttons) { const x = Math.min(a.x1, b.x + b.w) - Math.max(a.x0, b.x), y = Math.min(a.y1, b.y + b.h) - Math.max(a.y0, b.y); if (x > 0.5 && y > 0.5 && (x < a.x1 - a.x0 - 0.5 || y < a.y1 - a.y0 - 0.5)) bad.push(`"${a.s}" over the edge of button ${b.id}`); }
  });
  buttons.forEach((a, i) => { for (const b of buttons.slice(i + 1)) if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) bad.push(`button ${a.id} over ${b.id}`); });
  ok(!bad.length, `${where}: ${bad.join('; ')}`);
  return list.map(t => t.s).join(' ');
}
async function shot(p, name) { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.png(join(SHOTS, `${name}.png`)); } }

/** One window of one device, through every screen. start, press(id): that device's own way to do it. */
async function screens(browser, size, insets) {
  const touch = DEVICES[browser.kind].touch, where = `${browser.kind} ${size.join('x')}`, name = `${browser.kind}-${size.join('x')}`, p = await open(browser, size, '?seed=3', insets);
  const use = (x, y) => touch ? p.tap(x, y) : p.click(x, y);
  ok(await p.run('game.mode') === DEVICES[browser.kind].mode, `${where}: starts in ${await p.run('game.mode')} mode`);
  await sleep(300); const title = await words(p, where + ' title');
  ok(touch ? /DRAG/.test(title) && !/MOUSE|KEYS|CLICK/.test(title) : /MOUSE/.test(title) && /KEYS/.test(title) && !/TAP|DRAG/.test(title), `${where}: the title tells of the wrong controls`);
  await shot(p, name + '-title');
  const inside = async on => { const b = await p.run('({ b: game.buttons, W: innerWidth, H: innerHeight })'), i = insets || { top: 0, right: 0, bottom: 0, left: 0 }; for (const q of b.b) ok(q.w >= (touch ? 48 : 44) && q.h >= (touch ? 48 : 44) && q.x >= i.left && q.y >= i.top && q.x + q.w <= b.W - i.right && q.y + q.h <= b.H - i.bottom, `${where} ${on}: button ${q.id} is small or under the notch`); };
  await inside('title'); await use(size[0] / 2, size[1] * 0.45); await settle();
  ok(await p.run('game.scene') === 'play', `${where}: a ${touch ? 'tap' : 'click'} on the title does not start the game`);
  await calm(p); await sleep(200); await fills(p, where + ' play'); await inside('play');
  await p.run('G.trioSeen = true; learned.fire = true; learned.net = false; 0'); await words(p, where + ' play with a prompt');
  for (const L of [1, 2, 3, 6, 8, 9]) { // no tube of another shape under the prompt or the HUD
    const hit = await p.run(`(() => { const keep = G, seed = 3; G = rules.create(seed); if (${L} > 1) rules.loadLevel(G, ${L}); look.setTube(G); G.trioSeen = true; let plate = null; const was = look.plate; look.plate = (x, y, w, h, a) => { plate = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; was(x, y, w, h, a); }; drawFrame(1); look.plate = was;
      const under = plate && G.tube.pts.some((q, i) => [0, 0.1, 0.3, 1].some(d => { const s = look.edge(i, d); return s[0] > plate[0] && s[0] < plate[2] && s[1] > plate[1] && s[1] < plate[3]; })); const box = look.tubeBox(), cut = Math.min(box.x0, box.y0, look.W - box.x1, look.H - box.y1) < -look.U * 0.06; G = keep; look.setTube(G); return !plate ? 'no prompt' : under ? 'the prompt covers the tube' : cut ? 'the tube is cut off' : ''; })()`);
    ok(!hit, `${where} level ${L}: ${hit}`);
  }
  // a net out, by this device's own input
  await p.run('G.enemies.push({ id: 900, kind: "M", lane: (G.craft.lane + 1) % G.tube.n, d: 0.5, pd: 0.5, hp: 1, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: "", phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); game.events.length = 0');
  const two = await p.run('[0, 1, 2].map(k => look.middle((G.craft.lane + k) % G.tube.n, 0))');
  if (touch) { await p.tap(size[0] / 2, size[1] * 0.8); await settle(); const y = size[1] * 0.8; await p.touch('touchStart', [[size[0] * 0.7, y]]); for (let k = 1; k < 8; k++) { await p.touch('touchMove', [[size[0] * 0.7 - 8 * k, y]]); await sleep(16); } await sleep(150); }
  else { await p.move(...two[0]); await settle(); await p.mouse('mousePressed', ...two[0], 'right', 2); await sleep(60); await p.mouse('mouseMoved', ...two[2], 'right', 2); await sleep(200); }
  ok(await p.run('!!G.thread && rules.laid(G) >= 2'), `${where}: no net can be stretched`); await shot(p, name + '-net');
  if (touch) await p.touch('touchEnd', []); else await p.mouse('mouseReleased', ...two[2], 'right');
  await settle(); ok(await p.run('game.events.some(e => e.type === "drop" && e.n >= 1)'), `${where}: letting go does not drop the net on the enemy`);
  await use(...await centre(p, 'pause')); await settle(); ok(await p.run('game.scene') === 'pause', `${where}: the pause button does not pause`);
  await words(p, where + ' pause'); await inside('pause'); await shot(p, name + '-pause');
  await use(...await centre(p, 'resume')); await sleep(200); ok(await p.run('game.scene') === 'play', `${where}: RESUME does not resume`);
  await p.run('G.lives = 1; G.safeT = 0; G.score = 123450; G.biggest = 8; G.level = 12; G.enemies.push({ id: 901, kind: "M", lane: G.craft.lane, d: 0.001, pd: 0.001, hp: 1, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: "", phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); 0');
  await p.until('game.scene === "over" && sceneT > 0.7', where + ' game over'); await words(p, where + ' game over'); await inside('game over'); await shot(p, name + '-over');
  await use(...await centre(p, 'again')); await settle(); ok(await p.run('game.scene === "play" && G.level === 1 && G.score === 0'), `${where}: PLAY AGAIN does not start a new run`);
  ok(!p.errors.length, `${where}: the page logs an error: ${p.errors[0]}`);
  ok(p.requests.every(u => u.startsWith(PAGE) || u.startsWith('data:')), `${where}: the single file asks for something else: ${p.requests.join(' ')}`); await p.close();
}

async function mouseAndKeys(browser) {
  const where = browser.kind, p = await open(browser, [1280, 720, 1]), shots = () => p.run('game.events.filter(e => e.type === "shot").length');
  await p.press('Enter'); await settle(); ok(await p.run('game.scene') === 'play', `${where}: Enter does not start`); await calm(p);
  const from = await lane(p); await p.press('ArrowRight', 60); await settle(); ok(await lane(p) !== from, `${where}: the right arrow does not move the craft`);
  await p.run('game.events.length = 0'); await p.press('Space', 250); ok(await shots() > 0, `${where}: Space does not fire`);
  await p.key('keyDown', 'KeyX'); await settle(); await p.press('ArrowLeft', 250); const laid = await p.run('rules.laid(G)'); await p.key('keyUp', 'KeyX'); await settle();
  ok(laid >= 2 && await p.run('game.events.some(e => e.type === "drop")'), `${where}: X does not work the net (${laid} lanes)`);
  const far = await p.run('look.middle(9, 0)'); await p.move(...far); await sleep(400); ok(await lane(p) === 9, `${where}: the craft does not run to the pointer`);
  await p.run('game.events.length = 0'); await p.mouse('mousePressed', ...far, 'left', 1); await sleep(250); await p.mouse('mouseReleased', ...far, 'left'); ok(await shots() > 0, `${where}: the left button does not fire`);
  await p.press('KeyP'); await settle(); ok(await p.run('game.scene') === 'pause', `${where}: P does not pause`); await p.press('Escape'); await settle(); ok(await p.run('game.scene') === 'play', `${where}: Esc does not resume`);
  ok(!p.errors.length, `${where}: the page logs an error: ${p.errors[0]}`); await p.close();
}

async function thumb(browser) {
  const p = await open(browser, [390, 844, 2]), still = async () => { await p.run('game.events.length = 0; G.thread = null; G.spool = 8; G.craft.lane = 2; 0'); await settle(); };
  const count = type => p.run(`game.events.filter(e => e.type === "${type}").length`);
  await p.tap(195, 300); await settle(); await calm(p); await sleep(200); await still();
  await p.touch('touchStart', [[200, 650]]); await sleep(450); const fired = await count('shot'), stood = await lane(p); await p.touch('touchEnd', []); await settle();
  ok(fired > 0 && stood === 2, `phone: a still thumb does not fire (${fired} shots, lane ${stood})`); ok(!await p.run('!!G.thread'), 'phone: lifting after firing pins the net');
  await still(); await p.drag(200, 650, 176, 650, 2, 10); await p.touch('touchEnd', []); await settle(); ok(await lane(p) === 3 && !await count('pin'), 'phone: a quick short drag is not one lane, or pins the net');
  await still(); await p.tap(200, 650); await settle(); ok(await p.run('!!G.thread') && await lane(p) === 2, 'phone: a tap does not pin the net'); // on the hexagon's floor lanes 2, 3 run left, 4 up and left
  await p.drag(260, 650, 260 - 23 * 2, 650 - 23, 3, 4); await p.touch('touchEnd', []); await settle();
  ok(await p.run('(e => !!e && e.lanes.length >= 3)(game.events.find(e => e.type === "drop"))'), 'phone: a quick sweep loses lanes on the lift');
  await still(); await p.touch('touchStart', [[200, 650, 1]]); await p.touch('touchStart', [[200, 650, 1], [100, 300, 2]]); await settle(); ok(await p.run('game.scene') === 'play' && !await p.run('!!G.thread'), 'phone: a second finger does something'); await p.touch('touchEnd', []); await settle();
  const b = await centre(p, 'pause'); await still(); await p.drag(b[0], b[1], b[0] - 60, b[1]); await p.touch('touchEnd', []); await settle(); ok(await p.run('game.scene') === 'play' && await lane(p) !== 2, 'phone: a drag that begins on the pause button does not steer');
  // past the end of an open rim nothing is saved up: one lane back is one lane back
  await p.run('G = rules.create(3); rules.loadLevel(G, 3); look.setTube(G); G.safeT = 600; G.craft.lane = 1; 0'); await p.touch('touchStart', [[200, 650]]);
  for (let k = 1; k <= 8; k++) { await p.touch('touchMove', [[200 + 20 * k, 650]]); await sleep(20); } await settle(); const end = await lane(p);
  for (let k = 1; k <= 3; k++) { await p.touch('touchMove', [[360 - 10 * k, 650]]); await sleep(20); } await settle(); ok(end === 0 && await lane(p) === 1, `phone: turning back at the end of an open rim does not answer at once (${end}, ${await lane(p)})`); await p.touch('touchEnd', []);
  // turn it with the thumb down: play goes on, everything is laid out again
  await p.touch('touchStart', [[200, 650]]); await p.resize(844, 390, 2); p.size = [844, 390, 2]; await sleep(600); ok(await p.run('game.scene === "play" && look.W === 844 && look.H === 390'), 'phone: turning it pauses the game or leaves the layout'); await p.touch('touchEnd', []); await fills(p, 'phone turned');
  await p.drag(400, 60, 400, 360); await p.touch('touchEnd', []); await p.touch('touchStart', [[300, 200, 1], [500, 200, 2]]); for (let k = 1; k < 6; k++) await p.touch('touchMove', [[300 - 20 * k, 200, 1], [500 + 20 * k, 200, 2]]); await p.touch('touchEnd', []);
  await p.tap(400, 200); await p.tap(400, 200); await settle();
  ok(await p.run('scrollX + scrollY === 0 && visualViewport.scale === 1 && visualViewport.offsetTop === 0 && String(getSelection()) === ""'), 'phone: the page scrolls, zooms or selects');
  ok(!p.errors.length, `phone: the page logs an error: ${p.errors[0]}`); await p.close();
}

const is = async (p, want, what) => { await settle(); const got = await p.run('game.mode'); ok(got === want, `${what}: ${got} mode, not ${want}`); };
/** A wrong report is put right by use; a mouse, once seen, keeps its layout. */
async function corrections(phone) {
  let p = await open(phone, [820, 1180, 2]); await p.tap(400, 500); await is(p, 'touch', 'phone after a tap'); await sleep(1100);
  await p.mouse('mouseMoved', 300, 300); await p.mouse('mouseMoved', 300, 300); await is(p, 'touch', 'phone after a mouse event without movement');
  await p.mouse('mouseMoved', 320, 330); await is(p, 'mouse', 'phone with a mouse moved'); await p.tap(400, 900); await is(p, 'mouse', 'phone with a mouse, touched'); await p.close();
  p = await open(phone, [390, 844, 3]); await p.press('ArrowLeft'); await is(p, 'mouse', 'phone with a key pressed'); await p.tap(200, 300); await is(p, 'touch', 'phone with a key, then touched'); ok(!p.errors.length, `phone: the page logs an error: ${p.errors[0]}`); await p.close();
}
async function oddFirst(b) { const p = await open(b, [390, 844, 3]); await is(p, 'mouse', 'odd phone at the start'); await p.tap(200, 300); await is(p, 'touch', 'odd phone after the first touch'); }
async function touchFirst(laptop) {
  const p = await open(laptop, [1366, 768, 1]); await p.tap(600, 300); await is(p, 'mouse', 'laptop touched before any mouse'); await sleep(1100); await p.move(500, 400); await is(p, 'mouse', 'laptop with its mouse moved');
  await calm(p); const from = await lane(p); await p.drag(600, 600, 500, 600); await p.touch('touchEnd', []); await is(p, 'mouse', 'laptop touched after the mouse'); ok(await lane(p) !== from, 'laptop: touch does not steer in mouse mode'); await p.close();
}

/** The folder build on a web server with the policy the live server sends: it plays, and asks for nothing else. */
async function served(browser) {
  const dist = join(HERE, '../dist'), policy = /add_header Content-Security-Policy "([^"]+)"/.exec(readFileSync(join(HERE, '../deploy/default.conf'), 'utf8'))?.[1] ?? '';
  ok(/connect-src 'none'/.test(policy), "served: deploy/default.conf's policy does not forbid connections");
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname, file = resolve(dist, '.' + (path === '/' ? '/index.html' : path));
    let body; try { if (!file.startsWith(resolve(dist))) throw 0; body = readFileSync(file); } catch { res.writeHead(404, { 'Content-Security-Policy': policy }).end(); return; }
    res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Content-Security-Policy': policy, 'X-Content-Type-Options': 'nosniff' }).end(body);
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`, p = await open(browser, [1280, 720, 1], '?seed=3', undefined, origin + '/');
    await p.press('Enter'); await settle(); ok(await p.run('game.scene') === 'play', 'served: Enter does not start'); await calm(p);
    await p.run('game.events.length = 0'); await p.press('Space', 400); ok(await p.run('game.events.some(e => e.type === "shot")'), 'served: Space does not fire');
    await fills(p, 'served play'); await shot(p, 'served-play');
    const other = p.requests.filter(u => !u.startsWith(origin + '/') && !u.startsWith('data:') && !u.startsWith('blob:'));
    ok(p.requests.length >= 2 && !other.length, `served: ${p.requests.length} requests, not its own: ${other.join(' ')}`);
    ok(!p.errors.length, `served: the page logs an error: ${p.errors[0]}`);
    ok(await p.run('fetch("./index.html").then(() => "sent", () => "refused")') === 'refused', 'served: the policy is not in force, a fetch went out');
    await p.close();
  } finally { server.closeAllConnections(); server.close(); }
}

async function main() {
  const notch = [{ top: 59, right: 0, bottom: 34, left: 0 }, { top: 0, right: 59, bottom: 21, left: 59 }];
  const sizes = (kind, list) => [kind, async b => { for (const [s, pad] of list) await screens(b, s, pad); }];
  const jobs = [ // each in a browser of its own, all at once: none waits for another
    sizes('computer', [[[1280, 720, 1]], [[1280, 720, 2]], [[1920, 1080, 1]], [[320, 568, 1]]]),
    sizes('computer', [[[1920, 1080, 3]], [[390, 844, 1]], [[844, 390, 1]], [[820, 1180, 2]]]),
    sizes('laptop', [[[1366, 768, 1]], [[1366, 768, 2]], [[1366, 768, 3]]]),
    sizes('phone', [[[390, 844, 1]], [[390, 844, 2]], [[390, 844, 3]], [[844, 390, 1]], [[320, 568, 2]]]),
    sizes('phone', [[[844, 390, 3]], [[820, 1180, 2]], [[1180, 820, 2]], [[393, 852, 3], notch[0]], [[852, 393, 3], notch[1]]]),
    ['computer', mouseAndKeys], ['computer', served], ['laptop', async b => { await mouseAndKeys(b); await touchFirst(b); }], ['phone', async b => { await thumb(b); await corrections(b); }], ['oddPhone', oddFirst],
  ];
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
  await Promise.all(jobs.filter(j => !only || j[0] === only).map(async ([kind, job]) => {
    let b; try { b = await launch(kind); await job(b); } catch (e) { failed.push(e.message); console.log(`FAIL  ${kind}: ${e.stack}`); } finally { if (b) await b.close(); }
  }));
  console.log(`${passed} passed, ${failed.length} failed`); process.exitCode = failed.length ? 1 : 0;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
