// The Mountains, surveyed: from the table of its units to places on the board. Who stands next to whom, how much of every wall shows, and how open every point of it lies.
import { FLOOR, level, units } from './the-mountains-units.js'

/** One half bay on the board, and one floor. */
export const S = 0.465, STOREY = FLOOR * S
/** From the drawing, where north is up, to the board: north is left, and the street in the west is in front, as in the elevation. */
export const at = (X, Y) => [(Y - 28.1) * S, (15.2 - X) * S]
/** The same from the ground floor plan in the archive, in its pixels. */
export const px = (x, y) => at((x - 129) / 19.96, (y - 214) / 19.96)

export const dice = seed => { seed = seed * 48271 % 2147483647 || 1; return (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647 } }
const middle = poly => [0, 1].map(k => poly.reduce((s, p) => s + p[k], 0) / poly.length)
const key = (a, b) => [a, b].map(p => p.map(v => Math.round(v * 200)).join()).sort().join(' ')

/**
 * Every unit: { n, poly, x, z, h, low, along, about, turns, sides }. `h`: how high it is, `low`: how high it is open underneath. `n` counts from 1, 0 is what never moves.
 * `turns`: it stands at 45 degrees to its block, as nearly all do. The few that do not are the ones in the corners. `about`: the point it turns round.
 * `sides`, seen from outside: { left, right, long, dir, face, next, edge, shows }. `next`: the unit behind that side, `edge`: the roof ends here and there is something to see below it, `shows`: from where to where the wall is in the open.
 * `turn`: see gl/turns.js.
 */
export async function survey(turn) {
  const list = units().map((u, i) => {
    const poly = u.poly.map(p => at(...p)), [x, z] = middle(poly), a = u.run * Math.PI / 180, along = [Math.cos(a), Math.sin(a)]
    const [dx, dz] = [poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]], slant = Math.abs(dx * along[0] + dz * along[1]) / Math.hypot(dx, dz)
    return { ...u, n: i + 1, poly, x, z, along, h: level(u.floors) * S + (u.core ? 1.05 * S : 0), low: u.open ? level(u.open) * S : 0, about: u.of ? at(...u.of) : [x, z], turns: !!u.of || poly.length === 4 && slant > 0.6 && slant < 0.8 && !u.id.startsWith('B') }
  })
  const doors = new Map()
  for (const u of list) u.sides = u.poly.map((right, k) => {
    const left = u.poly[(k + 1) % u.poly.length], long = Math.hypot(right[0] - left[0], right[1] - left[1]), dir = [(right[0] - left[0]) / long, (right[1] - left[1]) / long]
    const side = { u, k, left, right, long, dir, face: [-dir[1], dir[0]], next: null, name: key(left, right) }
    if (doors.has(side.name)) { side.other = doors.get(side.name); side.other.other = side } else doors.set(side.name, side)
    return side
  })
  for (const u of list) for (const s of u.sides) {
    const v = s.next = s.other?.u ?? null
    s.edge = !v || v.h < u.h - 0.01; s.flush = !!v && Math.abs(v.h - u.h) <= 0.01; s.shows = []
    if (!v) s.shows.push([u.low, u.h])
    else {
      if (s.edge) s.shows.push([Math.max(v.h, u.low), u.h])
      if (v.low > u.low) s.shows.push([u.low, Math.min(v.low, u.h)])
    }
  }
  return { list, ...await heights(list, turn) }
}

/* ---------- how open it lies ---------- */

const CELL = 0.06, W = 520, D = 320
const AROUND = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6 + 0.13), Math.sin(i * Math.PI / 6 + 0.13)]), OUT = [0.09, 0.2, 0.36, 0.6, 0.95, 1.5, 2.4, 3.8]

async function heights(list, turn) {
  const map = new Float32Array(W * D)
  const inside = (poly, x, z) => { let odd = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd } return odd }
  for (const u of list) {
    const xs = u.poly.map(p => p[0]), zs = u.poly.map(p => p[1]), to = (v, n) => Math.floor(v / CELL + n / 2)
    for (let j = to(Math.min(...zs), D); j <= to(Math.max(...zs), D); j++) for (let i = to(Math.min(...xs), W); i <= to(Math.max(...xs), W); i++) if (inside(u.poly, (i + 0.5 - W / 2) * CELL, (j + 0.5 - D / 2) * CELL)) map[j * W + i] = u.h
    await turn()
  }
  const tall = (x, z) => { const i = Math.floor(x / CELL + W / 2), j = Math.floor(z / CELL + D / 2); return i < 0 || j < 0 || i >= W || j >= D ? 0 : map[j * W + i] }
  /** How much light from the sky reaches a point, 0–1: a roof or the ground, or a wall that faces `face`. In every direction it looks for whatever stands highest against the sky. */
  function open(x, y, z, face) {
    let sum = 0, all = 0
    for (const [cx, cz] of AROUND) {
      const f = face ? cx * face[0] + cz * face[1] : 1; if (f < 0.05) continue
      let t = 0; for (const r of OUT) t = Math.max(t, (tall(x + cx * r, z + cz * r) - y) / r)
      const hidden = t * t / (1 + t * t)
      sum += f * (face ? 1 - Math.sqrt(hidden) : 1 - hidden); all += f
    }
    return sum / all
  }
  return { tall, open }
}
