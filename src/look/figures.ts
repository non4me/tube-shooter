// Figures: one function a kind, drawn in a box 1 wide, "up" (-y) is the way to the rim.
import type { KindId } from '../game/types';
import { INK, TAU, mix } from './palette';

export type Brush = CanvasRenderingContext2D;
/** age: 0..1, how far a cocoon's time has run. */
export interface Pose { frame: number; lit?: boolean; hp?: number; age?: number }

// o: frame 0..1 through its movement, lit, hp. Add a kind: add a function here and a line in data/tables.json.
function lantern(g: Brush, color: string, r: number, glow?: boolean) { // light behind coloured paper
  const c = g.createRadialGradient(0, 0.02, 0, 0, 0.02, r);
  c.addColorStop(0, mix(color, '#FFFFFF', glow ? 0.75 : 0.38)); c.addColorStop(0.45, color); c.addColorStop(1, mix(color, INK.paper, glow ? 0.15 : 0.42));
  return c;
}
function cutout(g: Brush, path: () => void, fill: string | CanvasGradient, edge: string, lw?: number) { // paper: a dark edge outside, the lit sheet, a bright rim inside
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); path(); g.strokeStyle = INK.paper; g.lineWidth = (lw || 0.035) + 0.045; g.stroke();
  g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = lw || 0.035; g.stroke();
}
function strokes(g: Brush, color: string, lw: number, list: number[][]) { g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); for (const l of list) { g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); } g.stroke(); }
export const figures: Record<KindId, (g: Brush, color: string, o: Pose) => void> = {
  M(g, color, o) { // broad round-cornered wings, a fat short body
    const flap = 0.66 + 0.34 * (0.5 + 0.5 * Math.cos(o.frame * TAU)), sheet = lantern(g, color, 0.56), edge = mix(color, '#FFFFFF', 0.45);
    for (const s of [-1, 1]) {
      g.save(); g.scale(s * flap, 1);
      cutout(g, () => { g.moveTo(0.04, 0.04); g.bezierCurveTo(0.14, 0.05, 0.3, 0.06, 0.36, 0.14); g.bezierCurveTo(0.42, 0.24, 0.34, 0.4, 0.24, 0.4); g.bezierCurveTo(0.14, 0.4, 0.06, 0.28, 0.04, 0.16); g.closePath(); }, sheet, edge);
      cutout(g, () => { g.moveTo(0.04, -0.12); g.bezierCurveTo(0.14, -0.26, 0.3, -0.38, 0.41, -0.36); g.bezierCurveTo(0.5, -0.34, 0.49, -0.12, 0.45, 0.0); g.bezierCurveTo(0.4, 0.13, 0.2, 0.12, 0.04, 0.08); g.closePath(); }, sheet, edge);
      strokes(g, INK.paper, 0.024, [[0.09, -0.07, 0.24, -0.19], [0.1, 0.0, 0.25, 0.02], [0.1, 0.16, 0.22, 0.31]]);
      g.beginPath(); g.ellipse(0.335, -0.16, 0.075, 0.085, 0.4, 0, TAU); g.fillStyle = INK.paper; g.fill();
      g.beginPath(); g.ellipse(0.335, -0.16, 0.034, 0.042, 0.4, 0, TAU); g.fillStyle = mix(color, '#FFFFFF', 0.6); g.fill();
      g.restore();
    }
    strokes(g, edge, 0.026, [[-0.03, -0.24, -0.08, -0.36, -0.17, -0.42], [0.03, -0.24, 0.08, -0.36, 0.17, -0.42]]);
    cutout(g, () => { g.ellipse(0, 0.03, 0.095, 0.27, 0, 0, TAU); }, mix(color, INK.paper, 0.68), color, 0.03);
    strokes(g, color, 0.03, [[-0.06, -0.03, 0.06, -0.03], [-0.065, 0.06, 0.065, 0.06], [-0.05, 0.15, 0.05, 0.15]]);
  },
  L(g, color, o) { // a long thin body, four narrow wings in an X; lit: wings thrown open, white at the heart
    const edge = mix(color, '#FFFFFF', o.lit ? 0.85 : 0.4), sheet = lantern(g, color, 0.6, o.lit);
    const hi = o.lit ? 1.12 : 0.62 + 0.05 * Math.sin(o.frame * TAU), lo = o.lit ? 1.98 : 2.52 - 0.05 * Math.sin(o.frame * TAU), wide = o.lit ? 0.105 : 0.068;
    for (const s of [-1, 1]) for (const a of [lo, hi]) {
      g.save(); g.translate(0, -0.06); g.rotate(s * a);
      cutout(g, () => { g.moveTo(0, 0); g.bezierCurveTo(-wide * 0.7, -0.14, -wide * 1.3, -0.36, -0.01, -0.47); g.bezierCurveTo(wide * 1.3, -0.4, wide, -0.14, 0, 0); g.closePath(); }, sheet, edge, 0.026);
      strokes(g, INK.paper, 0.016, [[0, -0.1, 0, -0.38], [0, -0.2, wide * 0.55, -0.28], [0, -0.2, -wide * 0.55, -0.28], [0, -0.28, wide * 0.5, -0.36]]);
      g.restore();
    }
    cutout(g, () => { g.moveTo(0, -0.34); g.bezierCurveTo(0.07, -0.28, 0.05, -0.1, 0.035, 0.1); g.lineTo(0.0, 0.44); g.lineTo(-0.035, 0.1); g.bezierCurveTo(-0.05, -0.1, -0.07, -0.28, 0, -0.34); g.closePath(); }, o.lit ? '#FFFFFF' : mix(color, INK.paper, 0.55), edge, 0.026);
    strokes(g, edge, 0.018, [[-0.02, -0.33, -0.1, -0.44], [0.02, -0.33, 0.1, -0.44]]);
    if (o.lit) { g.fillStyle = '#FFFFFF'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.045, -0.3, 0.035, 0.045, 0, 0, TAU); g.fill(); } }
  },
  S(g, color, o) { // a long tapering body of overlapping plates, three tail bristles, no wings
    const edge = mix(color, '#FFFFFF', 0.5), n = 9, spine = (i: number) => 0.06 * Math.sin(o.frame * TAU - i * 0.62) * (0.35 + i / n) * 1.3;
    const y = (i: number) => -0.31 + i * 0.066, w = (i: number) => 0.19 * Math.sin(Math.PI * (0.34 + 0.60 * i / n)) + 0.015, tx = spine(n), ty = y(n) - 0.03, sway = spine(n + 1.5) * 1.4;
    const tail = [[tx, ty, tx - 0.1 + sway * 0.5, ty + 0.09, tx - 0.27 + sway, ty + 0.14], [tx, ty, tx + sway, 0.45], [tx, ty, tx + 0.1 + sway * 0.5, ty + 0.09, tx + 0.27 + sway, ty + 0.14]], hx = spine(0);
    const feel = [[hx - 0.05, -0.36, hx - 0.15, -0.43, hx - 0.32, -0.4, hx - 0.42, -0.31], [hx + 0.05, -0.36, hx + 0.15, -0.43, hx + 0.32, -0.4, hx + 0.42, -0.31]];
    strokes(g, INK.paper, 0.075, tail.concat(feel)); strokes(g, edge, 0.028, tail); strokes(g, color, 0.022, feel);
    const legs: number[][] = []; for (let i = 1; i < 5; i++) for (const k of [-1, 1]) legs.push([spine(i) + k * w(i) * 0.8, y(i), spine(i) + k * (w(i) + 0.09), y(i) + 0.05]); strokes(g, color, 0.024, legs);
    g.lineJoin = 'round'; g.beginPath(); // the whole outline first, so it reads as one body
    for (let i = 0; i <= n; i++) g.lineTo(spine(i) - w(i) * 0.9, y(i)); for (let i = n; i >= 0; i--) g.lineTo(spine(i) + w(i) * 0.9, y(i)); g.quadraticCurveTo(hx, -0.5, hx - w(0), y(0)); g.closePath(); g.strokeStyle = INK.paper; g.lineWidth = 0.085; g.stroke(); g.fillStyle = INK.paper; g.fill();
    for (let i = n; i >= 0; i--) { // plates like roof tiles, the lit edge toward the tail
      const x = spine(i), ww = w(i) * 1.04, yy = y(i) + 0.012, top = i ? 0.062 : 0.115;
      g.beginPath(); g.moveTo(x - ww, yy); g.quadraticCurveTo(x - ww * 0.85, yy - top, x, yy - top * 1.15); g.quadraticCurveTo(x + ww * 0.85, yy - top, x + ww, yy); g.quadraticCurveTo(x, yy + 0.05, x - ww, yy); g.closePath();
      g.fillStyle = mix(mix(color, '#FFFFFF', 0.4 - 0.05 * i), INK.paper, 0.035 * i); g.fill(); g.strokeStyle = INK.paper; g.lineWidth = 0.013; g.stroke();
    }
    g.fillStyle = INK.paper; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(hx + k * 0.065, -0.345, 0.024, 0.03, 0, 0, TAU); g.fill(); }
  },
  W(g, color, o) { // a wide domed shell with eight lamps in it (the hits left), a long snout, six legs
    const edge = mix(color, '#FFFFFF', 0.4), step = Math.sin(o.frame * TAU) * 0.035, legs: number[][] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = step * (i % 2 ? s : -s), y = -0.06 + i * 0.15; legs.push([s * 0.26, y, s * 0.42, y - 0.07 + k, s * 0.49, y + 0.07 + k]); }
    strokes(g, INK.paper, 0.1, legs); strokes(g, color, 0.045, legs);
    strokes(g, edge, 0.022, [[-0.02, -0.32, -0.12, -0.33, -0.17, -0.41], [0.02, -0.32, 0.12, -0.33, 0.17, -0.41]]);
    cutout(g, () => { g.moveTo(-0.055, -0.16); g.quadraticCurveTo(-0.045, -0.34, -0.025, -0.45); g.lineTo(0.025, -0.45); g.quadraticCurveTo(0.045, -0.34, 0.055, -0.16); g.closePath(); }, mix(color, INK.paper, 0.3), edge, 0.026);
    cutout(g, () => { g.ellipse(0, -0.17, 0.17, 0.1, 0, 0, TAU); }, mix(color, INK.paper, 0.45), edge, 0.028);
    cutout(g, () => { g.moveTo(-0.37, 0.24); g.bezierCurveTo(-0.4, -0.06, -0.22, -0.18, 0, -0.18); g.bezierCurveTo(0.22, -0.18, 0.4, -0.06, 0.37, 0.24); g.quadraticCurveTo(0.2, 0.44, 0, 0.44); g.quadraticCurveTo(-0.2, 0.44, -0.37, 0.24); g.closePath(); }, mix(color, INK.paper, 0.5), color, 0.045);
    strokes(g, INK.paper, 0.034, [[0, -0.15, 0, 0.42]]);
    const spots = [[0.1, -0.04], [0.24, 0.06], [0.11, 0.15], [0.2, 0.28]];
    for (let i = 0; i < 8; i++) {
      const p = spots[i >> 1], x = (i % 2 ? 1 : -1) * p[0], lit = 7 - i < o.hp!;
      g.beginPath(); g.ellipse(x, p[1], 0.062, 0.05, (i % 2 ? 1 : -1) * 0.5, 0, TAU); g.fillStyle = lit ? mix(color, '#FFFFFF', 0.45) : INK.paper; g.fill();
    }
  },
  E(g, color, o) { // a slim ringed body, large open pincers toward the rim; lit: pincers wide and white-hot
    const edge = mix(color, '#FFFFFF', o.lit ? 0.75 : 0.42), gape = o.lit ? 1.5 : 0.86 + 0.14 * Math.sin(o.frame * TAU), step = Math.sin(o.frame * TAU) * 0.04, legs: number[][] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = step * (i % 2 ? s : -s), y = 0.03 + i * 0.1; legs.push([s * 0.06, y, s * 0.19, y - 0.05 + k, s * 0.25, y + 0.06 + k]); }
    strokes(g, INK.paper, 0.075, legs); strokes(g, color, 0.032, legs);
    for (const s of [-1, 1]) { // one arm of the pincers: thick at the root, hooked at the tip
      const w = s * gape; g.save(); g.translate(s * 0.03, -0.08);
      cutout(g, () => { g.moveTo(0, 0); g.bezierCurveTo(w * 0.24, -0.02, w * 0.33, -0.2, w * 0.2, -0.38); g.lineTo(w * 0.1, -0.41); g.bezierCurveTo(w * 0.17, -0.24, w * 0.15, -0.1, -s * 0.02, -0.08); g.closePath(); }, lantern(g, color, 0.5, o.lit), edge, 0.03);
      g.restore();
    }
    strokes(g, edge, 0.02, [[-0.03, 0.42, -0.1, 0.49], [0.03, 0.42, 0.1, 0.49]]);
    for (let i = 5; i >= 0; i--) { const y = -0.06 + i * 0.087, w = 0.085 - Math.abs(i - 2) * 0.008; cutout(g, () => { g.ellipse(0, y, w, 0.062, 0, 0, TAU); }, mix(color, INK.paper, i % 2 ? 0.45 : 0.25), edge, 0.018); }
  },
  C(g, color, o) { // an upright spindle hung on two threads; belts are the hits left; it darkens from the top
    const edge = mix(color, '#FFFFFF', 0.5), age = o.age || 0, body = () => { g.moveTo(0, -0.4); g.bezierCurveTo(0.1, -0.33, 0.25, -0.16, 0.25, 0.03); g.bezierCurveTo(0.25, 0.24, 0.1, 0.38, 0, 0.47); g.bezierCurveTo(-0.1, 0.38, -0.25, 0.24, -0.25, 0.03); g.bezierCurveTo(-0.25, -0.16, -0.1, -0.33, 0, -0.4); g.closePath(); };
    const hung = [[0, -0.37, -0.3, -0.49], [0, -0.37, 0.3, -0.49]]; strokes(g, INK.paper, 0.07, hung); strokes(g, edge, 0.026, hung);
    cutout(g, body, mix(color, '#FFFFFF', 0.25), edge, 0.034);
    g.save(); g.beginPath(); body(); g.clip();
    if (age > 0) { const y = -0.42 + 0.9 * age; g.fillStyle = '#3A1630'; g.fillRect(-0.3, -0.5, 0.6, y + 0.5); strokes(g, '#FFB347', 0.045, [[-0.3, y, 0.3, y]]); }
    for (let i = 0; i < 3; i++) if (i < (o.hp ?? 3)) { const y = -0.1 + i * 0.16; strokes(g, INK.paper, 0.05, [[-0.27, y - 0.05, 0, y + 0.03, 0.27, y - 0.05]]); }
    g.restore(); g.beginPath(); body(); g.strokeStyle = edge; g.lineWidth = 0.03; g.stroke();
  },
};
/** Frames and their pace, the kind's own way of moving. */
export const motion: Record<KindId, { frames: number; pace: number }> = {
  M: { frames: 8, pace: 5.5 }, L: { frames: 4, pace: 0.9 }, S: { frames: 10, pace: 2.6 }, W: { frames: 6, pace: 1.3 }, E: { frames: 6, pace: 1.1 }, C: { frames: 1, pace: 1 } };
