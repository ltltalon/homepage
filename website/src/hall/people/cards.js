// A visitor as in an architect's model: cut out of card by laser along an outline (models/hall/exhibition/figures.py), and stuck upright into a small base.
// Here is one of them as a heap of corners, standing at the origin and seen from +z. Who stands where, and how they move, is in people.js.
import * as THREE from 'three'
import FIGURES from './figures.json'

const THICK = 0.26, SHARP = Math.cos(38 * Math.PI / 180)
/** The base: how high, how deep. */
export const BASE = { h: 0.4, d: 1.8 }

const two = list => { const out = []; for (let i = 0; i < list.length; i += 2) out.push(new THREE.Vector2(list[i] / 100, list[i + 1] / 100)); return out }

/**
 * `face`, `edge`, `foot`: colours. `feet`: [from, to, height] of every base; if there are none, one under all that touches the floor. `flip`: looks the other way.
 * Back: `at`, `normal`, `color`, `rough`, `index`, flat lists for one mesh; `box`: [left, bottom, right, top]; `feet`.
 */
export function cutOut(who, { face, edge, foot, feet, flip = false }) {
  const at = [], normal = [], color = [], rough = [], index = [], c = new THREE.Color(), box = [99, 99, -99, -99], k = flip ? -1 : 1
  const corner = (x, y, z, nx, ny, nz, r) => { at.push(k * x, y, z); normal.push(k * nx, ny, nz); color.push(c.r, c.g, c.b); rough.push(r); return at.length / 3 - 1 }
  const tri = (a, b, d) => (flip ? index.push(a, d, b) : index.push(a, b, d))
  const shapes = FIGURES[who].map(loops => loops.map(two))
  if (!feet) {
    const low = shapes.flat(2).filter(p => p.y < 0.6).map(p => p.x)
    feet = [[Math.min(...low) - 0.3, Math.max(...low) + 0.3, 0]]
  }
  for (const loops of shapes) {
    const flat = loops.flat(), n = flat.length, first = at.length / 3
    c.set(face)
    for (const z of [THICK / 2, -THICK / 2]) for (const { x, y } of flat) { corner(x, y + BASE.h, z, 0, 0, Math.sign(z), 0.82); box[0] = Math.min(box[0], k * x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], k * x); box[3] = Math.max(box[3], y + BASE.h) }
    for (const [p, q, r] of THREE.ShapeUtils.triangulateShape(loops[0], loops.slice(1))) { tri(first + p, first + q, first + r); tri(first + n + p, first + n + r, first + n + q) }
    c.set(edge)
    for (const loop of loops) { // what the laser has left round every cut
      const m = loop.length, out = loop.map((p, i) => { const q = loop[(i + 1) % m], l = p.distanceTo(q) || 1; return [(q.y - p.y) / l, (p.x - q.x) / l] })
      const pair = (i, [nx, ny]) => { const { x, y } = loop[i], a = corner(x, y + BASE.h, THICK / 2, nx, ny, 0, 0.9); corner(x, y + BASE.h, -THICK / 2, nx, ny, 0, 0.9); return a }
      const soft = i => { const [a, b] = [out[(i + m - 1) % m], out[i]]; if (a[0] * b[0] + a[1] * b[1] < SHARP) return null; const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s); return s.map(v => v / l) }
      const round = loop.map((_, i) => soft(i)), starts = round.map((s, i) => pair(i, s ?? out[i])), ends = round.map((s, i) => (s ? starts[i] : pair(i, out[(i + m - 1) % m])))
      for (let i = 0; i < m; i++) { const a = starts[i], b = ends[(i + 1) % m]; tri(a, a + 1, b); tri(b, a + 1, b + 1) }
    }
  }
  c.set(foot)
  for (const [x0, x1, y] of feet) { // a pill, with its upper edge taken off
    const r = BASE.d / 2, N = 10, ring = Array.from({ length: N * 2 + 2 }, (_, i) => { const a = (i > N ? (i - 1) / N : i / N) * Math.PI + Math.PI / 2; return [i > N ? x1 - r : x0 + r, Math.cos(a), Math.sin(a)] }), n = ring.length
    const loop = (inset, h, up, side) => { const s = at.length / 3; for (const [mx, u, v] of ring) corner(mx + u * (r - inset), y + h, v * (r - inset), u * side, up, v * side, 0.7); return s }
    const wall = (a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(a + i, b + i, a + j); tri(a + j, b + i, b + j) } }
    wall(loop(0, 0, 0, 1), loop(0, BASE.h - 0.07, 0, 1)); wall(loop(0, BASE.h - 0.07, 0.707, 0.707), loop(0.07, BASE.h, 0.707, 0.707))
    const top = loop(0.07, BASE.h, 1, 0); for (let i = 1; i < n - 1; i++) tri(top, top + i + 1, top + i)
  }
  return { at, normal, color, rough, index, box, feet: feet.map(([a, b, y]) => (flip ? [-b, -a, y] : [a, b, y])) }
}
