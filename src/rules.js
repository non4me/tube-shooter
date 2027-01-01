// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is "shoot it now, or let it climb and net it with others?" still a real choice after ten minutes?
// Date: 2027-01-01
//
// Hollow Loom, the rules. No canvas, DOM, sound, clock or Math.random in this file: the state
// moves only through step(G, cmd), one fixed step of 1/60 s, and all chance comes from the seed.
// It is meant to be moved to TypeScript, tested and played by simulated players as it is.
//
//   const R = makeRules(tune, TABLES);     // tune.<name> gives a number, TABLES the lists
//   const G = R.create(seed);              // a new run, level 1
//   const events = R.step(G, cmd);         // what happened in that step, for pictures and sound
//
// cmd, every part optional:
//   dir, fresh   -1, 0 or 1 along the rising index, held on the keys; fresh: this is a new press
//   target       the lane a pointer asks for, or -1
//   slide        lanes the thumb moved in this step (a fraction); slideEnd: the thumb lifted, whole
//                lanes still owed are paid at once; slideClear: forget them (focus lost)
//   fire         held
//   net          what the net's button did, in order: 'down', 'up' (button or key), 'tap', 'lift'
//                (thumb), 'let' (focus lost or paused: let go without dropping)
(function (root) {
'use strict';
const DT = 1 / 60, EPS = 1e-9;

/** Tube geometry in shape units, screen y down. Shared by the rules, the input and the drawing. */
const Geo = {
  /** A level's tube: points, lanes, V and start, mirrored when asked. */
  tube(table, index, mirrored) {
    const t = table[index];
    let pts = t.pts.split(' ').map(p => p.split(',').map(Number)), v = t.v.slice(), start = t.start;
    const n = t.closed ? pts.length : pts.length - 1;
    if (mirrored) {
      pts = pts.map(p => [-p[0], p[1]]).reverse(); v[0] = -v[0];
      start = t.closed ? (n - 2 - start + n) % n : n - 1 - start;
    }
    const mids = [], tangents = [], widths = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]);
      mids.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); widths.push(w);
      tangents.push([(b[0] - a[0]) / w, (b[1] - a[1]) / w]);
    }
    return { index, name: t.name, mirrored, closed: t.closed, n, pts, v, start, mids, tangents, widths };
  },
  /** Lane i + k, or -1 past the end of an open rim. */
  lane(tube, i) { return tube.closed ? ((i % tube.n) + tube.n) % tube.n : i >= 0 && i < tube.n ? i : -1; },
  /** Signed lanes from a to b by the shorter way; 0.5-turn ties come back positive with tie true. */
  delta(tube, a, b) {
    let d = b - a;
    if (!tube.closed) return { d, tie: false };
    d = ((d % tube.n) + tube.n) % tube.n;
    if (d * 2 > tube.n) d -= tube.n;
    return { d, tie: d * 2 === tube.n };
  },
};

function makeRules(tune, TABLES) {
  let ev = []; // this step's events
  const emit = (type, more) => { ev.push(Object.assign({ type }, more)); };

  function rng(G) { // mulberry32
    G.rng = (G.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(G.rng ^ (G.rng >>> 15), G.rng | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---- Levels ---------------------------------------------------------------------------
  /** Everything a level number decides (section 8). */
  function levelSpec(L) {
    const ten = TABLES.levels, row = (L - 1) % TABLES.tubes.length;
    const mirrored = Math.floor((L - 1) / TABLES.tubes.length) % 2 === 1;
    if (L <= ten.length) {
      const t = ten[L - 1];
      return { tube: row, mirrored: false, f: t.f, gap: t.gap, spits: t.spits, groups: t.groups.split(' '), place: t.place || {} };
    }
    const k = L - ten.length, last = ten[ten.length - 1], extra = TABLES.lateGroups.split(' ');
    const groups = ten[TABLES.lateFrom - 1 + ((k - 1) % TABLES.lateCycle)].groups.split(' ');
    for (let i = 0; i < Math.min(k, tune.lateGroupsMax); i++) groups.push(extra[i % extra.length]);
    return {
      tube: row, mirrored, groups, place: {},
      f: Math.min(tune.lateSpeedMax, last.f + tune.lateSpeedStep * k),
      gap: Math.max(tune.lateGapMin, last.gap - tune.lateGapStep * k),
      spits: Math.min(tune.lateSpitsMax, last.spits + Math.floor(k / tune.lateSpitsEvery)),
    };
  }

  function loadLevel(G, L) {
    const s = levelSpec(L);
    G.level = L; G.spec = s; G.tube = Geo.tube(TABLES.tubes, s.tube, s.mirrored);
    G.holes = new Array(G.tube.n).fill(false); G.weave = new Array(G.tube.n).fill(0);
    G.enemies = []; G.shots = []; G.spits = []; G.pending = [];
    G.nextGroup = 0; G.levelT = 0; G.groupT = 0; G.emptyT = 0; G.lastFirst = -1; G.collapsed = false; G.trioSeen = false;
    G.thread = null; G.spool = Math.max(G.spool, tune.spoolStart);
    Object.assign(G.craft, { lane: G.tube.start, lastDir: 0, cool: 0, keyMoves: 0, slide: 0, stopped: 0, tautDir: 0 });
    emit('tube', { level: L });
  }

  /** A new run. */
  function create(seed) {
    ev = [];
    const G = {
      seed, rng: seed | 0, t: 0, mode: 'play', modeT: 0, cause: '', level: 0, score: 0, lives: tune.lives, nextExtra: tune.extraFirst,
      spool: 0, thread: null, craft: { lane: 0 }, gunT: 0, safeT: 0, nets: [], nextId: 1, bonus: 0, hopDir: 0,
      biggest: 0, moves: 0, gunKills: 0, netCatches: 0,
    };
    loadLevel(G, 1);
    return G;
  }

  // ---- Small questions ------------------------------------------------------------------
  const laid = G => G.thread ? Math.abs(G.thread.off) + 1 : 0;
  /** Lanes the thread covers, from the pin to the craft. */
  function threadLanes(G) {
    const out = [], th = G.thread;
    if (th) for (let k = 0, s = Math.sign(th.off); k <= Math.abs(th.off); k++) out.push(Geo.lane(G.tube, th.pin + s * k));
    return out;
  }
  const landedAt = (G, lane, not) => G.enemies.find(e => e !== not && e.landed && e.lane === lane);
  const free = (G, lane, not) => lane >= 0 && !G.holes[lane] && !landedAt(G, lane, not);
  const holeCount = G => G.holes.reduce((s, h) => s + (h ? 1 : 0), 0);
  const holesMax = G => Math.ceil(G.tube.n * tune.collapsePart);
  /** Nearest lane that passes ok, from a lane; firstDir is looked at first on a tie. Signed lanes, 0 for none. */
  function nearest(G, from, ok, firstDir) {
    for (let k = 1; k < G.tube.n; k++) {
      for (const s of [firstDir || 1, -(firstDir || 1)]) { const l = Geo.lane(G.tube, from + s * k); if (l >= 0 && ok(l)) return s * k; }
    }
    return 0;
  }

  function addScore(G, v) {
    G.score += v;
    while (G.score >= G.nextExtra) {
      if (G.lives < tune.livesMax) { G.lives++; emit('extra', {}); }
      G.nextExtra = G.nextExtra < tune.extraEvery ? tune.extraEvery : G.nextExtra + tune.extraEvery;
    }
  }

  // ---- Lives (7) ------------------------------------------------------------------------
  function hopOffHole(G, firstDir) {
    if (!G.holes[G.craft.lane]) return;
    const k = nearest(G, G.craft.lane, l => free(G, l), firstDir);
    if (k) G.craft.lane = Geo.lane(G.tube, G.craft.lane + k);
  }
  function loseThread(G) { // all its lengths with it; gives the pin's way
    const way = G.thread ? -Math.sign(G.thread.off) : 0;
    G.thread = null; G.craft.tautDir = 0;
    return way;
  }
  function loseLife(G, cause) {
    G.lives--; G.hopDir = loseThread(G); G.cause = cause; G.mode = 'dying'; G.modeT = 0;
    if (holeCount(G) >= holesMax(G)) { G.collapsed = true; G.holes.fill(false); }
    G.spits = [];
    emit('death', { cause, lane: G.craft.lane });
  }
  function backFromDeath(G) {
    if (G.lives <= 0) { G.mode = 'over'; G.modeT = 0; emit('over', {}); return; }
    G.mode = 'play'; G.modeT = 0; G.safeT = tune.safeTime; G.spool = Math.max(G.spool, tune.spoolStart);
    hopOffHole(G, G.hopDir);
    G.craft.cool = 0; G.craft.keyMoves = 0; G.craft.slide = 0;
    emit('back', {});
    checkEnd(G);
  }

  // ---- 1: craft and thread (3, 5) ----------------------------------------------------------
  /** One lane that way, thread rules and all. True when the craft moved. */
  function moveCraft(G, dir) {
    const c = G.craft, th = G.thread;
    let to = Geo.lane(G.tube, c.lane + dir);
    if (!th) for (let k = 2; to >= 0 && G.holes[to] && k <= G.tube.n; k++) to = Geo.lane(G.tube, c.lane + dir * k);
    if (to < 0 || to === c.lane || (!th && G.holes[to]) || landedAt(G, to)) return false;
    if (th) {
      const off = th.off + dir, longer = Math.abs(off) > Math.abs(th.off);
      if (longer && G.spool < 1) {
        if (c.tautDir !== dir) { c.tautDir = dir; emit('taut', { lane: c.lane }); }
        return false;
      }
      th.off = off; G.spool += longer ? -1 : 1;
      emit(longer ? 'stretch' : 'giveback', { lane: to, laid: Math.abs(off) + 1 });
    }
    c.lane = to; c.lastDir = dir; c.tautDir = 0; G.moves++;
    emit('move', { lane: to, dir });
    return true;
  }
  /** The way to a pointer's lane: -1, 0 or 1. */
  function wayTo(G, target) {
    const c = G.craft, th = G.thread;
    if (target < 0 || target >= G.tube.n) return 0;
    if (!th && G.holes[target]) {
      const back = Math.sign(Geo.delta(G.tube, target, c.lane).d);
      const k = nearest(G, target, l => !G.holes[l], back);
      target = Geo.lane(G.tube, target + k);
    }
    if (target === c.lane) return 0;
    if (th && threadLanes(G).includes(target)) return -Math.sign(th.off);
    const way = Geo.delta(G.tube, c.lane, target);
    return way.tie ? c.lastDir || 1 : Math.sign(way.d);
  }
  function steer(G, cmd) {
    const c = G.craft;
    if (c.cool > 0) c.cool--;
    if (cmd.slideClear) c.slide = c.stopped = 0;
    if (cmd.slide && c.stopped === -Math.sign(cmd.slide)) { c.slide = 0; c.stopped = 0; } // turning back from a stop answers at once
    if (cmd.slide) c.slide = Math.max(-tune.touchKeep, Math.min(tune.touchKeep, c.slide + cmd.slide));
    if (cmd.slideEnd) { // a quick sweep gets every lane it asked for, one by one, before its net falls
      for (; Math.abs(c.slide) >= 1 && moveCraft(G, Math.sign(c.slide)); c.slide -= Math.sign(c.slide));
      c.slide = 0; c.stopped = 0;
    }
    if (cmd.dir) {
      if (cmd.fresh) { c.cool = 0; c.keyMoves = 0; c.tautDir = 0; }
      if (c.cool <= 0 && moveCraft(G, cmd.dir)) { c.keyMoves++; c.cool = c.keyMoves === 1 ? tune.keyFirstSteps : tune.keyNextSteps; }
      return;
    }
    if (c.keyMoves) { c.keyMoves = 0; c.cool = Math.min(c.cool, tune.pointerSteps); } // a pointer does not wait out the keys' delay
    if (c.cool > 0) return;
    if (Math.abs(c.slide) >= 1) {
      const d = Math.sign(c.slide);
      if (moveCraft(G, d)) { c.slide -= d; c.cool = tune.pointerSteps; c.stopped = 0; } else { c.slide = 0; c.stopped = d; }
    } else if (cmd.target >= 0) {
      const d = wayTo(G, cmd.target);
      if (d && moveCraft(G, d)) c.cool = tune.pointerSteps;
      else if (!d) c.tautDir = 0;
    }
  }
  function pin(G, held) {
    if (G.spool < 1) { emit('dry', {}); return; }
    G.spool--; G.thread = { pin: G.craft.lane, off: 0, held, t: 0 };
    emit('pin', { lane: G.craft.lane });
  }
  function drop(G) {
    const lanes = threadLanes(G), caught = G.enemies.filter(e => !e.landed && lanes.includes(e.lane));
    const n = caught.length, mult = Math.min(n, tune.netMultMax);
    const sum = caught.reduce((s, e) => s + TABLES.kinds[e.kind].points * mult, 0);
    const mended = lanes.filter(l => G.holes[l]);
    for (const l of lanes) { G.holes[l] = false; G.weave[l]++; }
    G.enemies = G.enemies.filter(e => !caught.includes(e));
    G.spits = G.spits.filter(s => !lanes.includes(s.lane));
    G.thread = null; G.craft.tautDir = 0;
    G.nets.push({ id: G.nextId++, lanes, t: 0, d: 0, n, sum, caught: caught.map(e => ({ id: e.id, kind: e.kind, lane: e.lane, d: e.d, hp: e.hp })) });
    G.biggest = Math.max(G.biggest, n); G.netCatches += n;
    emit('drop', { lanes, n, sum, kinds: caught.map(e => e.kind) });
    if (mended.length) emit('mend', { lanes: mended });
    addScore(G, sum);
  }
  /** One press or release of the net's button. */
  function netButton(G, what) {
    const th = G.thread;
    if (what === 'down') { if (th) drop(G); else pin(G, true); }
    else if (what === 'up') { if (th && th.held) { if (laid(G) >= tune.netMin) drop(G); else th.held = false; } }
    else if (what === 'tap') { if (th) drop(G); else pin(G, false); }
    else if (what === 'lift') { if (th) drop(G); }
    else if (what === 'let' && th) th.held = false;
  }

  // ---- 2, 3: gun and shots (4) -------------------------------------------------------------
  function kill(G, e, side) {
    G.enemies.splice(G.enemies.indexOf(e), 1); G.gunKills++;
    if (G.spool + laid(G) < tune.spoolMax) G.spool = Math.min(tune.spoolMax - laid(G), G.spool + tune.spoolPerKill);
    emit('kill', { kind: e.kind, lane: e.lane, d: e.d, points: TABLES.kinds[e.kind].points, side });
    addScore(G, TABLES.kinds[e.kind].points);
  }
  function sideTarget(G, dir) { // the landed enemy in the next intact lane that way
    for (let k = 1; k < G.tube.n; k++) {
      const l = Geo.lane(G.tube, G.craft.lane + dir * k);
      if (l < 0 || l === G.craft.lane) return null;
      if (!G.holes[l]) return landedAt(G, l) || null;
    }
    return null;
  }
  function gun(G, cmd) {
    G.gunT = Math.max(0, G.gunT - DT);
    if (!cmd.fire || G.thread || G.gunT > EPS) return;
    const sides = [sideTarget(G, -1), sideTarget(G, 1)].filter((e, i, all) => e && all.indexOf(e) === i);
    if (sides.length) {
      G.gunT = tune.shotEvery;
      emit('sideshot', { lane: G.craft.lane, to: sides.map(e => e.lane) });
      for (const e of sides) { e.hp--; if (e.hp <= 0) kill(G, e, true); else emit('hit', { kind: e.kind, lane: e.lane, d: e.d }); }
    } else if (G.shots.length < tune.shotsMax) {
      G.gunT = tune.shotEvery;
      G.shots.push({ id: G.nextId++, lane: G.craft.lane, d: 0, pd: 0 });
      emit('shot', { lane: G.craft.lane });
    }
  }
  function moveShots(G) {
    for (const s of G.shots) {
      s.pd = s.d; s.d += tune.shotSpeed * DT;
      let first = null;
      for (const e of G.enemies) {
        if (e.landed || e.lane !== s.lane || e.d < s.pd - tune.shotReach || e.d > s.d + tune.shotReach) continue;
        if (!first || e.d < first.d) first = e;
      }
      if (first) {
        s.gone = true; first.hp--;
        const K = TABLES.kinds[first.kind];
        if (first.hp <= 0) kill(G, first, false);
        else {
          if (K.push) first.d = Math.max(first.d, Math.min(K.pushMax, first.d + K.push));
          emit('hit', { kind: first.kind, lane: first.lane, d: first.d });
        }
      } else if (s.d >= 1) s.gone = true;
    }
    G.shots = G.shots.filter(s => !s.gone);
  }

  // ---- 4: enemies (6) ------------------------------------------------------------------------
  function sidestep(G, e, dir, time) { // it belongs to the new lane at once; the slide is only drawn
    const to = Geo.lane(G.tube, e.lane + dir);
    if (to < 0) return;
    e.lane = to; e.slideDir = dir; e.slideT = time; e.slideFor = time;
  }
  /** What each kind does by itself, before it climbs. True: it does not climb in this step. */
  const brains = {
    climb() { return false; },
    hover(G, e, K) { // lacewing: lights up, spits, steps toward the craft, rests; then climbs on
      if (e.round >= K.rounds || (e.phase === '' && e.d > K.hoverAt)) return false;
      const f = G.spec.f;
      if (e.phase === '') { e.d = K.hoverAt; e.phase = 'light'; e.phaseT = K.light / f; e.phaseFor = e.phaseT; emit('light', { id: e.id, lane: e.lane, time: e.phaseT }); return true; }
      e.phaseT -= DT;
      if (e.phaseT > EPS) return true;
      if (e.phase === 'light') {
        if (G.spits.length < G.spec.spits) {
          G.spits.push({ id: G.nextId++, lane: e.lane, d: e.d, pd: e.d });
          emit('spit', { lane: e.lane, d: e.d });
        }
        e.phase = 'rest'; e.phaseT = K.rest / f;
        const way = Math.sign(Geo.delta(G.tube, e.lane, G.craft.lane).d);
        if (way) sidestep(G, e, way, K.sidestep);
      } else {
        e.round++; e.phase = '';
        if (e.round < K.rounds) { e.phase = 'light'; e.phaseT = K.light / f; e.phaseFor = e.phaseT; emit('light', { id: e.id, lane: e.lane, time: e.phaseT }); }
      }
      return true;
    },
    dodge(G, e, K) { // silverfish: one lane away from a shot coming up behind it
      e.readyT = Math.max(0, e.readyT - DT);
      if (e.readyT > EPS || !G.shots.some(s => s.lane === e.lane && s.d < e.d && e.d - s.d <= K.sees)) return false;
      const to = Geo.delta(G.tube, e.lane, G.craft.lane).d;
      const way = to ? -Math.sign(to) : rng(G) < 0.5 ? -1 : 1;
      const ok = s => { const l = Geo.lane(G.tube, e.lane + s); return l >= 0 && (e.d > tune.noRoomAt || free(G, l)); };
      const dir = ok(way) ? way : ok(-way) ? -way : 0;
      if (!dir) return false;
      sidestep(G, e, dir, K.sidestep); e.readyT = K.ready;
      emit('dodge', { lane: e.lane });
      return true;
    },
  };
  function land(G, e) {
    const K = TABLES.kinds[e.kind];
    Object.assign(e, { d: 0, landed: true, gnawT: 0, gnawFor: K.gnaw / G.spec.f });
    emit('land', { kind: e.kind, lane: e.lane });
  }
  function cut(G, lane) {
    emit('cut', { lanes: threadLanes(G), lane });
    hopOffHole(G, loseThread(G));
  }
  /** An enemy at d = 0. */
  function arrive(G, e) {
    if (e.lane === G.craft.lane) {
      G.enemies.splice(G.enemies.indexOf(e), 1);
      if (G.safeT > 0) { emit('bounce', { kind: e.kind, lane: e.lane }); return; }
      emit('reach', { kind: e.kind, lane: e.lane });
      loseLife(G, 'REACHED AT THE RIM');
      return;
    }
    const threaded = threadLanes(G).includes(e.lane);
    land(G, e);
    if (threaded) cut(G, e.lane);
  }
  function moveEnemies(G) {
    for (const e of G.enemies.slice()) {
      const K = TABLES.kinds[e.kind];
      e.pd = e.d;
      if (e.slideT > EPS) { e.slideT = Math.max(0, e.slideT - DT); continue; }
      e.slideT = 0;
      if (e.landed) {
        e.gnawT += DT;
        if (e.gnawT >= e.gnawFor - EPS) {
          G.enemies.splice(G.enemies.indexOf(e), 1); G.holes[e.lane] = true;
          emit('hole', { lane: e.lane, kind: e.kind });
        }
        continue;
      }
      if (brains[K.brain](G, e, K)) continue;
      if (e.d <= tune.noRoomAt && !free(G, e.lane, e)) { // no room
        const k = nearest(G, e.lane, l => free(G, l, e), -Math.sign(Geo.delta(G.tube, e.lane, G.craft.lane).d));
        if (k) sidestep(G, e, Math.sign(k), tune.noRoomStep);
        continue;
      }
      e.d -= K.climb * G.spec.f * DT;
      if (e.d <= 0) { e.d = 0; arrive(G, e); if (G.mode !== 'play') return; }
    }
  }

  // ---- 5: spits ------------------------------------------------------------------------------
  function moveSpits(G) {
    const v = tune.spitSpeed * (1 + G.spec.f) / 2 * DT;
    for (const s of G.spits.slice()) {
      s.pd = s.d; s.d -= v;
      if (s.d > 0) continue;
      s.d = 0; G.spits.splice(G.spits.indexOf(s), 1);
      if (s.lane === G.craft.lane) { if (G.safeT <= 0) { loseLife(G, 'HIT BY A SHOT'); return; } emit('pass', { lane: s.lane }); }
      else if (threadLanes(G).includes(s.lane)) cut(G, s.lane);
      else emit('pass', { lane: s.lane });
    }
  }

  // ---- 6: spawns (8) ---------------------------------------------------------------------------
  function spawn(G, kind, lane) {
    const K = TABLES.kinds[kind];
    G.enemies.push({ id: G.nextId++, kind, lane, d: 1, pd: 1, hp: K.hits, landed: false, slideT: 0, slideFor: 1, slideDir: 0,
      phase: '', phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 });
    emit('spawn', { kind, lane });
  }
  function startGroup(G) {
    const i = G.nextGroup++, token = G.spec.groups[i], n = G.tube.n;
    let first;
    if (G.spec.place[i] !== undefined) first = Geo.lane(G.tube, G.craft.lane + G.spec.place[i]);
    else {
      const fits = [];
      for (let l = 0; l < (G.tube.closed ? n : n - token.length + 1); l++) fits.push(l);
      const apart = fits.filter(l => G.lastFirst < 0 || Math.abs(Geo.delta(G.tube, G.lastFirst, l).d) >= tune.groupApart);
      const from = apart.length ? apart : fits;
      first = from[Math.floor(rng(G) * from.length)];
    }
    G.lastFirst = first; G.groupT = 0; G.emptyT = 0;
    if (token.length >= 3) G.trioSeen = true;
    for (let k = 0; k < token.length; k++) G.pending.push({ kind: token[k], lane: Geo.lane(G.tube, first + k), t: k * tune.memberEvery });
    emit('group', { token, first });
  }
  function spawns(G) {
    G.levelT += DT; G.groupT += DT;
    G.emptyT = G.enemies.length + G.pending.length ? 0 : G.emptyT + DT;
    if (G.nextGroup < G.spec.groups.length && G.enemies.length + G.pending.length < tune.crowd) {
      const due = G.nextGroup === 0 ? G.levelT >= tune.firstGroupAt - EPS : G.groupT >= G.spec.gap - EPS || G.emptyT >= tune.emptyWait - EPS;
      if (due) startGroup(G);
    }
    for (const p of G.pending) { if (p.t <= EPS) spawn(G, p.kind, p.lane); p.t -= DT; }
    G.pending = G.pending.filter(p => p.t > -DT + EPS);
  }

  // ---- 7: rim collapse and level end -------------------------------------------------------------
  function checkEnd(G) {
    if (G.nextGroup < G.spec.groups.length || G.pending.length || G.enemies.length) return;
    if (G.thread) { G.spool += laid(G); G.thread = null; }
    G.mode = 'change'; G.modeT = 0; G.switched = false; G.spits = [];
    G.bonus = holeCount(G) === 0 && !G.collapsed ? tune.wholeBase + tune.wholePerLevel * G.level : 0;
    emit('clear', { bonus: G.bonus, level: G.level });
    if (G.bonus) addScore(G, G.bonus);
  }

  function fallNets(G) { // the catch is settled already: this only tells when the falling net passes each one
    for (const n of G.nets) {
      n.t += DT; n.d = Math.min(1, n.t / tune.netFall);
      for (const e of n.caught) if (!e.burst && e.d <= n.d) { e.burst = true; emit('burst', { kind: e.kind, lane: e.lane, d: e.d }); }
    }
    G.nets = G.nets.filter(n => n.t < tune.netFall + 0.1);
  }

  /** One fixed step. Gives what happened in it. */
  function step(G, cmd) {
    ev = []; cmd = cmd || {};
    G.t += DT;
    if (G.mode === 'over') { G.modeT += DT; return ev; }
    if (G.mode === 'dying') { G.modeT += DT; if (G.modeT >= tune.deathTime - EPS) backFromDeath(G); return ev; }
    fallNets(G);
    if (G.mode === 'change') {
      G.modeT += DT;
      if (!G.switched && G.modeT >= tune.changeHold - EPS) { G.switched = true; G.nets = []; loadLevel(G, G.level + 1); }
      if (G.modeT >= tune.changeTime - EPS) { G.mode = 'play'; G.modeT = 0; G.gunT = 0; emit('go', { level: G.level }); }
      return ev;
    }
    G.safeT = Math.max(0, G.safeT - DT); if (G.safeT < EPS) G.safeT = 0;
    if (G.thread) G.thread.t += DT;
    const net = (cmd.net || []).slice();
    if (!G.thread && net.length && (net[0] === 'down' || net[0] === 'tap')) netButton(G, net.shift()); // pin, then stretch, then drop
    steer(G, cmd);
    for (const what of net) netButton(G, what);
    gun(G, cmd);
    moveShots(G);
    moveEnemies(G); if (G.mode !== 'play') return ev;
    moveSpits(G); if (G.mode !== 'play') return ev;
    spawns(G);
    if (holeCount(G) >= holesMax(G)) { loseLife(G, 'THE RIM GAVE WAY'); return ev; }
    checkEnd(G);
    return ev;
  }

  return { create, step, levelSpec, loadLevel, threadLanes, landedAt, holeCount, holesMax, laid, DT,
    /** The lanes' enemies a drop would catch now. */
    wouldCatch: G => { const l = threadLanes(G); return l.length ? G.enemies.filter(e => !e.landed && l.includes(e.lane)) : []; } };
}

root.Geo = Geo; root.makeRules = makeRules;
})(typeof window === 'undefined' ? globalThis : window);
