// The picture: tube, figures, effects. It reads the rules' state and never changes it. What does not
// move (room, silk, woven lanes) is drawn once into a layer; figures are drawn once into sprites.
import { Geo } from '../game/geo';
import type { Rules } from '../game/rules';
import type { Cause, Enemy, GameEvent, KindId, Net, Point, State, Tables, Tube, Tune } from '../game/types';
import { figures, motion, type Brush } from './figures';
import { INK, TAU, alpha, ease, mix, noise } from './palette';

export interface Pad { top: number; right: number; bottom: number; left: number }
type Stroke = [string, number];
interface Place { x: number; y: number; a: number; aim: number; out: Point; L: number; D: number; rim: Point }
interface Scrap { x: number; y: number; vx: number; vy: number; a: number; va: number; r: number; t: number; life: number; color: string; shape: Point[] }
interface Pop { x: number; y: number; s: string; size: number; color: string; t: number }
interface Death { c: Place; t: number; cause: Cause; by: KindId | '' }
interface Effects {
  scraps: Scrap[]; pops: Pop[]; rays: { to: number; t: number }[]; lands: { lane: number; t: number }[]; by: KindId | ''; nets: never[]; holes: boolean[]; lean: number;
  shakeT: number; flash: number; pos: number; recoil: number; tautT: number; dryT: number; pinT: number;
  death: Death | null; t: number; kickT: number; gainT: number; lifeT: number; reedT: number;
}
/** The tube being wiped away. */
interface Old { tube: Tube; layer: HTMLCanvasElement; room: HTMLCanvasElement | null; swayed: HTMLCanvasElement | null; sway: Point; holes: boolean[]; U: number; cx: number; cy: number }

/** The picture for one canvas. settings: { reduced }. */
export function makeLook(canvas: HTMLCanvasElement, tune: Tune, TABLES: Tables, settings: { reduced: boolean }) {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  let W = 0, H = 0, R = 1, U = 1, cx = 0, cy = 0, tube: Tube = null!, touch = false, pad: Pad = { top: 0, right: 0, bottom: 0, left: 0 }; // no tube until setTube
  const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  let layer: HTMLCanvasElement = null!, lg: Brush = null!, room: HTMLCanvasElement | null = null, sway: Point = [0, 0], old: Old | null = null, baked: number[] = [], cloth: { c: HTMLCanvasElement; W: number; H: number } | null = null;
  let fx: Effects = { scraps: [], pops: [], rays: [], lands: [], by: '', nets: [], holes: [], lean: 0, shakeT: 0, flash: 0, pos: 0, recoil: 0, tautT: 0, dryT: 0, pinT: 0, death: null, t: 0, kickT: 0, gainT: 0, lifeT: 0, reedT: 0 };

  // ---- Projection (numbers 2) --------------------------------------------------------------
  /** The tube's own box in shape units: the rim and the far end. */
  function shapeBox(t: Tube) {
    const far = 1 / (1 + tune.perspective), xs: number[] = [], ys: number[] = [];
    for (const p of t.pts) { xs.push(p[0], t.v[0] + (p[0] - t.v[0]) * far); ys.push(p[1], t.v[1] + (p[1] - t.v[1]) * far); }
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }
  /** Where the tube goes: fixed in the mouse layout; as large as the free area allows in the touch layout. */
  function frameTube() {
    if (!touch || !tube) { U = Math.min(tune.unit * W, tune.unit * H); cx = W / 2; cy = (W < H ? tune.centreYTall : tune.centreY) * H; return; }
    const b = shapeBox(tube), m = tune.touchRim, tall = W < H, side = tall ? 2 : tune.touchSide * W;
    const x0 = pad.left + side, x1 = W - pad.right - side, y0 = pad.top + (tall ? tune.touchHud * textSize(1) : 2), y1 = H - (tall ? Math.max(tune.touchThumb * H, pad.bottom + 70) : pad.bottom + 2);
    U = Math.min((x1 - x0) / (b.x1 - b.x0 + 2 * m), (y1 - y0) / (b.y1 - b.y0 + 2 * m));
    const spare = y1 - y0 - U * (b.y1 - b.y0 + 2 * m);
    cx = (x0 + x1) / 2 - U * (b.x0 + b.x1) / 2; cy = y0 + spare * (tall ? 0.4 : 0.5) + U * (m - b.y0); // tall: higher, to leave the thumb more room
  }
  /** The tube with the craft's margin round it, on the screen. */
  function tubeBox() { const b = shapeBox(tube), m = tune.touchRim; return { x0: cx + U * (b.x0 - m), x1: cx + U * (b.x1 + m), y0: cy + U * (b.y0 - m), y1: cy + U * (b.y1 + m) }; }
  const persp = (d: number) => 1 / (1 + tune.perspective * d);
  function pt(p: number[], d: number): Point { const s = persp(d), x = tube.v[0] + sway[0], y = tube.v[1] + sway[1]; return [cx + U * (x + (p[0] - x) * s), cy + U * (y + (p[1] - y) * s)]; }
  /** V on the screen, where it is now. */
  const vanish = (): Point => [cx + U * (tube.v[0] + sway[0]), cy + U * (tube.v[1] + sway[1])];
  /** The layers are always drawn with V in its own place. */
  function still(draw: () => void) { const was = sway; sway = [0, 0]; draw(); sway = was; }
  const edge = (i: number, d: number) => pt(tube.pts[((i % tube.pts.length) + tube.pts.length) % tube.pts.length], d);
  function across(i: number, u: number, d: number) { const a = tube.pts[i], b = tube.pts[(i + 1) % tube.pts.length]; return pt([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], d); }
  const middle = (i: number, d: number) => pt(tube.mids[i], d);
  const bodyAt = (i: number, d: number) => Math.max(touch ? tune.bodyMinTouch : tune.bodyMinPx, Math.min(tune.bodyOfLane * tube.widths[i] * U, tune.bodyMaxU * U) * persp(d));
  /** A place between lanes (a slide): screen point, body width and "up" angle. */
  function place(i: number, d: number, slide: number, dir: number) {
    const a = middle(i, d), [vx, vy] = vanish(); let x = a[0], y = a[1], w = bodyAt(i, d);
    if (slide > 0) { const j = Geo.lane(tube, i - dir); if (j >= 0) { const b = middle(j, d), k = ease(slide); x += (b[0] - x) * k; y += (b[1] - y) * k; w += (bodyAt(j, d) - w) * k; } }
    return { x, y, w, a: Math.atan2(y - vy, x - vx) + Math.PI / 2 };
  }

  // ---- The layer: room, silk, woven lanes ------------------------------------------------------
  function lanePath(g: Brush, i: number, d0: number, d1: number) { const a = edge(i, d0), b = edge(i + 1, d0), c = edge(i + 1, d1), e = edge(i, d1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(e[0], e[1]); g.closePath(); }
  function poly(g: Brush, i: number, list: number[][]) { list.forEach((p, k) => { const q = across(i, p[0], p[1]); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); }
  const ROWS = 14;
  /** The woven pattern on lane i after n falls, from the rim down to depth to. */
  function weave(g: Brush, i: number, n: number, to: number) {
    if (n < 1) return;
    g.save(); g.beginPath(); lanePath(g, i, 0, to); g.clip();
    for (let r = 0; r < ROWS && r / ROWS < to; r++) {
      const a = r / ROWS, h = 1 / ROWS, y = (v: number) => a + h * v;
      g.fillStyle = INK.weave[Math.min(3, n) - 1];
      g.beginPath(); poly(g, i, [[0.5, y(0)], [0.96, y(0.5)], [0.5, y(1)], [0.04, y(0.5)]]); poly(g, i, [[0.5, y(0.26)], [0.72, y(0.5)], [0.5, y(0.74)], [0.28, y(0.5)]].reverse()); g.fill('evenodd');
      if (n > 1) { g.beginPath(); poly(g, i, [[0.5, y(0.38)], [0.61, y(0.5)], [0.5, y(0.62)], [0.39, y(0.5)]]); for (const u of [0.02, 0.98]) { const k = u < 0.5 ? 1 : -1; poly(g, i, [[u, y(-0.24)], [u + 0.25 * k, y(0)], [u, y(0.24)]]); } g.fill(); }
      if (n > 2) { g.beginPath(); for (const u of [0.24, 0.76]) poly(g, i, [[u - 0.07, y(0)], [u, y(-0.11)], [u + 0.07, y(0)], [u, y(0.11)]]); g.fill(); g.strokeStyle = INK.weave[2]; g.lineWidth = 1; g.beginPath(); for (const u of [0.07, 0.93]) { const p = across(i, u, a), q = across(i, u, a + h); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.stroke(); }
    }
    g.restore();
  }
  function silk(g: Brush, i: number, n: number) { // one lane's wall, whole
    const a = middle(i, 0), b = middle(i, 1), base = i % 2 ? INK.wallB : INK.wallA, t = tube.tangents[i];
    const sheen = 0.5 + 0.5 * (t[0] * 0.55 - t[1] * 0.83); // lit from the lower left, so the cloth turns in the light
    const w = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    w.addColorStop(0, mix(base, '#4E4672', 0.04 + 0.20 * sheen)); w.addColorStop(0.22, mix(base, '#39407A', 0.30 * sheen)); w.addColorStop(0.36, mix(base, '#4A5296', 0.06 + 0.34 * sheen)); w.addColorStop(0.5, mix(base, '#2B3160', 0.2 * sheen)); w.addColorStop(0.8, base); w.addColorStop(1, mix(base, '#070915', 0.55));
    g.save(); g.beginPath(); lanePath(g, i, 0, 1); g.fillStyle = w; g.fill(); g.strokeStyle = base; g.lineWidth = 0.7; g.stroke(); g.clip();
    for (let k = 1; k < 9; k++) { // warp
      const u = (k + noise(i * 17 + k) * 0.7 - 0.35) / 9, p = across(i, u, 0), q = across(i, u, 1);
      g.strokeStyle = k % 3 ? alpha('#8E97C4', 0.035 + 0.05 * noise(i * 31 + k)) : alpha('#05060E', 0.28); g.lineWidth = 0.9; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
    for (let k = 1; k < 42; k++) { // weft
      const d = k / 42, p = edge(i, d), q = edge(i + 1, d); g.strokeStyle = alpha('#8E97C4', 0.055 * persp(d) + 0.012); g.lineWidth = 1; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
    g.restore();
    weave(g, i, n, tune.netDepth);
    { const p = edge(i, tune.netDepth), q = edge(i + 1, tune.netDepth); g.strokeStyle = alpha(INK.thread, 0.26); g.lineWidth = 1.2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } // how deep a net falls
    const lamp = g.createLinearGradient(a[0], a[1], b[0], b[1]); lamp.addColorStop(0, 'rgba(255,176,96,0.07)'); lamp.addColorStop(0.4, 'rgba(255,160,90,0.02)'); lamp.addColorStop(0.7, 'rgba(255,160,90,0)');
    g.beginPath(); lanePath(g, i, 0, 1); g.fillStyle = lamp; g.fill();
    for (const j of [i, i + 1]) { const p = edge(j, 0), q = edge(j, 1); g.strokeStyle = INK.line; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    const p = edge(i, 1), q = edge(i + 1, 1); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
  function bakeAll(weaves: number[], sways: boolean) {
    layer = mk(W * R, H * R); lg = layer.getContext('2d')!; const g = lg; g.scale(R, R);
    g.fillStyle = INK.room; g.fillRect(0, 0, W, H);
    const reach = Math.max(W, H) * 0.75, lamp = g.createRadialGradient(cx, cy + U * 0.55, U * 0.25, cx, cy + U * 0.45, reach);
    lamp.addColorStop(0, 'rgba(255,170,92,0.30)'); lamp.addColorStop(0.4, 'rgba(214,120,72,0.13)'); lamp.addColorStop(1, 'rgba(120,60,60,0)');
    g.fillStyle = lamp; g.fillRect(0, 0, W, H);
    // the loom: every rim point is tied toward the player by a taut thread, out of the lamp's light
    tube.pts.forEach((p, i) => {
      const a = pt(p, 0), m = pt(p, -0.19), t = g.createLinearGradient(a[0], a[1], m[0], m[1]);
      t.addColorStop(0, 'rgba(226,178,130,0.34)'); t.addColorStop(0.5, 'rgba(200,150,120,0.12)'); t.addColorStop(1, 'rgba(200,150,120,0)');
      g.strokeStyle = t; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(m[0], m[1]); g.stroke();
      if (i % 2) { const c = pt([p[0] + 0.012, p[1] + 0.012], -0.15); g.lineWidth = 0.7; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.stroke(); }
    });
    const vignette = (g: Brush) => { const shade = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.56); shade.addColorStop(0, 'rgba(5,6,14,0)'); shade.addColorStop(1, 'rgba(5,6,14,0.72)'); g.fillStyle = shade; g.fillRect(0, 0, W, H); };
    room = null; if (sways) { room = mk(W * R, H * R); const q = room.getContext('2d')!; q.drawImage(layer, 0, 0); q.scale(R, R); vignette(q); } // the room without the cloth, to sway it in
    farEnd(g);
    for (let i = 0; i < tube.n; i++) { baked[i] = Math.min(3, weaves[i]); silk(g, i, baked[i]); }
    if (!tube.closed) { // the loose side edges of an open cloth, hemmed
      for (const j of [0, tube.n]) { const p = edge(j, 0), q = edge(j, 1); g.strokeStyle = '#59639A'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    }
    vignette(g);
  }
  function farEnd(g: Brush) { if (!tube.closed) return; g.fillStyle = '#05060D'; g.beginPath(); tube.pts.forEach((p, k) => { const q = pt(p, 1); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); }
  /**
   * The room and the cloth. Where V has moved, each lane's piece of the layer is drawn through one affine transform: a
   * point of a lane is V (1 - s) + p s, and s falls evenly from the rim to V, so moving V shears the lane and nothing more.
   */
  function backdrop() { const c = room && swayed && (sway[0] || sway[1]) ? swayed : layer; ctx.drawImage(c, 0, 0, c.width / R, c.height / R); } // pixel for pixel: never scaled
  let swayed: HTMLCanvasElement | null = null, back: HTMLCanvasElement | null = null, swayAge = 0, swayTo: Point = [0, 0];
  /**
   * The swayed cloth is drawn anew over three to six pictures, a few lanes in each, on a canvas nobody sees; then the two change
   * places. V goes a quarter of a pixel a frame, and all else waits for the cloth. So no picture pays for the whole of it.
   */
  function swing(G: State, al: number) {
    const to = swayNow(G, al); if (!to[0] && !to[1]) { sway = to; swayAge = 0; return; }
    const parts = Math.max(tune.swayEvery, Math.min(tune.swayEveryMax, Math.round(tune.swayStep / (U * tune.swayU * TAU / tune.swayTime / 60)))); // the smaller the tube, the less V moves in a picture
    const part = swayAge++ % parts, shown = sway; if (!part) swayTo = to;
    if (!back || back.width !== layer.width || back.height !== layer.height) { back = mk(layer.width, layer.height); back.getContext('2d')!.drawImage(room!, 0, 0); }
    sway = swayTo; const ctx = back.getContext('2d')!; ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!part) { // only the cloth's own box changes
      const b = shapeBox(tube), m = tune.swayU * 2, x = Math.max(0, Math.floor((cx + U * (b.x0 - m)) * R)), y = Math.max(0, Math.floor((cy + U * (b.y0 - m)) * R)), w = Math.min(back.width, Math.ceil((cx + U * (b.x1 + m)) * R)) - x, h = Math.min(back.height, Math.ceil((cy + U * (b.y1 + m)) * R)) - y;
      ctx.drawImage(room!, x, y, w, h, x, y, w, h);
    }
    ctx.scale(R, R); if (!part) farEnd(ctx);
    const dx = U * sway[0], dy = U * sway[1], V: Point = [cx + U * tube.v[0], cy + U * tube.v[1]];
    for (let i = Math.floor(tube.n * part / parts); i < Math.floor(tube.n * (part + 1) / parts); i++) {
      const a = edge(i, 0), b = edge(i + 1, 0), t = tube.tangents[i]; let nx = -t[1], ny = t[0], h = (V[0] - a[0]) * nx + (V[1] - a[1]) * ny; if (h < 0) { nx = -nx; ny = -ny; h = -h; }
      let c: Point[] = []; still(() => { c = [a, b, edge(i, 1), edge(i + 1, 1)]; });
      const x0 = Math.max(0, Math.floor(Math.min(...c.map(p => p[0])) - 3)), y0 = Math.max(0, Math.floor(Math.min(...c.map(p => p[1])) - 3)), w = Math.min(W, Math.max(...c.map(p => p[0])) + 3) - x0, l = Math.min(H, Math.max(...c.map(p => p[1])) + 3) - y0, k = (a[0] * nx + a[1] * ny) / h;
      ctx.save(); ctx.beginPath(); lanePath(ctx, i, 0, 1); ctx.clip(); ctx.transform(1 + dx * nx / h, dy * nx / h, dx * ny / h, 1 + dy * ny / h, -dx * k, -dy * k);
      ctx.drawImage(layer, x0 * R, y0 * R, w * R, l * R, x0, y0, w, l); ctx.restore();
    }
    if (part < parts - 1) { sway = shown; return; }
    ctx.strokeStyle = INK.line; ctx.lineWidth = 2; ctx.beginPath(); // over the seams
    for (let j = 0; j < tube.pts.length; j++) { const p = edge(j, 0), q = edge(j, 1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.stroke();
    [swayed, back] = [back, swayed];
  }
  /** Where V is on its circle: later levels only, and never with reduced flashing. */
  function swayNow(G: State, al: number): Point {
    if (!room || settings.reduced || G.level < tune.swayFrom) return [0, 0];
    const t = G.levelT + (G.mode === 'play' ? al / 60 : 0), a = TAU * t / tune.swayTime, r = tune.swayU * ease(t / 2);
    return [Math.cos(a) * r, Math.sin(a) * r];
  }

  // ---- Sprites ------------------------------------------------------------------------------------
  const AGES = 4; // a cocoon darkens in this many steps
  const sprites = new Map<string, HTMLCanvasElement>(), SIZES = [20, 40, 80, 160, 320];
  function sprite(kind: KindId, frame: number, lit: boolean, hp: number, px: number, age = 0) {
    const size = SIZES.find(s => s >= px * R) || 320, key = kind + frame + (lit ? 'l' : '') + '_' + hp + '_' + size + '_' + age;
    let c = sprites.get(key);
    if (!c) {
      c = mk(size * 1.6, size * 1.6); const g = c.getContext('2d')!, color = TABLES.kinds[kind].color;
      g.translate(c.width / 2, c.height / 2); g.scale(size, size);
      const halo = g.createRadialGradient(0, 0, 0.1, 0, 0, 0.78); halo.addColorStop(0, alpha(color, lit ? 0.7 : 0.38)); halo.addColorStop(1, alpha(color, 0));
      g.fillStyle = halo; g.fillRect(-0.8, -0.8, 1.6, 1.6);
      const f = mk(c.width, c.height), q = f.getContext('2d')!; q.setTransform(g.getTransform());
      figures[kind](q, color, { frame: frame / motion[kind].frames, lit, hp, age: age / AGES });
      q.globalCompositeOperation = 'source-atop'; // folded down the middle, one half turned from the lamp
      const fold = q.createLinearGradient(-0.5, 0, 0.5, 0); fold.addColorStop(0, 'rgba(255,240,210,0.10)'); fold.addColorStop(0.495, 'rgba(255,240,210,0.16)'); fold.addColorStop(0.505, 'rgba(10,6,30,0.34)'); fold.addColorStop(1, 'rgba(10,6,30,0.16)'); q.fillStyle = fold; q.fillRect(-0.8, -0.8, 1.6, 1.6);
      if (size <= 40 * R) { q.fillStyle = alpha(mix(color, '#FFFFFF', 0.25), 0.34); q.fillRect(-0.8, -0.8, 1.6, 1.6); } // far off: more of its light, less of its detail
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(f, 0, 0); sprites.set(key, c);
    }
    return c;
  }
  function figure(g: Brush, kind: KindId, x: number, y: number, w: number, a: number, time: number, o?: { lit?: boolean; hp?: number; age?: number }) {
    const m = motion[kind], f = Math.floor((((time * m.pace) % 1) + 1) % 1 * m.frames), c = sprite(kind, f, !!(o && o.lit), o && o.hp !== undefined && TABLES.kinds[kind].hits > 1 ? o.hp : 0, w, Math.round((o?.age ?? 0) * AGES));
    g.save(); g.translate(x, y); g.rotate(a); g.drawImage(c, -w * 0.8, -w * 0.8, w * 1.6, w * 1.6); g.restore();
  }

  let ahead: Parameters<typeof sprite>[] = []; // sprites still to draw: two a step from the title on, so none is drawn first in the thick of it
  function plan() {
    sprites.clear(); ahead = [];
    const px = [1, 0.6, 0.38, 0.22].map(k => tune.bodyMaxU * U * k).concat(tune.bodyMinPx, tune.bodyMinTouch), sizes = [...new Set(px.map(p => SIZES.find(s => s >= p * R) || 320))];
    for (const kind of Object.keys(figures) as KindId[]) for (const size of sizes) for (let f = 0; f < motion[kind].frames; f++) {
      const hits = TABLES.kinds[kind].hits; for (let hp = hits > 1 ? hits : 0; hp >= (hits > 1 ? 1 : 0); hp--) for (let age = 0; age <= (kind === 'C' ? AGES : 0); age++) ahead.push([kind, f, false, hp, size / R, age]);
      if (kind === 'L' || kind === 'E') ahead.push([kind, f, true, 0, size / R]);
    }
    ahead.reverse();
  }

  // ---- Craft: a weaver's shuttle ------------------------------------------------------------------
  /** In its own frame: x along the rim, -y toward the tube. L long, D deep, aim: nozzle turn. */
  function shuttle(g: Brush, L: number, D: number, o: { nozzle?: boolean; aim?: number; recoil?: number; thread?: number; reeds?: number }) {
    const x = L / 2, y = D / 2;
    g.lineJoin = 'round';
    if (o.nozzle !== false) {
      const k = (o.recoil || 0) * D * 0.22;
      if (o.reeds) for (const s of [-1, 1]) { // Triple Reed: a lit reed on each side
        g.save(); g.translate(s * L * 0.27, 0); g.rotate((o.aim || 0) + s * 0.1); g.beginPath(); g.moveTo(-D * 0.17, 0); g.lineTo(-D * 0.1, -D * 0.95 * o.reeds + k); g.lineTo(D * 0.1, -D * 0.95 * o.reeds + k); g.lineTo(D * 0.17, 0); g.closePath();
        g.fillStyle = INK.shot; g.fill(); g.strokeStyle = '#2A1A18'; g.lineWidth = Math.max(1, D * 0.07); g.stroke(); g.restore();
      }
      g.save(); g.rotate(o.aim || 0);
      g.beginPath(); g.moveTo(-D * 0.24, 0); g.lineTo(-D * 0.13, -D * 0.92 + k); g.lineTo(D * 0.13, -D * 0.92 + k); g.lineTo(D * 0.24, 0); g.closePath();
      g.fillStyle = '#C79A5B'; g.fill(); g.strokeStyle = '#2A1A18'; g.lineWidth = Math.max(1, D * 0.07); g.stroke();
      g.beginPath(); g.moveTo(-D * 0.17, -D * 0.84 + k); g.lineTo(D * 0.17, -D * 0.84 + k); g.strokeStyle = INK.craft; g.lineWidth = Math.max(1.5, D * 0.12); g.stroke();
      g.restore();
    }
    const body = () => { g.beginPath(); g.moveTo(-x, 0); g.bezierCurveTo(-x * 0.72, -y * 0.35, -x * 0.56, -y, -x * 0.2, -y); g.lineTo(x * 0.2, -y); g.bezierCurveTo(x * 0.56, -y, x * 0.72, -y * 0.35, x, 0); g.bezierCurveTo(x * 0.72, y * 0.35, x * 0.56, y, x * 0.2, y); g.lineTo(-x * 0.2, y); g.bezierCurveTo(-x * 0.56, y, -x * 0.72, y * 0.35, -x, 0); g.closePath(); };
    body(); g.strokeStyle = '#160E18'; g.lineWidth = Math.max(2.5, D * 0.2); g.stroke();
    const w = g.createLinearGradient(0, -y, 0, y); w.addColorStop(0, '#FFFFFF'); w.addColorStop(0.35, INK.craft); w.addColorStop(1, '#D9B071'); g.fillStyle = w; g.fill();
    g.save(); body(); g.clip(); g.fillStyle = '#B98A4E'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * x, 0); g.lineTo(s * x * 0.74, -y); g.lineTo(s * x * 0.66, 0); g.lineTo(s * x * 0.74, y); g.closePath(); g.fill(); } g.restore();
    g.beginPath(); g.ellipse(0, 0, x * 0.42, y * 0.46, 0, 0, TAU); g.fillStyle = '#2A1B2C'; g.fill();
    const n = 8, lit = o.thread || 0; // the thread wound in its eye
    for (let i = 0; i < n; i++) { const px = (i - 3.5) / 8 * x * 0.72; g.beginPath(); g.moveTo(px, -y * 0.3); g.lineTo(px, y * 0.3); g.strokeStyle = i < lit ? INK.thread : '#4B3A49'; g.lineWidth = Math.max(1, x * 0.055); g.stroke(); }
  }
  /** Where the craft's picture is: between lanes it runs along the rim. */
  function craftPlace(): Place {
    const n = tube.n, f = tube.closed ? ((fx.pos % n) + n) % n : Math.max(0, Math.min(n - 1, fx.pos)), i = Math.floor(f), k = f - i, j = Geo.lane(tube, i + 1);
    const out = (l: number): Point => { const t = tube.tangents[l], m = tube.mids[l]; let nx = t[1], ny = -t[0]; if (nx * (m[0] - tube.v[0]) + ny * (m[1] - tube.v[1]) < 0) { nx = -nx; ny = -ny; } return [nx, ny]; };
    let m = tube.mids[i], o = out(i), w = bodyAt(i, 0);
    if (k > 0.001 && j >= 0) { const b = tube.mids[j], q = out(j); m = [m[0] + (b[0] - m[0]) * k, m[1] + (b[1] - m[1]) * k] as Point; o = [o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k]; const l = Math.hypot(o[0], o[1]) || 1; o = [o[0] / l, o[1] / l]; w += (bodyAt(j, 0) - w) * k; }
    const p = pt(m, 0), D = 0.11 * U, off = D * 0.5 + U * 0.022, x = p[0] + o[0] * off, y = p[1] + o[1] * off;
    const a = Math.atan2(o[1], o[0]) - Math.PI / 2, [vx, vy] = vanish();
    let aim = Math.atan2(vy - y, vx - x) + Math.PI / 2 - a; aim = Math.atan2(Math.sin(aim), Math.cos(aim));
    return { x, y, a, aim: Math.max(-1.1, Math.min(1.1, aim)), out: o, L: 1.1 * w, D, rim: p };
  }

  // ---- Small marks -----------------------------------------------------------------------------------
  function spark(g: Brush, x: number, y: number, r: number, turn: number) {
    const star = (k: number) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = turn + i * Math.PI / 4, q = i % 2 ? r * 0.30 * k : r * k; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
    const h = g.createRadialGradient(x, y, 0, x, y, r * 1.9); h.addColorStop(0, alpha(INK.spit, 0.55)); h.addColorStop(1, alpha(INK.spit, 0)); g.fillStyle = h; g.beginPath(); g.arc(x, y, r * 1.9, 0, TAU); g.fill();
    g.lineJoin = 'miter'; star(1.12); g.strokeStyle = '#1A0614'; g.lineWidth = Math.max(3, r * 0.34); g.stroke(); g.fillStyle = INK.spit; g.fill(); star(0.62); g.fillStyle = '#FFFFFF'; g.fill();
  }
  function text(s: string, x: number, y: number, size: number, color?: string, align?: CanvasTextAlign, weight?: number, spacing?: number) {
    ctx.font = `${weight || 600} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (spacing || 0) + 'px';
    ctx.fillStyle = color || INK.text; ctx.fillText(s, x, y);
    const w = ctx.measureText(s).width; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; return w;
  }
  function textWidth(s: string, size: number, weight?: number) { ctx.font = `${weight || 600} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; return ctx.measureText(s).width; }
  const textSize = (k?: number) => Math.max(tune.textMinPx, tune.textPart * Math.min(W, H)) * (k || 1);
  function plate(x: number, y: number, w: number, h: number, a?: number) { ctx.fillStyle = `rgba(8,9,22,${a === undefined ? 0.78 : a})`; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(12, h / 3)); ctx.fill(); }

  // ---- Parts of the moving picture, back to front ------------------------------------------------------
  function rimRuns(t: Tube, holes: boolean[]) { // stretches of whole rim, as lists of points
    const runs: number[][] = []; let run: number[] | null = null;
    for (let i = 0; i < t.n; i++) { if (holes[i]) { run = null; continue; } if (!run) runs.push(run = [i]); run.push(i + 1); }
    if (t.closed && runs.length > 1 && !holes[0] && !holes[t.n - 1]) runs[0] = runs.pop()!.slice(0, -1).concat(runs[0]);
    return runs;
  }
  function drawRim(holes: boolean[]) {
    const count = holes.reduce((s, h) => s + (h ? 1 : 0), 0), warn = Math.ceil(tube.n * tune.collapsePart) - count <= tune.rimWarn && count > 0;
    const shake = warn && !settings.reduced ? 1 : 0, t = fx.t;
    for (const run of rimRuns(tube, holes)) {
      ctx.beginPath(); run.forEach((j, k) => { const p = edge(j, 0), q = shake ? Math.sin(t * 46 + j * 2.4) * 1.5 : 0; if (k) ctx.lineTo(p[0] + q, p[1] - q); else ctx.moveTo(p[0] + q, p[1] - q); });
      if (tube.closed && run.length === tube.n + 1) ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineCap = warn ? 'butt' : 'round';
      ctx.strokeStyle = 'rgba(255,190,120,0.10)'; ctx.lineWidth = U * 0.06; ctx.stroke();
      ctx.strokeStyle = '#0C0E20'; ctx.lineWidth = Math.max(5, U * 0.026); ctx.stroke();
      if (warn) ctx.setLineDash([U * 0.045, U * 0.03]);
      ctx.strokeStyle = INK.rim; ctx.lineWidth = Math.max(3, U * 0.015); ctx.stroke(); ctx.setLineDash([]);
      if (!warn) { ctx.strokeStyle = 'rgba(255,240,214,0.55)'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    for (let j = 0; j < tube.pts.length; j++) { // pegs the silk is tied to
      const before = tube.closed ? holes[(j + tube.n - 1) % tube.n] : j === 0 ? false : holes[j - 1], after = j < tube.n ? holes[j] : false; if (before && after) continue;
      const p = edge(j, 0), r = Math.max(2.2, U * 0.0125); ctx.fillStyle = '#0C0E20'; ctx.beginPath(); ctx.arc(p[0], p[1], r * 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#C6B9B4'; ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.85, 0, TAU); ctx.fill();
    }
  }
  function drawHole(i: number, holes: boolean[]) {
    // where V is far off (River) a depth is a long way on the screen: shorter tears, and fewer of them
    const long = tube.v[1] < -0.5, z = long ? tune.holeLong : 1, n = long ? 5 : 9, deep = (k: number) => z * (0.11 + 0.055 * noise(i * 7 + k * 3.1) + (k % 2 ? 0.035 : -0.02));
    ctx.beginPath(); const a = edge(i, -0.012), b = edge(i + 1, -0.012); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    const torn: Point[] = []; for (let k = n; k >= 0; k--) torn.push(across(i, k / n, k === 0 || k === n ? 0.03 * z : deep(k)));
    torn.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = '#020207'; ctx.fill();
    ctx.beginPath(); torn.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.strokeStyle = INK.amber; ctx.lineWidth = Math.max(1.8, U * 0.009); ctx.lineJoin = 'miter'; ctx.stroke();
    ctx.strokeStyle = alpha(INK.amber, 0.75); ctx.lineWidth = 1.1; ctx.beginPath(); // frayed ends
    for (let k = 1; k < n; k++) { const p = across(i, k / n, deep(k)), q = across(i, k / n + 0.05 * (noise(k + i) - 0.5), deep(k) - z * (0.05 + 0.03 * noise(k * 5 + i))); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
    for (const s of [0, 1]) for (let k = 0; k < (holes[Geo.lane(tube, i + (s ? 1 : -1))] ? 0 : 4); k++) { const p = across(i, s, 0), q = across(i, s + (s ? -1 : 1) * (0.1 + 0.11 * noise(k + i * 3)), z * (-0.02 + k * 0.016)); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
    ctx.stroke();
  }
  function drawGnaw(e: Enemy) { // the wedge that fills up under a landed enemy
    const k = Math.min(1, e.gnawT / e.gnawFor), tip = tube.v[1] < -0.5 ? 0.17 * tune.holeLong : 0.17;
    ctx.beginPath(); poly(ctx, e.lane, [[0.06, 0], [0.94, 0], [0.5, tip]]); ctx.fillStyle = 'rgba(6,5,12,0.8)'; ctx.fill(); ctx.strokeStyle = INK.amber; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); poly(ctx, e.lane, [[0.5 - 0.42 * k, tip * (1 - k)], [0.5 + 0.42 * k, tip * (1 - k)], [0.5, tip]]); ctx.fillStyle = INK.amber; ctx.fill();
  }
  /** The lanes a cocoon is about to eat: a dashed mark along the rim, and teeth. */
  function drawDoom(lanes: number[]) {
    for (const i of lanes) {
      const a = across(i, 0.06, 0.03), b = across(i, 0.94, 0.03); ctx.lineCap = 'butt';
      ctx.beginPath(); poly(ctx, i, [[0, 0], [1, 0], [1, 0.07], [0, 0.07]]); ctx.fillStyle = 'rgba(6,5,12,0.4)'; ctx.fill();
      ctx.setLineDash([U * 0.04, U * 0.025]); ctx.strokeStyle = TABLES.kinds.C.color; ctx.lineWidth = Math.max(4, U * 0.026); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function cord(points: number[][], width: number) {
    const line = () => { ctx.beginPath(); points.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    line(); ctx.strokeStyle = alpha(INK.thread, 0.20); ctx.lineWidth = width * 3.4; ctx.stroke(); ctx.strokeStyle = '#06211F'; ctx.lineWidth = width * 1.6; ctx.stroke(); ctx.strokeStyle = INK.thread; ctx.lineWidth = width; ctx.stroke();
    ctx.setLineDash([width * 0.45, width * 0.75]); ctx.lineCap = 'butt'; ctx.strokeStyle = '#B9FFF3'; ctx.lineWidth = width * 0.45; ctx.stroke(); ctx.setLineDash([]);
  }
  function drawThread(G: State, lanes: number[], place: { x: number; y: number }) {
    const th = G.thread!;
    for (const i of lanes) { // the lanes it would fall down
      const a = middle(i, 0), b = middle(i, tune.netDepth), c = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); c.addColorStop(0, alpha(INK.thread, 0.24)); c.addColorStop(1, alpha(INK.thread, 0.09));
      ctx.beginPath(); lanePath(ctx, i, 0, tune.netDepth); ctx.fillStyle = c; ctx.fill();
    }
    ctx.beginPath(); for (const i of lanes) { const p = edge(i, tune.netDepth), q = edge(i + 1, tune.netDepth); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } // and no deeper than this
    ctx.strokeStyle = INK.thread; ctx.lineWidth = Math.max(2, U * 0.008); ctx.lineCap = 'butt'; ctx.stroke();
    const s = Math.sign(th.off) || 1, w = Math.max(4.5, U * 0.021), pts: Point[] = [];
    lanes.forEach((l, k) => { if (!k) pts.push(edge(s > 0 ? l : l + 1, 0)); pts.push(edge(s > 0 ? l + 1 : l, 0)); });
    const slack = fx.tautT > 0 && !settings.reduced ? Math.sin(fx.t * 90) * 2.2 * fx.tautT / 0.2 : 0;
    cord(pts.map(p => [p[0] + slack, p[1] - slack]), w);
    if (lanes.length > 1 || fx.pinT > 0) { ctx.strokeStyle = INK.thread; ctx.lineWidth = Math.max(1.5, w * 0.4); const e = pts[pts.length - 1]; ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(place.x, place.y); ctx.stroke(); }
    const m = middle(th.pin, 0), t = tube.tangents[th.pin], a = Math.atan2(t[1], t[0]), r = w * (1.25 + 1.3 * Math.max(0, fx.pinT) / 0.15); // the knot at the pin
    ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(a);
    for (const pass of [['#06211F', w * 1.35], [INK.thread, w * 0.75], ['#D6FFF8', w * 0.22]] as Stroke[]) { ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1]; ctx.beginPath(); ctx.ellipse(-r * 0.75, 0, r, r * 0.85, 0.5, 0, TAU); ctx.moveTo(r * 1.6, 0); ctx.ellipse(r * 0.75, 0, r, r * 0.85, -0.5, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function bracket(x: number, y: number, w: number, a: number) {
    const r = w * 0.62 + 3, k = r * 0.42; ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    for (const pass of [['#06211F', Math.max(4, w * 0.11)], [INK.thread, Math.max(2, w * 0.055)]] as Stroke[]) { ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1]; ctx.lineCap = 'round'; ctx.lineJoin = 'miter'; ctx.beginPath(); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.moveTo(sx * r, sy * (r - k)); ctx.lineTo(sx * r, sy * r); ctx.lineTo(sx * (r - k), sy * r); } ctx.stroke(); }
    ctx.restore();
  }
  /** How deep a falling net is in this picture. */
  const netAt = (n: Net, al: number) => tune.netDepth * Math.min(1, (n.t + al / 60) / tune.netFall);
  function drawNet(n: Net, al: number) {
    const d = netAt(n, al), fade = n.t > tune.netFall ? Math.max(0, 1 - (n.t - tune.netFall) / 0.1) : 1, back = Math.max(0, d - 0.26), count = n.lanes.length;
    const s = count > 1 && Geo.lane(tube, n.lanes[0] + 1) !== n.lanes[1] ? -1 : 1, list = s > 0 ? n.lanes : n.lanes.slice().reverse();
    const sag = (k: number, u: number, v: number) => { const x = (k + u) / count; return back + (d - back) * v * (0.72 + 0.28 * Math.sin(Math.PI * x)); };
    ctx.save(); ctx.globalAlpha = fade; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    list.forEach((l, k) => { ctx.beginPath(); lanePath(ctx, l, back, Math.max(back + 0.001, sag(k, 0.5, 1))); ctx.fillStyle = alpha(INK.thread, 0.15); ctx.fill(); });
    const nu = 4, nv = 5; ctx.beginPath();
    list.forEach((l, k) => { for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const p = (u: number, v: number) => across(l, u / nu, sag(k, u / nu, v / nv)), q = p(a, b), r = p(a + 1, b + 1), x = p(a + 1, b), y = p(a, b + 1); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.moveTo(x[0], x[1]); ctx.lineTo(y[0], y[1]); } });
    ctx.strokeStyle = alpha(INK.thread, 0.85); ctx.lineWidth = Math.max(1, U * 0.006 * (0.4 + persp(d))); ctx.stroke();
    const lead: Point[] = []; list.forEach((l, k) => { for (let u = k ? 1 : 0; u <= 4; u++) lead.push(across(l, u / 4, sag(k, u / 4, 1))); }); cord(lead, Math.max(2, U * 0.02 * persp(d) + 1));
    ctx.restore();
  }
  function drawScrap(s: Scrap, al: number) {
    const t = s.t + al / 60, k = 1 - t / s.life; if (k <= 0) return;
    ctx.save(); ctx.translate(s.x + s.vx * t * (1 - 0.35 * t / s.life), s.y + s.vy * t * (1 - 0.35 * t / s.life) + 120 * t * t); ctx.rotate(s.a + s.va * t); ctx.scale(1, Math.cos(t * s.va * 1.3) * 0.5 + 0.55); ctx.globalAlpha = Math.min(1, k * 2.2);
    ctx.fillStyle = s.color; ctx.beginPath(); s.shape.forEach((p, i) => i ? ctx.lineTo(p[0] * s.r, p[1] * s.r) : ctx.moveTo(p[0] * s.r, p[1] * s.r)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  let scrapNo = 0;
  function tear(x: number, y: number, size: number, color: string, count: number, power?: number) {
    for (let i = 0; i < count; i++) {
      const q = scrapNo++, a = TAU * (i + noise(q)) / count, v = size * (1.6 + 3.2 * noise(q + 9)) * (power || 1), shape: Point[] = [];
      for (let k = 0; k < 5; k++) { const b = TAU * k / 5, r = 0.55 + 0.6 * noise(q * 5 + k); shape.push([Math.cos(b) * r, Math.sin(b) * r * 0.75]); }
      fx.scraps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, va: 14 * (noise(q + 3) - 0.5), r: size * (0.10 + 0.10 * noise(q + 5)), t: 0, life: tune.scrapTime * (0.75 + 0.25 * noise(q + 7)), color: i % 3 ? color : mix(color, '#FFFFFF', 0.55), shape });
    }
    if (fx.scraps.length > 260) fx.scraps.splice(0, fx.scraps.length - 260);
  }
  const pop = (x: number, y: number, s: string, size: number, color: string) => { if (fx.pops.length > 24) fx.pops.shift(); fx.pops.push({ x, y, s, size, color, t: 0 }); };

  // ---- What the rules told -----------------------------------------------------------------------------
  function onEvent(e: GameEvent, G: State) {
    const scraps = () => Math.round(tune.scraps * (settings.reduced ? 0.5 : 1));
    if (e.type === 'tube') { const was = tube && e.level > 1 ? { tube, layer, room, swayed, sway, holes: fx.holes, U, cx, cy } : null; swayed = back = null; setTube(G); old = was; fx.nets = []; }
    else if (e.type === 'kill' || e.type === 'burst') {
      const p = middle(e.lane, e.d), w = bodyAt(e.lane, e.d), c = TABLES.kinds[e.kind].color; tear(p[0], p[1], Math.max(18, w), c, scraps());
      if (e.type === 'kill') { pop(p[0], p[1], String(e.points), textSize(1), mix(c, '#FFFFFF', 0.4)); fx.gainT = 0.2; }
    } else if (e.type === 'bounce') { const p = middle(e.lane, 0); tear(p[0], p[1], bodyAt(e.lane, 0), TABLES.kinds[e.kind].color, scraps()); }
    else if (e.type === 'hit') { const p = middle(e.lane, e.d); tear(p[0], p[1], bodyAt(e.lane, e.d) * 0.55, TABLES.kinds[e.kind].color, 3); }
    else if (e.type === 'shot') { fx.recoil = 1; fx.flash = 0.2; }
    else if (e.type === 'sideshot') { fx.recoil = 1; for (const to of e.to) { const r = fx.rays.find(q => q.to === to); if (r) r.t = 0; else fx.rays.push({ to, t: 0 }); } }
    else if (e.type === 'drop') {
      if (e.n >= tune.bigCatch && !settings.reduced) fx.shakeT = tune.shakeTime;
      if (e.n) { const mid = e.lanes[Math.floor((e.lanes.length - 1) / 2)], p = e.lanes.length % 2 ? middle(mid, 0.16) : ((): Point => { const a = middle(mid, 0.16), b = middle(e.lanes[Math.floor(e.lanes.length / 2)], 0.16); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; })(); const big = textSize(1.3 + Math.min(8, e.n) * 0.2); if (e.n > 1) pop(p[0], p[1], '\u00d7' + e.n, big, INK.thread); pop(p[0], e.n > 1 ? p[1] + big * 0.95 : p[1], String(e.sum), textSize(e.n > 1 ? 1.25 : 1.1), e.n > 1 ? INK.text : INK.thread); } // one alone is no catch to cheer
    } else if (e.type === 'pin') fx.pinT = 0.15;
    else if (e.type === 'taut') fx.tautT = 0.2;
    else if (e.type === 'dry') fx.dryT = 0.3;
    else if (e.type === 'cut') for (const l of e.lanes) { const p = middle(l, 0); tear(p[0], p[1], U * 0.14, INK.thread, Math.max(2, scraps() >> 1), 0.8); }
    else if (e.type === 'reed') { const v = vanish(); const s = textSize(1.4), top = pad.top + textSize(6); let y = Math.max(top, v[1]);
      const near = fx.pops.filter(p => p.t === 0).map(p => p.y); if (near.some(q => Math.abs(q - y) < s * 2)) { const hi = Math.min(...near) - s * 2.4, lo = Math.max(...near) + s * 2; y = hi > top && v[1] < (hi + lo) / 2 ? hi : lo; } // clear of the catch's own figures
      pop(v[0], y, 'TRIPLE SHOT', s, INK.shot); fx.reedT = 0.25; }
    else if (e.type === 'reach') fx.by = e.kind;
    else if (e.type === 'land') { const p = middle(e.lane, 0); fx.lands.push({ lane: e.lane, t: 0 }); tear(p[0], p[1], U * 0.15, INK.amber, scraps() >> 1, 1.2); }
    else if (e.type === 'eat') { const p = middle(e.lane, 0.02); tear(p[0], p[1], U * 0.3, TABLES.kinds.C.color, scraps(), 1.1); }
    else if (e.type === 'hole') { const p = middle(e.lane, 0.03); tear(p[0], p[1], U * 0.17, '#5B659B', scraps()); }
    else if (e.type === 'mend') for (const l of e.lanes) { const p = middle(l, 0.03); pop(p[0], p[1], 'MENDED', textSize(1), INK.thread); }
    else if (e.type === 'death') { const c = craftPlace(); fx.death = { c, t: 0, cause: e.cause, by: e.cause === 'REACHED AT THE RIM' ? fx.by : '' }; tear(c.x, c.y, U * 0.24, INK.craft, scraps(), 1.1); if (!settings.reduced) fx.shakeT = tune.shakeTime; }
    else if (e.type === 'back' || e.type === 'over') { fx.death = null; fx.pos = G.craft.lane; }
    else if (e.type === 'extra') { const c = craftPlace(); pop(c.x - c.out[0] * U * 0.2, c.y - c.out[1] * U * 0.2, 'EXTRA LIFE', textSize(1.3), INK.craft); fx.lifeT = 0.7; }
  }
  /** Effects move with the fixed step. */
  function step(G: State | null) {
    const dt = 1 / 60; fx.t += dt;
    for (let i = 0; i < 2 && ahead.length; i++) sprite(...ahead.pop()!);
    for (const k of ['shakeT', 'flash', 'tautT', 'dryT', 'pinT', 'gainT', 'lifeT', 'reedT'] as const) fx[k] = Math.max(0, fx[k] - dt);
    fx.recoil *= 0.72;
    for (const s of fx.scraps) s.t += dt; fx.scraps = fx.scraps.filter(s => s.t < s.life);
    for (const p of fx.pops) p.t += dt; fx.pops = fx.pops.filter(p => p.t < tune.popTime);
    for (const r of fx.rays) r.t += dt; fx.rays = fx.rays.filter(r => r.t < 0.18);
    for (const l of fx.lands) l.t += dt; fx.lands = fx.lands.filter(l => l.t < 0.35);
    if (fx.death) fx.death.t += dt;
    if (!G || !tube) return;
    fx.holes = G.holes;
    if (!fx.death) { let d = G.craft.lane - fx.pos; if (tube.closed) { d = ((d % tube.n) + tube.n) % tube.n; if (d > tube.n / 2) d -= tube.n; } fx.pos += d * (1 - Math.pow(0.04, dt / tune.catchUp)); if (Math.abs(d) < 0.004) fx.pos = G.craft.lane; fx.lean = d; }
    for (let i = 0; i < tube.n; i++) { // a fall is woven into the layer once its net is through
      const want = Math.min(3, G.weave[i] - G.nets.reduce((s, n) => s + (n.lanes.includes(i) ? 1 : 0), 0)); if (want !== baked[i] && want >= 0) { baked[i] = want; still(() => silk(lg, i, want)); }
    }
  }
  function setTube(G: State) { tube = G.tube; frameTube(); swayAge = 0; fx.pos = G.craft.lane; fx.lean = 0; fx.holes = G.holes; fx.rays = []; fx.lands = []; fx.death = null; baked = []; sway = [0, 0]; bakeAll(G.weave, G.level >= tune.swayFrom); }

  // ---- The whole play picture ------------------------------------------------------------------------------
  /** o: { craft: false to leave it out, prompt: a function that draws the prompt } */
  function play(G: State, R_: Rules, al: number, o?: { craft?: boolean; prompt?: (() => void) | null }) {
    o = o || {}; const t = fx.t; if (G.mode === 'dying') al = 1; // everything stands still
    ctx.setTransform(R, 0, 0, R, 0, 0);
    swing(G, al); if (fx.shakeT > 0 && !settings.reduced) { ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H); } else backdrop();
    ctx.save();
    if (fx.shakeT > 0 && !settings.reduced) { const k = tune.shakePx * fx.shakeT / tune.shakeTime; ctx.translate(Math.sin(t * 190) * k, Math.cos(t * 230) * k * 0.7); backdrop(); }
    const lanes = R_.threadLanes(G), caught = new Set(R_.wouldCatch(G)), craft = G.craft.lane, pc = craftPlace();
    for (const n of G.nets) for (const l of n.lanes) weave(ctx, l, Math.min(3, baked[l] + 1), netAt(n, al));
    if (o.craft !== false) { // the lane the gun looks down: a little lamp light, and the notch at its far end
      const a = middle(craft, 0), b = middle(craft, 1), c = ctx.createLinearGradient(a[0], a[1], b[0], b[1]), k = G.thread ? 0.4 : 1; c.addColorStop(0, `rgba(255,236,190,${0.15 * k})`); c.addColorStop(1, `rgba(255,236,190,${0.035 * k})`);
      ctx.beginPath(); lanePath(ctx, craft, 0, 1); ctx.fillStyle = c; ctx.fill();
      const p = edge(craft, 1), q = edge(craft + 1, 1), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, half = Math.max(5, l / 2), ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l;
      ctx.strokeStyle = INK.notch; ctx.lineWidth = Math.max(2.5, U * 0.012); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(m[0] - ux * half, m[1] - uy * half); ctx.lineTo(m[0] + ux * half, m[1] + uy * half); ctx.stroke();
    }
    const near = G.enemies.some(e => !e.landed && e.lane === craft && e.d < tune.chevronAt);
    for (let i = 0; i < tube.n; i++) if (G.holes[i]) drawHole(i, G.holes);
    for (const e of G.enemies) if (e.landed) drawGnaw(e);
    for (const e of G.enemies) if (e.phase === 'fall' || (e.phase === 'hang' && e.phaseT <= TABLES.kinds[e.kind].warn! / G.spec.f)) drawDoom(R_.around(G, e.lane, TABLES.kinds[e.kind].eats!));
    if (near && G.mode === 'play') for (const d of [0.05, 0.13]) { ctx.beginPath(); [[0.14, d + 0.045], [0.5, d], [0.86, d + 0.045]].forEach((p, k) => { const q = across(craft, p[0], p[1]); if (k) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.lineJoin = 'miter'; ctx.lineCap = 'butt'; ctx.strokeStyle = '#1B0E08'; ctx.lineWidth = U * 0.045 * persp(d) + 3; ctx.stroke(); ctx.strokeStyle = INK.amber; ctx.lineWidth = U * 0.03 * persp(d) + 1; ctx.stroke(); }
    const list = G.enemies.slice().sort((a, b) => b.d - a.d);
    for (const e of list) {
      let d = e.pd + (e.d - e.pd) * al; if (e.landed) d = 0;
      if (e.kind === 'W' && !e.landed) { const k = (1 - d) * 26, f = k - Math.floor(k); d = 1 - (Math.floor(k) + ease(Math.max(0, f * 2 - 1))) / 26; } // it plods
      const q = place(e.lane, Math.max(0, Math.min(1, d)), e.slideFor ? Math.max(0, e.slideT - al / 60) / e.slideFor : 0, e.slideDir);
      let time = t + e.id * 0.37, a = q.a;
      if (e.kind === 'M' && !e.landed) { a += Math.sin(time * 5) * 0.13; q.x += Math.cos(q.a) * Math.sin(time * 3.1) * q.w * 0.05; q.y += Math.sin(q.a) * Math.sin(time * 3.1) * q.w * 0.05; }
      if (e.phase === 'hang') { const gone = e.phaseFor - e.phaseT; if (!settings.reduced) q.w *= 1 + 0.06 * Math.sin(TAU * (0.5 + 0.11 * gone) * gone); // it pulses faster and faster
        ctx.strokeStyle = alpha(TABLES.kinds.C.color, 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); for (const s of [0, 1]) { const p = across(e.lane, s, Math.max(0, d - 0.07)); ctx.moveTo(p[0], p[1]); ctx.lineTo(q.x + Math.sin(q.a) * q.w * 0.36, q.y - Math.cos(q.a) * q.w * 0.36); } ctx.stroke(); }
      if (e.kind === 'E' && !e.landed) a += e.phase === 'run' ? Math.sin(time * 24) * 0.1 : e.phase === 'wait' ? Math.sin(time * 1.7) * 0.28 : Math.sin(time * 9) * 0.07; // looks about while it waits, scuttles when it runs
      if (e.phase === 'run' || e.phase === 'fall') { const far = middle(e.lane, d + 0.16), g = ctx.createLinearGradient(q.x, q.y, far[0], far[1]), c = TABLES.kinds[e.kind].color; g.addColorStop(0, alpha(c, 0.6)); g.addColorStop(1, alpha(c, 0)); ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = q.w * 0.3; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(far[0], far[1]); ctx.stroke(); } // the trail of its rush
      if (e.landed) { time = t * 2; if (!settings.reduced) a += Math.sin(t * 31 + e.id) * 0.05; }
      const lit = (e.phase === 'light' && e.slideT <= 0) || e.phase === 'open' || e.phase === 'seek' || e.phase === 'run'; if (lit) q.w *= tune.litSize;
      figure(ctx, e.kind, q.x, q.y, q.w, a, time, { lit, hp: e.hp, age: e.phase === 'hang' ? 1 - e.phaseT / e.phaseFor : e.phase === 'fall' ? 1 : 0 });
      if (caught.has(e)) bracket(q.x, q.y, q.w, q.a);
    }
    for (const n of G.nets) {
      const nd = netAt(n, al);
      for (const e of n.caught) if (!e.burst && e.d > nd) { const q = place(e.lane, e.d, 0, 0); figure(ctx, e.kind, q.x, q.y, q.w, q.a, 0, { hp: e.hp }); bracket(q.x, q.y, q.w * 0.85, q.a); }
      drawNet(n, al);
    }
    drawRim(G.holes);
    if (G.thread) drawThread(G, lanes, pc);
    for (const l of fx.lands) { // an enemy has just landed: the jaws close on its lane
      const k = ease(Math.min(1, l.t / 0.2)), w = 0.5 * (1 - (settings.reduced ? 1 : k)); ctx.globalAlpha = Math.min(1, (0.35 - l.t) / 0.12); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      for (const pass of [['#1B0E08', U * 0.022 + 3], [INK.amber, U * 0.012 + 1]] as Stroke[]) { ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1]; ctx.beginPath(); for (const s of [0, 1]) { const u = s ? 1 + w : -w; [[u, 0.1], [s ? u + 0.12 : u - 0.12, 0.02], [u, -0.03]].forEach((p, j) => { const q = across(l.lane, p[0], p[1]); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); } ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    for (const r of fx.rays) { // side shots: a steady streak along the rim while they last, sparks at the far end
      const b = middle(r.to, 0), k = Math.min(1, (0.18 - r.t) / 0.07); ctx.lineCap = 'round';
      for (const pass of [[alpha(INK.shot, 0.25 * k), U * 0.055], [alpha(INK.shot, k), U * 0.02]] as Stroke[]) { ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1]; ctx.beginPath(); ctx.moveTo(pc.x, pc.y); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    }
    ctx.lineCap = 'round';
    for (const s of G.shots) { const d = s.pd + (s.d - s.pd) * al, a = middle(s.lane, Math.max(0, d - 0.03)), b = middle(s.lane, d + 0.035), k = persp(d); for (const pass of [[alpha(INK.shot, 0.25), U * 0.05 * k + 3], [INK.shot, U * 0.021 * k + 1.6]] as Stroke[]) { ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
    if (o.craft !== false && G.mode !== 'over') drawCraft(G, R_, pc, caught.size);
    for (const s of fx.scraps) drawScrap(s, al);
    if (o.prompt) o.prompt(); // above the tube's parts, under the spits
    for (const s of G.spits) { const d = Math.max(0, s.pd + (s.d - s.pd) * al), p = middle(s.lane, d); spark(ctx, p[0], p[1], Math.max(tune.spitMinPx / 2 + 1, U * 0.082 * persp(d)), settings.reduced ? 0 : Math.sin(t * 9 + s.id) * 0.35); }
    for (const p of fx.pops) { const k = p.t / tune.popTime, size = p.size * (1 + 0.35 * Math.max(0, 1 - p.t / 0.09)); ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3; ctx.lineJoin = 'round'; outlined(p.s, clampX(p.x, p.s, size), p.y - U * 0.13 * (1 - (1 - k) * (1 - k)), size, p.color); ctx.globalAlpha = 1; }
    ctx.restore();
    if (G.mode === 'change' && old && G.switched) drawWipe(G, al);
  }
  function clampX(x: number, s: string, size: number) { const half = s.length * size * 0.32 + 8; return Math.max(half, Math.min(W - half, x)); }
  function outlined(s: string, x: number, y: number, size: number, color: string) { ctx.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8,8,20,0.9)'; ctx.lineWidth = size * 0.28; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y); }
  function drawCraft(G: State, R_: Rules, c: Place, count: number) {
    const safe = G.safeT > 0, laid = R_.laid(G), rig = () => { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); };
    if (fx.death) { // broken in two, the cause beside it
      const k = fx.death.t; c = fx.death.c!;
      ctx.fillStyle = `rgba(5,6,16,${0.5 * Math.min(1, k / 0.12) * Math.min(1, Math.max(0, (tune.deathTime - k) / 0.15))})`; ctx.fillRect(-8, -8, W + 16, H + 16); // all else steps back while it is told
      const r = U * (settings.reduced ? 0.3 : 0.14 + 0.24 * ease(Math.min(1, k / 0.3))); ctx.strokeStyle = alpha(INK.amber, Math.max(0, 1 - k / 0.7)); ctx.lineWidth = Math.max(3, U * 0.018); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = TAU * i / 12; ctx.moveTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); ctx.lineTo(c.x + Math.cos(a) * r * 1.3, c.y + Math.sin(a) * r * 1.3); } ctx.stroke();
      const hx = c.rim[0] + c.out[0] * U * 0.03, hy = c.rim[1] + c.out[1] * U * 0.03; // who or what did it, where it happened
      if (fx.death.by) figure(ctx, fx.death.by, hx, hy, Math.max(30, U * 0.27), Math.atan2(c.out[1], c.out[0]) + Math.PI / 2, 0, { lit: fx.death.by === 'L' || fx.death.by === 'E', hp: TABLES.kinds[fx.death.by].hits });
      else if (fx.death.cause === 'HIT BY A SHOT') spark(ctx, hx, hy, Math.max(14, U * 0.11), 0);
      for (const s of [-1, 1]) { rig(); ctx.globalAlpha = Math.max(0, 1 - k / 0.85); ctx.translate(s * (4 + 70 * k), 46 * k * k * (s > 0 ? 1 : 0.5) + 10 * k); ctx.rotate(s * k * 2.1); ctx.beginPath(); ctx.moveTo(0, -c.D); ctx.lineTo(s * 4, -c.D * 0.3); ctx.lineTo(-s * 4, c.D * 0.2); ctx.lineTo(0, c.D); ctx.lineTo(s * c.L, c.D); ctx.lineTo(s * c.L, -c.D); ctx.closePath(); ctx.clip(); shuttle(ctx, c.L, c.D, { nozzle: false }); ctx.restore(); }
      const says = fx.death.cause === 'REACHED AT THE RIM' ? 'CAUGHT AT THE RIM' : fx.death.cause, size = textSize(1.15), w = says.length * size * 0.66 + 26, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, c.x - c.out[0] * (U * 0.3 + (Math.abs(c.out[0]) > 0.6 ? w / 3 : 0)))), y = c.y - c.out[1] * U * 0.3;
      plate(x, y, w, size * 2.1); text(says, x, y, size, INK.text, 'center', 800); return;
    }
    const lean = Math.max(-1.5, Math.min(1.5, fx.lean || 0)), stretch = 1 + Math.abs(lean) * 0.12;
    rig(); // pips: the spool, behind the craft
    const step = c.L / 9.5; for (let i = 0; i < tune.spoolMax; i++) { const x = (i - (tune.spoolMax - 1) / 2) * step, y = c.D * 0.5 + U * 0.028, full = i < G.spool, out = !full && i < G.spool + laid, r = Math.max(2.4, U * 0.0125) * (full && fx.gainT > 0 && i === G.spool - 1 ? 1.9 : 1); ctx.beginPath(); ctx.moveTo(x, y - r * 1.35); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.35); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fillStyle = full ? INK.thread : '#1A1E36'; ctx.fill(); ctx.strokeStyle = out ? INK.thread : full ? '#0B2D2A' : fx.dryT > 0 ? INK.amber : '#59608A'; ctx.lineWidth = 1.2; ctx.stroke(); }
    if (G.reedT > 0) { // Triple Reed's time: a lit bar behind the craft that burns down from both ends; in the last seconds a dashed one
      const full = tune.reedTime, k = G.reedT / full, y = c.D * 0.5 + U * 0.062, half = c.L * 0.5, end = G.reedT <= tune.reedWarn, w = Math.max(4, U * 0.02) * (fx.reedT > 0 ? 1.6 : 1);
      ctx.lineCap = 'butt'; ctx.strokeStyle = '#1A1020'; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(-half - 1.5, y); ctx.lineTo(half + 1.5, y); ctx.stroke(); ctx.strokeStyle = '#5A4A38'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-half, y); ctx.lineTo(half, y); ctx.stroke();
      if (end) ctx.setLineDash([w, w * 0.6]); ctx.strokeStyle = end ? INK.amber : INK.shot; ctx.beginPath(); ctx.moveTo(-half * k, y); ctx.lineTo(half * k, y); ctx.stroke(); ctx.setLineDash([]);
    }
    if (safe) { ctx.setLineDash([2, 6]); ctx.lineCap = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = INK.craft; ctx.beginPath(); ctx.ellipse(0, 0, c.L * 0.68, c.D * 1.5, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = settings.reduced ? 0.8 : 0.72 + 0.28 * Math.sin(fx.t * TAU * 1.2); }
    if (fx.flash > 0 && !G.thread) { ctx.save(); ctx.rotate(c.aim); const k = Math.min(1, fx.flash / 0.08) * 0.8, h = ctx.createRadialGradient(0, -c.D * 1.1, 0, 0, -c.D * 1.1, c.D * 0.9); h.addColorStop(0, `rgba(255,240,190,${0.85 * k})`); h.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = h; ctx.fillRect(-c.D, -c.D * 2.1, c.D * 2, c.D * 2); ctx.restore(); }
    ctx.translate(0, fx.recoil * c.D * 0.1); ctx.scale(stretch, 1 - Math.abs(lean) * 0.07); shuttle(ctx, c.L, c.D, { aim: c.aim, recoil: fx.recoil, thread: G.spool, reeds: G.reedT > 0 ? 1 : 0 });
    ctx.restore();
    if (count > 0) { const size = textSize(1.5 + Math.min(8, count) * 0.1), far = U * 0.20 + size * 0.3; let x = c.x + c.out[0] * far, y = c.y + c.out[1] * far; if (x < size || x > W - size) { x = Math.max(size, Math.min(W - size, x)); y -= size * 1.6; } if (y > H - size) { y = H - size * 0.8; x += c.L * 0.5 + size * 1.1; } outlined('\u00d7' + count, x, y, size, INK.thread); }
  }

  // ---- The cloth that wipes one tube away for the next -------------------------------------------------------
  function clothStrip() {
    if (cloth && cloth.H === H && cloth.W === W) return cloth.c;
    const w = Math.max(190, W * 0.26), c = mk(w * R, H * R), g = c.getContext('2d')!; g.scale(R, R);
    const fringe = 20, a = fringe, b = w - fringe; g.strokeStyle = '#C9B98A'; g.lineWidth = 1.6;
    for (let y = 2; y < H; y += 7) for (const s of [0, 1]) { const x = s ? b : a, k = fringe * (0.6 + 0.4 * noise(y + s)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (s ? k : -k) * 0.6, y + 2, x + (s ? k : -k), y + 5 * noise(y * 3 + s)); g.stroke(); }
    g.fillStyle = '#1F2650'; g.fillRect(a, 0, b - a, H);
    const band = (x0: number, x1: number, color: string) => { g.fillStyle = color; g.fillRect(a + (b - a) * x0, 0, (b - a) * (x1 - x0), H); }; band(0, 0.05, '#C9B98A'); band(0.05, 0.075, '#3A2436'); band(0.14, 0.16, '#2A9C90'); band(0.84, 0.86, '#2A9C90'); band(0.925, 0.95, '#3A2436'); band(0.95, 1, '#C9B98A');
    const m = (a + b) / 2, hw = (b - a) * 0.3, cell = hw * 1.5;
    const dia = (x: number, y: number, rx: number, ry: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(x, y - ry); g.lineTo(x + rx, y); g.lineTo(x, y + ry); g.lineTo(x - rx, y); g.closePath(); g.fill(); };
    for (let y = -cell; y < H + cell; y += cell) { dia(m, y, hw, cell / 2, '#2A9C90'); dia(m, y, hw * 0.78, cell * 0.39, '#171C3A'); dia(m, y, hw * 0.55, cell * 0.275, '#C9B98A'); dia(m, y, hw * 0.34, cell * 0.17, '#7A2E4E'); dia(m, y, hw * 0.12, cell * 0.06, '#FFF4D6'); for (const s of [-1, 1]) { dia(m + s * hw, y + cell / 2, hw * 0.24, cell * 0.13, '#7A68B8'); dia(m + s * hw, y + cell / 2, hw * 0.1, cell * 0.055, '#FFF4D6'); } }
    g.globalAlpha = 0.16; g.fillStyle = '#05060E'; for (let y = 0; y < H; y += 3) g.fillRect(a, y, b - a, 1); g.globalAlpha = 0.1; for (let x = a; x < b; x += 3) g.fillRect(x, 0, 1, H); g.globalAlpha = 1;
    const fold = g.createLinearGradient(a, 0, b, 0); [0, 0.14, 0.3, 0.46, 0.62, 0.8, 1].forEach((k, i) => fold.addColorStop(k, i % 2 ? 'rgba(255,230,190,0.10)' : 'rgba(4,4,14,0.42)')); g.fillStyle = fold; g.fillRect(a, 0, b - a, H);
    cloth = { c, W, H }; return c;
  }
  function drawWipe(G: State, al: number) {
    const k = (G.modeT + al / 60 - tune.changeHold) / tune.wipeTime; if (k >= 1) return;
    const c = clothStrip(), w = c.width / R, e = k * k * (3 - 2 * k), x = -w + (W + w) * e;
    ctx.save(); ctx.beginPath(); ctx.rect(x + w / 2, 0, W, H); ctx.clip();
    const now = { tube, U, cx, cy, layer, room, swayed, sway }; ({ tube, U, cx, cy, layer, room, swayed, sway } = old!); backdrop(); for (let i = 0; i < tube.n; i++) if (old!.holes[i]) drawHole(i, old!.holes); drawRim(old!.holes); ({ tube, U, cx, cy, layer, room, swayed, sway } = now); ctx.restore();
    const s = ctx.createLinearGradient(x + w - 20, 0, x + w + 46, 0); s.addColorStop(0, 'rgba(0,0,0,0.6)'); s.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = s; ctx.fillRect(x + w - 20, 0, 70, H);
    ctx.drawImage(c, x, 0, w, H);
  }

  let density = 1;
  /** Canvas pixels a CSS pixel: the screen's own up to a cap, less on a very large dense screen, and less where frames come late. */
  function sizeCanvas(ratio: number) {
    R = Math.min(tune.densityMax, ratio || 1); R = Math.max(Math.min(1, R), Math.min(R, Math.sqrt(tune.pixelsMax / (W * H)))) * density;
    canvas.width = Math.round(W * R); canvas.height = Math.round(H * R); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  /** Draw at a part of the full density from now on; nothing moves on the screen, and the sprites already drawn stay. */
  function setDensity(d: number, ratio: number, G: State) {
    density = d; sizeCanvas(ratio); cloth = null; old = null; swayed = back = null;
    const { pos, rays, lands, death } = fx; setTube(G); Object.assign(fx, { pos, rays, lands, death });
  }
  /** Fit the window. o: { touch: the touch layout, pad: the safe area's insets }. */
  function fit(w: number, h: number, ratio: number, G: State | undefined, o?: { touch?: boolean; pad?: Pad }) {
    touch = !!(o && o.touch); if (o && o.pad) pad = o.pad;
    W = w; H = h; sizeCanvas(ratio); swayed = back = null;
    if (G) tube = G.tube; frameTube(); old = null; cloth = null; plan(); fx.scraps = []; fx.pops = [];
    if (G) { const pos = fx.pos, death = fx.death as Death | null; setTube(G); fx.pos = pos; if (death) fx.death = Object.assign(death, { c: craftPlace() }); if (G.switched || G.mode !== 'change') clothStrip(); }
  }
  return { ctx, INK, fit, setDensity, warm: () => { clothStrip(); }, setTube, step, onEvent, play, text, textWidth, textSize, plate, outlined, figure, shuttle, spark, craftPlace, middle, edge, mix, alpha, mk, ease,
    tubeBox, get pad() { return pad; }, get W() { return W; }, get H() { return H; }, get U() { return U; }, get R() { return R; }, get cx() { return cx; }, get cy() { return cy; }, get fx() { return fx; }, kinds: Object.keys(figures) as KindId[] };
}

export type Look = ReturnType<typeof makeLook>;
