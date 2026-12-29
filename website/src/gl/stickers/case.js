// A hard-shell cabin case, built in code: two grooved halves in a metal frame, corner guards, locks, a trolley handle, four castors.
// The shell is made from the same flat sheet the stickers use (shell.js), so the two always agree on where the surface is.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { keeper } from '../../lib/keep.js'
import { turns } from '../turns.js'
import { A, B, C, FRAME, GROOVE, GROOVES, GUARD, Q, SHELL, groove, lay } from './shell.js'

const { w, h, d, r } = SHELL
export const WHEELS = 0.56 // height of the castors
export const MIDDLE = WHEELS + h / 2 // height of the middle of the shell above the floor
const PULL = 3.25, TUBES = [-0.95, 0.95], BACK = -0.66 // the trolley: how far it comes out, where its tubes are
const CASTORS = [[-1.42, 0.7], [1.42, 0.7], [-1.42, -0.7], [1.42, -0.7]], TRAIL = 0.1, TYRE = 0.25

/* ---------- small geometry helpers ---------- */

const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3()
/** Same attributes on every piece, so that all pieces of one material become one mesh. `tint` darkens or colours a piece. */
function piece(g, { at = [0, 0, 0], turn = [0, 0, 0], tint = 0xffffff, flip } = {}) {
  g = g.index ? g.toNonIndexed() : g
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k)
  if (flip) mirror(g, flip)
  g.applyMatrix4(m4.makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at))
  const n = g.attributes.position.count, c = new THREE.Color(tint), a = g.attributes.color?.array ?? new Float32Array(n * 3).fill(1)
  for (let i = 0; i < n; i++) { a[i * 3] *= c.r; a[i * 3 + 1] *= c.g; a[i * 3 + 2] *= c.b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
function mirror(g, [x, y, z]) {
  const p = g.attributes.position, n = g.attributes.normal, odd = x * y * z < 0
  for (const a of [p, n]) for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * x, a.getY(i) * y, a.getZ(i) * z)
  if (odd) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) { const k = a.itemSize, s = a.array, u = (i + 1) * k, v = (i + 2) * k; for (let q = 0; q < k; q++) [s[u + q], s[v + q]] = [s[v + q], s[u + q]] }
}
/** A surface over a grid of values; `at(u, v)` → [position, normal, shade]. */
function sheet(us, vs, at) {
  const pos = [], nor = [], col = [], idx = [], W = us.length
  for (const v of vs) for (const u of us) { const [p, n, c = 1] = at(u, v); pos.push(...p); nor.push(...n); col.push(c, c, c) }
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, e = c + 1; idx.push(a, b, e, a, e, c) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
  return g
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
const rounded = (x, y, z, r, seg = 3) => new RoundedBoxGeometry(x, y, z, seg, Math.min(r, x / 2 - 1e-3, y / 2 - 1e-3, z / 2 - 1e-3))
/** A strap or bar: an oval cross-section, `a` wide and `b` thick, swept along points in the xy plane. */
function sweep(points, a, b, n = 12) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), N = 28
  return sheet(steps(0, Math.PI * 2, n), steps(0, 1, N), (t, u) => {
    const p = c.getPointAt(u), g = c.getTangentAt(u), nx = -g.y, ny = g.x, e = 0.6 // squarish oval
    const x = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** e, y = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** e
    const l = Math.hypot(Math.cos(t) / a, Math.sin(t) / b)
    return [[p.x + nx * y * b / 2, p.y + ny * y * b / 2, x * a / 2], [nx * Math.sin(t) / b / l, ny * Math.sin(t) / b / l, Math.cos(t) / a / l]]
  })
}

/* ---------- the shell ---------- */

function* half(side) {
  const p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0], q2 = [0, 0, 0], e = 1e-4
  const across = lim => {
    const xs = new Set([-lim, lim])
    for (const g of GROOVES) if (Math.abs(g) < lim) for (const u of [-0.5, -0.4, -0.27, -0.13, 0, 0.13, 0.27, 0.4, 0.5]) xs.add(+(g + u * GROOVE.width).toFixed(5))
    if (lim > A) for (const s of [-1, 1]) for (const t of steps(0, 1, 10)) xs.add(+(s * (A + Q * t)).toFixed(5))
    return [...xs].filter(x => Math.abs(x) <= lim + 1e-9).sort((a, b) => a - b)
  }
  const at = (x, y) => {
    const [deep, slope] = groove(x)
    lay(x, y, side, p, n)
    lay(x + e, y, side, q, q2); const t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]].map(v => v / e)
    const N = n.map((v, i) => v + t[i] * slope), l = Math.hypot(...N)
    // a little dark where the surface meets something: in the grooves, along the frame, around the guards
    const seam = Math.max(Math.abs(x) - A, Math.abs(y) - B) - (Q + C - FRAME), guard = Math.min(Math.abs(x) - (A - GUARD), Math.abs(y) - (B - GUARD))
    const near = (gap, reach) => 1 - Math.max(0, Math.min(1, 1 + gap / reach))
    return [p.map((v, i) => v - n[i] * deep), N.map(v => v / l), (1 - 0.42 * (deep / GROOVE.depth) ** 2) * (0.72 + 0.28 * near(seam, 0.09)) * (0.8 + 0.2 * near(guard, 0.09))]
  }
  const end = Q + C - 0.02, near = steps(0, 1, 4).map(t => B - GUARD - 0.12 + 0.12 * t)
  yield sheet(across(A + end), [-B, ...near.map(v => -v).reverse(), ...near, B], at)
  yield sheet(across(A), [...steps(B, B + Q, 10), B + Q + C - FRAME - 0.09, B + end], at)
  yield sheet(across(A), [-(B + end), -(B + Q + C - FRAME - 0.09), ...steps(-(B + Q), -B, 10)], at)
  // between a corner guard and the frame the edge from top to side shows; it is on no sheet, since no sticker can get there
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) yield sheet(steps(0, Math.PI / 2, 10), [0.02, FRAME + 0.09, C - GUARD - 0.09, C - GUARD, C - GUARD + 0.08], (t, z) => {
    const n = [Math.cos(t) * sx, Math.sin(t) * sy, 0]
    return [[A * sx + n[0] * r, B * sy + n[1] * r, z * side], n, z <= FRAME || z >= C - GUARD ? 0.76 : 0.98]
  })
}

/* ---------- corner guards ---------- */

/** The metal on the corner at +x +y +z. */
export function guard() {
  const T = 0.032, R = r + T, g = GUARD, ri = 0.13, seg = 8, F = [A, B, C], parts = [], E = i => [0, 1, 2].map(k => (k === i ? 1 : 0))
  const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s)
  // the ball in the corner, the three rounded edges next to it, a flat patch on each face
  parts.push(sheet(steps(0, Math.PI / 2, seg), steps(0, Math.PI / 2, seg), (u, v) => { const n = [Math.sin(v) * Math.sin(u), Math.cos(v), Math.sin(v) * Math.cos(u)]; return [F.map((f, i) => f + n[i] * R), n] }))
  const loop = []
  for (const [i, j, k] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    const arc = (t, z) => { const n = [0, 0, 0]; n[i] = Math.cos(t); n[j] = Math.sin(t); const p = F.map((f, q) => f + n[q] * R); p[k] = F[k] - z; return [p, n] }
    parts.push(sheet(steps(0, Math.PI / 2, seg), [g, 0], (t, z) => arc(t, z)))
    // free edge on the face that looks along i, from the edge shared with k round to the one shared with j
    const on = (y, z) => { const p = [0, 0, 0]; p[i] = F[i] + R; p[j] = F[j] - y; p[k] = F[k] - z; return p }
    const edge = [[g, 0, -1, 0], [g, (g - ri) / 2, -1, 0], ...steps(0, Math.PI / 2, 5).map(t => [g - ri + ri * Math.cos(t), g - ri + ri * Math.sin(t), -Math.cos(t), -Math.sin(t)]), [(g - ri) / 2, g, 0, -1], [0, g, 0, -1]]
    const c = [], N = E(i); for (let q = 0; q < edge.length - 1; q++) c.push(...on(0, 0), ...on(edge[q][0], edge[q][1]), ...on(edge[q + 1][0], edge[q + 1][1]))
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(c, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(c.map((_, q) => N[q % 3]), 3)); parts.push(f)
    for (const [y, z, oy, oz] of edge) { const o = [0, 0, 0]; o[j] = oy; o[k] = oz; loop.push([on(y, z), N, o]) }
    for (const t of steps(0, Math.PI / 2, seg)) { const o = [0, 0, 0]; o[k] = -1; loop.push([...arc(t, g), o]) }
    // rivet
    const s = g * 0.42, rivet = new THREE.SphereGeometry(0.042, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2); rivet.scale(1, 0.6, 1)
    rivet.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3.set(...N))); rivet.translate(...on(s, s)); parts.push(rivet)
  }
  // the edge of the metal turns down to the shell
  const ring = (out, down, lean) => ([p, n, o]) => [add(add(p, o, out), n, -down), add(n.map(v => v * (1 - lean)), o, lean).map((v, i, a) => v / Math.hypot(...a))]
  const rows = [ring(0, 0, 0), ring(0.012, 0.006, 0.6), ring(0.018, T + 0.012, 1)]
  parts.push(sheet([...loop.keys(), 0], rows.map((_, i) => i), (i, v) => rows[v](loop[i])))
  return mergeGeometries(parts.map(g => piece(wind(g))))
}
/** Every triangle faces the way its normals point. */
function wind(g) {
  g = g.index ? g.toNonIndexed() : g
  const p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a)
    if (b.cross(c).dot(a.fromBufferAttribute(n, i).add(b.clone().set(n.getX(i + 1), n.getY(i + 1), n.getZ(i + 1)))) >= 0) continue
    for (const t of Object.values(g.attributes)) for (let q = 0; q < t.itemSize; q++) { const k = t.itemSize, u = (i + 1) * k + q, v = (i + 2) * k + q; [t.array[u], t.array[v]] = [t.array[v], t.array[u]] }
  }
  return g
}

/* ---------- frame, locks, handles, castors ---------- */

/** A strip all the way round where the halves meet. `line`: its cross-section, as [across, height above the shell]. */
function band(line) {
  const path = []
  for (const [cx, cy, from] of [[A, B, 0], [-A, B, 1], [-A, -B, 2], [A, -B, 3]]) for (const t of steps(0, 1, 9)) { const a = ((from + t) * Math.PI) / 2; path.push([cx, cy, Math.cos(a), Math.sin(a)]) }
  path.push(path[0])
  const slope = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
  return wind(sheet([...path.keys()], [...line.keys()], (i, j) => { const [x, y, c, s] = path[i], [z, up] = line[j], [nz, nu] = slope[j]; return [[x + c * (r + up), y + s * (r + up), z], [c * nu, s * nu, nz]] }))
}
function castor() {
  const dark = 0x1d1b1c, wheel = z => [
    piece(new THREE.CylinderGeometry(TYRE, TYRE, 0.1, 28, 1).rotateX(Math.PI / 2), { at: [-TRAIL, TYRE, z], tint: dark }),
    piece(new THREE.CylinderGeometry(TYRE - 0.03, TYRE, 0.02, 28, 1).rotateX(Math.PI / 2 * Math.sign(z)), { at: [-TRAIL, TYRE, z + Math.sign(z) * 0.06], tint: dark }),
    piece(new THREE.CylinderGeometry(0.13, 0.14, 0.012, 20, 1).rotateX(Math.PI / 2 * Math.sign(z)), { at: [-TRAIL, TYRE, z + Math.sign(z) * 0.074], tint: 0xb9b3a8 }),
    piece(new THREE.CylinderGeometry(0.04, 0.05, 0.02, 12, 1).rotateX(Math.PI / 2 * Math.sign(z)), { at: [-TRAIL, TYRE, z + Math.sign(z) * 0.088], tint: dark }),
  ]
  return mergeGeometries([
    ...wheel(-0.09), ...wheel(0.09),
    piece(rounded(0.12, 0.36, 0.06, 0.03), { at: [-TRAIL * 0.6, 0.36, 0], turn: [0, 0, 0.18], tint: 0x2a2728 }),
    piece(rounded(0.4, 0.07, 0.24, 0.035), { at: [-0.05, 0.5, 0], tint: 0x2a2728 }),
    piece(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 24), { at: [0, WHEELS - 0.015, 0], tint: 0x2a2728 }),
  ])
}

const keep = keeper()
/** Every shape of the case. Worked out once, step by step (gl/turns.js), for all who show one: the room, the sticker station, its page. */
const shapes = turn => keep('case', async () => {
  const ink = 0x1f1c1d, side = w / 2, top = h / 2, list = []
  /** One mesh for everything of the same material. */
  const join = async list => { const all = []; for (const g of list) { all.push(piece(g)); await turn() } const one = mergeGeometries(all); await turn(); return one }

  for (const s of [1, -1]) for (const g of half(s)) { list.push(wind(g)); await turn() }
  const shell = await join(list)

  const plate = guard(), guards = []; await turn()
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { guards.push(piece(plate.clone(), { flip: [x, y, z] })); await turn() }
  const lip = [[-FRAME, -0.02], [-FRAME, 0.024], [-FRAME + 0.014, 0.036], [-0.034, 0.036], [-0.022, 0.026], [-0.022, 0]]
  const lock = y => [
    piece(rounded(0.12, 0.6, 0.38, 0.05), { at: [side + 0.03, y, 0] }), piece(rounded(0.07, 0.34, 0.2, 0.03), { at: [side + 0.1, y - 0.06, 0], tint: 0xf4f1ea }),
  ]
  const metalwork = await join([
    ...guards, band(lip), band([...lip].reverse().map(([z, u]) => [-z, u])), ...lock(1.38), ...lock(-1.38),
    piece(rounded(2.34, 0.09, 0.34, 0.045), { at: [0, top + 0.02, BACK] }),
  ])

  const grip = (len, lift) => sweep([[-len / 2, 0.02], [-len / 2 + 0.07, lift * 0.75], [-len / 2 + 0.24, lift], [0, lift * 1.12], [len / 2 - 0.24, lift], [len / 2 - 0.07, lift * 0.75], [len / 2, 0.02]], 0.2, 0.085)
  const foot = at => piece(rounded(0.24, 0.1, 0.24, 0.045), { at, tint: ink })
  const trim = await join([
    piece(band([[-0.024, 0.014], [0.024, 0.014]]), { tint: 0x141213 }),
    piece(wind(grip(1.24, 0.2)), { at: [0, top + 0.02, -0.27], tint: ink }), foot([-0.62, top + 0.03, -0.27]), foot([0.62, top + 0.03, -0.27]),
    piece(wind(grip(1.24, 0.2)), { at: [side + 0.03, 0, 0], turn: [0, 0, -Math.PI / 2], tint: ink }), piece(rounded(0.1, 0.24, 0.24, 0.045), { at: [side + 0.04, -0.62, 0], tint: ink }), piece(rounded(0.1, 0.24, 0.24, 0.045), { at: [side + 0.04, 0.62, 0], tint: ink }),
    ...[-0.4, 0.4].map(z => piece(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 14).rotateZ(Math.PI / 2), { at: [-side - 0.02, 1.75, z], tint: ink })),
    ...[-0.4, 0.4].map(z => piece(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 14).rotateZ(Math.PI / 2), { at: [-side - 0.02, -1.75, z], tint: ink })),
  ])
  return {
    shell, metalwork, trim, castor: castor(), plain: rounded(w - 0.06, h - 0.06, d - 0.06, r, 4),
    // the trolley: two stages, and the handle on the upper one
    tubes: [await join(TUBES.map(x => piece(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 18), { at: [x, -1.1, 0] }))), await join(TUBES.map(x => piece(new THREE.CylinderGeometry(0.074, 0.074, 2.2, 18), { at: [x, -1.1, 0], tint: 0xf2efe8 })))],
    handle: await join([piece(rounded(2.22, 0.27, 0.3, 0.12, 5), { at: [0, 0.03, 0], tint: ink }), piece(rounded(0.42, 0.05, 0.13, 0.02), { at: [0, 0.17, 0], tint: 0x4a4546 })]),
  }
})

/** `pull`: 0 with the trolley pushed in, 1 with it all the way out. `plain`: it casts the shadow of a plain box, which is enough in a room and costs a quarter. */
export async function buildCase({ color = 0x86bdd6, metal = 0xd8d3c8, pull = 1, plain = false, turn = turns() } = {}) {
  const made = await shapes(turn), object = new THREE.Group(), body = new THREE.Group(), top = h / 2
  body.position.y = MIDDLE; object.add(body)
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.46, vertexColors: true })
  const steel = new THREE.MeshStandardMaterial({ color: metal, roughness: 0.36, metalness: 0.55, vertexColors: true })
  const rubber = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, vertexColors: true })
  const mesh = (g, material, to) => { const o = new THREE.Mesh(g, material); o.castShadow = o.receiveShadow = true; to.add(o); return o }

  const shell = mesh(made.shell, paint, body), metalwork = mesh(made.metalwork, steel, body)
  if (plain) {
    shell.castShadow = metalwork.castShadow = false
    const box = new THREE.Mesh(made.plain, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); box.castShadow = true; body.add(box)
  }
  mesh(made.trim, rubber, body)

  /* the trolley: two stages that slide, their lower ends hidden in the case */
  const stage = [new THREE.Group(), new THREE.Group()]
  stage.forEach((s, i) => { s.position.set(0, top, BACK); body.add(s); mesh(made.tubes[i], steel, s) })
  mesh(made.handle, rubber, stage[1])

  /* castors: one drawing for all four */
  const wheels = new THREE.InstancedMesh(made.castor, rubber, 4), swivel = [0.5, -0.4, 0.2, 2.6], q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0)
  wheels.castShadow = wheels.receiveShadow = true; wheels.frustumCulled = false; object.add(wheels)
  const place = () => { CASTORS.forEach(([x, z], i) => wheels.setMatrixAt(i, m4.compose(v3.set(x, 0, z), q.setFromAxisAngle(Y, swivel[i]), one))); wheels.instanceMatrix.needsUpdate = true }
  place()

  const box = (sx, sy, sz, y, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz)); o.position.set(0, y, z); o.visible = false; object.add(o); return o }
  const hit = [box(w, h + 0.5, d, MIDDLE - 0.25), box(2.3, PULL + 0.2, 0.4, WHEELS + h + PULL / 2, BACK)]

  let out = -1
  const api = {
    object, body, shell, paint, hit,
    get pull() { return out },
    set pull(v) {
      if (Math.abs(v - out) < 1e-5) return
      out = v
      const up = 0.17 + v * PULL
      stage[1].position.y = top + up; stage[0].position.y = top + Math.min(up - 0.12, 1.75)
      hit[1].scale.y = Math.max(0.05, v); hit[1].position.y = WHEELS + h + (PULL * v) / 2 + 0.1
    },
    /** Castors trail behind the way they are pushed. `turn`: how far the case has just turned; `x`, `z`: how far it has just rolled, in its own directions. */
    roll(turn, x = 0, z = 0) {
      let moved = false
      CASTORS.forEach(([cx, cz], i) => {
        const vx = x + turn * cz, vz = z - turn * cx, far = Math.hypot(vx, vz)
        if (far < 1e-5) return
        const goal = Math.atan2(-vz, vx), gap = Math.atan2(Math.sin(goal - swivel[i]), Math.cos(goal - swivel[i]))
        swivel[i] += gap * (1 - Math.exp(-far / TRAIL / 1.2)); moved = true
      })
      if (moved) place()
      return moved
    },
    dispose() { wheels.dispose(); for (const m of [paint, steel, rubber]) m.dispose() }, // the shapes belong to everyone
  }
  api.pull = pull
  return api
}
