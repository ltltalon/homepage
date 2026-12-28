// What the three models at the scale of a city share (sandbox, Sihui Tracks, Meet Me in the Middle): one mesh made of many materials, light and shade for a model that opens,
// thin things that lie on a shaded surface and borrow its light, and trees for the plain version. The other half of it is models/hall/sihui-tracks/city.py.
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { stuff } from './shelf.js'

/* ---------- one mesh, many materials ---------- */

/** What a point is made of, by the number the file keeps in its vertex colour. The list is the same as TONES in city.py. */
const TONES = ['card', 'grey', 'bass', 'walnut', 'moss', 'soil', 'ink', 'metal', 'accent', 'pane', 'rail', 'joint', 'edge', 'dark', 'light', 'plank', 'paving', 'blue', 'block', 'grey2', 'joint2']
const TINT = {
  card: '#efebe2', grey: '#b3afa6', bass: '#dcbd8f', walnut: '#644737', moss: '#7d8f58', soil: '#8b6a50', ink: '#1a1411', metal: '#a3a5a6', // as on the shelf
  pane: '#6f6b64', rail: '#d3cec4', joint: '#d9d3c7', edge: '#9b968c', dark: '#3f332b', light: '#ffffff', plank: '#c3a883', paving: '#a19a8f', blue: '#4aa3c4', block: '#c0bcb2', grey2: '#a8a49b', joint2: '#b9b4a9',
}
const c = new THREE.Color()
export const linear = color => { c.set(color); return [c.r, c.g, c.b] }

/** Turns the numbers into colours. `tint`: whatever differs from the list above; `accent` always has to be given. */
export function dye(mesh, tint) {
  const g = mesh.geometry = mesh.geometry.clone(), from = g.attributes.color, to = new Float32Array(from.count * 3), all = TONES.map(n => linear(tint[n] ?? TINT[n] ?? '#ff00ff'))
  for (let i = 0; i < from.count; i++) to.set(all[Math.round(from.getX(i) * 255)], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(to, 3))
  return mesh
}

/* ---------- light and shade, closed and opened ---------- */

const ONE = /texture2D\( ?aoMap, vAoMapUv ?\)\.r/g, TWO = 'mix(texture2D(aoMap, vAoMapUv).r, texture2D(aoMap, vAoMapUv).g, uOpen)'

/** A material from the shelf whose picture of light and shade holds two states of the model, red for closed and green for opened. `open`: { value: 0–1 }. */
export function twice(name, open, options) {
  const m = stuff(name, options) // nobody else has this picture, so nobody else has this material
  if (m.userData.open) return m
  const before = m.onBeforeCompile, key = m.customProgramCacheKey()
  m.userData.open = open
  m.onBeforeCompile = (sh, renderer) => {
    before.call(m, sh, renderer); sh.uniforms.uOpen = open
    sh.fragmentShader = 'uniform float uOpen;\n' + sh.fragmentShader.replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment).replace(ONE, TWO)
  }
  m.customProgramCacheKey = () => key + ' twice'
  return m
}

/** Where a level surface of a mesh lies in the picture of light and shade: (x, z) → uv. For things that are drawn on it later and should be as light or dark as it is. `y`: its height. */
export function chart(mesh, y) {
  const { position: p, uv, normal } = mesh.geometry.attributes, index = mesh.geometry.index, at = k => index.getX(k); let best = 0, map = null
  for (let k = 0; k < index.count; k += 3) {
    const [a, b, d] = [at(k), at(k + 1), at(k + 2)]
    if (Math.abs(p.getY(a) - y) > 0.004 || normal.getY(a) < 0.9 || Math.abs(p.getY(b) - y) > 0.004) continue
    const x1 = p.getX(b) - p.getX(a), z1 = p.getZ(b) - p.getZ(a), x2 = p.getX(d) - p.getX(a), z2 = p.getZ(d) - p.getZ(a), size = Math.abs(x1 * z2 - x2 * z1)
    if (size <= best) continue
    best = size; const det = x1 * z2 - x2 * z1, [u0, v0] = [uv.getX(a), uv.getY(a)], [u1, v1, u2, v2] = [uv.getX(b) - u0, uv.getY(b) - v0, uv.getX(d) - u0, uv.getY(d) - v0], x0 = p.getX(a), z0 = p.getZ(a)
    map = (x, z) => { const s = ((x - x0) * z2 - (z - z0) * x2) / det, t = ((z - z0) * x1 - (x - x0) * z1) / det; return [u0 + u1 * s + u2 * t, v0 + v1 * s + v2 * t] }
  }
  return map
}

/** Where in that picture one finds a certain light, 0–1 for closed and for opened: its corner holds a chart of all of them. */
export const spot = (closed, opened) => [31 / 32 + (3 + 10 * closed) / 512, (13 - 10 * opened) / 512]

/* ---------- things the page draws itself ---------- */

/** Collects flat faces for one mesh, with colours. `light(x, z, y)`: where a point finds its light in the picture (see `chart` and `spot`); can be changed on the way. */
export function sheet() {
  const pos = [], nor = [], col = [], uv = [], idx = []; let n = 0
  const self = {
    light: null,
    get count() { return n },
    /** four corners, counter-clockwise from outside */
    quad(q, color, half) {
      const [a, b, , d] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1
      for (const p of q) { pos.push(...p); nor.push(m[0] / l, m[1] / l, m[2] / l); col.push(...color); if (self.light) uv.push(...self.light(p[0], p[2], p[1])) }
      idx.push(n, n + 1, n + 2); if (!half) idx.push(n, n + 2, n + 3)
      n += 4; return self
    },
    /** three corners, counter-clockwise from outside */
    tri(q, color) { self.quad([...q, q[2]], color, 1); return self },
    /** an upright bar around (x, z), without its underside */
    bar(x, z, w, d, y0, y1, color) {
      const a = w / 2, b = d / 2, r = [[x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b]]
      r.forEach((p, i) => { const q = r[(i + 1) % 4]; self.quad([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], color) })
      return self.quad(r.map(p => [p[0], y1, p[1]]), color)
    },
    /** a band along a line, `w` wide, lying on `y`; with `h` it stands up like a rail */
    band(line, w, y, color, h = 0) {
      const side = line.map((_, k) => { const a = line[Math.max(k - 1, 0)], b = line[Math.min(k + 1, line.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2] })
      for (let i = 1; i < line.length; i++) {
        const [p, q, s, t] = [line[i - 1], line[i], side[i - 1], side[i]], R = [[p[0] + s[0], y + h, p[1] + s[1]], [q[0] + t[0], y + h, q[1] + t[1]]], L = [[q[0] - t[0], y + h, q[1] - t[1]], [p[0] - s[0], y + h, p[1] - s[1]]], low = v => [v[0], y, v[2]]
        self.quad([...R, ...L], color)
        if (h) { self.quad([low(R[0]), low(R[1]), R[1], R[0]], color); self.quad([low(L[0]), low(L[1]), L[1], L[0]], color) }
      }
      return self
    },
    geometry() {
      const g = new THREE.BufferGeometry(), set = (name, list, k) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, k))
      set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); if (uv.length) set('uv', uv, 2)
      g.setIndex(idx); return g
    },
  }
  return self
}

/* ---------- trees ---------- */

let tuft
/** Trees for the plain version: each where `trees()` puts the fine one, as high, as wide and as green, but all of one shape with 80 triangles, drawn in one go. So nobody sees the fine ones take over. */
export function tufts(...groups) {
  if (!tuft) {
    const ball = new THREE.IcosahedronGeometry(1, 1); ball.deleteAttribute('uv'); ball.deleteAttribute('normal'); tuft = mergeVertices(ball)
    const p = tuft.attributes.position, shade = new Float32Array(p.count * 3), n = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      n.fromBufferAttribute(p, i); const lump = Math.sin(n.x * 3.6 + 1) * Math.sin(n.y * 4.6 + 1.7) * Math.sin(n.z * 3.9 + 2.3), r = 0.365 * (1 + lump * 0.34), k = THREE.MathUtils.clamp(0.74 + 0.34 * n.y + lump * 0.3, 0.2, 1.15)
      shade.set([k, k, k * 0.94], i * 3); p.setXYZ(i, n.x * r, n.y * r * (n.y < 0 ? 0.72 : 0.98) + 0.63, n.z * r) // the shape and the shades of the tree on the shelf
    }
    tuft.setAttribute('color', new THREE.BufferAttribute(shade, 3)); tuft.computeVertexNormals()
  }
  const all = groups.flatMap(g => g.children), one = new THREE.InstancedMesh(tuft, all[0].material, all.reduce((n, m) => n + m.count, 0)), at = new THREE.Matrix4(); let n = 0
  for (const m of all) for (let i = 0; i < m.count; i++, n++) { m.getMatrixAt(i, at); one.setMatrixAt(n, at); m.getColorAt(i, c); one.setColorAt(n, c) }
  one.castShadow = one.receiveShadow = true; one.computeBoundingSphere(); return one
}

/* ---------- lines ---------- */

/** A smooth line through points in plan, with points at even distances of about `step`. Knows its length, and where one is after `s`. */
export function route(points, { step = 0.1, closed = false } = {}) {
  const flat = points.map(p => (p.length > 2 ? new THREE.Vector3(...p) : new THREE.Vector3(p[0], 0, p[1]))), curve = new THREE.CatmullRomCurve3(flat, closed, 'centripetal')
  curve.arcLengthDivisions = flat.length * 12; const length = curve.getLength(), n = Math.max(2, Math.round(length / step)), list = curve.getSpacedPoints(n).map(p => [p.x, p.y, p.z])
  /** writes the place after `s` into `out`: { x, y, z, a } — `a` is the direction, turned from +z towards +x */
  const at = (s, out = {}) => {
    const v = (closed ? ((s % length) + length) % length : Math.min(Math.max(s, 0), length)) / length * n, i = Math.min(Math.floor(v), n - 1), f = v - i, p = list[i], q = list[i + 1]
    out.x = p[0] + (q[0] - p[0]) * f; out.y = p[1] + (q[1] - p[1]) * f; out.z = p[2] + (q[2] - p[2]) * f
    const b = list[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)], d = list[closed ? (i + 2) % n : Math.min(i + 2, n)]; out.a = Math.atan2(d[0] - b[0], d[2] - b[2])
    return out
  }
  return { length, list, plan: list.map(p => [p[0], p[2]]), at }
}

/** The parts of a line that lie on the board. */
export function onBoard(line, hx = 15, hz = 9) {
  const out = []; let cur = []
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]; let t0 = 0, t1 = 1
    for (const [k, lim] of [[0, hx], [1, hz]]) for (const s of [1, -1]) { const d = s * (b[k] - a[k]), r = lim - s * a[k]; if (Math.abs(d) < 1e-9) { if (r < 0) t0 = 2 } else if (d > 0) t1 = Math.min(t1, r / d); else t0 = Math.max(t0, r / d) }
    if (t0 >= t1) { if (cur.length > 1) out.push(cur); cur = []; continue }
    const p = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    if (!cur.length) cur.push(p(t0))
    cur.push(p(t1)); if (t1 < 1) { out.push(cur); cur = [] }
  }
  if (cur.length > 1) out.push(cur)
  return out
}
