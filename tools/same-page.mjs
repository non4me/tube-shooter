// The input and screens' half of the proof (the rules' half is same-rules.mjs): node tools/same-page.mjs
// The one-shot's page and the built game get the same seed and the same stream of key, mouse and touch
// events, on a computer, a laptop and a phone. After every batch: scene, mode, buttons, the whole state and
// the events must be equal; every 40th batch, the drawn pixels too. Needs npm run build:single first.
import { pathToFileURL } from 'node:url';
import { launch, open } from './check.mjs';

const pages = ['prototypes/hollow-loom/index.html', 'dist-single/index.html'].map(p => pathToFileURL(p).href);
const RUNS = [['computer', [1280, 720, 1], ['key', 'mouse']], ['laptop', [1366, 768, 1], ['key', 'mouse']], ['phone', [390, 844, 2], ['touch', 'key']], ['phone', [844, 390, 2], ['touch']]];
const BATCHES = Number(process.argv[2]) || 1500, SEEDS = 4;

/** Runs in the page: the stream is made from the seed alone, so both pages get the same. */
function script(seed, kinds, batches) {
  let s = seed * 2654435761 | 0, touch = null, id = 1;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(r() * a.length)];
  const W = innerWidth, H = innerHeight, canvas = document.getElementById('game'), out = [], seen = {};
  const point = () => { const b = game.buttons; if (b.length && r() < 0.15) { const q = pick(b); return [q.x + q.w / 2, q.y + q.h / 2]; } return [Math.round(r() * W), Math.round(r() * H)]; };
  const mouse = (type, x, y, button = 0) => send(canvas, new MouseEvent(type, { clientX: x, clientY: y, button, bubbles: true, cancelable: true }));
  const finger = (type, x, y) => { const t = new Touch({ identifier: touch, target: canvas, clientX: x, clientY: y }), list = type === 'touchstart' || type === 'touchmove' ? [t] : []; send(canvas, new TouchEvent(type, { touches: list, changedTouches: [t], bubbles: true, cancelable: true })); };
  // Events are stamped by game steps, not by the browser's clock: tap or lift must not depend on how fast it drew.
  let at = [W / 2, H / 2], now = 5000;
  const send = (target, e) => { Object.defineProperty(e, 'timeStamp', { value: now }); target.dispatchEvent(e); };
  for (let i = 0; i < batches; i++) {
    const kind = pick(kinds);
    if (i % 500 === 400 && game.scene === 'play') game.state.lives = 1; // so that games end, on both pages alike
    if (game.scene === 'pause' && r() < 0.5) game.press(pick(['Escape', 'KeyP']));
    if (game.scene !== 'play' && game.scene !== 'pause' && r() < 0.1) { if (kind === 'touch') { touch = id++; const p = point(); finger('touchstart', ...p); finger('touchend', ...p); touch = null; } else game.press('Enter'); }
    if (kind === 'key') {
      const c = pick(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'Space', 'Space', 'KeyX', 'KeyX', 'KeyK', 'KeyZ']);
      if (r() < 0.02) game.press(pick(['KeyP', 'KeyM', 'KeyF', 'KeyR', 'Escape'])); else game.hold(c, r() < 0.55);
    } else if (kind === 'mouse') {
      const k = r();
      if (k < 0.55) { at = point(); mouse('mousemove', ...at); }
      else if (k < 0.75) mouse('mousedown', ...at, pick([0, 2]));
      else if (k < 0.98) mouse('mouseup', ...at, pick([0, 2]));
      else send(window, new Event('blur'));
    } else if (touch === null) { touch = id++; at = point(); finger('touchstart', ...at); }
    else { const k = r(); if (k < 0.6) { at = [at[0] + Math.round(r() * 80 - 40), at[1] + Math.round(r() * 80 - 40)]; finger('touchmove', ...at); } else if (k < 0.97) { if (r() < 0.9) { finger(r() < 0.9 ? 'touchend' : 'touchcancel', ...at); touch = null; } } }
    const steps = 1 + Math.floor(r() * 8);
    now += steps * 1000 / 60;
    game.step(steps, false);
    game.step(0, true);
    for (const e of game.events) seen[e.type] = (seen[e.type] || 0) + 1;
    out.push(JSON.stringify([game.scene, game.mode, game.buttons, game.state, game.events]) + (i % 40 === 39 ? canvas.toDataURL() : ''));
    game.events.length = 0;
  }
  return { out, seen };
}

let batches = 0, drops = 0, kills = 0, overs = 0;
for (const [kind, size, kinds] of RUNS) {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const got = [];
    for (const url of pages) { // a browser each: the two share no saved best score
      const b = await launch(kind);
      try {
        const p = await open(b, size, `?manual=1&seed=${seed}`, undefined, url);
        got.push(await p.run(`(${script})(${seed}, ${JSON.stringify(kinds)}, ${BATCHES})`));
        if (p.errors.length) throw new Error(`${url}: ${p.errors[0]}`);
      } finally { await b.close(); }
    }
    const i = got[0].out.findIndex((x, k) => x !== got[1].out[k]);
    if (i >= 0) { console.log(`DIFFERS ${kind} ${size} seed ${seed} batch ${i}\n old ${got[0].out[i].slice(0, 500)}\n new ${got[1].out[i].slice(0, 500)}`); process.exit(1); }
    batches += got[0].out.length; drops += got[0].seen.drop || 0; kills += got[0].seen.kill || 0; overs += got[0].seen.over || 0;
    console.log(`same  ${kind} ${size.join('x')} seed ${seed}: ${got[0].out.length} batches; ${got[0].seen.move || 0} moves, ${got[0].seen.kill || 0} kills, ${got[0].seen.drop || 0} drops, ${got[0].seen.over || 0} games over`);
  }
}
console.log(`${batches} batches equal on both pages; ${kills} kills, ${drops} drops, ${overs} games over`);
