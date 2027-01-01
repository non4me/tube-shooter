// How long a frame takes at the busiest: node tools/frame.mjs [level] [throttle] (default 15 and 4: a slow phone's processor).
// Level 15 with everything on: sway, 16 enemies of all six kinds, 8 spits, Triple Reed and held fire, nets falling every
// second, scraps, pops, holes, music. Three figures: 'painted', one picture drawn and waited for until its pixels are there (mean and
// 95%);  the script's own time a frame (rules, drawing commands, music), and the
// whole frame, painting too, with the browser's 60 Hz cap lifted. Ends with code 1 when either is 16 ms or more on average.
// The whole frame is mostly the browser's own: an empty picture took 18 ms here.
// This browser paints without a graphics card, so the 4K window is shown, not judged: it must be
// tried on a real computer.
import { DEVICES, launch, open } from './check.mjs';
for (const d of Object.values(DEVICES)) d.flags.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
const LEVEL = Number(process.argv[2]) || 15, SLOW = Number(process.argv[3]) || 4, rows = []; let bad = 0;
for (const [kind, size] of [['computer', [1280, 720, 1]], ['computer', [1920, 1080, 2]], ['phone', [390, 844, 2]]]) { // one after another: they must not share the processor
  const b = await launch(kind);
  try {
    const p = await open(b, size, '?seed=3'); await p.press('Enter'); if (kind === 'phone') await p.tap(200, 400);
    await p.run(`game.start(3, ${LEVEL}); G.levelT = 5; 0`); await new Promise(r => setTimeout(r, 2500)); // the sprites are drawn ahead in play
    await p.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
    await p.run(`{ const done = r => { window.measured = r; }; window.count = () => frames;
      const kinds = Object.keys(game.tables.kinds), at = [], own = []; let frames = 0, last = 0;
      const busy = () => { // keeps the tube as full as the rules allow
        G.lives = 3; G.safeT = 1; G.reedT = 8; G.spool = 8; if (G.mode === 'change' || G.mode === 'over') { rules.loadLevel(G, ${LEVEL}); G.mode = 'play'; G.levelT = 5; look.setTube(G); }
        for (let i = G.enemies.length; i < 16; i++) { const kind = kinds[(frames + i) % 6]; G.enemies.push({ id: G.nextId++, kind, lane: (i * 5 + frames) % G.tube.n, d: 0.25 + 0.7 * ((i * 7) % 16) / 16, pd: 0.5, hp: game.tables.kinds[kind].hits, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: '', phaseT: 0, phaseFor: 1, round: 0, readyT: 0, gnawT: 0, gnawFor: 1 }); }
        for (let i = G.spits.length; i < 8; i++) G.spits.push({ id: G.nextId++, lane: (i * 3 + frames) % G.tube.n, d: 0.5 + i * 0.05, pd: 0.5 + i * 0.05 });
        G.holes.fill(false); G.holes[1] = G.holes[5] = G.holes[6] = true; if (frames % 60 === 0) G.thread = { pin: 2, off: 3, held: true, t: 1 }, G.craft.lane = 5; if (frames % 60 === 30 && G.thread) game.press('KeyX'); };
      game.hold('Space', true); 
      const real = window.requestAnimationFrame; window.requestAnimationFrame = f => real(t => { busy(); const a = performance.now(); f(t); const z = performance.now(); if (frames++ > 30) { own.push(z - a); at.push(t - last); } last = t;
        if (frames === ${size[0] > 1900 ? 130 : 330}) { window.requestAnimationFrame = real; game.hold('Space', false); const mean = l => l.reduce((s, x) => s + x, 0) / l.length, top = l => l.slice().sort((x, y) => x - y)[Math.floor(l.length * 0.95)]; done({ frames: own.length, 'script ms': +mean(own).toFixed(2), 'script 95%': +top(own).toFixed(2), 'frame ms': +mean(at).toFixed(2), 'frame 95%': +top(at).toFixed(2), mode: G.mode, enemies: G.enemies.length }); } });
    } 0`); await p.until('window.measured', 'the frames', 45000).catch(async e => { throw new Error(`${kind}: ${await p.run('count()')} frames, ${await p.run('game.scene')}; ${p.errors[0]}`); });
    const painted = await p.run(`(() => { const c = game.look.ctx, l = []; G.safeT = 1e9; G.thread = null; game.hold('Space', true); for (let i = 0; i < 150; i++) { G.mode = 'play'; game.step(1, false); c.getImageData(0, 0, 1, 1); const a = performance.now(); game.draw(1); c.getImageData(0, 0, 1, 1); if (i > 10) l.push(performance.now() - a); } game.hold('Space', false); l.sort((a, b) => a - b); return { 'painted ms': +(l.reduce((s, x) => s + x, 0) / l.length).toFixed(2), 'painted 95%': +l[Math.floor(l.length * 0.95)].toFixed(2) }; })()`);
    rows.push({ window: `${kind} ${size.join('x')}`, ...painted, ...await p.run('measured') }); if (p.errors.length) { console.log(p.errors[0]); bad++; }
  } finally { await b.close(); }
}
// Where frames do come late, the density goes down by itself, and stays: at most two steps in 12 s, whatever the machine.
if (!process.argv.includes('--page')) {
  const b = await launch('phone');
  try {
    const p = await open(b, [390, 844, 2], '?seed=3'); await p.tap(200, 400);
    await p.run(`window.seen = [game.look.R]; const now = performance.now.bind(performance); window.slow = true; const raf = window.requestAnimationFrame; window.requestAnimationFrame = f => raf(t => { if (slow) for (const a = now(); now() - a < 34 * game.look.R * game.look.R / 4;); G.safeT = 1; if (G.mode === 'over') G.lives = 3, G.mode = 'play'; if (seen[seen.length - 1] !== game.look.R) seen.push(game.look.R); f(t); }); 0`);
    await new Promise(r => setTimeout(r, 12000)); const { seen, size, mode } = await p.run('({ seen, size: [game.look.ctx.canvas.width, game.look.ctx.canvas.height], mode: game.scene })');
    console.log(`frames made late: density ${seen.map(r => r.toFixed(2)).join(' > ')}, canvas ${size.join('x')}, ${mode}`); if (seen.length < 2 || seen.length > 3 || p.errors.length) { bad++; console.log('FAIL  the density did not settle', p.errors[0] || ''); }
  } finally { await b.close(); }
}
console.log(`level ${LEVEL}, processor slowed ${SLOW} times:`); console.table(rows);
for (const r of rows) if (!r.window.includes('1920') && (r['script ms'] >= 16 || r['frame ms'] >= 16)) { bad++; console.log(`FAIL  ${r.window}: too slow`); }
process.exitCode = bad ? 1 : 0;
