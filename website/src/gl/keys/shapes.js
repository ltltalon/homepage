// Shapes that boxes and cylinders cannot make, for the keyboard and the bag: a skin over a row of outlines, a tube along a line.
// Every mesh made here carries its own colour, metalness and roughness in its vertices, so that a whole object can share one material.
import * as THREE from 'three'

/** A rounded rectangle seen from above, as [x, z] points. `n`: steps per corner. `mx`, `mz`: steps along the sides, for shapes that bend there. */
export function outline(w, d, r, n = 4, mx = 1, mz = 1) {
  const pts = [], cx = w / 2 - r, cz = d / 2 - r
  const corner = (x, z, a) => { for (let i = 0; i <= n; i++) { const t = a + (i / n) * Math.PI / 2; pts.push([x + Math.cos(t) * r, z + Math.sin(t) * r]) } }
  const side = (m, a, b) => { for (let i = 1; i < m; i++) pts.push([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m]) }
  corner(cx, cz, 0); side(mx, [cx, d / 2], [-cx, d / 2])
  corner(-cx, cz, Math.PI / 2); side(mz, [-w / 2, cz], [-w / 2, -cz])
  corner(-cx, -cz, Math.PI); side(mx, [-cx, -d / 2], [cx, -d / 2])
  corner(cx, -cz, Math.PI * 1.5); side(mz, [w / 2, -cz], [w / 2, cz])
  return pts
}

/** A skin over a list of rings, from the bottom up; every ring is the same number of [x, y, z]. `close`: a point that shuts the top. */
export function skin(rings, close) {
  const n = rings[0].length, p = rings.flat(2), index = []
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + (i + 1) % n
    index.push(a, a + n, b, b, a + n, b + n)
  }
  if (close) { const c = p.length / 3, a = (rings.length - 1) * n; p.push(...close); for (let i = 0; i < n; i++) index.push(a + i, c, a + (i + 1) % n) }
  return solid(p, index)
}

export function solid(position, index) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** A round tube along a row of points. `radius`: a number, or a function of 0–1. `loop`: the end meets the start. */
export function tube(points, radius, sides = 6, { loop = false, flat = 1 } = {}) {
  const P = points.map(q => new THREE.Vector3(...q)), n = P.length, at = typeof radius === 'function' ? radius : () => radius
  const T = P.map((_, i) => P[loop ? (i + 1) % n : Math.min(n - 1, i + 1)].clone().sub(P[loop ? (i - 1 + n) % n : Math.max(0, i - 1)]).normalize())
  // carry one side vector along the line, so that the tube never twists
  let u = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
  const position = [], index = [], v = new THREE.Vector3()
  P.forEach((p, i) => {
    u = u.clone().addScaledVector(T[i], -u.dot(T[i])).normalize(); v.crossVectors(T[i], u)
    const r = at(i / (n - 1))
    for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2, c = Math.cos(a) * r * flat, s = Math.sin(a) * r; position.push(p.x + u.x * c + v.x * s, p.y + u.y * c + v.y * s, p.z + u.z * c + v.z * s) }
  })
  for (let i = 0; i < (loop ? n : n - 1); i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides, j = ((i + 1) % n) * sides; index.push(a, b, j + k, b, j + (k + 1) % sides, j + k) }
  if (!loop) for (const [i, turn] of [[0, 1], [n - 1, 0]]) for (let k = 1; k < sides - 1; k++) index.push(i * sides, i * sides + (turn ? k + 1 : k), i * sides + (turn ? k : k + 1))
  return solid(position, index)
}

const c = new THREE.Color()
/** Paints a mesh. `shade(x, y, z)`: how much light reaches a point, 0–1; it stands in for the shadow in narrow gaps. */
export function coat(g, color, { metal = 0, rough = 0.6, shade } = {}) {
  const p = g.attributes.position, n = p.count, color3 = new Float32Array(n * 3), mr = new Float32Array(n * 2)
  c.set(color)
  for (let i = 0; i < n; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; color3.set([c.r * k, c.g * k, c.b * k], i * 3); mr[i * 2] = metal; mr[i * 2 + 1] = rough }
  g.setAttribute('color', new THREE.BufferAttribute(color3, 3)); g.setAttribute('_mr', new THREE.BufferAttribute(mr, 2))
  return g
}

/** The material for all of that. */
export function coated(options = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...options })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 _mr; varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = _mr;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMR;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;')
  }
  m.customProgramCacheKey = () => 'coated'
  return m
}

/** A mesh out of a file, as plain numbers in the space of `root`: packed files keep their vertices in small integers with the scale on the node. */
export function unpack(mesh, root, keep = ['position', 'normal', 'color', '_mr']) {
  const from = mesh.geometry, g = new THREE.BufferGeometry(), m = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld)
  for (const k of keep) {
    const a = from.attributes[k]; if (!a) continue
    const size = Math.min(a.itemSize, 3), out = new Float32Array(a.count * size)
    for (let i = 0; i < a.count; i++) for (let j = 0; j < size; j++) out[i * size + j] = a.getComponent(i, j)
    g.setAttribute(k, new THREE.BufferAttribute(out, size))
  }
  if (from.index) g.setIndex([...from.index.array])
  return g.applyMatrix4(m)
}
