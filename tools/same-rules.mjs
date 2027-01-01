// Proof that levels 1 to 5 play as they did at an earlier commit: node tools/same-rules.mjs [seeds] [steps] [commit]
// Old: that commit's src/game and data, taken out of git (default 854815d, the balance of stage 7; before it 111d137,
// Triple Reed and sway; it was proved equal to the one-shot). New: the working copy. Both get the same seed and the same
// scripted input; after EVERY step the whole state and the step's events are compared value by value (Object.is, so -0
// and NaN count) until a run leaves level 5. What the state has gained since must be listed in GAINED.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const SEEDS = Number(process.argv[2]) || 40, STEPS = Number(process.argv[3]) || 7200, BASE = process.argv[4] || '854815d', LAST = 5;
/** State that is new since the base. A function: what it must be on levels 1 to 5; null: told, not compared. */
const GAINED = { reedT: v => v === 0, killer: null };

// The seeds are shared out over a few processes: the same runs, sooner. SAME_PART is one process's share, 'k/n'.
if (!process.env.SAME_PART) {
  const n = Math.min(SEEDS, 6, Math.max(1, availableParallelism() - 2)), sum = {};
  const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise(done => execFile(process.execPath, [fileURLToPath(import.meta.url), SEEDS, STEPS, BASE].map(String), { env: { ...process.env, SAME_PART: `${k}/${n}` }, maxBuffer: 1 << 24 }, (e, out, err) => done(e ? { e: err || e.message } : JSON.parse(out))))));
  const bad = parts.find(p => p.e); if (bad) { console.error(bad.e.trim()); process.exit(1); }
  const add = (to, from) => { for (const k in from) if (typeof from[k] === 'number') to[k] = (to[k] || 0) + from[k]; else add(to[k] ??= {}, from[k]); };
  parts.forEach(p => add(sum, p));
  console.log(`same as ${BASE}: ${SEEDS} seeds x levels 1-${LAST} = ${sum.runs} runs, ${sum.steps} steps compared one by one, 0 differences`);
  console.log(`steps on each level ${JSON.stringify(sum.reached)}, ${sum.overs} games over, ${sum.topUps} lives topped up (in both alike), ${sum.big} catches of 5 or more`);
  console.log('events: ' + Object.entries(sum.events).sort().map(([k, v]) => `${k} ${v}`).join(', '));
  process.exit(0);
}
const [PART, PARTS] = process.env.SAME_PART.split('/').map(Number);

mkdirSync(join(root, '.scratch'), { recursive: true });
const dir = mkdtempSync(join(root, '.scratch/base-'));
let A, B;
try {
  execFileSync('tar', ['-xf', '-', '-C', dir], { input: execFileSync('git', ['archive', BASE, 'src/game', 'data'], { cwd: root, maxBuffer: 1 << 26 }) });
  const load = async at => {
    const { module } = await runnerImport(join(at, 'src/game/rules.ts'), { configFile: false, logLevel: 'error' });
    const data = JSON.parse(readFileSync(join(at, 'data/config.json'), 'utf8')), tables = JSON.parse(readFileSync(join(at, 'data/tables.json'), 'utf8'));
    return module.makeRules(new Proxy({}, { get: (_, k) => data[k].value }), tables);
  };
  A = await load(dir); B = await load(root);
} finally { rmSync(dir, { recursive: true, force: true }); }

/** The first place two values differ, or ''. */
function differ(a, b, at, top) {
  if (Object.is(a, b)) return '';
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${at}: ${String(a)} != ${String(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${at}: array against object`;
  const ka = Object.keys(a), kb = Object.keys(b).filter(k => !(top && k in GAINED));
  if (top) for (const k in GAINED) if (GAINED[k] && !GAINED[k](b[k])) return `${at}.${k}: ${b[k]} on level ${b.level}`;
  if (ka.length !== kb.length) return `${at}: keys ${ka} != ${kb}`;
  for (const k of ka) { if (!(k in b)) return `${at}.${k}: missing`; const d = differ(a[k], b[k], `${at}.${k}`); if (d) return d; }
  return '';
}
const must = (a, b, where, top) => { const d = differ(a, b, where, top); if (d) { console.error('DIFFERS ' + d); process.exit(1); } };

for (let L = 1; L <= LAST; L++) must(A.levelSpec(L), B.levelSpec(L), `levelSpec(${L})`);

/** The scripted player's own chance, never the game's. */
const dice = seed => () => { seed = (seed + 0x9E3779B9) | 0; let t = Math.imul(seed ^ (seed >>> 16), 0x21F0AAAD); t = Math.imul(t ^ (t >>> 15), 0x735A2D97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };

/**
 * One step's input, read off the old state. Every third seed presses at random; the others hunt
 * (landed first, then the lowest), leave a spit's lane, and stretch and drop nets.
 */
function player(seed) {
  const r = dice(seed), wild = seed % 3 === 0;
  let how = 'keys', left = 0, dir = 0, netAt = 0, wait = 0, fire = true;
  return G => {
    const n = G.tube.n, cmd = {};
    if (--left <= 0) { left = 10 + Math.floor(r() * 90); how = ['keys', 'pointer', 'thumb'][Math.floor(r() * 3)]; dir = Math.floor(r() * 3) - 1; fire = r() < 0.9; cmd.fresh = true; if (r() < 0.05) cmd.slideClear = true; if (how !== 'thumb') cmd.slideEnd = r() < 0.5; }
    let want = Math.floor(r() * n);
    if (!wild) {
      const e = G.enemies.slice().sort((a, b) => (b.landed - a.landed) || a.d - b.d)[0];
      want = e ? e.landed ? (e.lane + 1) % n : e.lane : G.craft.lane;
      if (G.spits.some(s => s.lane === G.craft.lane && s.d < 0.25)) want = (G.craft.lane + 2) % n;
      if (G.thread) want = (G.thread.pin + Math.sign(dir || 1) * (2 + seed % 5) + n * 2) % n;
    }
    const way = wild ? dir : Math.sign(want - G.craft.lane);
    if (how === 'keys') cmd.dir = way;
    else if (how === 'pointer') cmd.target = wild && r() < 0.1 ? -1 : want;
    else { cmd.slide = way * r() * (wild ? 3 : 0.7); if (r() < 0.04) cmd.slideEnd = true; }
    cmd.fire = fire;
    const net = [];
    if (netAt) { if (--netAt === 0) { net.push(['up', 'lift', 'down', 'tap', 'let'][Math.floor(r() * (wild ? 5 : 4))]); wait = Math.floor(r() * 120); } }
    else if (--wait < 0 && r() < (wild ? 0.03 : 0.012)) { net.push(r() < 0.5 ? 'down' : 'tap'); netAt = 8 + Math.floor(r() * 60); }
    else if (G.thread && r() < 0.01) net.push('down');
    if (r() < 0.002) net.push('down', 'up');
    cmd.net = net;
    return cmd;
  };
}

const events = {}, reached = {};
let runs = 0, steps = 0, topUps = 0, overs = 0, big = 0;
for (let seed = 1 + PART; seed <= SEEDS; seed += PARTS) {
  for (let L = 1; L <= LAST; L++) {
    const a = A.create(seed * 7919 + L), b = B.create(seed * 7919 + L), play = player(seed * 1000 + L), where = `seed ${seed} level ${L}`;
    if (L > 1) { A.loadLevel(a, L); B.loadLevel(b, L); }
    must(a, b, where + ' start', true);
    let after = 0; runs++;
    for (let i = 0; i < STEPS && after < 30; i++) {
      if (seed % 2 && a.lives < 2 && a.mode === 'play') { a.lives = b.lives = 4; topUps++; }
      const cmd = play(a), copy = () => ({ ...cmd, net: cmd.net.slice() });
      const ea = A.step(a, copy()), eb = B.step(b, copy());
      if (a.level > LAST) break; // the next tube is another story
      must(ea, eb, `${where} step ${i} events`); must(a, b, `${where} step ${i}`, true);
      must(A.wouldCatch(a), B.wouldCatch(b), `${where} step ${i} wouldCatch`);
      for (const e of ea) { events[e.type] = (events[e.type] || 0) + 1; if (e.type === 'over') overs++; if (e.type === 'drop' && e.n >= 5) big++; }
      steps++; reached[a.level] = (reached[a.level] || 0) + 1; if (a.mode === 'over') after++;
    }
  }
}
console.log(JSON.stringify({ runs, steps, overs, topUps, big, reached, events }));
