// Simulated players on the real rules: node tools/balance.mjs [seeds] [--set name=value ...] [--only average,mixed] [--md]
// Default 200 seeds for each player. --set tries a number without touching data/: a name of config.json (shotEvery=0.11), or a
// path into tables.json (kinds.M.climb=0.16, levels.3.gap=1.9, levels.*.f=*1.1 multiplies). --md prints Markdown tables.
// The players are guesses about people, not people: they see the tube as it was a reaction time ago, take a few decisions a
// second, keep only a few enemies in mind, move the hand at a human speed and sometimes aim a lane off (SKILLS below).
// The same seed gives the same run. What the numbers mean and what they were: design/balance.md.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2);
const SEEDS = Number(args[0]) || 200, MD = args.includes('--md');
const SETS = args.flatMap((a, i) => a === '--set' ? [args[i + 1]] : []);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : [];
const CAP = 45 * 60; // s: a run is stopped there and counted as that long

/**
 * react s, think decisions a second, aim chance of a neighbouring lane, mind enemies kept in mind, hand lanes a second,
 * alert chance at each decision to notice a spit or a threat at the rim, slack s between seeing the sweep done and letting go,
 * lapse chance a second of half a second's absence, eye how far up the tube (depth) danger begins to count.
 */
const SKILLS = {
  beginner: { react: 0.35, think: 1.8, aim: 0.28, mind: 2, hand: 7, alert: 0.4, slack: 0.25, lapse: 0.15, want: 2 },
  average: { react: 0.26, think: 3.6, aim: 0.10, mind: 5, hand: 15, alert: 0.80, slack: 0.10, lapse: 0.04, want: 3 },
  strong: { react: 0.18, think: 6, aim: 0.03, mind: 8, hand: 26, alert: 0.95, slack: 0.05, lapse: 0.01, want: 3 },
};
const STYLES = ['gun', 'net', 'mixed'], MINDLESS = ['spin', 'still', 'saw', 'blind net'];
const PLAYERS = [...Object.keys(SKILLS).flatMap(s => STYLES.map(y => `${s} ${y}`)), ...MINDLESS].filter(p => only.every(o => p.includes(o)));

// ---- The rules under the numbers asked for ----------------------------------------------------------------
async function load() {
  const { module } = await runnerImport(join(root, 'src/game/rules.ts'), { configFile: false, logLevel: 'error' });
  const data = JSON.parse(readFileSync(join(root, 'data/config.json'), 'utf8')), tables = JSON.parse(readFileSync(join(root, 'data/tables.json'), 'utf8'));
  const tune = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.value]));
  for (const s of SETS) {
    const [path, text] = s.split(/=(.*)/s), put = (o, k) => { if (!(k in o)) throw new Error(`no ${path}`); o[k] = text[0] === '*' ? o[k] * Number(text.slice(1)) : Number.isNaN(Number(text)) ? text : Number(text); };
    if (path in tune) { put(tune, path); continue; }
    const keys = path.split('.'), last = keys.pop();
    let at = [tables]; for (const k of keys) at = at.flatMap(o => k === '*' ? Object.values(o) : [o[k]]);
    at.forEach(o => put(o, last));
  }
  return { R: module.makeRules(tune, tables), tune, tables };
}

// ---- Players ---------------------------------------------------------------------------------------------
const DT = 1 / 60;
/** The player's own chance, never the game's. */
function chance(seed) { let a = seed * 7919 + 17 | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** A player who looks. Gives cmd(G) for each step. */
function thinker(skill, style, seed, { tune, tables }) {
  const P = SKILLS[skill], rnd = chance(seed), K = tables.kinds, seen = [];
  let t = 0, thinkT = 0, away = 0, handT = 0, goal = -1, fire = false, plan = null, last = null, level = 0;
  const wrap = (T, l) => T.closed ? (l % T.n + T.n) % T.n : l;
  const gap = (T, a, b) => { let d = b - a; if (!T.closed) return d; d = (d % T.n + T.n) % T.n; return d * 2 > T.n ? d - T.n : d; };
  const soon = (e, f) => { // s until it is at the rim, as a player feels it
    if (e.landed) return 0;
    if (e.kind === 'C') return e.phase === 'fall' ? e.d : e.phase === 'hang' ? e.phaseT + 0.6 : 6;
    if (e.kind === 'E') return e.phase === 'run' ? e.d / 0.7 : e.phase === 'wait' ? 5 : e.d / (0.15 * f);
    if (e.kind === 'L' && e.round < 3 && e.phase) return 3.2 - e.round * 0.5;
    return e.d / (K[e.kind].climb * f);
  };
  /** The best sweep now: lanes from..to, what it takes, what it is worth. */
  function sweep(G, view, f) {
    const T = G.tube, c = G.craft.lane, most = G.spool; let best = null;
    if (most < 2) return null;
    const list = view.filter(e => !e.landed), blocked = new Set(view.filter(e => e.landed).map(e => e.lane));
    for (const e of list) if (e.d <= tune.netDepth) for (const dir of [1, -1]) {
      const from = e.lane, way = Math.abs(gap(T, c, from));
      for (let len = 2; len <= Math.min(most, T.n - 1); len++) {
        const lanes = []; for (let k = 0; k < len; k++) { const l = wrap(T, from + dir * k); if (l < 0 || l >= T.n || blocked.has(l)) break; lanes.push(l); }
        if (lanes.length < len) break;
        const got = list.filter(o => lanes.includes(o.lane) && o.d <= tune.netDepth), time = (way + len) / P.hand + P.slack + 0.15;
        if (got.some(o => soon(o, f) < time + (o.kind === 'E' ? 0 : 0.25)) || got[got.length - 1] === undefined) continue;
        const n = got.length, worth = got.reduce((s, o) => s + K[o.kind].points, 0) * Math.min(n, tune.netMultMax);
        const holes = lanes.filter(l => G.holes[l]).length;
        const v = worth / (time + 0.6) - len * 12 + holes * 60;
        if (!best || v > best.v) best = { v, from, dir, len, n, heavy: got.some(o => o.kind === 'W' || o.kind === 'C'), close: Math.min(...got.map(o => soon(o, f))), holes };
      }
    }
    return best;
  }
  function think(G) {
    const back = seen.length - 1 - Math.round(P.react * 20), S = seen[Math.max(0, back)]; if (!S) return;
    const T = G.tube, c = G.craft.lane, f = G.spec.f;
    const near = e => soon(e, f) + Math.abs(gap(T, c, e.lane)) * 0.12;
    const alive = new Set(G.enemies.map(e => e.id)); // a practised player expects their own kills and does not wait to see them
    const view = S.enemies.filter(e => P.react > 0.3 || alive.has(e.id)).map(e => ({ e, k: near(e) * (0.8 + 0.4 * rnd()) })).sort((a, b) => a.k - b.k).slice(0, P.mind).map(o => o.e);
    const spitAt = l => S.spits.some(s => s.lane === l && (s.d - P.react * s.v) / s.v < 0.55), alert = rnd() < P.alert;
    const calm = l => l >= 0 && l < T.n && !spitAt(l) && !view.some(e => e.lane === l && (e.landed || soon(e, f) < P.react + 0.5));
    const flee = () => { for (const s of rnd() < 0.5 ? [1, -1, 2, -2] : [-1, 1, -2, 2]) { const l = wrap(T, c + s); if (calm(l) && !G.holes[l]) return l; } return -1; };
    if (G.thread) { // drop early when something is about to cut it
      const mine = S.enemies.concat(S.spits.map(s => ({ ...s, spit: 1 })));
      const lanes = laneList(G, T);
      if (plan && alert && mine.some(o => lanes.includes(o.lane) && !o.landed && (o.spit ? o.d / o.v : soon(o, f)) - P.react < 0.25)) plan.quick = true;
      return;
    }
    plan = null;
    if (alert && spitAt(c)) { const l = flee(); if (l >= 0) { goal = l; fire = style !== 'mixed' || fire; return; } }
    const own = view.filter(e => e.lane === c && !e.landed).sort((a, b) => a.d - b.d)[0];
    if (alert && own && soon(own, f) < P.react + 0.1 + own.hp * 0.1) { const l = flee(); if (l >= 0 && own.hp > 2) { goal = l; return; } goal = c; fire = true; return; }
    const pressing = view.filter(e => e.landed || soon(e, f) < 1.1).length;
    if (style !== 'gun') {
      const s = sweep(G, view, f), held = S.enemies.length;
      const good = s && (style === 'net' ? s.n >= 1 : s.n >= P.want || (s.n >= 2 && (s.heavy || s.close < 1.6 || G.spool >= 7)) || (s.holes >= 2 && s.n >= 1));
      if (good && !(style === 'mixed' && view.some(e => e.landed) && s.n < 4 && held)) {
        const slip = rnd() < P.aim ? (rnd() < 0.5 ? -1 : 1) : 0;
        plan = { from: wrap(T, s.from + slip), dir: s.dir, len: s.len, stage: 'go', t: 0 };
        if (plan.from < 0 || plan.from >= T.n) plan = null; else { goal = plan.from; fire = style === 'net' ? false : fire; return; }
      }
    }
    // The gun: the landed first, then whoever is at the rim soonest, for the way there; the mixed player spares a cluster.
    let pick = null, bestV = 1e9;
    for (const e of view) {
      let v = soon(e, f) + Math.abs(gap(T, c, e.lane)) / P.hand * 2 + (e.hp > 3 ? 0.9 : 0);
      if (e.landed) v = 0.4 + Math.abs(gap(T, c, e.lane)) * 0.15 - (e.kind === 'S' ? 0.3 : 0);
      if (e.kind === 'L' && !e.landed) v -= 1.5;
      if (style === 'mixed' && G.spool >= 3 && !pressing && !e.landed) v += view.filter(o => o !== e && !o.landed && Math.abs(gap(T, o.lane, e.lane)) <= 3).length * 0.9;
      if (last === e.id) v -= 0.4; // stays with what it began
      if (v < bestV) { bestV = v; pick = e; }
    }
    if (!pick) { fire = false; last = null; return; }
    last = pick.id;
    let lane = pick.lane;
    if (pick.landed) { lane = [1, -1].map(s => wrap(T, pick.lane + s)).filter(l => l >= 0 && l < T.n && !G.holes[l]).sort((a, b) => Math.abs(gap(T, c, a)) - Math.abs(gap(T, c, b)))[0] ?? c; }
    if (rnd() < P.aim) { const l = wrap(T, lane + (rnd() < 0.5 ? -1 : 1)); if (l >= 0 && l < T.n) lane = l; }
    goal = lane; fire = true;
  }
  const laneList = (G, T) => { const out = [], o = G.thread.off; for (let k = 0; k <= Math.abs(o); k++) out.push(wrap(T, G.thread.pin + Math.sign(o) * k)); return out; };
  return G => {
    t++; if (G.level !== level) { level = G.level; seen.length = 0; goal = -1; plan = null; last = null; }
    if (t % 3 === 0) {
      const v = tune.spitSpeed * (1 + G.spec.f) / 2;
      seen.push({ enemies: G.enemies.map(e => ({ id: e.id, kind: e.kind, lane: e.lane, d: e.d, hp: e.hp, landed: e.landed, phase: e.phase, phaseT: e.phaseT, round: e.round })), spits: G.spits.map(s => ({ lane: s.lane, d: s.d, v })) });
      if (seen.length > 12) seen.shift();
    }
    if (away > 0) away -= DT; else if (rnd() < P.lapse * DT) away = 0.5;
    if ((thinkT -= DT) <= 0 && away <= 0) { thinkT = (0.7 + 0.6 * rnd()) / P.think; think(G); }
    const cmd = { fire: fire && !plan }, T = G.tube;
    if (plan) {
      if (plan.stage === 'go' && G.craft.lane === plan.from) { cmd.net = ['down']; plan.stage = 'sweep'; plan.to = wrap(T, plan.from + plan.dir * (plan.len - 1)); }
      else if (plan.stage === 'sweep') {
        if (!G.thread) { plan = null; goal = G.craft.lane; }
        else {
          const done = Math.abs(G.thread.off) >= plan.len - 1 || G.spool < 1 || plan.quick && G.thread.off; plan.t += DT;
          if (done || plan.t > 1.2) { plan.wait = (plan.wait ?? P.slack * (0.6 + 0.8 * rnd())) - DT; if (plan.wait <= 0) { cmd.net = [G.thread.off ? 'up' : 'down']; plan = null; goal = G.craft.lane; } }
          else if ((handT -= DT) <= 0) { handT = 1 / P.hand; cmd.dir = plan.dir; cmd.fresh = true; }
        }
        return cmd;
      } else if ((plan.t += DT) > 1) plan = null;
    }
    if ((handT -= DT) <= 0 && goal >= 0 && goal !== G.craft.lane && !G.thread) { handT = 1 / P.hand; cmd.target = goal; } // one lane a stroke of the hand
    if (G.thread && !plan) cmd.net = ['down']; // a thread nobody means to keep
    return cmd;
  };
}
/** Players who do not look. */
function mindless(what) {
  let t = 0;
  return () => {
    t++;
    if (what === 'spin') return { fire: true, dir: 1 };
    if (what === 'still') return { fire: true };
    if (what === 'saw') return { fire: true, dir: Math.floor(t / 30) % 2 ? 1 : -1 };
    const k = t % 60, cmd = { fire: true }; // blind net: fires, and once a second pins, sweeps four lanes and lets go
    if (k === 30) cmd.net = ['down']; if (k > 30 && k < 48) cmd.dir = Math.floor(t / 300) % 2 ? 1 : -1; if (k === 48) cmd.net = ['up'];
    return cmd;
  };
}

// ---- One run, measured -------------------------------------------------------------------------------------
function play(rules, name, seed) {
  const { R } = rules, [a, b] = name.split(' '), G = R.create(seed), mind = SKILLS[a] ? thinker(a, b, seed, rules) : mindless(name);
  const out = { time: 0, level: 1, score: 0, net: 0, causes: {}, killers: {}, lost: {}, came: {}, landed: {}, empty: 0, full: 0, steps: 0, nets: {}, spent: 0, big: 0, cap: 0, whole: 0, cuts: {}, pins: 0 };
  const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; }; let eaters = [], level = 1;
  for (let i = 0; G.mode !== 'over' && i < CAP * 60; i++) {
    const was = G.mode, ev = R.step(G, was === 'play' ? mind(G) : {});
    if (was === 'play') { out.steps++; const n = G.spool + R.laid(G); if (n === 0) out.empty++; if (n >= rules.tune.spoolMax) out.full++; }
    for (const e of ev) {
      if (e.type === 'drop') { out.net += e.sum; add(out.nets, Math.min(e.n, 8)); out.spent += e.lanes.length; }
      else if (e.type === 'pin') out.pins++;
      else if (e.type === 'cut') add(out.cuts, ev.some(o => o.type === 'eat') ? 'C' : ev.find(o => o.type === 'land' && o.lane === e.lane)?.kind ?? 'spit');
      else if (e.type === 'hole') eaters.push([e.lane, e.kind]);
      else if (e.type === 'mend') eaters = eaters.filter(x => !e.lanes.includes(x[0]));
      else if (e.type === 'spawn') add(out.came, e.kind);
      else if (e.type === 'land') add(out.landed, e.kind);
      else if (e.type === 'clear') { if (e.bonus) out.whole++; }
      else if (e.type === 'tube') { eaters = []; level = e.level; }
      else if (e.type === 'death') {
        add(out.causes, e.cause); add(out.lost, level);
        if (e.cause === 'HIT BY A SHOT') add(out.killers, 'L');
        else if (e.cause === 'REACHED AT THE RIM') add(out.killers, G.killer);
        else for (const x of eaters) add(out.killers, x[1], 1 / eaters.length); // a collapse is shared among those who ate
        if (e.cause === 'THE RIM GAVE WAY') eaters = [];
      }
    }
  }
  out.cap = G.mode === 'over' ? 0 : 1; out.time = G.t; out.level = G.level; out.score = G.score; out.big = G.biggest;
  return out;
}

// ---- Shared out over processes; BALANCE_PART is one share ------------------------------------------------------
export { PLAYERS, load, play, summary };
if (process.env.BALANCE_LIB) { /* another script uses the players */ } else if (process.env.BALANCE_PART) {
  const [k, n] = process.env.BALANCE_PART.split('/').map(Number), rules = await load(), out = [];
  PLAYERS.forEach((p, i) => { for (let s = 1; s <= SEEDS; s++) if ((s + i) % n === k) out.push([p, s, play(rules, p, s)]); });
  process.stdout.write(JSON.stringify(out), () => process.exit(0));
} else {
  const n = Math.max(1, availableParallelism() - 1);
  const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done, fail) => execFile(process.execPath, [fileURLToPath(import.meta.url), ...args], { env: { ...process.env, BALANCE_PART: `${k}/${n}` }, maxBuffer: 1 << 28 }, (e, o, err) => e ? fail(new Error(err || e.message)) : done(JSON.parse(o))))));
  const all = {}; for (const [p, s, r] of parts.flat()) (all[p] ??= [])[s - 1] = r;
  if (args.includes('--json')) console.log(JSON.stringify(summary(all))); else report(all);
}

/** The few figures a tuning loop needs. */
function summary(all) {
  const mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1], out = {};
  for (const [p, l] of Object.entries(all)) {
    const k = {}, c = {}; let n = 0; for (const r of l) { for (const x in r.killers) { k[x] = (k[x] || 0) + r.killers[x]; n += r.killers[x]; } for (const x in r.causes) c[x[0] === 'R' ? 'reach' : x[0] === 'H' ? 'shot' : 'rim'] = (c[x[0] === 'R' ? 'reach' : x[0] === 'H' ? 'shot' : 'rim'] || 0) + r.causes[x]; }
    for (const o of [k, c]) for (const x in o) o[x] = +(o[x] / n).toFixed(2);
    out[p] = { min: +mid(l.map(r => r.time / 60)).toFixed(2), level: mid(l.map(r => r.level)), score: mid(l.map(r => r.score)), past4: +(l.filter(r => r.level > 4).length / l.length).toFixed(2), k, c,
      lost: Array.from({ length: 22 }, (_, i) => l.filter(r => r.level > i)).map((h, i) => h.length > l.length / 8 ? +(h.reduce((s, r) => s + (r.lost[i + 1] || 0), 0) / h.length).toFixed(1) : '') };
  }
  return out;
}

function report(all) {
  const at = (l, q) => l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))], sum = l => l.reduce((a, b) => a + b, 0), pct = x => Math.round(100 * x) + '%';
  const table = (title, rows) => {
    if (!MD) { console.log('\n' + title); console.table(Object.fromEntries(rows.map(({ player, ...r }) => [player, r]))); return; }
    const keys = Object.keys(rows[0]); console.log(`\n**${title}**\n\n| ${keys.join(' | ')} |\n|${keys.map(() => '---').join('|')}|\n${rows.map(r => `| ${keys.map(k => r[k] ?? '').join(' | ')} |`).join('\n')}`);
  };
  const names = Object.keys(all), KINDS = 'MLSWEC'.split('');
  const merged = (l, key) => { const o = {}; for (const r of l) for (const k in r[key]) o[k] = (o[k] || 0) + r[key][k]; return o; };
  table(`Runs (${SEEDS} seeds each; tenth / middle / best tenth)`, names.map(p => { const l = all[p], of = f => [0.1, 0.5, 0.9].map(q => at(l.map(f), q)), steps = sum(l.map(r => r.steps)), nets = merged(l, 'nets'), drops = sum(Object.values(nets));
    return { player: p, minutes: of(r => r.time / 60).map(x => x.toFixed(1)).join(' / '), level: of(r => r.level).join(' / '), score: of(r => Math.round(r.score / 100) / 10).map(x => x + 'k').join(' / '), 'from nets': pct(sum(l.map(r => r.net)) / sum(l.map(r => r.score))), 'nets a min': (drops / (steps / 3600)).toFixed(1), 'mean n': (sum(Object.entries(nets).map(([k, v]) => k * v)) / (drops || 1)).toFixed(1), empty: pct(sum(l.map(r => r.empty)) / steps), full: pct(sum(l.map(r => r.full)) / steps), capped: sum(l.map(r => r.cap)) }; }));
  table('Lives lost to (share), and lives lost for 100 of each kind that came', names.map(p => { const l = all[p], c = merged(l, 'causes'), k = merged(l, 'killers'), came = merged(l, 'came'), n = sum(Object.values(c)) || 1;
    return { player: p, reached: pct((c['REACHED AT THE RIM'] || 0) / n), shot: pct((c['HIT BY A SHOT'] || 0) / n), rim: pct((c['THE RIM GAVE WAY'] || 0) / n), ...Object.fromEntries(KINDS.map(x => [x, came[x] ? `${pct((k[x] || 0) / n)} (${(100 * (k[x] || 0) / came[x]).toFixed(1)})` : '-'])) }; }));
  table('Threads cut, of those pinned, and by whom', names.filter(p => !p.endsWith('gun') && all[p].some(r => r.pins)).map(p => { const c = merged(all[p], 'cuts'), n = sum(Object.values(c)), pins = sum(all[p].map(r => r.pins)); return { player: p, cut: (100 * n / pins).toFixed(1) + '%', ...Object.fromEntries([...KINDS, 'spit'].map(k => [k, pct((c[k] || 0) / (n || 1))])) }; }));
  const LV = Array.from({ length: 20 }, (_, i) => i + 1);
  const perLevel = f => names.map(p => ({ player: p, ...Object.fromEntries(LV.map(L => { const here = all[p].filter(r => r.level >= L); return ['L' + L, here.length >= 10 ? f(here, L) : '']; })) }));
  table('Lives lost on each level, for each run that reached it', perLevel((here, L) => (sum(here.map(r => r.lost[L] || 0)) / here.length).toFixed(1)));
  table('Runs that passed the level, of those that reached it', perLevel((here, L) => pct(here.filter(r => r.level > L).length / here.length)));
  const mid = p => all[p] && at(all[p].map(r => r.score), 0.5);
  if (names.length === 13) for (const s of Object.keys(SKILLS)) console.log(`${MD ? '\n' : ''}${s}: mixed is ${(mid(`${s} mixed`) / mid(`${s} gun`)).toFixed(2)} times gun only, ${(mid(`${s} mixed`) / mid(`${s} net`)).toFixed(2)} times net always`);
}
