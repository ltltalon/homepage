// The steel of the exhibition: stands, rails, hangers. One material for all of it; every piece carries its colour, and how rough it is, in its corners.
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

/** The paints: [colour, how rough]. The black steel is that of the desk (desk/room/furniture.js). */
export const BLACK = [0x1b1716, 0.42], ZINC = [0xb9b6ae, 0.38], RUBBER = [0x2a2523, 0.85], WHITE = [0xf4f0e8, 0.62]

const tone = new THREE.Color()
export function piece(g, [color, rough]) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3); tone.set(color)
  for (let i = 0; i < n; i++) tone.toArray(c, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('rough', new THREE.BufferAttribute(new Float32Array(n).fill(rough), 1))
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'rough'].includes(k)) g.deleteAttribute(k)
  return g.index ? g : mergeVertices(g)
}
/** A box with its edges taken off by `r`: 44 triangles. A round edge would take three times as many, and there are hundreds of these. */
export function chamfered(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2], at = [], nor = [], S = [-1, 1], a = new THREE.Vector3(), b = new THREE.Vector3()
  const on = (s, k) => half.map((v, i) => s[i] * (i === k ? v : v - r)) // a corner of the face that is square to axis k
  const tri = (p, q, t, n) => { a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); b.set(t[0] - p[0], t[1] - p[1], t[2] - p[2]); const out = a.cross(b).dot(b.set(...n)) > 0; at.push(...p, ...(out ? q : t), ...(out ? t : q)); for (let i = 0; i < 3; i++) nor.push(...n) }
  const quad = (p, q, t, u, n) => { tri(p, q, t, n); tri(p, t, u, n) }
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3, j = (k + 2) % 3, sign = (x, y, z) => { const s = []; s[k] = x; s[i] = y; s[j] = z; return s }
    for (const x of S) quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => on(sign(x, y, z), k)), sign(x, 0, 0))
    for (const y of S) for (const z of S) quad(on(sign(-1, y, z), i), on(sign(1, y, z), i), on(sign(1, y, z), j), on(sign(-1, y, z), j), sign(0, y * Math.SQRT1_2, z * Math.SQRT1_2))
  }
  for (const x of S) for (const y of S) for (const z of S) { const s = [x, y, z]; tri(on(s, 0), on(s, 1), on(s, 2), s.map(v => v / Math.sqrt(3))) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}
/** A box, its middle at x, y, z. The edges of the larger ones are broken. */
export const block = (look, w, h, d, x = 0, y = 0, z = 0, r = 0.05) => piece((Math.min(w, h, d) < 0.25 ? new THREE.BoxGeometry(w, h, d) : chamfered(w, h, d, Math.min(r, w / 2.1, h / 2.1, d / 2.1))).translate(x, y, z), look)

let paint
export function painted() {
  if (paint) return paint
  paint = new THREE.MeshStandardMaterial({ vertexColors: true })
  paint.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float rough; varying float vRough;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough = rough;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRough;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRough;')
  }
  return paint
}
