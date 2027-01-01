// Tube geometry in shape units, screen y down. Shared by the rules, the input and the drawing.
import type { Point, Tube, TubeDef } from './types';

export const Geo = {
  /** A level's tube: points, lanes, V and start, mirrored when asked. */
  tube(table: TubeDef[], index: number, mirrored: boolean): Tube {
    const t = table[index];
    let pts = t.pts.split(' ').map(p => p.split(',').map(Number) as Point), start = t.start;
    const v = t.v.slice() as Point;
    const n = t.closed ? pts.length : pts.length - 1;
    if (mirrored) {
      pts = pts.map((p): Point => [-p[0], p[1]]).reverse(); v[0] = -v[0];
      start = t.closed ? (n - 2 - start + n) % n : n - 1 - start;
    }
    const mids: Point[] = [], tangents: Point[] = [], widths: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]);
      mids.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); widths.push(w);
      tangents.push([(b[0] - a[0]) / w, (b[1] - a[1]) / w]);
    }
    return { index, name: t.name, mirrored, closed: t.closed, n, pts, v, start, mids, tangents, widths };
  },
  /** Lane i + k, or -1 past the end of an open rim. */
  lane(tube: Tube, i: number): number { return tube.closed ? ((i % tube.n) + tube.n) % tube.n : i >= 0 && i < tube.n ? i : -1; },
  /** Signed lanes from a to b by the shorter way; 0.5-turn ties come back positive with tie true. */
  delta(tube: Tube, a: number, b: number): { d: number; tie: boolean } {
    let d = b - a;
    if (!tube.closed) return { d, tie: false };
    d = ((d % tube.n) + tube.n) % tube.n;
    if (d * 2 > tube.n) d -= tube.n;
    return { d, tie: d * 2 === tube.n };
  },
};
