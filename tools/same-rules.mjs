// Proof that the TypeScript rules play as the one-shot's did: node tools/same-rules.mjs [seeds] [steps]
// Old: prototypes/hollow-loom/{config.js,rules.js}, as they are. New: src/game/rules.ts on data/*.json.
// Both get the same seed and the same scripted input on levels 1 to 15; after EVERY step the whole
// state and the step's events are compared value by value (Object.is, so -0 and NaN count).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { runnerImport } from 'vite';

const root = new URL('..', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const SEEDS = Number(process.argv[2]) || 24, STEPS = Number(process.argv[3]) || 5400, LEVELS = 15;

const old = { Math }; old.window = old; vm.createContext(old);
for (const f of ['config.js', 'rules.js']) vm.runInContext(read('prototypes/hollow-loom/' + f), old, { filename: f });
const { module: now } = await runnerImport(new URL('src/game/rules.ts', root).pathname, { configFile: false, logLevel: 'error' });
const data = JSON.parse(read('data/config.json')), tables = JSON.parse(read('data/tables.json'));
const oldTune = new Proxy({}, { get: (_, k) => old.CONFIG[k].value }), newTune = new Proxy({}, { get: (_, k) => data[k].value });
const A = old.makeRules(oldTune, old.TABLES), B = now.makeRules(newTune, tables);

/** The first place two values differ, or ''. */
function differ(a, b, at) {
  if (Object.is(a, b)) return '';
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${at}: ${String(a)} != ${String(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${at}: array against object`;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return `${at}: keys ${ka} != ${kb}`;
  for (const k of ka) { if (!(k in b)) return `${at}.${k}: missing`; const d = differ(a[k], b[k], `${at}.${k}`); if (d) return d; }
  return '';
}
const must = (a, b, where) => { const d = differ(a, b, where); if (d) { console.error('DIFFERS ' + d); process.exit(1); } };

for (let L = 1; L <= 60; L++) must(A.levelSpec(L), B.levelSpec(L), `levelSpec(${L})`);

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

const events = {}, reached = new Set();
let runs = 0, steps = 0, topUps = 0, cleared = 0, overs = 0;
for (let seed = 1; seed <= SEEDS; seed++) {
  for (let L = 1; L <= LEVELS; L++) {
    const a = A.create(seed * 7919 + L), b = B.create(seed * 7919 + L), play = player(seed * 1000 + L), where = `seed ${seed} level ${L}`;
    if (L > 1) { A.loadLevel(a, L); B.loadLevel(b, L); }
    must(a, b, where + ' start');
    let after = 0; runs++;
    for (let i = 0; i < STEPS && after < 30; i++) {
      if (seed % 2 && a.lives < 2 && a.mode === 'play') { a.lives = b.lives = 4; topUps++; }
      const cmd = play(a), copy = () => ({ ...cmd, net: cmd.net.slice() });
      const ea = A.step(a, copy()), eb = B.step(b, copy());
      must(ea, eb, `${where} step ${i} events`); must(a, b, `${where} step ${i}`);
      must(A.wouldCatch(a), B.wouldCatch(b), `${where} step ${i} wouldCatch`);
      for (const e of ea) { events[e.type] = (events[e.type] || 0) + 1; if (e.type === 'clear') cleared++; if (e.type === 'over') overs++; }
      steps++; reached.add(a.level); if (a.mode === 'over') after++;
    }
  }
}
console.log(`same: ${SEEDS} seeds x levels 1-${LEVELS} = ${runs} runs, ${steps} steps compared one by one, 0 differences`);
console.log(`levels reached ${Math.min(...reached)}-${Math.max(...reached)}, ${cleared} level ends, ${overs} games over, ${topUps} lives topped up (in both alike)`);
console.log('events: ' + Object.entries(events).sort().map(([k, v]) => `${k} ${v}`).join(', '));
