// Sews the bag: an upright canvas pack with a lid, two webbing straps, a pocket with a zip and a tube for drawings. Not loaded by the site:
// tools/models.mjs runs this once and saves the result. The cloth is let down over what is in the bag and settles by itself (cloth.js);
// everything else is then laid onto the cloth where it came to rest.
// 1 unit = 10 cm. It stands on y = 0, the front looks to +z.
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { cloth, field, sheet } from './cloth.js'
import { outline } from '../src/gl/keys/shapes.js'

const { sin, cos, PI, hypot, abs, min, max, sqrt } = Math
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** The same "accidents" every time. */
export function dice(seed = 7) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 } }
const roundBox = ([cx, cy, cz], [a, b, c], r) => (x, y, z) => { const p = abs(x - cx) - a + r, q = abs(y - cy) - b + r, s = abs(z - cz) - c + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r }

export const BODY = { w: 2.66, d: 1.4, r: 0.32, long: 3.6, tall: 3.5 } // `long`: the cloth from bottom to top; `tall`: where its upper edge is held

/** Canvas gives on the bias, and hardly along its threads. */
const bias = (s, a, b) => a % s.cols !== b % s.cols && Math.floor(a / s.cols) !== Math.floor(b / s.cols)

export const SEAMS = [4, 41] // the columns that run up the two front edges

export const TUBE = { x: 1.6, z: -0.1, r: 0.235, tall: 4.42, lean: 0.045 } // beside the bag, in a pocket of its own
const tubeAt = y => [TUBE.x - (y - 0.2) * TUBE.lean, y, TUBE.z - (y - 0.2) * 0.02]

/** The sack itself. Its back is stiff and stands; the front is loaded with books and gives. */
export function body() {
  const { w, d, r, long, tall } = BODY, ring = outline(w, d, r, 7, 30, 11), cols = ring.length, rows = 54, low = 0.2, cap = 0.3, rand = dice()
  // up the side: a quarter turn out of the bottom, the wall, a quarter turn in at the top
  const side = v => {
    const a = low * PI / 2, b = cap * PI / 2, all = a + (long - low - cap) + b, s = v * all
    if (s < a) return [low * (1 - sin(s / low)), low * (1 - cos(s / low))]
    if (s > all - b) { const t = (s - all + b) / cap; return [cap * (1 - cos(t)), long - cap + cap * sin(t)] }
    return [0, s - a + low]
  }
  const rest = (i, v) => { const [inset, y] = side(v), [x, z] = ring[i % cols], k = 1 - inset / (min(w, d) / 2); return [x * lerp(1, k, 0.55), y, z * k] }
  // the front edge at the top sits lower than the back one
  const drop = z => 0.2 * smooth(-d / 2, d / 2, z)
  const s = sheet(cols, rows, (u, v, i) => { const [x, y, z] = rest(i, v), n = 0.02 * smooth(0.05, 0.2, v) * smooth(1, 0.9, v); return [x + (rand() - 0.5) * n, y * (tall - drop(z) * (y / long)) / long + (rand() - 0.5) * n, z + (rand() - 0.5) * n] }, (u, v, i) => rest(i, v), { wrap: true, flip: true })
  const c = cloth(s), back = i => { const [x, z] = ring[i % cols]; return z < -d / 2 + 0.02 && abs(x) < w / 2 - r * 0.6 }
  for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) if (j === 0 || j === rows || back(i)) c.w[s.id(i, j)] = 0
  c.weave({ stretch: (a, b) => (bias(s, a, b) ? 0.00012 : 0), bend: 0.00002 }).stiffen(s, 3, 0.985, 0.000004).stiffen(s, 6, 0.965, 0.000004).stiffen(s, 11, 0.93, 0.000004)
  for (const i of SEAMS) for (let j = 2; j + 5 <= rows; j++) c.link(s.id(i, j), s.id(i, j + 5), c.dist(s.id(i, j), s.id(i, j + 5)) * 0.992, 0, 1) // the piping holds the front edges up
  const books = roundBox([0, 1.5, -0.05], [1.2, 1.45, 0.5], 0.2)
  c.settle({
    steps: 150, sub: 14, weight: 26, drag: 2.2,
    press: y => 95 * (0.25 + 0.75 * smooth(3.2, 0.4, y)),
    stop(i, x) {
      const o = i * 3; if (x[o + 1] < 0.01) x[o + 1] = 0.01
      const [tx, , tz] = tubeAt(x[o + 1]), ex = x[o] - tx, ez = x[o + 2] - tz, away = hypot(ex, ez)
      if (x[o] > 0.6 && away < TUBE.r + 0.03) { x[o] += ex / away * (TUBE.r + 0.03 - away); x[o + 2] += ez / away * (TUBE.r + 0.03 - away) }
      const dd = books(x[o], x[o + 1], x[o + 2])
      if (dd < 0) { const e = 0.01, gx = books(x[o] + e, x[o + 1], x[o + 2]) - dd, gy = books(x[o], x[o + 1] + e, x[o + 2]) - dd, gz = books(x[o], x[o + 1], x[o + 2] + e) - dd, l = hypot(gx, gy, gz) || 1; x[o] -= gx / l * dd; x[o + 1] -= gy / l * dd; x[o + 2] -= gz / l * dd }
    },
  })
  // shut it at both ends, so that everything else can tell its inside from its outside
  const position = [...c.x], uv = [...s.rest], index = [...s.index]
  for (const [j, y] of [[0, 0], [rows, tall - 0.2]]) { const m = position.length / 3; position.push(0, y, 0); uv.push(0, y, 0); for (let i = 0; i < cols; i++) index.push(m, ...(j ? [s.id(i + 1, j), s.id(i, j)] : [s.id(i, j), s.id(i + 1, j)])) }
  const m = iron({ ...s, position: Float32Array.from(position), index, uv }, 2, i => i < cols)
  // where the threads run: round the bag and up. The last column is there twice, so that the pattern does not run back in it.
  const cell = ring.map((p, i) => hypot(p[0] - ring[(i + 1) % cols][0], p[1] - ring[(i + 1) % cols][1])), run = [0]; for (const l of cell) run.push(run.at(-1) + l)
  const flat = []
  for (let i = 0; i < m.position.length / 3; i++) flat.push(run[i % cols], (i / cols | 0) * long / rows)
  const twin = new Map(), P = [...m.position]
  m.index = m.index.map((v, k) => { const t = k - k % 3, last = [0, 1, 2].some(j => m.index[t + j] % cols === cols - 1); if (!last || v % cols || v >= cols * (rows + 1)) return v; if (!twin.has(v)) { twin.set(v, P.length / 3); P.push(...m.position.slice(v * 3, v * 3 + 3)); flat.push(run[cols], (v / cols | 0) * long / rows) } return twin.get(v) })
  return { ...m, position: Float32Array.from(P), uv: flat }
}

/* ---------- finding one's way on a mesh ---------- */

const V = (...a) => new THREE.Vector3(...a)
export function probe(...meshes) {
  let base = 0
  const position = [], index = []
  for (const m of meshes) { for (const i of m.index) index.push(i + base); for (const v of m.position) position.push(v); base += m.position.length / 3 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index)
  const bvh = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), hit = {}, p = V(), a = V(), b = V(), c = V(), n = V()
  return {
    bvh,
    /** Where a ray meets the mesh first. */
    ray(from, dir, far = Infinity) { ray.origin.copy(from); ray.direction.copy(dir).normalize(); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); return h && { point: h.point, normal: h.face.normal, distance: h.distance } },
    /** The front of the mesh at x, y. */
    front(x, y) { const h = this.ray(V(x, y, 4), V(0, 0, -1)); return h ? h.point.z : null },
    /** Distance to the mesh, negative behind it. */
    distance(x, y, z) {
      p.set(x, y, z); bvh.closestPointToPoint(p, hit)
      const f = hit.faceIndex * 3; a.fromArray(position, index[f] * 3); b.fromArray(position, index[f + 1] * 3); c.fromArray(position, index[f + 2] * 3)
      n.crossVectors(b.sub(a), c.sub(a)); return p.sub(hit.point).dot(n) < 0 ? -hit.distance : hit.distance
    },
  }
}

/** Takes the smallest creases out. Every point moves towards its neighbours along the threads; at the edge of the cloth, along that edge. */
export function iron(m, times = 1, hold = () => false) {
  const n = m.position.length / 3, k = m.uv.length / n, edges = new Map(), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a)
  const long = (a, b) => { let s = 0; for (let c = 0; c < k; c++) s += (m.uv[a * k + c] - m.uv[b * k + c]) ** 2; return s }
  for (let i = 0; i < m.index.length; i += 3) {
    const t = [m.index[i], m.index[i + 1], m.index[i + 2]], l = [0, 1, 2].map(j => long(t[j], t[(j + 1) % 3])), most = l.indexOf(max(...l))
    for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3], e = edges.get(key(a, b)) ?? { a, b, faces: 0, across: false }; e.faces++; e.across ||= j === most; edges.set(key(a, b), e) }
  }
  const near = Array.from({ length: n }, () => []), rim = Array.from({ length: n }, () => [])
  for (const { a, b, faces, across } of edges.values()) { if (faces === 1) { rim[a].push(b); rim[b].push(a) } else if (!across) { near[a].push(b); near[b].push(a) } }
  for (let t = 0; t < times; t++) {
    const p = m.position.slice()
    for (let i = 0; i < n; i++) {
      const by = rim[i].length ? rim[i] : near[i]
      if (hold(i) || by.length < 2) continue
      for (let c = 0; c < 3; c++) { let s = 0; for (const j of by) s += p[j * 3 + c]; m.position[i * 3 + c] = lerp(p[i * 3 + c], s / by.length, 0.5) }
    }
  }
  return m
}

/** A square seen as a rectangle with round corners: `corners` says how round each is, in the order −x−y, +x−y, +x+y, −x+y. */
function rounded(u, v, w, h, corners) {
  let x = (u - 0.5) * w, y = (v - 0.5) * h
  const r = corners[y < 0 ? (x < 0 ? 0 : 1) : (x < 0 ? 3 : 2)]
  if (r) {
    const dx = (abs(x) - w / 2 + r) / r, dy = (abs(y) - h / 2 + r) / r
    if (dx > 0 && dy > 0) { x = Math.sign(x) * (w / 2 - r + r * dx * sqrt(1 - dy * dy / 2)); y = Math.sign(y) * (h / 2 - r + r * dy * sqrt(1 - dx * dx / 2)) }
  }
  return [x, y]
}

export const POCKET = { w: 1.86, h: 1.36, y: 0.98, r: 0.26, deep: 0.2 }
export const STRAPS = [-0.45, 0.45] // the two webbing straps, which hold the lid, the pocket and the keychains

/** The pocket: a face, and a strip all round that stands it off the bag. The two straps cut into it. */
export function pocket(on) {
  const { w, h, y: mid, r, deep } = POCKET, nu = 44, nv = 30, strip = 4, rand = dice(3)
  const z = (x, y) => on.front(x, y) ?? 0.7
  const f = sheet(nu, nv, (u, v) => { const [x, y] = rounded(u, v, w, h, [r, r, r, r]); return [x, y + mid, z(x, y + mid) + deep + (rand() - 0.5) * 0.01] }, (u, v) => { const [x, y] = rounded(u, v, w, h, [r, r, r, r]); return [x, y, 0] })
  /* the strip hangs on the edge of the face, all the way round */
  const rim = []
  for (let i = 0; i < nu; i++) rim.push(f.id(i, 0)); for (let j = 0; j < nv; j++) rim.push(f.id(nu, j)); for (let i = nu; i > 0; i--) rim.push(f.id(i, nv)); for (let j = nv; j > 0; j--) rim.push(f.id(0, j))
  let last = rim
  const foot = []
  for (let k = 1; k <= strip; k++) {
    const row = rim.map(i => {
      const x = f.rest[i * 3], y = f.rest[i * 3 + 1], o = 1 + 0.02 * k / strip, X = x * o, Y = y * o + mid, id = f.position.length / 3
      f.position.push(X, Y, lerp(f.position[i * 3 + 2], z(X, Y), k / strip)); f.rest.push(X, Y - mid, -deep * k / strip)
      if (k === strip) foot.push(id)
      return id
    })
    last.forEach((a, i) => { const b = last[(i + 1) % last.length], c = row[(i + 1) % row.length], d = row[i]; f.index.push(a, d, b, b, d, c) })
    last = row
  }
  const c = cloth(f), under = i => STRAPS.some(x => abs(f.rest[i * 3] - x) < 0.09) && f.rest[i * 3 + 2] === 0
  for (const i of foot) c.w[i] = 0
  c.weave({ stretch: (a, b) => (a < f.cols * (nv + 1) && bias(f, a, b) ? 0.0001 : 0), bend: 0.0001, slack: (a, b) => (under(a) && under(b) ? 0.965 : 1.006) }).stiffen(f, 3, 0.985, 0.000004).stiffen(f, 7, 0.96, 0.000004)
  for (const span of [2, 4, 7]) rim.forEach((a, i) => { const b = rim[(i + span) % rim.length]; c.link(a, b, c.dist(a, b) * 0.995, 0, 1) }) // piping all round the face
  for (const i of rim) c.w[i] = 0.25
  const surface = i => z(c.x[i * 3], c.x[i * 3 + 1]), was = c.x.slice(), firm = new Float32Array(c.n).fill(60); for (const i of rim) firm[i] = 1600
  c.settle({ steps: 110, sub: 12, weight: 26, drag: 2.5, press: y => 150 * (0.7 + 0.3 * smooth(1.7, 0.4, y)), force(i, x, f) { for (let q = 0; q < 3; q++) f[q] += (was[i * 3 + q] - x[i * 3 + q]) * firm[i] }, stop(i, x) { if (x[i * 3 + 2] < 0.6) x[i * 3 + 2] = max(x[i * 3 + 2], surface(i)) } })
  const m = iron({ ...f, position: Float32Array.from(c.x), uv: f.rest, rim, foot }, 2)
  return { ...m, uv: Array.from({ length: c.n }, (_, i) => [f.rest[i * 3] + f.rest[i * 3 + 2], f.rest[i * 3 + 1] + f.rest[i * 3 + 2]]).flat() }
}

export const LID = { w: 2.98, long: 2.86, r: 0.42 }

/** The lid: one sheet, sewn to the back edge, laid over the top and pulled down at the front by the straps. */
export function lid(under) {
  const { w, long, r } = LID, nu = 48, nv = 50, rand = dice(11)
  // where it lies before it is let go: up from the seam, across, and down the front
  const way = [[-0.72, 3.42], [-0.76, 3.66], [-0.6, 3.82], [0, 3.84], [0.62, 3.76], [0.98, 3.5], [1.12, 3.1], [1.16, 2.6], [1.16, 1.6]].map(([z, y]) => V(0, y, z)), line = new THREE.CatmullRomCurve3(way, false, 'centripetal'), all = line.getLength()
  const place = (u, v) => { const [x, y] = rounded(u, v, w, long, [0, 0, r, r]); return [x * lerp(0.8, 1, smooth(0.02, 0.36, v)), y + long / 2] }
  const s = sheet(nu, nv, (u, v) => { const [x, t] = place(u, v), p = line.getPointAt(clamp(t / all)); return [x, p.y - 0.06 * (2 * x / w) ** 4 + (rand() - 0.5) * 0.01, p.z + (rand() - 0.5) * 0.01] }, place)
  const c = cloth(s), strap = i => STRAPS.some(x => abs(s.rest[i * 2] - x) < 0.1)
  for (let i = 0; i <= nu; i++) c.w[s.id(i, 0)] = c.w[s.id(i, 1)] = 0
  c.weave({ stretch: (a, b) => (bias(s, a, b) ? 0.0001 : 0), bend: 0.00002, slack: (a, b) => (strap(a) && strap(b) ? 0.99 : 1.004) }).stiffen(s, 3, 0.98, 0.000006).stiffen(s, 6, 0.94, 0.000006)
  const top = roundBox([0, 3.1, -0.02], [1.3, 0.48, 0.64], 0.3), out = field([-1.9, 1.2, -1.2], [1.9, 4.3, 1.7], 0.05, (x, y, z) => min(under.distance(x, y, z), top(x, y, z)))
  c.settle({
    steps: 170, sub: 12, weight: 30, drag: 1.8,
    force(i, x, f) { if (strap(i) && s.rest[i * 2 + 1] > long - 0.12) { f[1] -= 420; f[2] -= 90 } },
    stop(i, x) { out.out(i, x, 0.035) },
  })
  return iron({ ...s, position: Float32Array.from(c.x), uv: s.rest }, 2, i => i < s.cols)
}


/* ---------- things laid onto the cloth ---------- */

/** One part of the bag: positions and triangles, and what it is made of. `uv` is in units along and across, for the weave. */
const part = (name, position, index, uv, more) => ({ name, position: Float32Array.from(position), index, uv, ...more })
const frames = pts => pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)]; return V().subVectors(b, a).normalize() })
/** Evenly spaced points along a smooth line through `pts`. */
export const along = (pts, step, closed = false) => { const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); return c.getSpacedPoints(max(2, Math.round(c.getLength() / step))) }

/**
 * A band along a line. `out(i, p, t)`: which way its outer side looks. `w`, `t`: width and thickness. `puff`: how much the middle of a padded band swells.
 * `ends`: both ends are shut. The band lies on its line and rises from it.
 */
export function band(pts, out, w, t, { puff = 0, sides = 1, taper = () => 1 } = {}) {
  const T = frames(pts), position = [], uv = [], index = [], n = sides * 2 + 4
  let s = 0
  pts.forEach((p, i) => {
    if (i) s += p.distanceTo(pts[i - 1])
    const o = out(i, p, T[i]).clone(); o.addScaledVector(T[i], -o.dot(T[i])).normalize()
    const a = V().crossVectors(T[i], o), W = w * taper(i / (pts.length - 1)) / 2, e = min(t * 0.45, 0.03)
    const put = (x, y) => { const q = p.clone().addScaledVector(a, x).addScaledVector(o, y); position.push(q.x, q.y, q.z); uv.push(s, x + w / 2) }
    // round the section: underside, one edge, top, the other edge
    put(-W + e, 0); put(-W, t / 2)
    for (let k = 0; k <= sides; k++) { const x = lerp(-W + e, W - e, k / sides); put(x, t + puff * sqrt(max(0, 1 - (x / W) ** 2))) }
    put(W, t / 2); put(W - e, 0)
    for (let k = 1; k < sides; k++) { const x = lerp(W - e, -W + e, k / sides); put(x, -puff * 0.6 * sqrt(max(0, 1 - (x / W) ** 2))) }
  })
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; index.push(a, a + n, b, b, a + n, b + n) }
  for (const [i, turn] of [[0, 0], [pts.length - 1, 1]]) for (let k = 1; k < n - 1; k++) index.push(i * n, i * n + (turn ? k + 1 : k), i * n + (turn ? k : k + 1))
  return { position, index, uv }
}
/** A round cord along a line. */
export function cord(pts, r, sides = 6, closed = false) {
  const n = pts.length, T = pts.map((_, i) => V().subVectors(pts[closed ? (i + 1) % n : min(n - 1, i + 1)], pts[closed ? (i - 1 + n) % n : max(0, i - 1)]).normalize()), position = [], index = [], uv = []
  let u = abs(T[0].y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), s = 0
  pts.forEach((p, i) => {
    if (i) s += p.distanceTo(pts[i - 1])
    u = u.clone().addScaledVector(T[i], -u.dot(T[i])).normalize(); const v = V().crossVectors(T[i], u)
    for (let k = 0; k < sides; k++) { const a = k / sides * PI * 2, q = p.clone().addScaledVector(u, cos(a) * r).addScaledVector(v, sin(a) * r); position.push(q.x, q.y, q.z); uv.push(s, k / sides * r * 6) }
  })
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides, j = ((i + 1) % n) * sides; index.push(a, b, j + k, b, j + (k + 1) % sides, j + k) }
  if (!closed) for (const [i, turn] of [[0, 1], [n - 1, 0]]) for (let k = 1; k < sides - 1; k++) index.push(i * sides, i * sides + (turn ? k + 1 : k), i * sides + (turn ? k : k + 1))
  return { position, index, uv }
}
/** A plate with a hole in it, for buckles: `rings` are [outline, height], from the outer bottom edge round to the inner one. `at`: a matrix. */
function ringPlate(w, h, r, bar, t, at, n = 4) {
  const o = 0.012, rings = [[outline(w, h, r, n), 0], [outline(w, h, r, n), t - o], [outline(w - o * 2, h - o * 2, r - o, n), t], [outline(w - bar * 2 + o * 2, h - bar * 2 + o * 2, max(0.01, r - bar + o), n), t], [outline(w - bar * 2, h - bar * 2, max(0.008, r - bar), n), t - o], [outline(w - bar * 2, h - bar * 2, max(0.008, r - bar), n), 0]]
  const position = [], index = [], uv = [], m = rings[0][0].length, q = V()
  for (const [pts, z] of rings) for (const [x, y] of pts) { q.set(x, y, z).applyMatrix4(at); position.push(q.x, q.y, q.z); uv.push(x, y) }
  rings.forEach((_, k) => { const a = k * m, b = ((k + 1) % rings.length) * m; for (let i = 0; i < m; i++) { const j = (i + 1) % m; index.push(a + i, a + j, b + i, a + j, b + j, b + i) } })
  return { position, index, uv }
}
const box = (w, h, t, at, r = 0.02, n = 3) => {
  const e = min(0.012, t / 3), rings = [[outline(w, h, r, n), 0], [outline(w, h, r, n), t - e], [outline(w - e * 2, h - e * 2, max(0.004, r - e), n), t]], position = [], index = [], uv = [], m = rings[0][0].length, q = V()
  for (const [pts, z] of rings) for (const [x, y] of pts) { q.set(x, y, z).applyMatrix4(at); position.push(q.x, q.y, q.z); uv.push(x, y) }
  for (let k = 0; k < 2; k++) for (let i = 0; i < m; i++) { const a = k * m + i, b = k * m + (i + 1) % m; index.push(a, b, a + m, b, b + m, a + m) }
  for (const [k, turn] of [[0, 1], [2, 0]]) for (let i = 1; i < m - 1; i++) index.push(k * m, k * m + (turn ? i + 1 : i), k * m + (turn ? i : i + 1))
  return { position, index, uv }
}
/** Stands something on a spot: x across, y along `up`, z along `out`. */
const stand = (p, up, out) => { const z = out.clone().normalize(), x = V().crossVectors(up, z).normalize(), y = V().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p) }

/** Lays a flat drawing ([x, y] points) onto the front of the bag. */
const lay = (on, pts, lift = 0) => pts.map(([x, y]) => { const h = on.ray(V(x, y, 4), V(0, 0, -1)); return h ? h.point.clone().addScaledVector(h.normal.z < 0 ? h.normal.clone().negate() : h.normal, lift) : V(x, y, 1) })

/** One of the straps: from the back seam over the lid, down the front and over the pocket. It is tight, so it bridges the hollows. */
export function strapLine(on, x) {
  const mid = [1.9, 0.05], hits = []
  for (let k = 0; k <= 150; k++) {
    const a = lerp(-0.36, PI - 0.5, k / 150), dir = V(0, cos(a), sin(a)), h = on.ray(V(x, mid[0], mid[1]).addScaledVector(dir, 6), dir.clone().negate())
    if (h) hits.push([h.point.y, h.point.z])
  }
  // the tightest line round the outside of those points
  const hull = []
  for (const p of hits) { while (hull.length > 1) { const [a, b] = [hull.at(-2), hull.at(-1)]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) hull.pop(); else break } hull.push(p) }
  const tight = new THREE.CatmullRomCurve3(hull.map(([y, z]) => V(x, y, z)), false, 'catmullrom', 0.0).getSpacedPoints(160)
  // it still presses into the cloth a little where it bridges
  return tight.map(p => { const dir = V(0, p.y - mid[0], p.z - mid[1]).normalize(), h = on.ray(V(x, mid[0], mid[1]).addScaledVector(dir, 6), dir.clone().negate()), gap = h ? p.distanceTo(h.point) : 0; return p.addScaledVector(dir, 0.012 - min(gap, 0.09) * 0.55) })
}


/** Normals of a mesh, one per point. */
export function normals(m) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.position, 3)); g.setIndex([...m.index]); g.computeVertexNormals()
  return g.attributes.normal.array
}
const at = (m, i, lift = 0, n) => V(m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]).addScaledVector(n ? V(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) : V(), n ? lift : 0)

const CANVAS = 0x98a28e, PAD = 0x8b9582, DARK = 0x67715f, TAPE = 0x525c4c, STEEL = 0x4a4d48 // sage, one hue throughout: pale leather and black leather both stand out against it
/** Triangles that look outwards: a mesh that encloses less than nothing is inside out. */
function facing({ position: p, index }) {
  const c = [0, 0, 0], n = p.length / 3; let all = 0
  for (let i = 0; i < p.length; i++) c[i % 3] += p[i] / n
  for (let i = 0; i < index.length; i += 3) { const [a, b, d] = [0, 1, 2].map(k => [0, 1, 2].map(j => p[index[i + k] * 3 + j] - c[j])); all += a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0]) }
  return all < 0 ? index.map((_, i) => index[i - i % 3 + [0, 2, 1][i % 3]]) : index
}

const HOOKS = [3.36, 3.04] // each strap is sewn down here and here; between the two it stands off, and a keychain hangs in there

/** How much of the sky each point sees, 0–1: what makes folds and undersides look deep. `under`: everything that stands in the way. */
export function sky(m, normal, bvh, { rays = 90, far = 1.3 } = {}) {
  const n = m.position.length / 3, out = new Float32Array(n), ray = new THREE.Ray(), N = V(), a = V(), b = V()
  // the same directions for every point, spread evenly and leaning towards the normal
  const dirs = Array.from({ length: rays }, (_, i) => { const u = (i + 0.5) / rays, t = i * 2.399963, r = sqrt(u); return [cos(t) * r, sin(t) * r, sqrt(1 - u)] })
  for (let i = 0; i < n; i++) {
    N.set(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]); a.set(abs(N.x) > 0.8 ? 0 : 1, abs(N.x) > 0.8 ? 1 : 0, 0).cross(N).normalize(); b.crossVectors(N, a)
    ray.origin.set(m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]).addScaledVector(N, 0.012)
    let open = 0
    for (const [x, y, z] of dirs) { ray.direction.set(0, 0, 0).addScaledVector(a, x).addScaledVector(b, y).addScaledVector(N, z); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); open += h ? min(1, h.distance / far) ** 0.7 * 0.8 : 1 }
    out[i] = open / rays
  }
  return out
}

/** The whole bag as a list of parts. `near`: with everything that can only be seen from close up. */
export function sew({ near = true } = {}) {
  const sack = body(), pouch = pocket(probe(sack)), flap = lid(probe(sack, pouch)), all = probe(sack, pouch, flap), parts = [], hang = []
  const add = (name, m, more) => parts.push({ name, position: Float32Array.from(m.position), index: facing(m), uv: m.uv, ...more })
  const fine = near ? 1 : 2, web = { sides: near ? 3 : 1 }
  add('canvas', sack, { tint: CANVAS }); add('canvas', pouch, { tint: CANVAS }); add('canvas', flap, { tint: CANVAS })

  /* the edges: tape round the lid, piping on the front edges and round the pocket */
  flap.index = facing(flap); pouch.index = facing(pouch); sack.index = facing(sack)
  const nFlap = normals(flap), edge = []
  for (let j = 1; j <= flap.nv; j++) edge.push(at(flap, flap.id(0, j), -0.008, nFlap)); for (let i = 1; i <= flap.nu; i++) edge.push(at(flap, flap.id(i, flap.nv), -0.008, nFlap)); for (let j = flap.nv - 1; j > 0; j--) edge.push(at(flap, flap.id(flap.nu, j), -0.008, nFlap))
  const tape = cord(along(edge, 0.05 * fine), 0.03, near ? 8 : 4)
  add('webbing', tape, { tint: DARK })
  const nSack = normals(sack)
  for (const i of SEAMS) add('webbing', cord(along(Array.from({ length: sack.nv - 9 }, (_, j) => at(sack, sack.id(i, j + 4), 0.004, nSack)), 0.05 * fine), 0.021, near ? 7 : 4), { tint: DARK })
  const nPouch = normals(pouch)
  const piping = cord(along(pouch.rim.map(i => at(pouch, i, 0.004, nPouch)), 0.05 * fine, true).slice(0, -1), 0.022, near ? 7 : 4, true)
  add('webbing', piping, { tint: DARK })

  /* the zip on the pocket, under the straps */
  const zipLine = along(lay(all, Array.from({ length: 25 }, (_, i) => { const x = lerp(-0.8, 0.8, i / 24); return [x, 1.27 + 0.05 * (1 - (x / 0.8) ** 2)] }), 0.004), 0.05 * fine), up = V(0, 0, 1)
  add('zip', band(zipLine, () => up, 0.15, 0.01, web), { tint: TAPE })
  add('teeth', band(zipLine.map(p => p.clone().add(V(0, 0, 0.008))), () => up, 0.036, 0.016), { tint: 0x2f342b })
  const pull = zipLine[Math.round(zipLine.length * 0.115)].clone().add(V(0, 0, 0.02))
  add('metal', box(0.075, 0.12, 0.035, stand(pull, V(1, 0, 0), up), 0.03), { tint: 0xc9c7c0 })
  add('pull', cord(along([pull.clone().add(V(-0.02, 0, 0.035)), pull.clone().add(V(-0.03, -0.05, 0.05)), pull.clone().add(V(-0.035, -0.16, 0.035)), pull.clone().add(V(-0.03, -0.27, 0.03))], 0.03), 0.022, 6), { tint: 0xff4a1c })

  /* the two straps, with a loop in each for a keychain, a buckle, and a loose end */
  const sewn = [], over = probe(sack, pouch, flap, tape, piping)
  for (const x of STRAPS) {
    const line = strapLine(over, x), out = t => V(0, t.z, -t.y), T = frames(line)
    const loose = line.map((p, i) => { const k = p.z > 0.4 ? clamp((HOOKS[0] - p.y) / (HOOKS[0] - HOOKS[1])) : 0; return p.clone().addScaledVector(out(T[i]), 0.1 * sin(k * PI) ** 0.8) })
    sewn.push([x, loose])
    const stop = loose.findIndex(p => p.z > 0.3 && p.y < 0.98), upper = loose.slice(0, stop + 1), low = loose.slice(stop - 1)
    add('webbing', band(along(upper, 0.045 * fine), (i, p, t) => out(t), 0.19, 0.022, web), { tint: DARK })
    add('webbing', band(along(low.map(p => p.clone().add(V(0, 0, -0.008))), 0.05 * fine), (i, p, t) => out(t), 0.19, 0.022, web), { tint: DARK })
    const b = loose[stop], face = out(T[stop])
    add('metal', ringPlate(0.27, 0.23, 0.035, 0.036, 0.03, stand(b.clone().addScaledVector(face, 0.012), V(0, 1, 0), face), near ? 4 : 2), { tint: STEEL })
    add('metal', box(0.26, 0.034, 0.03, stand(b.clone().addScaledVector(face, 0.024), V(0, 1, 0), face)), { tint: STEEL })
    const e = b.clone().addScaledVector(face, 0.045), side = x < 0 ? -1 : 1
    add('webbing', band(along([e.clone().add(V(0, 0.02, -0.02)), e.clone().add(V(0, -0.1, 0.02)), e.clone().add(V(side * 0.02, -0.26, 0.012)), e.clone().add(V(side * 0.035, -0.43, 0.035))], 0.04 * fine), (i, p, t) => out(t), 0.185, 0.02, web), { tint: DARK })
    const h = loose.reduce((q, p) => (p.z > 0.4 && abs(p.y - (HOOKS[1] + 0.1)) < abs(q.y - (HOOKS[1] + 0.1)) ? p : q), V(0, 99, 0))
    hang.push([x, h.y, h.z - 0.042])
  }

  /* the handle, and the shoulder straps, which fall to the sides */
  const grip = along([V(-0.3, 3.44, -0.76), V(-0.29, 3.7, -0.84), V(-0.17, 3.98, -0.84), V(0.02, 4.05, -0.83), V(0.2, 3.97, -0.84), V(0.3, 3.7, -0.84), V(0.3, 3.44, -0.76)], 0.05 * fine)
  add('webbing', band(grip, (i, p) => V(p.x * 1.4, p.y - 3.62, -0.15), 0.21, 0.028, web), { tint: DARK })
  for (const k of [-1, 1]) {
    const pad = along([V(-0.34, 3.36, -0.74), V(-0.42, 3.6, -0.86), V(-0.78, 3.72, -0.98), V(-1.24, 3.44, -1), V(-1.58, 2.84, -0.86), V(-1.68, 2.16, -0.7), V(-1.6, 1.56, -0.62)].map(p => V(p.x * k, p.y, p.z)), 0.06 * fine)
    const away = (i, p) => V(p.x, (p.y - 2.7) * 0.55, (p.z + 0.35) * 0.9)
    add('canvas', band(pad, away, 0.56, 0.05, { puff: 0.045, sides: near ? 8 : 4, taper: t => lerp(1, 0.62, smooth(0.55, 1, t)) }), { tint: PAD })
    const last = pad.at(-1), tail = along([last.clone().add(V(0, 0.1, 0)), V(-1.56 * k, 1.3, -0.62), V(-1.46 * k, 0.8, -0.64), V(-1.26 * k, 0.36, -0.66), V(-1.12 * k, 0.26, -0.68)], 0.06 * fine)
    add('webbing', band(tail, away, 0.19, 0.024, web), { tint: DARK })
    add('metal', ringPlate(0.3, 0.2, 0.04, 0.04, 0.045, stand(V(-1.575 * k, 1.42, -0.62), V(0, 1, 0), V(-k, 0, -0.25)), near ? 4 : 2), { tint: STEEL })
  }

  /* the tube for drawings: caps that screw on, a pocket for its foot, a strap that ties it to the bag */
  const turned = (rings, n) => {
    const position = [], index = [], uv = []
    for (const [r, y, wave = 0] of rings) { const [cx, , cz] = tubeAt(y); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = r + (i % 2 ? wave : 0); position.push(cx + cos(a) * q, y, cz + sin(a) * q); uv.push(a * r, y) } }
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; index.push(a, a + n, b, b, a + n, b + n) }
    return { position, index, uv }
  }
  const n = near ? 64 : 20, R = TUBE.r, T = TUBE.tall, rib = near ? 0.007 : 0
  const pipe = (r, a, b, k) => turned(Array.from({ length: k + 1 }, (_, i) => [r, lerp(a, b, i / k)]), n)
  add('tube', pipe(R, 0.2, 2.82, near ? 16 : 7), { tint: 0xe9e2d3 })
  add('tube', pipe(R - 0.02, 3.03, T - 0.35, near ? 8 : 4), { tint: 0xe9e2d3 })
  add('cap', turned([[R + 0.001, 2.84], [R + 0.018, 2.86], [R + 0.018, 3.0], [R - 0.004, 3.02], [R - 0.02, 3.03]], n), { tint: 0x2c2a27 })
  add('cap', turned([[R - 0.02, T - 0.36], [R + 0.012, T - 0.34], [R + 0.016, T - 0.32, rib], [R + 0.016, T - 0.05, rib], [R + 0.008, T - 0.02], [R - 0.02, T], [R - 0.08, T + 0.002], [0.001, T + 0.002]], n), { tint: 0x2c2a27 })
  // both the pocket and the strap run round the tube and back to the side of the bag
  const round = (y, r, front, back, steps) => {
    const [cx, , cz] = tubeAt(y), touch = ([x, z], way) => { const d = hypot(x - cx, z - cz), a = Math.atan2(z - cz, x - cx); return a - way * Math.acos(min(1, r / d)) }
    const a0 = touch(front, 1), a1 = touch(back, -1), pts = [V(front[0], y, front[1])]
    for (let i = 0; i <= steps; i++) { const a = lerp(a0, a1, i / steps); pts.push(V(cx + cos(a) * r, y, cz + sin(a) * r)) }
    return [...pts, V(back[0], y, back[1])]
  }
  const cup = { position: [], index: [], uv: [] }, tall = near ? 14 : 7, wide = near ? 34 : 16, mouth = []
  for (let j = 0; j <= tall; j++) {
    const v = j / tall, y = lerp(0.012, 1.24, v), foot = smooth(0.14, 0, v) * 0.12, line = along(round(y, R + 0.05 - foot + 0.012 * sin(v * PI), [1.2, 0.42 - 0.05 * v], [1.2, -0.6 + 0.04 * v], 14), 0.01), m = line.length
    for (let i = 0; i <= wide; i++) { const p = line[Math.round(i / wide * (m - 1))], q = V(p.x - 1.3, 0, p.z - TUBE.z).normalize().multiplyScalar(0.009 * v * v * sin(i * 1.9) + 0.012 * (1 - v) * sin(i * 0.7 + v * 5)); cup.position.push(p.x + q.x, p.y - 0.03 * sin(i / wide * PI) * v, p.z + q.z); cup.uv.push(i * 0.04, y); if (j === tall) mouth.push(V(...cup.position.slice(-3))) }
  }
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) { const a = j * (wide + 1) + i, b = a + 1, c = a + wide + 1; cup.index.push(a, c, b, b, c, c + 1) }
  add('canvas', cup, { tint: CANVAS })
  add('webbing', cord(along(mouth, 0.05 * fine), 0.026, near ? 7 : 4), { tint: DARK })
  const tie = along(round(2.42, R + 0.004, [1.16, 0.5], [1.16, -0.64], 16), 0.04 * fine)
  add('webbing', band(tie, (i, p) => V(p.x - tubeAt(2.42)[0], 0, p.z - TUBE.z), 0.17, 0.022, web), { tint: DARK })

  /* stitches: only from close up */
  if (near) {
    const seam = (pts, on, tint = 0xc4cbb8, step = 0.052) => {
      const line = along(pts, step), list = []
      for (let i = 1; i < line.length - 1; i++) {
        const d = V().subVectors(line[i + 1], line[i - 1]).normalize(), o = on(line[i], d), m = stand(line[i].clone().addScaledVector(o, 0.002), d, o)
        list.push(box(0.011, 0.033, 0.007, m, 0.005, 1))
      }
      for (const b of list) add('thread', b, { tint })
    }
    // beside the tape of the lid, and inside the piping of the pocket: two threads in from the edge
    const row = (m, n, ids, inside, off) => {
      const pts = [], outs = []
      ids.forEach((i, k) => { pts.push(at(m, i, 0.005, n).lerp(at(m, inside[k], 0.005, n), off)); outs.push(V(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).lerp(V(n[inside[k] * 3], n[inside[k] * 3 + 1], n[inside[k] * 3 + 2]), 0.8)) })
      seam(pts, p => outs[pts.reduce((best, q, k) => (q.distanceToSquared(p) < pts[best].distanceToSquared(p) ? k : best), 0)])
    }
    const ids = [], ins = []
    for (let j = 6; j < flap.nv - 3; j++) { ids.push(flap.id(0, j)); ins.push(flap.id(2, j)) } for (let i = 3; i < flap.nu - 2; i++) { ids.push(flap.id(i, flap.nv)); ins.push(flap.id(i, flap.nv - 2)) } for (let j = flap.nv - 3; j > 6; j--) { ids.push(flap.id(flap.nu, j)); ins.push(flap.id(flap.nu - 2, j)) }
    row(flap, nFlap, ids, ins, 0.62)
    const low = [], lowIn = []
    for (let j = pouch.nv - 4; j > 3; j--) { low.push(pouch.id(0, j)); lowIn.push(pouch.id(2, j)) } for (let i = 3; i < pouch.nu - 2; i++) { low.push(pouch.id(i, 0)); lowIn.push(pouch.id(i, 2)) } for (let j = 4; j < pouch.nv - 3; j++) { low.push(pouch.id(pouch.nu, j)); lowIn.push(pouch.id(pouch.nu - 2, j)) }
    row(pouch, nPouch, low, lowIn, 0.7)
    for (const dy of [-0.056, 0.056]) seam(zipLine.map(p => p.clone().add(V(0, dy, 0.011))), () => V(0, 0, 1), 0x8b9582)
    // where the straps are sewn down
    for (const [x, line] of sewn) for (const y of HOOKS) {
      const k = line.findIndex(p => p.z > 0.4 && p.y < y), p = line[k], d = V().subVectors(line[k + 1], line[k - 1]).normalize(), o = V(0, d.z, -d.y)
      for (const r of [-0.03, 0.03]) seam([-0.075, 0, 0.075].map(q => p.clone().add(V(q, 0, 0)).addScaledVector(d, r).addScaledVector(o, 0.022)), () => o, 0xc4cbb8, 0.03)
    }
  }
  return Object.assign(parts, { hang, front: all })
}
