// Tools for the small things in the room: boxes with soft edges, bent tubes, flat rings,
// everything of one kind merged into a single mesh with its colours in the vertices, so that a piece costs a few draw calls at most.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { ready, scout } from '../gl/engine.js'
import { air } from '../gl/turns.js'
import { PAINT, paint } from './kit.js'

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color()

/** Moves, turns (degrees) and scales a geometry, and colours it. Returns it, ready to be merged. */
export function put(geo, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, color, shade = 0 } = {}) {
  const s = Array.isArray(scale) ? scale : [scale, scale, scale]
  geo.applyMatrix4(m4.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...turn.map(THREE.MathUtils.degToRad))), new THREE.Vector3(...s)))
  if (color !== undefined) tint(geo, color, shade)
  return geo
}
/** `shade`: darker (−) or lighter (+) than the colour itself. */
export function tint(geo, color, shade = 0) {
  c.set(PAINT[color] ?? color); if (shade) c.offsetHSL(0, 0, shade)
  const n = geo.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return geo
}

/** A box with soft edges, standing on y = 0. */
export function box(w, h, d, o = {}, r = 0.03, seg = 1) {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
  if (o.stand !== false) g.translate(0, h / 2, 0)
  return put(g, o)
}
/** A round thing standing on y = 0, from its outline: [radius, height] from the bottom up. */
export const turned = (outline, o = {}, seg = 28) => put(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), seg), o)
/** The same outline with rounded corners: a smooth line through the points, `n` steps between two of them. */
export const smooth = (outline, n = 5) => new THREE.SplineCurve(outline.map(p => new THREE.Vector2(...p))).getPoints((outline.length - 1) * n).map(p => [p.x, p.y])
/** A cylinder with a soft rim. */
export const drum = (r, h, o = {}, rim = 0.02, seg = 28) => turned([[0, 0], [r - rim, 0], [r - rim * 0.3, rim * 0.3], [r, rim], [r, h - rim], [r - rim * 0.3, h - rim * 0.3], [r - rim, h], [0, h]], o, seg)

/** A tube along points. */
export function tube(points, radius, { closed = false, seg = points.length * 8, sides = 10, tension = 0.5, ...o } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', tension)
  return put(new THREE.TubeGeometry(curve, seg, radius, sides, closed), o)
}

/** Outline of a rectangle with round corners, for `slab`. */
export function plate(w, d, r, seg = 6) {
  const s = new THREE.Shape(), x = w / 2, y = d / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5)
  return s
}

/** A flat outline [[x, y], …] given a thickness, with a small bevel. It lies on y = 0, with the outline's y pointing away from us. */
export function slab(outline, h, { holes = [], bevel = 0.012, steps = 1, curve = 8, ...o } = {}) {
  const drawn = outline instanceof THREE.Shape, s = drawn ? outline : new THREE.Shape(outline.map(p => new THREE.Vector2(...p)))
  if (!drawn) s.holes = holes.map(hole => new THREE.Path(hole.map(p => new THREE.Vector2(...p))))
  const g = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, steps, curveSegments: curve })
  g.translate(0, 0, bevel); g.rotateX(-Math.PI / 2)
  return put(g, o)
}

/** All of these as one mesh in one material. Colours come from the vertices. */
export function mesh(geos, material = paint(0xffffff, { rough: 0.78, vertexColors: true }), { cast = true, receive = true } = {}) {
  const list = [geos].flat(Infinity).filter(Boolean).map(g => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'color', ...(material.map ? ['uv'] : [])].includes(k)) x.deleteAttribute(k); return x })
  const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], material)
  m.castShadow = cast; m.receiveShadow = receive
  return m
}

/** A value on a spring: `x` goes to `to`. `f`: how often it would swing per second, `z`: 1 stops without swinging, less swings. */
export function spring(f = 3, z = 0.5, x = 0) {
  return {
    x, v: 0, to: x,
    step(dt) {
      const w = f * Math.PI * 2
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 240) { const h = Math.min(left, 1 / 240); this.v += (w * w * (this.to - this.x) - 2 * z * w * this.v) * h; this.x += this.v * h }
      return this.x
    },
    get still() { return Math.abs(this.v) < 0.002 && Math.abs(this.to - this.x) < 0.0006 },
  }
}

/** Always the same row of chance numbers, so that books and leaves stand the same way on every visit. */
export function dice(seed = 1) {
  return (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647) }
}

/** Where the pointer's ray meets the plane that faces +z at depth `z` of `object`, in its own coordinates. */
const ray = new THREE.Raycaster(), flat = new THREE.Plane(), n = new THREE.Vector3(), p0 = new THREE.Vector3(), hitPoint = new THREE.Vector3()
/** What of `list` is under the pointer, if anything. */
export function under(st, list) { ray.setFromCamera(st.pointer, st.camera); return ray.intersectObjects(list, false)[0]?.object ?? null }
export function touchAt(st, object, normal = [0, 0, 1], through = [0, 0, 0]) {
  ray.setFromCamera(st.pointer, st.camera)
  object.updateWorldMatrix(true, false)
  flat.setFromNormalAndCoplanarPoint(n.set(...normal).transformDirection(object.matrixWorld), p0.set(...through).applyMatrix4(object.matrixWorld))
  return ray.ray.intersectPlane(flat, hitPoint) ? object.worldToLocal(hitPoint) : null
}

/* ---------- what stands around in the room ---------- */
// The furnishings share one material. How metallic and how rough a part is stands in its vertices, wood and stone come from one picture drawn below,
// and how open a point lies is worked out once at the start. So a printer or a full shelf is one or two draws, however many parts it has.

/** A box with its edges broken: flat faces stay flat, and the narrow bevel catches the light. 44 triangles. `cuts`: how often its faces are divided, for soft shade on a large one. Its middle is at 0. */
export function brick(w, h, d, r = 0.02, cuts = [1, 1, 1]) {
  const half = [w / 2, h / 2, d / 2], g = new THREE.BoxGeometry(w, h, d, ...cuts), p = g.attributes.position, nor = g.attributes.normal, index = [...g.index.array], rims = new Map(), corners = new Map()
  const into = (map, key, value) => { if (!map.has(key)) map.set(key, []); map.get(key).push(value) }
  r = Math.min(r, ...half.map(x => x * 0.98))
  const v = i => [p.getX(i), p.getY(i), p.getZ(i)], face = i => [nor.getX(i), nor.getY(i), nor.getZ(i)].findIndex(x => Math.abs(x) > 0.5)
  const was = Array.from({ length: p.count }, (_, i) => v(i))
  was.forEach((at, i) => {
    const a = face(i), edge = [0, 1, 2].filter(b => b !== a && Math.abs(Math.abs(at[b]) - half[b]) < 1e-6)
    for (const b of edge) { const [m, n] = [a, b].sort(), t = 3 - a - b; into(rims, [m, Math.sign(at[m]), n, Math.sign(at[n])].join(), { i, a, t: at[t] }) }
    if (edge.length === 2) into(corners, at.map(Math.sign).join(), i)
    p.setXYZ(i, ...at.map((x, b) => (edge.includes(b) ? Math.sign(x) * (half[b] - r) : x)))
  })
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3()
  /** A triangle that looks away from the middle, whichever way round it was given. */
  const out = (i, j, k, away) => { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, j).sub(A); C.fromBufferAttribute(p, k).sub(A); B.cross(C).dot(away) > 0 ? index.push(i, j, k) : index.push(i, k, j) }
  for (const [key, list] of rims) {
    const [m, sm, n, sn] = key.split(',').map(Number), away = new THREE.Vector3().setComponent(m, sm).setComponent(n, sn), row = a => list.filter(x => x.a === a).sort((x, y) => x.t - y.t).map(x => x.i), one = row(m), two = row(n)
    for (let i = 0; i < one.length - 1; i++) { out(one[i], one[i + 1], two[i + 1], away); out(one[i], two[i + 1], two[i], away) }
  }
  for (const [key, [i, j, k]] of corners) out(i, j, k, new THREE.Vector3(...key.split(',').map(Number)))
  g.setIndex(index); g.clearGroups()
  return g
}

/** Something turned on a lathe, from its outline [radius, height] from the bottom up. Long stretches keep their straight look and only the short ones between them are round. `arc`: part of a turn, in degrees. */
export function spun(outline, seg = 24, arc = 360) {
  const n = outline.length, turn = THREE.MathUtils.degToRad(arc), pos = [], nor = [], index = []
  const side = i => { const [x0, y0] = outline[i], [x1, y1] = outline[i + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1e-9; return [(y1 - y0) / l, -(x1 - x0) / l, l] }
  const normal = outline.map((_, i) => { let x = 0, y = 0; for (const j of [i - 1, i]) if (j >= 0 && j < n - 1) { const [a, b, l] = side(j); x += a * l * l; y += b * l * l } const l = Math.hypot(x, y) || 1; return [x / l, y / l] })
  for (let k = 0; k <= seg; k++) { const a = k / seg * turn, s = Math.sin(a), c0 = Math.cos(a); outline.forEach(([r, y], i) => { pos.push(r * s, y, r * c0); nor.push(normal[i][0] * s, normal[i][1], normal[i][0] * c0) }) }
  for (let k = 0; k < seg; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + n; if (outline[i][0] > 1e-6) index.push(a, b, a + 1); if (outline[i + 1][0] > 1e-6) index.push(b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index)
  return g
}
/** A round bar with a soft rim, standing on 0. */
export const peg = (r, h, seg = 16, rim = Math.min(r, h) * 0.18) => spun([[0, 0], [r - rim, 0], [r, rim], [r, h - rim], [r - rim, h], [0, h]], seg)

const up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3()
/** Turns something that stands on 0 so that it stands on `a` and points at `b`. */
export function aim(geo, a, b) { va.set(...a); vb.set(...b).sub(va).normalize(); return geo.applyMatrix4(m4.compose(va, q.setFromUnitVectors(up, vb), new THREE.Vector3(1, 1, 1))) }
/** A round bar from one point to another. */
export const bar = (a, b, r, seg = 8, rim) => aim(peg(r, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), seg, rim), a, b)
/** A wire along a row of points, with rounded corners of `bend`. */
export function wire(points, r, { bend = 0.1, sides = 6, closed = false, steps = 4 } = {}) {
  const P = points.map(x => new THREE.Vector3(...x)), n = P.length, line = []
  P.forEach((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) { line.push(p); return }
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n], k = Math.min(bend, p.distanceTo(a) * 0.49, p.distanceTo(b) * 0.49), from = p.clone().lerp(a, k / p.distanceTo(a)), to = p.clone().lerp(b, k / p.distanceTo(b))
    for (let s = 0; s <= steps; s++) { const t = s / steps; line.push(from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(to, t * t)) }
  })
  return along(line, r, sides, closed)
}
/** A tube through every one of these points, without a twist. `r`: its radius, or a function of 0–1. */
export function along(line, r, sides = 6, closed = false) {
  const n = line.length, at = typeof r === 'function' ? r : () => r, pos = [], nor = [], index = [], t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3()
  const way = i => t.copy(line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]).sub(line[closed ? (i + n - 1) % n : Math.max(0, i - 1)]).normalize()
  way(0); u.set(0, 1, 0); if (Math.abs(t.y) > 0.9) u.set(1, 0, 0)
  line.forEach((p, i) => {
    way(i); u.addScaledVector(t, -u.dot(t)).normalize(); s.crossVectors(t, u)
    const k = at(i / (n - 1))
    for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); nor.push(u.x * x + s.x * y, u.y * x + s.y * y, u.z * x + s.z * y); pos.push(p.x + nor.at(-3) * k, p.y + nor.at(-2) * k, p.z + nor.at(-1) * k) }
  })
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, k = ((i + 1) % n) * sides; index.push(a, b, k + j, b, k + (j + 1) % sides, k + j) }
  if (!closed) for (const [i, turn] of [[0, 1], [n - 1, 0]]) for (let j = 1; j < sides - 1; j++) index.push(i * sides, i * sides + (turn ? j + 1 : j), i * sides + (turn ? j : j + 1))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index)
  return g
}

/* ---------- its material ---------- */

/** The picture with everything that has a grain: wood in the upper half, 1 wide and 0.5 high, and below it eight samples of 0.25 each. */
const SAMPLES = ['ply', 'pages', 'terrazzo', 'marble', 'concrete', 'cork', 'cloth', 'steel']
let picture
function stuffs() {
  if (picture) return picture
  const W = 1024, cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }), roll = dice(17), HALF = W / 2, S = W / 4
  cv.width = cv.height = W; x.fillStyle = '#fff'; x.fillRect(0, 0, W, W)
  const inside = (left, top, w, h, draw) => { x.save(); x.beginPath(); x.rect(left, top, w, h); x.clip(); x.translate(left, top); draw(w, h); x.restore() }
  inside(0, 0, W, HALF, (w, h) => {
    x.fillStyle = '#f8f3ea'; x.fillRect(0, 0, w, h)
    for (let i = 0; i < 330; i++) {
      const y = roll(0, h), a = roll(0.5, 5), k = Math.ceil(roll(0, 2)), at = roll(0, 6.28), dark = roll()
      x.strokeStyle = `rgba(${roll(118, 156) | 0},${roll(80, 108) | 0},${roll(40, 66) | 0},${0.03 + dark * dark * 0.12})`; x.lineWidth = 0.6 + roll() * roll() * 5
      x.beginPath(); for (let u = 0; u <= w; u += 32) x.lineTo(u, y + Math.sin(u / w * 6.2832 * k + at) * a); x.stroke()
    }
  })
  const dots = (n, tones, lo, hi, w) => { for (let i = 0; i < n; i++) { x.fillStyle = tones[roll(0, tones.length) | 0]; const r = roll(lo, hi); x.beginPath(); x.ellipse(roll(0, w), roll(0, w), r, r * roll(0.5, 1), roll(0, 3), 0, 7); x.fill() } }
  const DRAW = {
    ply: w => { for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#c69a68' : '#f6e7cc'; x.fillRect(0, i * w / 9, w, w / 9 + 1) } for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(90,60,30,${roll(0.03, 0.14)})`; x.fillRect(roll(0, w), roll(0, w), roll(4, 40), 1.2) } },
    pages: w => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for (let i = 0; i < 64; i++) { x.fillStyle = `rgba(110,95,70,${roll(0.05, 0.3)})`; x.fillRect(0, i * 4 + roll(0, 2), w, roll(0.6, 1.6)) } },
    terrazzo: w => { x.fillStyle = '#efeae0'; x.fillRect(0, 0, w, w); dots(210, ['#8d9a94', '#c8b49a', '#6d6f73', '#d9cdbb', '#a99a88'], 3, 13, w) },
    marble: w => { x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, w, w); for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(92,100,108,${roll(0.06, 0.42)})`; x.lineWidth = roll(0.8, 5); let a = roll(-40, w), b = 0; x.beginPath(); x.moveTo(a, b); while (b < w) { a += roll(-9, 26); b += roll(8, 26); x.lineTo(a, b) } x.stroke() } },
    concrete: w => { x.fillStyle = '#eceae6'; x.fillRect(0, 0, w, w); dots(260, ['rgba(120,120,118,.10)', 'rgba(255,255,255,.35)'], 4, 26, w); dots(50, ['rgba(60,60,60,.5)'], 0.8, 2.6, w) },
    cork: w => { x.fillStyle = '#e8d2b0'; x.fillRect(0, 0, w, w); dots(900, ['rgba(120,76,40,.45)', 'rgba(255,240,214,.6)', 'rgba(170,118,70,.5)'], 1.5, 6, w) },
    cloth: w => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { x.fillStyle = `rgba(70,62,50,${((i + j) % 2 ? 0.05 : 0.17) + roll(0, 0.05)})`; x.fillRect(i * 4, j * 4, 3.4, 3.4) } },
    steel: w => { x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, w, w); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(${roll() > 0.5 ? '40,44,48' : '255,255,255'},${roll(0.03, 0.2)})`; x.fillRect(0, roll(0, w), w, roll(0.5, 1.6)) } },
  }
  SAMPLES.forEach((name, i) => inside((i % 4) * S, HALF + (i >> 2) * S, S, S, DRAW[name]))
  picture = new THREE.CanvasTexture(cv); picture.colorSpace = THREE.SRGBColorSpace; picture.wrapS = THREE.RepeatWrapping; picture.anisotropy = 8
  return picture
}

/**
 * Where on that picture a part lies. `wood`: the way its grain runs, 'x', 'y' or 'z'. `of`: one of the samples, laid flat on every side.
 * `stack`: [axis, thickness] for something in layers, plywood or the pages of a book: the sides show the edges of the layers, and the faces are plain, or wood.
 */
function lay(geo, { wood, of, stack, grain = 1, shift = 0 }) {
  const p = geo.attributes.position, nor = geo.attributes.normal, uv = new Float32Array(p.count * 2).fill(-1), within = z => Math.min(0.99, Math.max(0.01, z)), axis = k => 'xyz'.indexOf(k)
  if (wood || of) for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)], face = [nor.getX(i), nor.getY(i), nor.getZ(i)].map(Math.abs), a = face.indexOf(Math.max(...face)), [m, n] = [0, 1, 2].filter(k => k !== a)
    const sample = (s, t) => { const k = SAMPLES.indexOf(of); uv[i * 2] = ((k % 4) + within(s)) / 4; uv[i * 2 + 1] = 0.5 - ((k >> 2) + within(t)) / 4 }
    if (stack && a !== axis(stack[0])) sample(0.5 + at[[m, n].find(k => k !== axis(stack[0]))] * grain * 0.3, 0.5 + at[axis(stack[0])] / stack[1])
    else if (of && !stack) sample(0.5 + at[m] * grain, 0.5 + at[n] * grain)
    else if (wood) { const g = axis(wood), u = a === g ? m : g, w = a === g ? n : [m, n].find(k => k !== g); uv[i * 2] = at[u] * 0.11 * grain + shift; uv[i * 2 + 1] = 0.55 + (((at[w] * 0.055 * grain + shift * 0.37) % 0.4) + 0.4) % 0.4 }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/**
 * A finished part: `put`, and what it is made of. `metal`, `rough`: 0–1. `lamp`: 1–4, one of the lights of the material, see `ware`.
 * `wood`, `of`, `stack`, and `grain`, how large the pattern is, and `shift`, where in it this part begins: see `lay`.
 */
export function part(geo, { metal = 0, rough = 0.62, lamp = 0, wood, of, stack, grain, shift, color = 0xffffff, ...o } = {}) {
  if (!geo.index) { for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k); geo = mergeVertices(geo) }
  lay(geo, { wood, of, stack, grain, shift })
  put(geo, { ...o, color: geo.attributes.color ? undefined : color })
  const n = geo.attributes.position.count, mr = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { mr[i * 2] = lamp ? 1 + lamp : metal; mr[i * 2 + 1] = rough }
  geo.setAttribute('_mr', new THREE.BufferAttribute(mr, 2))
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'uv', '_mr'].includes(k)) geo.deleteAttribute(k)
  return geo
}
/** The same move for many finished parts. */
export const set = (parts, o) => [parts].flat(Infinity).filter(Boolean).map(g => put(g, o))
/** Many parts as one. */
export const whole = (...parts) => mergeGeometries(parts.flat(Infinity).filter(Boolean))

/** The material of all that. `glow`: four colours, black at first; a part with `lamp: 1` shines in the first of them. */
export function ware(options = {}) {
  const glow = [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)), m = new THREE.MeshStandardMaterial({ vertexColors: true, map: stuffs(), ...options })
  m.userData.glow = glow
  m.onBeforeCompile = s => {
    s.uniforms.uGlow = { value: glow }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 _mr; varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = _mr;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMR; uniform vec3 uGlow[4];')
      .replace('#include <map_fragment>', 'vec4 grain = texture2D(map, vMapUv); if (vMapUv.y > -0.5) diffuseColor.rgb *= grain.rgb;') // a part without a grain lies beside the picture
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x > 1.5 ? 0.0 : vMR.x;')
      .replace('#include <emissivemap_fragment>', 'if (vMR.x > 1.5) { totalEmissiveRadiance += diffuseColor.rgb * uGlow[int(vMR.x - 1.5)]; }')
  }
  m.customProgramCacheKey = () => 'ware'
  return m
}

/* ---------- its shade ---------- */

/** Directions spread evenly over the ball, in an order that is even already after the first few. */
const spot = i => { let f = 0, d = 0.5; for (let k = i + 1; k; k >>= 1) { f += d * (k & 1); d /= 2 } const h = 1 - 2 * f, r = Math.sqrt(1 - h * h), t = i * 2.399963; return new THREE.Vector3(Math.cos(t) * r, h, Math.sin(t) * r) }
const D = 768 // how fine it looks
let shade
const shader = () => (shade ??= {
  seen: new THREE.WebGLRenderTarget(D, D, { depthTexture: new THREE.DepthTexture(D, D, THREE.UnsignedIntType) }),
  solid: new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }),
  look: new THREE.ShaderMaterial({
    uniforms: { eye: { value: new THREE.Matrix4() }, ray: { value: new THREE.Vector3() }, depth: { value: null }, off: { value: 0.03 }, sky: { value: 1 } },
    vertexShader: `attribute vec2 cell; uniform mat4 eye; uniform vec3 ray; uniform sampler2D depth; uniform float off, sky; varying vec2 v;
      void main() {
        float c = dot(normal, ray); vec4 p = eye * vec4(position + normal * off + ray * off * 0.5, 1.0); vec3 s = p.xyz * 0.5 + 0.5; float open = 0.0;
        for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 3 ? -0.7 : 0.7, i < 2 ? -0.7 : 0.7) / ${D}.0; open += step(s.z - 0.0006, texture2D(depth, s.xy + o).r) * 0.25; }
        float w = max(c, 0.0) * sky; v = vec2(open * w, w); gl_Position = vec4(cell, 0.0, 1.0); gl_PointSize = 1.0;
      }`,
    fragmentShader: 'varying vec2 v; void main() { gl_FragColor = vec4(v, 0.0, 1.0); }',
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false,
  }),
  done: new THREE.ShaderMaterial({
    uniforms: { sum: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D sum; varying vec2 v; void main() { vec2 s = texture2D(sum, v).rg; gl_FragColor = vec4(vec3(s.g > 0.0 ? s.r / s.g : 1.0), 1.0); }',
  }),
  full: new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))),
})
const tools = new Set()
/** Asks for its programs before the first part is there, see `scout`. */
export function askShaded(renderer) {
  const { solid, look, done, full } = shader(), some = new THREE.PlaneGeometry().deleteAttribute('uv').setAttribute('cell', new THREE.Float32BufferAttribute(8, 2))
  scout(renderer, tools).render(new THREE.Group().add(new THREE.Mesh(some, solid), new THREE.Points(some, look), new THREE.Mesh(full.geometry, done)))
}
/**
 * Works out how open every vertex lies, by looking at these parts from many sides, and darkens their colours by it. They have to stand where they belong.
 * `walls`: large faces nearby that take light away, as [middle, normal, size]. `dark`: what is left in the deepest corner. `only`: the parts to darken, if not all.
 */
export async function shaded(renderer, parts, { walls = [], dark = 0.32, looks = 72, only = parts, power = 1 } = {}) {
  await ready(renderer, tools); await air()
  const bare = g => { const b = new THREE.BufferGeometry(); b.setAttribute('position', g.attributes.position); b.setAttribute('normal', g.attributes.normal); b.setIndex(g.index); return b }
  const body = mergeGeometries(parts.map(bare)), mine = mergeGeometries(only.map(bare)), n = mine.attributes.position.count, W = 256, H = Math.ceil(n / W), cell = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { cell[i * 2] = ((i % W) + 0.5) / W * 2 - 1; cell[i * 2 + 1] = (Math.floor(i / W) + 0.5) / H * 2 - 1 }
  mine.setAttribute('cell', new THREE.BufferAttribute(cell, 2)); mine.setIndex(null); body.computeBoundingSphere()
  const { center, radius } = body.boundingSphere
  const { seen, solid, look, done, full } = shader(), near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }
  const sum = new THREE.WebGLRenderTarget(W, H, { ...near, type: THREE.HalfFloatType }), out = new THREE.WebGLRenderTarget(W, H, near)
  const room = new THREE.Scene(), dots = new THREE.Scene(), last = new THREE.Scene(), points = new THREE.Points(mine, look), eye = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0, radius * 4)
  const block = new THREE.Mesh(body, solid); block.frustumCulled = points.frustumCulled = full.frustumCulled = false
  room.add(block); dots.add(points); full.material = done; last.add(full)
  for (const [at, normal, size] of walls) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), solid); m.position.set(...at); m.lookAt(va.set(...at).add(vb.set(...normal))); room.add(m) }
  const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), clear = renderer.autoClear, color = renderer.getClearColor(new THREE.Color())
  renderer.autoClear = false; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(sum); renderer.clear()
  look.uniforms.off.value = radius * 0.004; look.uniforms.depth.value = seen.depthTexture
  for (let i = 0; i < looks; i++) {
    const d = spot(i), flat = Math.abs(d.y) > 0.95
    eye.position.copy(center).addScaledVector(d, radius * 2); eye.up.set(0, flat ? 0 : 1, flat ? 1 : 0); eye.lookAt(center); eye.updateMatrixWorld()
    for (const w of room.children) if (w !== block) w.visible = i % 2 === 1 // a pale wall gives back half of the light it takes away
    renderer.setRenderTarget(seen); renderer.clear(); renderer.render(room, eye)
    look.uniforms.eye.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); look.uniforms.ray.value.copy(d); look.uniforms.sky.value = 0.6 + 0.4 * Math.max(0, d.y)
    renderer.setRenderTarget(sum); renderer.render(dots, eye)
  }
  done.uniforms.sum.value = sum.texture; renderer.setRenderTarget(out); renderer.render(last, eye)
  renderer.setRenderTarget(target); renderer.setClearColor(color, alpha); renderer.autoClear = clear
  const px = new Uint8Array(W * H * 4); await renderer.readRenderTargetPixelsAsync(out, 0, 0, W, H, px)
  let k = 0
  for (const g of only) { const a = g.attributes.color.array, count = g.attributes.position.count; for (let i = 0; i < count; i++, k++) { const f = dark + (1 - dark) * (px[k * 4] / 255) ** power; a[i * 3] *= f; a[i * 3 + 1] *= f; a[i * 3 + 2] *= f } }
  sum.dispose(); out.dispose(); body.dispose(); mine.dispose(); for (const m of room.children) if (m !== block) m.geometry.dispose()
  return parts
}

/* ---------- its moving parts ---------- */

/**
 * Things that move on their own, all in one draw. `parts`: { name: { geo, at, under } }: the geometry where it stands at rest, the point it turns around, and the part it hangs on.
 * `room`: how far they get from where they rest; as long as that is out of the picture nothing is drawn.
 * Move `node(name)`, an Object3D that is at rest with its rotation at zero, and call `follow()`.
 */
export function puppet(parts, material, { cast = true, receive = true, room = 0.6 } = {}) {
  const names = Object.keys(parts), geos = names.map(k => parts[k].geo), count = f => geos.reduce((s, g) => s + f(g), 0)
  const mesh = new THREE.BatchedMesh(names.length, count(g => g.attributes.position.count), count(g => g.index.count), material), nodes = {}, root = new THREE.Object3D(), at = k => parts[k].at ?? [0, 0, 0]
  names.forEach((k, i) => { const g = geos[i].clone().translate(...at(k).map(x => -x)); mesh.addInstance(mesh.addGeometry(g)); g.dispose(); nodes[k] = new THREE.Object3D() })
  for (const k of names) { const up = parts[k].under, from = up ? at(up) : [0, 0, 0]; nodes[k].position.set(...at(k).map((x, i) => x - from[i])); nodes[k].userData.home = nodes[k].position.clone(); (up ? nodes[up] : root).add(nodes[k]) }
  mesh.sortObjects = mesh.perObjectFrustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = receive
  const follow = () => { root.updateMatrixWorld(true); names.forEach((k, i) => mesh.setMatrixAt(i, nodes[k].matrixWorld)) }
  follow(); mesh.computeBoundingSphere(); mesh.boundingSphere.radius += room
  return { mesh, follow, node: k => nodes[k], show: (k, on) => mesh.setVisibleAt(names.indexOf(k), on) }
}

/** A soft shadow under something that does not stay where it is, for the room works out its own only once. It lies at y = 0 and fades out `reach` from the middle, or from a line along z that is `long`. */
export function smudge(reach, { long = 0, dark = 0.42 } = {}) {
  const n = x => x.toFixed(4), m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; void main() { float k = smoothstep(${n(reach)}, ${n(reach * 0.26)}, length(vec2(v.x, max(0.0, abs(v.y) - ${n(long / 2)})))); gl_FragColor = vec4(0.05, 0.03, 0.02, ${n(dark)} * k * k); }`,
  }), o = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, long + reach * 2).rotateX(-Math.PI / 2), m)
  o.raycast = () => {}
  return o
}

/** The part of the room a piece may take (its row in PLACE), as a box. */
export const extent = ({ at, turn, size: [w, h, d], wall }) => new THREE.Box3(new THREE.Vector3(-w / 2, wall ? -h / 2 : 0, wall ? 0 : -d / 2), new THREE.Vector3(w / 2, wall ? h / 2 : h, wall ? d : d / 2)).applyMatrix4(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)).setPosition(...at))
const sight = new THREE.Frustum(), pv = new THREE.Matrix4()
/** Whether some of that box is in the picture. `st.seen` asks for the ball around it, and says yes much earlier. */
export const sees = (st, box) => sight.setFromProjectionMatrix(pv.multiplyMatrices(st.camera.projectionMatrix, st.camera.matrixWorldInverse)).intersectsBox(box)

/** Something for the pointer to touch, that nobody sees. `name` comes back as `hit.object.userData.name`. */
export function feel(name, [w, h, d], at, turn = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(0xffffff)); m.position.set(...at); m.rotation.y = turn; m.visible = false; m.userData.name = name
  return m
}
