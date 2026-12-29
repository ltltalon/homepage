// The floor plan of the room, and the same room as plain volumes. Both are lists of lines, { w, p }: how heavy it is, and its points in the room.
import { DESK, FLOOR as F, PLACE } from '../desk/layout.js'
import { ROOM, WINDOW, ceiling } from '../desk/room/plan.js'

const TURN = Math.PI * 2, RAD = Math.PI / 180
const { left: L, right: R, back: B, front: Z, wall: W, end: E, eave: V, low: LOW } = ROOM, [WL, WR, WB, WT] = WINDOW, O = B - W, Q = R + W // the outer faces of the walls
const SEAT = [0, 7.4]

/** A sheet to draw on. */
function sheet() {
  const lines = [], add = (w, ...p) => { lines.push({ w, p }) }
  /** Something seen from above, `sx` by `sz` and turned by `deg`, at the height `y`. */
  const turned = (w, [x, y, z], sx, sz, deg = 0) => {
    const c = Math.cos(deg * RAD) / 2, s = Math.sin(deg * RAD) / 2, at = (a, b) => [x + a * sx * c + b * sz * s, y, z - a * sx * s + b * sz * c]
    add(w, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), at(-1, -1)); return at
  }
  const curve = (w, n, at) => add(w, ...Array.from({ length: n + 1 }, (_, i) => at(i / n)))
  return {
    lines, add, turned, curve,
    rect: (w, x0, z0, x1, z1, y = F) => add(w, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0]),
    ring: (w, x, z, r, y = F, from = 0, to = 1) => curve(w, 32, t => { const a = (from + (to - from) * t) * TURN; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r] }),
    thing: (w, id) => { const { at, size: [sx, , sz], turn } = PLACE[id]; turned(w, at, sx, sz, turn) },
  }
}

/** What a floor plan of it would show: the walls cut, everything else from above. `from`: where in the order of drawing a line begins, 0–1. */
export const PLAN = (() => {
  const { lines, add, turned, curve, rect, ring, thing } = sheet()
  /** Insulation, the way it is drawn in a wall. */
  const wool = (x0, z0, x1, z1, wide = 0.9) => {
    const long = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(long / wide / 0.86)), ux = (x1 - x0) / long, uz = (z1 - z0) / long, step = long / n
    curve(0.35, n * 12, t => { const a = step * n * t + step * 0.17 * Math.sin(n * t * 2 * TURN), b = -wide * 0.42 * Math.cos(n * t * TURN); return [x0 + ux * a - uz * b, F, z0 + uz * a + ux * b] })
  }
  const mid = W / 2, over = B - 0.92 // where the glass is
  rect(1.5, L, O, WL, B); rect(1.5, WR, O, Q, B); add(1.5, [R, F, B], [R, F, E], [Q, F, E], [Q, F, B])
  wool(L + 0.2, B - mid, WL - 0.2, B - mid); wool(WR + 0.2, B - mid, Q - 0.2, B - mid); wool(R + mid, B + 0.2, R + mid, E - 0.2)
  for (const z of [O, over, B - 0.7, B]) add(0.7, [WL, F, z], [WR, F, z])
  add(1.1, [L, F, B], [L, F, Z], [Q, F, Z], [Q, F, E]) // where the model is sawn open
  const [rx, , rz] = PLACE.rug.at
  for (let i = -4; i <= 4; i++) add(0.3, [i * 1.25, F, rz - 3.75], [i * 1.25, F, rz + 3.75])
  for (let i = -2; i <= 2; i++) add(0.3, [-6.25, F, rz + i * 1.25], [6.25, F, rz + i * 1.25])
  turned(0.6, [rx, F, rz], 13.5, 8.5)
  turned(1, [0, 0, 0], DESK.w, DESK.d)
  turned(0.9, [0, 0, -2.18], 6.2, 0.25); turned(0.6, [0, 0, -2.2], 2.2, 1.7); thing(0.7, 'keyboard'); thing(0.6, 'mouse'); thing(0.7, 'sketchbook'); add(0.4, [-5.7, 0, 1.65], [-5.1, 0, 3.55])
  thing(0.8, 'backpack'); thing(0.6, 'rushmore'); ring(0.6, 5.1, 2.7, 0.55, 0); ring(0.6, 6.2, 2.8, 0.42, 0); ring(0.6, 4.6, -3.2, 0.8, 0)
  ring(0.9, ...SEAT, 2.3); ring(0.9, ...SEAT, 2.7, F, 0.055, 0.445); for (let i = 0; i < 5; i++) { const a = (i / 5 + 0.05) * TURN; add(0.4, [0, F, 7.4], [Math.cos(a) * 2, F, 7.4 + Math.sin(a) * 2]) }
  rect(0.8, -13, B, -8.8, B + 1.8); add(0.35, [-13, F, B], [-8.8, F, B + 1.8]); thing(0.9, 'printer'); add(0.35, [-13, F, -0.2], [-8.8, F, -4]) // shelf and cabinet
  ring(0.8, -9.9, 5.4, 1.1); ring(0.4, -9.9, 5.4, 0.8); thing(0.9, 'suitcase'); turned(0.4, PLACE.suitcase.at, 3.6, 2.2, PLACE.suitcase.turn)
  const [px, , pz] = PLACE.plant.at
  ring(0.7, px, pz, 0.9)
  for (let i = 0; i < 9; i++) { const a = i / 9 * TURN, r = 1.7 + i % 3 * 0.35, c = Math.cos(a), s = Math.sin(a); curve(0.45, 12, t => { const u = (1 - Math.cos(t * TURN)) / 2 * r, v = Math.sin(t * TURN) * 0.32; return [px + c * u - s * v, F, pz + s * u + c * v] }) }
  add(0.8, [15.4, F, -3.9], [15.4, F, 1.5]); for (let i = 0; i < 4; i++) ring(0.6, 14.9, -3.2 + i * 1.3, 0.22) // hooks
  // measures
  const tick = (x, z) => add(0.8, [x - 0.3, F, z + 0.3], [x + 0.3, F, z - 0.3])
  add(0.4, [L - 0.5, F, 14], [Q + 0.5, F, 14]); for (const x of [L, WL, WR, R, Q]) { tick(x, 14); add(0.3, [x, F, 13], [x, F, 14.3]) }
  add(0.4, [-14.9, F, O - 0.5], [-14.9, F, Z + 0.5]); for (const z of [O, B, Z]) { tick(-14.9, z); add(0.3, [-15.2, F, z], [-13.9, F, z]) }

  let sum = 0
  for (const l of lines) { l.from = sum; sum += Math.min(14, l.p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l.p[i][0], q[2] - l.p[i][2]), 0)) * (l.w > 1 ? 1.4 : 0.5) }
  for (const l of lines) l.from /= sum
  return lines
})()
/** The figures at its edge, in metres and centimetres as on any plan: text, place, and whether it is written upwards. */
export const WORDS = [['2.11', [-2.65, F, 14.9]], ['45', [10.15, F, 14.9]], ['32', [14, F, 14.9]], ['1.66', [-15.9, F, 4.1], true]]

/** What stands on that plan: walls, desk, and the larger things as boxes. */
export const MASS = (() => {
  const { lines, add, turned, ring } = sheet(), S = F - ROOM.plank - ROOM.slab, top = ceiling
  add(1.2, [L, F, O], [L, F, Z], [Q, F, Z], [Q, F, E]); add(1.2, [L, S, O], [L, S, Z], [Q, S, Z], [Q, S, E]); for (const [x, z] of [[L, O], [L, Z], [Q, Z]]) add(1.2, [x, S, z], [x, F, z])
  add(1, [L, F, B], [R, F, B], [R, F, E]); add(1, [L, F, B], [L, top(B), B], [R, top(B), B], [R, F, B]); add(1.2, [L, S, O], [L, top(O), O], [Q, top(O), O]); add(0.8, [L, top(B), B], [L, top(O), O])
  for (const x of [R, Q]) add(x === Q ? 1.2 : 1, [x, top(B), B], [x, top(V), V], [x, LOW, V], [x, LOW, E], [x, F, E])
  for (const [y, z] of [[top(V), V], [LOW, V], [LOW, E], [F, E]]) add(0.8, [R, y, z], [Q, y, z])
  add(0.6, [Q, top(O), O], [Q, top(B), B])
  add(0.9, [WL, WB, B], [WR, WB, B], [WR, WT, B], [WL, WT, B], [WL, WB, B]); add(0.5, [10.15, WB, B], [10.15, WT, B]); add(0.5, [WL, 3.75, B], [WR, 3.75, B])
  const box = (w, [x, y, z], [sx, sy, sz], deg = 0) => { const at = turned(w, [x, y, z], sx, sz, deg); turned(w, [x, y + sy, z], sx, sz, deg); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = at(a, b); add(w * 0.8, p, [p[0], y + sy, p[2]]) } }
  box(1, [0, -DESK.t, 0], [DESK.w, DESK.t, DESK.d]); for (const x of [-7.9, 7.9]) for (const z of [-3.2, 3.2]) add(0.8, [x, F, z], [x, -DESK.t, z])
  box(0.7, PLACE.printer.at, [4.2, 5.4, 3.8]); box(0.6, [-10.9, 2.6, B + 0.9], PLACE.shelf.size); box(0.7, PLACE.suitcase.at, [4.2, 7.6, 2.4], PLACE.suitcase.turn); box(0.6, [0, 1.1, -2.2], [6.2, 3.8, 0.2]); box(0.5, PLACE.rushmore.at, [3.5, 1.3, 1.3], PLACE.rushmore.turn)
  const { at: [x, y], size: [w, h] } = PLACE.relief; add(0.6, ...[[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [x + a * w / 2, y + b * h / 2, B]))
  ring(0.6, ...SEAT, 2.3, -2.9); add(0.5, [0, F, 7.4], [0, -2.9, 7.4]); ring(0.6, -9.9, 5.4, 1.1, -4.8)
  return lines
})()
/** The two high walls as faces. They stand in front of the big word, so their lines have to be on blue. */
export const FACES = (() => {
  const top = ceiling, back = z => [[L, F, z], [Q, F, z], [Q, top(z), z], [L, top(z), z]], side = x => [[x, F, O], [x, top(O), O], [x, top(V), V], [x, F, V]]
  return [back(O), back(B), side(R), side(Q), [[L, F, O], [L, F, B], [L, top(B), B], [L, top(O), O]], [[L, top(O), O], [Q, top(O), O], [Q, top(V), V], [R, top(V), V], [R, top(B), B], [L, top(B), B]], [[R, F, V], [Q, F, V], [Q, top(V), V], [R, top(V), V]]]
})()
