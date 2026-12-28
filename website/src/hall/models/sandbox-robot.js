// Delivery robot sandbox: the robot, half a unit long. A small sister of the one that shows visitors round the building (hall/robot.js): orange, black face, two white eyes, six wheels, and a flag.
// Against the houses it is far too large. At its right size nobody would find it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { tint } from '../../desk/craft.js'

export const ORANGE = '#ff4a1c'
const DEEP = '#ea3c10', INK = '#1a1411', WHITE = '#fffaf0'
export const LONG = 0.5, WIDE = 0.34, SLOT = 0.272 // one on top of another: how much higher the next one stands

/** A block with cut corners that gets narrower towards its foot. `rings`: [height, how much smaller all round]. */
function block(w, d, cut, rings, color) {
  const pos = [], ring = ([y, by]) => { const x = w / 2 - by, z = d / 2 - by, c = Math.max(0.004, cut - by * 0.6); return [[-x + c, z], [x - c, z], [x, z - c], [x, -z + c], [x - c, -z], [-x + c, -z], [-x, -z + c], [-x, z - c]].map(p => [p[0], y, p[1]]) }, all = rings.map(ring)
  for (let k = 1; k < all.length; k++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, [a, b, c, e] = [all[k - 1][i], all[k - 1][j], all[k][j], all[k][i]]; pos.push(...a, ...b, ...c, ...a, ...c, ...e) }
  const top = all.at(-1); for (let i = 1; i < 7; i++) pos.push(...top[0], ...top[i], ...top[i + 1])
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return tint(g, color)
}
const plain = (g, color, x, y, z, tilt = 0) => { if (tilt) g.rotateX(tilt); g.translate(x, y, z); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return tint(g, color) }

/** `fine`: false for the one that is seen from another room: its colours in the right places, and no more. */
export function robotShape(fine = true) {
  if (!fine) {
    const parts = [plain(new THREE.BoxGeometry(0.25, 0.16, 0.42), DEEP, 0, 0.13, 0), plain(new THREE.BoxGeometry(0.285, 0.05, 0.445), ORANGE, 0, 0.245, 0), plain(new THREE.PlaneGeometry(0.2, 0.075), INK, 0, 0.158, 0.215)]
    for (const x of [-1, 1]) for (const z of [-0.155, 0, 0.155]) parts.push(plain(new THREE.CircleGeometry(0.064, 8).rotateY(x * Math.PI / 2), INK, x * 0.15, 0.064, z), plain(new THREE.CircleGeometry(0.03, 5).rotateY(x * Math.PI / 2), WHITE, x * 0.156, 0.064, z))
    return mergeGeometries(parts)
  }
  const parts = [
    block(0.27, 0.43, 0.05, [[0.06, 0.035], [0.13, 0], [0.205, 0]], DEEP), block(0.25, 0.41, 0.05, [[0.2, 0], [0.222, 0]], INK),
    block(0.285, 0.445, 0.055, [[0.218, 0.006], [0.23, 0], [0.252, 0.004], [0.27, 0.03]], ORANGE), //                                                 the lid
    plain(new THREE.PlaneGeometry(0.11, 0.075).rotateX(-Math.PI / 2), WHITE, 0.035, 0.2715, -0.09), //                                                a delivery note
    plain(new THREE.BoxGeometry(0.2, 0.075, 0.02), INK, 0, 0.158, 0.212), plain(new THREE.BoxGeometry(0.235, 0.024, 0.036), WHITE, 0, 0.09, 0.205), // face and bumper
  ]
  for (const x of [-1, 1]) {
    parts.push(plain(new THREE.CircleGeometry(0.02, 8), WHITE, x * 0.048, 0.16, 0.2232))
    for (const z of [-0.155, 0, 0.155]) parts.push(plain(new THREE.CylinderGeometry(0.064, 0.064, 0.05, 11).rotateZ(Math.PI / 2), INK, x * 0.145, 0.064, z), plain(new THREE.CircleGeometry(0.03, 8).rotateY(x * Math.PI / 2), WHITE, x * 0.1712, 0.064, z))
  }
  return mergeGeometries(parts)
}

/** The flag, from the lid upwards; its foot is where it stands on the robot. */
export function flagShape() {
  const cloth = new THREE.BufferGeometry(), a = [0, 0.33, 0], b = [0, 0.19, 0], c = [0, 0.262, -0.21], t = 0.004, side = (x, l) => l.flatMap(p => [p[0] + x, p[1], p[2]])
  cloth.setAttribute('position', new THREE.Float32BufferAttribute([...side(t, [a, b, c].reverse()), ...side(-t, [a, b, c])], 3)); cloth.computeVertexNormals()
  return mergeGeometries([plain(new THREE.BoxGeometry(0.013, 0.34, 0.013), INK, 0, 0.17, 0), tint(cloth, ORANGE)])
}
export const FLAG = [-0.1, 0.262, -0.16]
