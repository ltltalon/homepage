// The thin things in the building, of dark steel: frames around the ways through, handrails, tracks with their spots, the frame of the lift, the bars of the glass roof.
// Only the spots upstairs are white. They hang under a white ceiling, where dark ones would be a black lump beside every gutter.
import * as THREE from 'three'
import { BUILT, LIFT, OUT, PASSAGE, ROOM, ROOMS, STAIRS, TEETH } from '../layout.js'

const { w, h, d } = ROOM, B = -d / 2, F = d / 2, storey = h + BUILT.slab

const lin = hex => new THREE.Color(hex).toArray(), DARK = lin('#1b130f'), WHITE = lin('#e9e5db')

/** Collects bars into one geometry. `paint(colour)`: what follows has this colour; without it there are none. */
export function bars() {
  const position = [], normal = [], index = [], color = []
  let ink = null
  const put = (p, n) => { position.push(...p); normal.push(...n); if (ink) color.push(...ink) }
  const face = (n, ...p) => { const at = position.length / 3; for (const q of p) put(q, n); index.push(at, at + 1, at + 2, at, at + 2, at + 3) }
  const box = (x0, y0, z0, x1, y1, z1) => {
    face([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); face([0, 0, -1], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    face([1, 0, 0], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); face([-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    face([0, 1, 0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); face([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
  }
  /** A round bar from `a` to `b`. `r`: its radius at both ends, `n`: sides, `caps`: closed at the ends. */
  const rod = (a, b, r, n = 6, caps = false, r2 = r) => {
    const l = Math.hypot(...a.map((v, i) => b[i] - v)), t = a.map((v, i) => (b[i] - v) / l), s = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; const k = Math.hypot(...u); u = u.map(v => v / k)
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], at = position.length / 3
    for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2, o = u.map((c, j) => c * Math.cos(q) + v[j] * Math.sin(q)); put(a.map((c, j) => c + o[j] * r), o); put(b.map((c, j) => c + o[j] * r2), o); const e = i * 2, f = (i + 1) % n * 2; index.push(at + e, at + f, at + e + 1, at + f, at + f + 1, at + e + 1) }
    if (caps) for (const [c, m, rad] of [[a, -1, r], [b, 1, r2]]) {
      const from = position.length / 3, out = t.map(v => v * m); put(c, out)
      for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2; put(c.map((x, j) => x + (u[j] * Math.cos(q) + v[j] * Math.sin(q)) * rad), out) }
      for (let i = 0; i < n; i++) { const e = from + 1 + i, f = from + 1 + (i + 1) % n; index.push(from, m > 0 ? e : f, m > 0 ? f : e) }
    }
  }
  return { box, rod, face, paint: c => { ink = c }, done: () => ({ position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint32Array(index), ...(color.length && { color: new Float32Array(color) }) }) }
}

/* ---------- the spots ---------- */

const HANG = h - 0.7 // the underside of the tracks
/** Downstairs two tracks run along the room: the first carries the lamps for the wall, the second those for what stands in it. Upstairs, where the day does the work, there is one, beside the beam between the skylights. */
const LOW = [-9.5, 11], HIGH = 2.7
/** Where the lamps of a room hang and what they shine at, from the middle of its floor. `wash`: a broad one, for the wall. The last one is for whoever explains the boards. */
export const lampsOf = r => (r.up ? [[4, [6, 11, 1]], [13, [12, 11, 1]], [-4, [-14, 12, -13]]].map(([z, to]) => ({ from: [HIGH, h + 1.6, z], to }))
  : [...[-26, -13, 0, 13, 26].map(x => ({ from: [x, HANG - 2.2, LOW[0]], to: [x, 21, B], wash: true })), ...[[-3, [5, 12, 1]], [11, [10, 11, 1]], [24, [14, 12, 1]], [-17, [-14, 12, -13]]].map(([x, to]) => ({ from: [x, HANG - 2.2, LOW[1]], to })), ...[-1, 1].map(s => ({ from: [s * 15, HANG - 2.2, LOW[0]], to: [s * w / 2, 19, -8], wash: true }))])
const aim = (r, { from, to }) => { const l = Math.hypot(...to.map((v, i) => v - from[i])); return k => from.map((v, i) => v + (to[i] - v) / l * k + r.at[i]) }

function spots({ box, rod, paint }) {
  for (const r of ROOMS) {
    const [x, y] = r.at; paint(r.up ? WHITE : DARK)
    if (r.up) box(x + 1.2, y + h + 2.3, -22, x + 1.7, y + h + 2.9, 22); else for (const z of LOW) box(x - 29, y + HANG, z - 0.35, x + 29, y + h, z + 0.35)
    for (const l of lampsOf(r)) {
      const on = aim(r, l), [a, c, e] = l.from
      if (r.up) rod([x + 1.5, y + h + 2.6, e], [x + a, y + c, e], 0.2); else { rod([x + a, y + HANG, e], [x + a, y + c, e], 0.22); box(x + a - 0.6, y + HANG - 0.4, e - 0.6, x + a + 0.6, y + HANG, e + 0.6) }
      rod(on(-1.7), on(1.5), 0.92, 24, true)
    }
  }
}

/* ---------- frames, rails, the lift ---------- */

/** A guard of folded steel along every corner of a way through, and a strip in the floor where two rooms meet. */
function frame({ box }, x0, x1, y) {
  const { from, h: high } = PASSAGE, t = 0.1, wide = 0.24
  for (const [a, s] of [[x0, 1], [x1, -1]]) {
    const u = (p, q) => [Math.min(p, q), Math.max(p, q)], [out, inn] = [a - s * t, a + s * wide], [l, r] = u(out, inn), [ll, rr] = u(out, a)
    box(l, y, from, r, y + high, from + t); box(ll, y, from - wide, rr, y + high, from + t)
    box(l, y + high - t, from, r, y + high, F - 0.02); box(ll, y + high - t, from, rr, y + high + wide, F - 0.02)
  }
  if (x0 > OUT.left) box((x0 + x1) / 2 - 0.2, y - 0.1, from + t, (x0 + x1) / 2 + 0.2, y + 0.04, F - 0.02)
}

const RAIL = 9.6 // how high a handrail is
/** A railing from `a` to `b`, both on the floor or on the nosings of a flight. `gap`: between its bars. */
function railing({ rod }, a, b, { gap = 1.75, high = RAIL, posts = true } = {}) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / gap)), up = (p, y) => [p[0], p[1] + y, p[2]]
  rod(up(a, high), up(b, high), 0.3, 6, true)
  if (posts) for (let i = 0; i <= n; i++) { const p = a.map((v, k) => v + (b[k] - v) * i / n); rod(p, up(p, high), 0.1, 4) }
}
function rails(s) {
  const half = STAIRS.wide / 2 - 0.3, [one, two, three] = STAIRS.flights, up = 1.7
  const along = ({ from, to }, z, o) => railing(s, [from[0], from[1] + up, z], [to[0], to[1], z], o)
  along(one, one.from[2] + half); along(three, three.from[2] + half); along(two, two.from[2] + half); along(two, two.from[2] - half)
  for (const f of [one, three]) along(f, f.from[2] - half - 0.1, { posts: false })
  railing(s, [one.to[0], one.to[1], two.from[2] + half], [OUT.bay[1], one.to[1], two.from[2] + half]); railing(s, [OUT.bay[0], two.to[1], two.from[2] + half], [two.to[0], two.to[1], two.from[2] + half])
  railing(s, [OUT.bay[0], storey, STAIRS.edge + 0.3], [three.to[0], storey, STAIRS.edge + 0.3], { high: 10.6 }); railing(s, [three.to[0] + 0.3, storey, STAIRS.edge], [three.to[0] + 0.3, storey, three.from[2] + half], { high: 10.6 })
}

export const TOP = 85 // of the frame of the lift
/** The front of the shaft is cut away with everything else that stood there. What is left: the posts at the back, with a bar over each floor, and the rails on the wall. */
function shaft({ box, rod }) {
  const [x0, x1, z0, z1] = LIFT.shaft, t = 0.5, door = 24.2
  for (const x of [x0, x1 - t]) box(x, -LIFT.pit, z0, x + t, TOP, z0 + t)
  for (const y of [door, storey + door, TOP]) box(x0 + t, y - t, z0, x1 - t, y, z0 + t)
  box(x0, TOP - t, z0 + t, x0 + t, TOP, z1 - 0.02)
  for (const z of [LIFT.z - 4.6, LIFT.z + 4.6]) box(x1 - 0.42, -LIFT.pit, z - 0.16, x1 - 0.06, TOP, z + 0.16) // the rails it runs on
  // what pulls it, on top: a wheel between two beams, and a motor
  for (const z of [LIFT.z - 2, LIFT.z + 1.2]) box(x0 + t, TOP - t, z, x1 - 0.1, TOP + 0.6, z + 0.8)
  rod([LIFT.x + 1.6, TOP + 2.2, LIFT.z - 0.9], [LIFT.x + 1.6, TOP + 2.2, LIFT.z + 0.9], 2.1, 28, true); box(LIFT.x - 4.4, TOP + 0.6, LIFT.z - 1.5, LIFT.x - 1.4, TOP + 3.2, LIFT.z + 1.5)
  // and what would catch it, below: two springs on a plate
  for (const z of [LIFT.z - 3.4, LIFT.z + 3.4]) { rod([LIFT.x, -LIFT.pit, z], [LIFT.x, -LIFT.pit + 0.5, z], 1.5, 12, true); for (let i = 0; i < 5; i++) rod([LIFT.x, -LIFT.pit + 0.8 + i * 0.75, z], [LIFT.x, -LIFT.pit + 1.15 + i * 0.75, z], 0.95, 10, true) }
}

function roof({ box, rod }) {
  for (const t of TEETH) for (let i = 1; i < 8; i++) { const z = B + d * i / 8; rod([...t.foot, z], [...t.head, z], 0.16, 4) }
}

export function steel() {
  const s = bars(); s.paint(DARK)
  for (const y of [storey, 0]) for (const x of [-1, 0, 1, 2]) frame(s, x * (w + BUILT.between) - BUILT.between / 2, x * (w + BUILT.between) + BUILT.between / 2, y)
  frame(s, OUT.left, OUT.left + BUILT.outer, 0) // here the visit ends: the robot leaves
  rails(s); shaft(s); roof(s); spots(s)
  return s.done()
}

/** The glass of the lamps: a disc at the front of each. */
export function lenses() {
  const s = bars()
  for (const r of ROOMS) for (const l of lampsOf(r)) { const on = aim(r, l); s.rod(on(1.42), on(1.54), 0.72, 20, true) }
  return s.done()
}
