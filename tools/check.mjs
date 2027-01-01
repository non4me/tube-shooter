// The browser check of the built game: npm run check (which builds first), or
// node tools/check.mjs [--shots DIR] [--page other/index.html] [--only computer|laptop|phone|oddPhone] [--job firstMinute]
// Needs Node and a Chromium headless shell (studio/chrome.sh, or PAGE_SHOT_BROWSER). It opens the single file
// (dist-single/index.html) by file:// over the DevTools protocol (a pipe, no port), sends real input events, then
// serves the folder build (dist/) on 127.0.0.1 under deploy/default.conf's own policy. It ends with code 1 when
//   the page logs an error, the picture does not fill the canvas at any ratio, the mode is wrong for
//   a kind of device, a tap, click or key does not do its job, or the page asks for anything but its own files.
// Another script may import open() and DEVICES to drive the game the same way.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { makeObedient, REACTION } from './obedient.mjs';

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
  await inside('title');
  for (const id of ['sound', 'music', 'flash']) { const was = await p.run('localStorage.getItem("hollow-loom.v1")'), at = await centre(p, id); ok(!!at, `${where} title: no ${id} button`); if (!at) continue; await use(...at); await settle(); ok(await p.run('game.scene') === 'title' && await p.run('localStorage.getItem("hollow-loom.v1")') !== was, `${where}: the ${id} button does nothing that is kept`); await use(...at); await settle(); }
  await use(size[0] / 2, size[1] * 0.45); await settle();
  ok(await p.run('game.scene') === 'play', `${where}: a ${touch ? 'tap' : 'click'} on the title does not start the game`);
  await calm(p); await sleep(200); await fills(p, where + ' play'); await inside('play');
  ok(await p.run('game.music.running'), `${where}: no music in play`);
  await p.run('G.trioSeen = true; learned.fire = true; learned.net = false; G.thread = null; 0'); await words(p, where + ' play with a prompt');
  for (const L of [1, 2, 3, 6, 8, 9]) { // no tube of another shape under the prompt or the HUD
    const hit = await p.run(`(() => { const keep = G, seed = 3; G = rules.create(seed); if (${L} > 1) rules.loadLevel(G, ${L}); look.setTube(G); G.trioSeen = true; G.levelT = -1e9; for (const k of [0, 1, 2]) G.enemies.push({ id: 800 + k, kind: 'M', lane: G.craft.lane + k, d: 0.5, pd: 0.5, hp: 1, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: '', phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); let plate = null; const was = look.plate; look.plate = (x, y, w, h, a) => { plate = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; was(x, y, w, h, a); }; drawFrame(1); look.plate = was;
      const under = plate && G.tube.pts.some((q, i) => [0, 0.1, 0.3, 1].some(d => { const s = look.edge(i, d); return s[0] > plate[0] && s[0] < plate[2] && s[1] > plate[1] && s[1] < plate[3]; })); const box = look.tubeBox(), cut = Math.min(box.x0, box.y0, look.W - box.x1, look.H - box.y1) < -look.U * 0.06; G = keep; look.setTube(G); return !plate ? 'no prompt' : under ? 'the prompt covers the tube' : cut ? 'the tube is cut off' : ''; })()`);
    ok(!hit, `${where} level ${L}: ${hit}`);
  }
  for (const reduced of [false, true]) { // what the later levels add: each is drawn, changes the picture where it stands, and logs nothing
    const bad = await p.run(`(() => { const keep = G, was = game.settings.reduced, bad = []; game.settings.reduced = ${reduced};
      const put = (kind, lane, d, more) => G.enemies.push({ id: G.nextId++, kind, lane, d, pd: d, hp: game.tables.kinds[kind].hits, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: '', phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1, ...more });
      const level = L => { G = rules.create(3); rules.loadLevel(G, L); look.setTube(G); G.levelT = -1e9; look.fx.pops.length = look.fx.scraps.length = 0; };
      const read = q => { const r = Math.max(5, look.U * 0.05); return ctx.getImageData((q[0] - r) * look.R, (q[1] - r) * look.R, 2 * r * look.R, 2 * r * look.R).data; };
      const changed = (what, where, act) => { drawFrame(1); const q = where(), a = read(q); act(); drawFrame(1); const b = read(q); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; if (n < a.length / 4 * 0.08) bad.push(what + ' is not seen (' + n + ' of ' + a.length / 4 + ')'); };
      level(6); changed('an earwig', () => look.middle(2, 0.5), () => put('E', 2, 0.5, { phase: 'run' }));
      level(7); changed('a cocoon', () => look.middle(3, 0.5), () => put('C', 3, 0.5, { phase: 'fall' })); changed('its mark on the next lane', () => look.middle(8, 0.03), () => put('C', 7, 0.5, { phase: 'hang', phaseT: 0.5, phaseFor: 4 }));
      level(6); const c = look.craftPlace(), bar = () => [c.x + c.out[0] * (c.D / 2 + look.U * 0.062), c.y + c.out[1] * (c.D / 2 + look.U * 0.062)]; changed('Triple Reed on the craft', bar, () => { G.reedT = 8; }); G.reedT = 4; drawFrame(1); const half = read(bar()); G.reedT = 0.01; changed('its time running out', bar, () => { G.reedT = 8; });
      level(13); const far = look.middle(4, 1); G.levelT = 3; for (let i = 0; i < 12; i++) drawFrame(1); /* one redraw of the cloth is spread over up to 6 pictures */ const to = look.middle(4, 1), moved = Math.hypot(to[0] - far[0], to[1] - far[1]) / look.U, rim = look.middle(4, 0); G.levelT = 0; drawFrame(1); const same = look.middle(4, 0);
      if (${reduced} ? moved > 0 : Math.abs(moved - 0.064) > 0.002) bad.push('the tube sways by ' + moved); if (Math.hypot(rim[0] - same[0], rim[1] - same[1]) > 0.001) bad.push('the rim moves with the sway');
      level(5); G.levelT = 3; drawFrame(1); const a5 = look.middle(4, 1); G.levelT = 0; drawFrame(1); if (look.middle(4, 1)[0] !== a5[0]) bad.push('level 5 sways');
      game.settings.reduced = was; G = keep; look.setTube(G); drawFrame(1); return bad; })()`);
    ok(!bad.length, `${where}${reduced ? ' reduced' : ''}: ${bad.join('; ')}`);
  }
  // a net out, by this device's own input
  await p.run('G.enemies.push({ id: 900, kind: "M", lane: (G.craft.lane + 1) % G.tube.n, d: 0.5, pd: 0.5, hp: 1, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: "", phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); game.events.length = 0');
  const two = await p.run('[0, 1, 2].map(k => look.middle((G.craft.lane + k) % G.tube.n, 0))');
  if (touch) { await p.tap(size[0] / 2, size[1] * 0.8); await settle(); const y = size[1] * 0.8; await p.touch('touchStart', [[size[0] * 0.7, y]]); for (let k = 1; k < 8; k++) { await p.touch('touchMove', [[size[0] * 0.7 - 8 * k, y]]); await sleep(16); } await sleep(150); }
  else { await p.move(...two[0]); await settle(); await p.mouse('mousePressed', ...two[0], 'right', 2); await sleep(60); await p.mouse('mouseMoved', ...two[2], 'right', 2); await sleep(200); }
  ok(await p.run('!!G.thread && rules.laid(G) >= 2'), `${where}: no net can be stretched`); ok(await p.run('game.music.ducked'), `${where}: the music is not quieter with a thread out`); await shot(p, name + '-net');
  if (touch) await p.touch('touchEnd', []); else await p.mouse('mouseReleased', ...two[2], 'right');
  await settle(); ok(await p.run('game.events.some(e => e.type === "drop" && e.n >= 1)'), `${where}: letting go does not drop the net on the enemy`);
  await use(...await centre(p, 'pause')); await settle(); ok(await p.run('game.scene') === 'pause', `${where}: the pause button does not pause`); ok(!await p.run('game.music.running'), `${where}: music in the pause`);
  await words(p, where + ' pause'); await inside('pause'); await shot(p, name + '-pause');
  await use(...await centre(p, 'resume')); await sleep(200); ok(await p.run('game.scene') === 'play', `${where}: RESUME does not resume`);
  await p.run('G.lives = 1; G.safeT = 0; G.score = 123450; G.biggest = 8; G.level = 12; G.enemies.push({ id: 901, kind: "M", lane: G.craft.lane, d: 0.001, pd: 0.001, hp: 1, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: "", phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); 0');
  await p.until('game.scene === "over" && sceneT > 0.7', where + ' game over'); ok(!await p.run('game.music.running'), `${where}: music after the game is over`);
  for (const [cause, killer, biggest, score, best] of [['HIT BY A SHOT', '', 8, 100, 1234567], ['THE RIM GAVE WAY', '', 0, 100, 1234567], ['REACHED AT THE RIM', 'E', 2, 1234567, 1234567], ['REACHED AT THE RIM', 'C', 3, 5, 1234567]]) { // every ending fits
    const t = await p.run(`(() => { const k = [G.cause, G.killer, G.biggest, G.score, game.kept.best, game.app.newBest]; Object.assign(G, { cause: '${cause}', killer: '${killer}', biggest: ${biggest}, score: ${score} }); game.kept.best = ${best}; game.app.newBest = false; window.backTo = k; })()`).then(() => words(p, `${where} game over by ${killer || cause}`));
    ok(/LEVEL 12/.test(t) && (biggest ? t.includes('BIGGEST NET \u00d7' + biggest) : /NOTHING NETTED/.test(t) && /Try a net/.test(t) && /nine times as much/.test(t)) && t.includes(score === best ? 'EQUAL TO YOUR BEST' : `${best - score} BELOW YOUR BEST`), `${where}: the game over screen leaves something out: ${t}`);
    await p.run('[G.cause, G.killer, G.biggest, G.score, game.kept.best, game.app.newBest] = backTo; 0');
  }
  await words(p, where + ' game over'); await inside('game over'); await shot(p, name + '-over');
  await use(...await centre(p, 'again')); await settle(); ok(await p.run('game.scene === "play" && G.level === 1 && G.score === 0'), `${where}: PLAY AGAIN does not start a new run`);
  ok(!p.errors.length, `${where}: the page logs an error: ${p.errors[0]}`);
  ok(p.requests.every(u => u.startsWith(PAGE) || u.startsWith('data:')), `${where}: the single file asks for something else: ${p.requests.join(' ')}`); await p.close();
}

async function mouseAndKeys(browser) {
  { // N is the music, M the sound, each remembered; a hidden or blurred page is silent; the screen is kept awake in play only
    const p = await open(browser, [1280, 720, 1]), kept = () => p.run('JSON.parse(localStorage.getItem("hollow-loom.v1") || "{}")');
    await p.run('window.locks = [0, 0]; Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { locks[0]++; return { release: async () => { locks[1]++; }, addEventListener() {} }; } } }); 0');
    await p.press('Enter'); await settle(); await calm(p); ok(await p.run('game.music.running'), `${browser.kind}: no music in play`); ok((await p.run('locks')).join() === '1,0', `${browser.kind}: the screen may sleep in play (${await p.run('locks')})`);
    await p.press('KeyN'); await settle(); ok(!await p.run('game.music.running') && (await kept()).music === false && (await kept()).sound === true, `${browser.kind}: N does not switch the music alone off`);
    await p.press('KeyM'); await settle(); ok((await kept()).sound === false && (await kept()).music === false, `${browser.kind}: M does not switch the sound`); await p.press('KeyN'); await settle(); ok(await p.run('game.music.running'), `${browser.kind}: no music with the sound off`);
    await p.press('KeyP'); await settle(); ok(!await p.run('game.music.running'), `${browser.kind}: music in the pause`); ok((await p.run('locks')).join() === '1,1', `${browser.kind}: the pause keeps the screen awake (${await p.run('locks')})`); await p.press('KeyP'); await settle(); ok(await p.run('game.music.running'), `${browser.kind}: no music after the pause`); ok((await p.run('locks')).join() === '2,1', `${browser.kind}: the screen may sleep after the pause`);
    await p.run('Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); 0'); ok(!await p.run('game.music.running'), `${browser.kind}: music on a hidden page`);
    await p.send('Page.reload'); await sleep(300); await p.until('typeof window.game?.step === "function"'); ok(await p.run('game.settings.sound === false && game.settings.music === true'), `${browser.kind}: the two switches are not remembered`); await p.close();
  }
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

/** Runs in the page (?manual=1): level 1 played by tools/obedient.mjs, who reads the words of the prompt and the head of the arrow off the picture and answers with real event objects. */
function newcomer(device, stray, makeObedient) {
  const look = game.look, ctx = look.ctx, canvas = ctx.canvas, see = makeObedient(device, stray), HEAD = 0.1; // an arrow's points lie at this depth, the last is its head
  let plate = null, said = [], head = null, drawing = false, at = [1, 1], held = false, firing = false, id = 1, thumb = null, next = 0;
  const wasPlate = look.plate, wasMiddle = look.middle, wasText = ctx.fillText;
  look.plate = (...a) => { plate = a; wasPlate(...a); }; look.middle = (lane, d) => { if (drawing && d === HEAD && plate) head = (lane + game.state.tube.n) % game.state.tube.n; return wasMiddle(lane, d); };
  ctx.fillText = function (s, x, y) { if (drawing && plate) { const p = this.getTransform().transformPoint(new DOMPoint(x, y)), px = p.x / look.R, py = p.y / look.R; if (Math.abs(px - plate[0]) <= plate[2] / 2 && Math.abs(py - plate[1]) <= plate[3] / 2) said.push(s); } return wasText.apply(this, arguments); };
  const clock = () => 5000 + game.app.now * 1000, send = (target, e) => { Object.defineProperty(e, 'timeStamp', { value: clock() }); target.dispatchEvent(e); };
  const mouse = (type, button = 0) => send(canvas, new MouseEvent(type, { clientX: at[0], clientY: at[1], button, bubbles: true, cancelable: true }));
  const key = (type, code) => send(window, new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
  const finger = type => { const t = new Touch({ identifier: id, target: canvas, clientX: thumb[0], clientY: thumb[1] }); send(canvas, new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
  const way = to => { const n = game.state.tube.n, d = ((to - game.state.craft.lane) % n + n) % n; return d ? d * 2 > n ? -1 : 1 : 0; }, asked = [];
  const toward = s => { const t = game.state.tube.tangents[game.state.craft.lane]; return [t[0] * s, t[1] * s]; };
  const middle = [innerWidth / 2, innerHeight * 0.4]; // start, as the title says
  if (device === 'mouse') { at = middle; mouse('mousedown'); mouse('mouseup'); } else if (device === 'keys') { key('keydown', 'Enter'); key('keyup', 'Enter'); } else { thumb = middle; finger('touchstart'); finger('touchend'); thumb = null; }
  let i = 0, view = { text: '', to: null }, down = '';
  for (; i < 7200 && game.scene === 'play' && game.state.level === 1 && game.state.lives === 3; i++) {
    if (i % 4 === 0) { plate = null; said = []; head = null; drawing = true; game.draw(1); drawing = false; const text = said.filter(s => !/^(ARROWS|SPACE|X)$/.test(s)).join(' '); view = { text, to: head }; if (text && asked[asked.length - 1] !== text) asked.push(text); }
    const act = see(i, { ...view, lane: game.state.craft.lane }), dir = act.to === null ? 0 : way(act.to);
    if (device === 'mouse') {
      if (act.to !== null) { const p = wasMiddle(act.to, 0); if (p[0] !== at[0] || p[1] !== at[1]) { at = [...p]; mouse('mousemove'); } }
      for (const n of act.net) mouse(n === 'down' ? 'mousedown' : 'mouseup', 2); if (act.fire !== firing) { firing = act.fire; mouse(firing ? 'mousedown' : 'mouseup'); }
    } else if (device === 'keys') {
      if (down && i >= next - 4) { key('keyup', down); down = ''; } // an arrow key tapped once a lane, the one that looks that way
      if (dir && i >= next) { const t = toward(dir); down = Math.abs(t[0]) >= Math.abs(t[1]) ? t[0] > 0 ? 'ArrowRight' : 'ArrowLeft' : t[1] > 0 ? 'ArrowDown' : 'ArrowUp'; key('keydown', down); next = i + 8; }
      for (const n of act.net) key(n === 'down' ? 'keydown' : 'keyup', 'KeyX'); if (act.fire !== firing) { firing = act.fire; key(firing ? 'keydown' : 'keyup', 'Space'); }
    } else {
      if (!act.down && thumb && held === false) { finger('touchend'); thumb = null; id++; }
      if (act.net.includes('tap')) held = i; if (held !== false) { if (held === i) { thumb = [innerWidth / 2, innerHeight * 0.8]; finger('touchstart'); } else if (i - held === 3) { finger('touchend'); thumb = null; id++; held = false; } }
      else if (act.down) { if (!thumb) { thumb = [innerWidth / 2, innerHeight * 0.75]; finger('touchstart'); } if (dir && i >= next) { const t = toward(dir), lane = Math.max(16, Math.min(26, 0.055 * Math.min(innerWidth, innerHeight))) * 1.02; thumb = [thumb[0] + t[0] * lane, thumb[1] + t[1] * lane]; finger('touchmove'); next = i + 5; } }
    }
    game.step(1, false);
  }
  delete ctx.fillText; look.plate = wasPlate; look.middle = wasMiddle;
  return { level: game.state.level, lives: game.state.lives, score: game.state.score, cause: game.state.cause, net: game.learned.net, at: (i / 60).toFixed(1), asked };
}
/** Who does what the prompts say, 0.6 s late, and nothing else, loses no life on level 1; nor after one net press by mistake. */
async function firstMinute(browser) {
  const devices = DEVICES[browser.kind].touch ? ['touch'] : ['mouse', 'keys'], size = DEVICES[browser.kind].touch ? [390, 844, 1] : [1280, 720, 1];
  for (const device of devices) for (const [seed, stray] of [[5, -1], [8, -1], [1, -1], [3, 40], [8, 500], [12, 1100]]) {
    const where = `first minute by ${device}, seed ${seed}${stray < 0 ? '' : `, a stray net press at step ${stray}`}`, p = await open(browser, size, `?manual=1&seed=${seed}`);
    const r = await p.run(`(${newcomer})('${device}', ${stray}, (() => { const REACTION = ${REACTION}; return ${makeObedient}; })())`), said = r.asked.join(' > ');
    ok(r.level === 2 && r.lives === 3, `${where}: a life is lost at ${r.at} s, ${r.cause}; the prompts: ${said}`);
    if (stray < 0) ok(r.net, `${where}: no net is learnt; the prompts: ${said}`); if (stray === 40) ok(/(PRESS|TAP) AGAIN TO DROP/.test(said), `${where}: nobody tells of the thread; the prompts: ${said}`);
    ok(!p.errors.length, `${where}: the page logs an error: ${p.errors[0]}`); await p.close();
  }
}

/** Less flashing: the system's wish counts until the player uses the switch, whatever else was saved; the end and the pause tell everything in words a stranger knows. */
async function wishes(browser) {
  const p = await open(browser, [1280, 720, 1]), motion = value => p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] }), again = async () => { await p.send('Page.reload'); await sleep(300); await p.until('typeof window.game?.step === "function"'); return p.run('game.settings.reduced'); };
  await motion('no-preference'); ok(await again() === false, 'wishes: less flashing though nobody asked'); await p.press('KeyM'); await p.press('KeyM'); await settle();
  await motion('reduce'); ok(await again() === true, "wishes: the system's reduced motion is ignored once the sound was switched"); await p.press('KeyF'); await settle(); ok(await again() === false, "wishes: the player's own switch is forgotten");
  await motion('no-preference'); await p.press('KeyF'); await settle(); ok(await again() === true, "wishes: the player's own switch is forgotten (less)");
  await p.run(`localStorage.setItem('hollow-loom.v1', '{"best":7,"sound":true,"music":true,"reduced":false}')`); await motion('reduce'); ok(await again() === true && await p.run('game.kept.best') === 7, 'wishes: a save from before 1.0.0 hides the system\'s wish, or its best score is lost');
  await p.close();
  const q = await open(browser, [1280, 720, 1], '?manual=1&seed=3'), said = code => q.run(`(() => { const c = game.look.ctx, list = [], was = c.fillText; c.fillText = function (s) { list.push(s); return was.apply(this, arguments); }; ${code}; game.draw(1); delete c.fillText; return list.join(' | '); })()`);
  const pause = await said("game.press('Enter'); game.step(5); game.press('KeyP')"); ok(/P: resume/.test(pause) && /R: restart/.test(pause) && /M: sound/.test(pause) && /N: music/.test(pause) && /F: flashing/.test(pause), `pause: a key is not listed: ${pause}`);
  const caught = await said("game.press('KeyP'); game.step(40); G.safeT = 0; G.enemies.push({ id: 900, kind: 'M', lane: G.craft.lane, d: 0.001, pd: 0.001, hp: 1, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: '', phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); game.step(10)"); ok(/CAUGHT AT THE RIM/.test(caught), `a life lost: ${caught}`);
  const clear = await said('game.step(60); G.enemies = []; G.pending = []; G.nextGroup = G.spec.groups.length; game.step(5)'); ok(/RIM UNBROKEN \+600/.test(clear), `level end: ${clear}`); const none = await said("game.start(5); G.lives = 1; G.cause = 'REACHED AT THE RIM'; G.killer = 'M'; game.kept.best = 0; game.app.newBest = false; game.app.scene = 'over'"); ok(/NO POINTS YET/.test(none) && /A moth reached you/.test(none), `game over without a point: ${none}`); await q.close();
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
    res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Content-Security-Policy': policy, 'X-Content-Type-Options': 'nosniff' }).end(body);
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`, p = await open(browser, [1280, 720, 1], '?seed=3', undefined, origin + '/');
    await p.press('Enter'); await settle(); ok(await p.run('game.scene') === 'play', 'served: Enter does not start'); await calm(p);
    await p.run('game.events.length = 0'); await p.press('Space', 400); ok(await p.run('game.events.some(e => e.type === "shot")'), 'served: Space does not fire');
    await fills(p, 'served play'); await shot(p, 'served-play');
    // the page's own files: each is there, is what it says, and the policy lets the page show it
    const head = await p.run(`[...document.querySelectorAll('link, meta[property], meta[name]')].map(e => [e.rel || e.getAttribute('property') || e.name, e.getAttribute('href') || e.content])`), tag = k => head.find(h => h[0] === k)?.[1];
    ok(tag('description') && tag('og:title') && tag('og:description') && tag('og:url') === tag('og:image').replace('share.png', ''), `served: a shared link has no title, description or picture (${JSON.stringify(head)})`);
    const made = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8')), size = f => { const b = readFileSync(join(dist, f)); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
    ok(made.display === 'fullscreen' && made.start_url === './' && made.icons.filter(i => i.type === 'image/png').every(i => size(i.src) === i.sizes), 'served: the manifest or its icons are wrong'); ok(size(new URL(tag('og:image')).pathname.slice(1)) === '1200x630' && size(tag('apple-touch-icon')) === '180x180', 'served: the share picture or the iPhone icon has the wrong size');
    for (const f of [tag('icon'), tag('apple-touch-icon'), 'share.png', ...made.icons.map(i => i.src)]) ok(await p.run(`new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth > 0); i.onerror = () => r(false); i.src = ${JSON.stringify(f)}; })`), `served: the page cannot show ${f}`);
    const man = await p.send('Page.getAppManifest'), cannot = (await p.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId); ok(man.url.endsWith('/manifest.webmanifest') && !man.errors.length && man.data, `served: the browser does not take the manifest: ${JSON.stringify(man.errors)}`); ok(!cannot.some(e => /manifest|icon|display|start/.test(e)), `served: cannot be put on the home screen: ${cannot}`);
    const other = p.requests.filter(u => !u.startsWith(origin + '/') && !u.startsWith('data:') && !u.startsWith('blob:'));
    ok(p.requests.length >= 2 && !other.length, `served: ${p.requests.length} requests, not its own: ${other.join(' ')}`);
    ok(!p.errors.length, `served: the page logs an error: ${p.errors[0]}`);
    ok(await p.run('fetch("./index.html").then(() => "sent", () => "refused")') === 'refused', 'served: the policy is not in force, a fetch went out');
    await p.close();
  } finally { server.closeAllConnections(); server.close(); }
}

async function main() {
  const notch = [{ top: 59, right: 0, bottom: 34, left: 0 }, { top: 0, right: 59, bottom: 21, left: 59 }];
  const sizes = (kind, list) => list.map(([s, pad]) => [kind, b => screens(b, s, pad)]);
  const jobs = [ // each in a browser of its own, a few at a time, the largest windows first
    ...sizes('computer', [[[1920, 1080, 3]]]), ['phone', async b => { await thumb(b); await corrections(b); }], ['laptop', async b => { await mouseAndKeys(b); await touchFirst(b); }], ['computer', mouseAndKeys], ['computer', firstMinute], ['phone', firstMinute], ['computer', wishes],
    ...sizes('laptop', [[[1366, 768, 3]], [[1366, 768, 2]]]), ...sizes('phone', [[[820, 1180, 2]], [[1180, 820, 2]], [[844, 390, 3]], [[390, 844, 3]], [[393, 852, 3], notch[0]], [[852, 393, 3], notch[1]]]),
    ...sizes('computer', [[[1280, 720, 1]], [[1280, 720, 2]], [[1920, 1080, 1]], [[320, 568, 1]], [[390, 844, 1]], [[844, 390, 1]], [[820, 1180, 2]]]), ...sizes('laptop', [[[1366, 768, 1]]]),
    ...sizes('phone', [[[390, 844, 1]], [[390, 844, 2]], [[844, 390, 1]], [[320, 568, 2]]]), ['computer', served], ['oddPhone', oddFirst],
  ];
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
  const job = process.argv.includes('--job') ? process.argv[process.argv.indexOf('--job') + 1] : ''; // one check by its name: firstMinute, wishes, served, ...
  const queue = jobs.filter(j => (!only || j[0] === only) && (!job || j[1].name === job));
  await Promise.all(Array.from({ length: Math.min(8, Math.max(2, availableParallelism() - 2)) }, async () => { for (let next; (next = queue.shift());) {
    const [kind, job] = next; let b; try { b = await launch(kind); await job(b); } catch (e) { failed.push(e.message); console.log(`FAIL  ${kind}: ${e.stack}`); } finally { if (b) await b.close(); }
  } }));
  console.log(`${passed} passed, ${failed.length} failed`); process.exitCode = failed.length ? 1 : 0;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
