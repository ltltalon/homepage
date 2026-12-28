// The mouse under Talon's right hand. It follows the visitor's pointer a little, its wheel turns with the page, and it gives when pressed.
import * as THREE from 'three'
import { damp } from '../../gl/engine.js'
import { paint } from '../kit.js'

const W = 0.34, L = 0.57, H = 0.35, FOOT = 0.03

const bend = (a, k) => Math.sign(a) * Math.abs(a) ** k
/** A pebble, highest a little behind the middle. `s`: 0 on top … 1 at the rim, `a`: the direction. */
function point(s, a, lift = 0) {
  const c = bend(Math.cos(a), 0.84), z = bend(Math.sin(a), 0.84) * s, x = c * s * (1 + 0.05 * z - 0.07 * (1 - z * z))
  return [x * W, FOOT + (H - FOOT) * Math.sqrt(Math.max(0, 1 - s ** 3.1)) * (1 - 0.3 * ((z - 0.22) / 1.22) ** 2) + lift, z * L]
}
function shell(rings = 16, seg = 48) {
  const pos = [...point(0, 0)], index = []
  for (let j = 1; j <= rings; j++) for (let i = 0; i < seg; i++) pos.push(...point(Math.sin(j / rings * Math.PI / 2) ** 0.8, i / seg * Math.PI * 2))
  for (let i = 0; i < seg; i++) index.push(0, 1 + (i + 1) % seg, 1 + i)
  for (let j = 0; j < rings - 1; j++) for (let i = 0; i < seg; i++) { const a = 1 + j * seg + i, b = 1 + j * seg + (i + 1) % seg; index.push(a, b, a + seg, b, b + seg, a + seg) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals()
  return g
}
/** The height of the shell over a place, so that lines can be drawn on it. */
function over(x, z) {
  let s = 0, d = 1; const a = Math.atan2(bend(z / L, 1 / 0.84), bend(x / W, 1 / 0.84))
  for (let n = 0; n < 24; n++) { d /= 2; const p = point(s + d, a); if (Math.hypot(p[0], p[2]) < Math.hypot(x, z)) s += d }
  return point(s, a)[1]
}
/** A thin line along the surface. */
function seam(path, w) {
  const pos = [], index = []
  path.forEach(([x, z], i) => {
    const [ax, az] = path[Math.max(0, i - 1)], [bx, bz] = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2
    for (const k of [-1, 1]) pos.push(x + nx * k, over(x + nx * k, z + nz * k) + 0.0025, z + nz * k)
    if (i) { const n = i * 2; index.push(n - 2, n - 1, n, n - 1, n + 1, n) }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals()
  return g
}

export default async ({ calm }) => {
  const object = new THREE.Group(), body = new THREE.Group(), top = new THREE.Group(); object.add(body); body.add(top); top.position.z = L * 0.5
  body.scale.setScalar(1.25)
  const white = paint(0xf4efe6, { rough: 0.38 }), dark = paint(0x2a2421, { rough: 0.7, side: THREE.DoubleSide })
  const add = (g, m, to = top) => { const o = new THREE.Mesh(g, m); if (to === top) o.position.z = -L * 0.5; o.castShadow = o.receiveShadow = true; to.add(o); return o }
  add(shell(), white)
  const line = n => [...Array(n + 1).keys()].map(i => i / n)
  add(seam(line(20).map(t => [0, -L * (0.985 - t * 1.237)]), 0.016), dark)
  add(seam(line(28).map(t => { const x = (t * 2 - 1) * W * 0.9; return [x, L * 0.252 + x * x * 0.35] }), 0.016), dark)
  add(seam(line(12).map(t => [0, -L * (0.71 - t * 0.38)]), 0.085), dark)
  const base = new THREE.CylinderGeometry(1, 0.97, 0.03, 40).scale(W * 0.95, 1, L * 0.97).translate(0, 0.016, 0); add(base, dark, body)
  const wheel = add(new THREE.TorusGeometry(0.069, 0.045, 12, 32).rotateY(Math.PI / 2), paint('orange', { rough: 0.55 })); wheel.position.set(0, over(0, -L * 0.521) - 0.048, -L * 0.521 - L * 0.5)
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.046, 0.006, 0.009), dark, 16), m = new THREE.Matrix4(), r = new THREE.Matrix4()
  for (let i = 0; i < 16; i++) ribs.setMatrixAt(i, m.makeTranslation(0, 0.114, 0).premultiply(r.makeRotationX(i / 16 * Math.PI * 2)))
  wheel.add(ribs)
  let was = null, give = 0, gone = 0
  return {
    object,
    update(st) {
      if (st.u > 0.9 && !st.ending) {
        gone += Math.abs(st.slide.x - body.position.x) + Math.abs(st.slide.z - body.position.z)
        body.position.x = st.slide.x; body.position.z = st.slide.z
      }
      const down = st.drag?.on && st.u > 0.8 ? 1 : 0
      give = calm ? down : damp(give, down, 26, st.dt); top.rotation.x = -give * 0.045
      if (was !== null) wheel.rotation.x += (st.u - was) * 7
      was = st.u
      if (gone < 0.02) return false
      gone = 0
      return true
    },
    tap: () => true,
  }
}
