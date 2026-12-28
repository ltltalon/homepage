// Small geometry helpers for the room. Shapes are collected per material and merged, so that a whole desk costs a handful of draw calls.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { brick } from '../craft.js'

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), tone = new THREE.Color()

/** A repeatable random number, so that the room looks the same on every visit. */
export const dice = (seed = 7) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

/** `at`: position, `turn`: rotation in degrees, `tint`: a grey (or a colour) multiplied over the material, `on`: the surface it lies in, for the contact shadows. */
export function createParts({ contact = null } = {}) {
  const bins = new Map()
  const put = (material, g, { at = [0, 0, 0], turn = [0, 0, 0], tint = 1, matrix, on } = {}) => {
    g = g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()])
    m4.compose(v3.set(...at), q4.setFromEuler(e3.set(...turn.map(THREE.MathUtils.degToRad))), one)
    g.applyMatrix4(matrix ? m4.premultiply(matrix) : m4)
    const n = g.attributes.position.count
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    if (!g.attributes.color) {
      typeof tint === 'number' && tint <= 1.5 ? tone.setRGB(tint, tint, tint) : tone.set(tint)
      const c = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { c[i * 3] = tone.r; c[i * 3 + 1] = tone.g; c[i * 3 + 2] = tone.b }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k)
    contact?.uv(g, on)
    if (!bins.has(material)) bins.set(material, [])
    bins.get(material).push(g)
    return g
  }
  return {
    put,
    box: (m, [w, h, d], o = {}) => put(m, o.r ? brick(w, h, d, o.r) : new THREE.BoxGeometry(w, h, d), o),
    rod: (m, r, h, o = {}) => put(m, new THREE.CylinderGeometry(o.top ?? r, r, h, o.seg ?? 20, 1, o.open ?? false), o),
    /** A tube through some points. */
    pipe: (m, pts, r, o = {}) => put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, o.type ?? 'centripetal'), o.seg ?? pts.length * 8, r, o.sides ?? 8), o),
    /** One mesh per material. */
    build({ cast = true, receive = true } = {}) {
      const group = new THREE.Group()
      for (const [material, list] of bins) {
        const mesh = new THREE.Mesh(mergeGeometries(list), material)
        mesh.castShadow = cast && !material.userData.noShadow; mesh.receiveShadow = receive
        group.add(mesh)
      }
      return group
    },
  }
}

/** Straight bar between two points. */
export function between(a, b, w, d = w, r = 0) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B)
  const g = r ? new RoundedBoxGeometry(w, l, d, 2, r) : new THREE.BoxGeometry(w, l, d)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()))
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)
}

/** Outline of a rectangle with round corners. */
export function rounded(w, d, r, n = 6) {
  const out = []
  for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= n; i++) { const t = (a + i / n * 90) * Math.PI / 180; out.push([sx * (w / 2 - r) + Math.cos(t) * r, sy * (d / 2 - r) + Math.sin(t) * r]) }
  return out
}

/** A flat outline [[x, y], …] pushed out along z, with a small bevel. */
export function plate(points, depth, bevel = 0, holes = []) {
  const path = pts => pts.map(([x, y]) => new THREE.Vector2(x, y))
  const s = new THREE.Shape(path(points))
  for (const h of holes) s.holes.push(new THREE.Path(path(h)))
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 12 })
  g.translate(0, 0, bevel)
  g.clearGroups()
  return g
}

/** A flat face through some points, counter-clockwise as you look at it. `across`, `along`: the directions of the texture, and how much of the room one repeat covers. */
export function face(points, { across = [1, 0, 0], along = [0, 1, 0], scale = 10 } = {}) {
  const pos = [], uv = [], put = p => { pos.push(...p); uv.push((p[0] * across[0] + p[1] * across[1] + p[2] * across[2]) / scale, (p[0] * along[0] + p[1] * along[1] + p[2] * along[2]) / scale) }
  for (let i = 1; i < points.length - 1; i++) { put(points[0]); put(points[i]); put(points[i + 1]) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals()
  return g
}
/** Six faces between two outlines of four points each: `a` in front, counter-clockwise, and `b` behind it. `skip`: faces nobody sees, by the names 'front', 'back', 0–3 for the sides. */
export function hexa(a, b, { skip = [], ...o } = {}) {
  const list = []
  if (!skip.includes('front')) list.push(face(a, o))
  if (!skip.includes('back')) list.push(face([b[3], b[2], b[1], b[0]], o))
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (!skip.includes(i)) list.push(face([a[i], b[i], b[j], a[j]], o)) }
  return mergeGeometries(list)
}
/** An outline that is pushed along a line: skirtings, rails, sills. `outline`: [[out of the wall, up], …] from the wall down and round to the wall again; `from`, `to`: points; `out`: which way is out of the wall. */
export function moulding(outline, from, to, out) {
  const at = (p, [o, u]) => [p[0] + out[0] * o, p[1] + u, p[2] + out[2] * o], along = [Math.sign(to[0] - from[0]), 0, Math.sign(to[2] - from[2])], list = []
  for (let i = 0; i < outline.length - 1; i++) list.push(face([at(from, outline[i]), at(to, outline[i]), at(to, outline[i + 1]), at(from, outline[i + 1])], { across: along }))
  list.push(face([...outline].reverse().map(p => at(from, p))), face(outline.map(p => at(to, p))))
  return mergeGeometries(list)
}
