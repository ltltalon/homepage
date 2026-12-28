// The building's own coordinates, the same as in models/hall/in-water/build.py. In metres: u from the inner face of the south block to the north, e from the east front to the west, h up from the square.
import * as THREE from 'three'

export const M = 0.24 // one metre, in units of the room
const MID = 29.5, FRONT = 8.8, TOP = 1.2
export const X = u => (u - MID) * M, Y = h => TOP + h * M, Z = e => FRONT - (e + 6) * M
export const at = (u, e, h) => new THREE.Vector3(X(u), Y(h), Z(e))
export const HIGH = 20, SHADE = 12.6, WAVE = 13.3, BACK = 67.33, WATER = -0.42

/** Files keep positions as small whole numbers around the middle of each part. Here they become real ones, in the coordinates of whatever the part hangs in. */
export function settle(o) {
  o.updateMatrix(); const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrix).toArray(a, i * 3)
  o.geometry = o.geometry.clone(); o.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere()
  o.position.setScalar(0); o.scale.setScalar(1)
  return o
}
