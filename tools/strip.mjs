// Film strips of the moments that matter: node tools/strip.mjs DIR (after npm run build:single). Each row is one moment, its
// pictures 0, 3, 6, 10, 15, 24, 36 and 54 steps after it (15 is a quarter of a second), at 1280x720 and 390x844.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, open } from './check.mjs';

const DIR = process.argv[2] || '.scratch/strips'; mkdirSync(DIR, { recursive: true });
const AT = [0, 3, 6, 10, 15, 24, 36, 54];
/** Each sets a busy tube up and ends one step after the moment. Runs in the page. */
const setup = `
  const foe = (kind, lane, d, more) => G.enemies.push({ id: G.nextId++, kind, lane: (lane + G.tube.n) % G.tube.n, d, pd: d, hp: game.tables.kinds[kind].hits, landed: false, slideT: 0, slideFor: 1, slideDir: 0, phase: '', phaseT: 0, phaseFor: 1, round: 3, readyT: 0, gnawT: 0, gnawFor: 1, ...more });
  const busy = (level, lane) => { game.start(3, level); game.app.learned.move = 9; game.app.learned.fire = game.app.learned.net = true; G.craft.lane = lane; G.levelT = 5; G.score = 34200; G.spool = 6; G.nextGroup = 3; for (const [k, l, d] of [['M', 7, .5], ['L', 9, .55], ['S', -2, .7], ['W', -4, .45], ['M', 10, .8]]) foe(k, lane + l, d); game.step(20, false); };
  const caught = n => { busy(n > 4 ? 8 : 5, 4); const k = n > 4 ? 5 : n > 1 ? 4 : 2; for (let i = 0; i < n; i++) foe('MSMWLMSM'[i], 4 + i % k, .2 + .04 * i); G.thread = { pin: 4, off: k - 1, held: true, t: .2 }; G.spool = 8 - k; G.craft.lane = 4 + k - 1; game.step(6, false); game.press('KeyX'); game.step(1, false); };
  const moments = {
    kill: () => { busy(5, 4); foe('M', 4, .32); game.hold('Space', true); let i = 0; while (i++ < 40 && !game.events.some(e => e.type === 'kill')) game.step(1, false); game.hold('Space', false); },
    'catch 1': () => caught(1), 'catch 4': () => caught(4), 'catch 8 and Triple Reed': () => { caught(8); game.hold('Space', true); },
    'an enemy lands': () => { busy(5, 4); foe('M', 6, .004); game.step(1, false); },
    'a life lost': () => { busy(5, 4); foe('S', 4, .004); game.step(1, false); },
    'hit by a spit': () => { busy(5, 4); G.spits.push({ id: 999, lane: 4, d: .16, pd: .16 }); game.step(1, false); },
    'level end': () => { busy(5, 4); G.enemies = []; G.nextGroup = G.spec.groups.length; game.step(1, false); },
    'game over': () => { busy(5, 4); G.lives = 1; foe('M', 4, .004); game.step(1, false); game.step(40, false); },
  };`;
for (const [kind, size, crop, w, h] of [['computer', [1280, 720, 1], [330, 90, 620, 620], 250, 250], ['phone', [390, 844, 2], [0, 0, 390, 844], 195, 422]]) {
  const b = await launch(kind);
  try {
    const p = await open(b, size, '?seed=3&manual=1');
    const names = await p.run(`window.strip = (() => { ${setup} return moments; })(); Object.keys(strip)`);
    for (let i = 0; i < names.length; i += 3) {
      const url = await p.run(`(() => { const W = ${w}, H = ${h}, AT = ${JSON.stringify(AT)}, names = ${JSON.stringify(names.slice(i, i + 3))}, c = document.createElement('canvas'), R = game.look.R; c.width = W * AT.length; c.height = H * names.length; const g = c.getContext('2d'); g.font = '700 13px sans-serif';
        names.forEach((name, y) => { game.events.length = 0; strip[name](); let now = 0; AT.forEach((at, x) => { game.step(at - now, false); now = at; game.draw(1); g.drawImage(game.look.ctx.canvas, ${crop.map(v => v + ' * R').join(', ')}, x * W, y * H, W - 3, H - 3); g.fillStyle = '#fff'; g.fillText((x ? '' : name + '  ') + (at / 60).toFixed(2) + ' s', x * W + 5, y * H + H - 10); }); game.hold('Space', false); });
        return c.toDataURL('image/jpeg', 0.85); })()`);
      const file = join(DIR, `${kind}-${i / 3 + 1}.jpg`); writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file, names.slice(i, i + 3).join(' | '));
    }
    if (p.errors.length) { console.log(p.errors); process.exitCode = 1; }
  } finally { await b.close(); }
}
