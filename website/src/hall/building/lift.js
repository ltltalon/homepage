// The lift: a cabin of glass that hangs on four ropes, and the weight that goes up when it goes down.
import * as THREE from 'three'
import { BUILT, LIFT, ROOM } from '../layout.js'
import { TOP, bars } from './steel.js'

const storey = ROOM.h + BUILT.slab, { w, d, h } = LIFT

/** `look`: the materials: steel, glass, floor, glow. Back: `object` and `move(y)`, the height of the cabin's floor. */
export function lift(look) {
  const object = new THREE.Group(), cabin = new THREE.Group(), geometry = a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3)); g.setIndex(new THREE.BufferAttribute(a.index, 1)); return g }
  const add = (to, make, mat, shadow) => { const s = bars(); make(s); const m = new THREE.Mesh(geometry(s.done()), mat); m.castShadow = m.receiveShadow = !!shadow; to.add(m); return m }
  const x = w / 2, z = d / 2, t = 0.3
  add(cabin, ({ box, rod }) => {
    for (const a of [-x, x - t]) for (const b of [-z, z - t]) box(a, 0, b, a + t, h, b + t)
    box(-x, -0.9, -z, x, -0.12, z); box(-x, h, -z, x, h + 0.7, z)
    for (const b of [-0.9, 0.9 - t]) box(-x + 1, h + 0.7, b, x - 1, h + 2, b + t) // the beam the ropes hold it by
    rod([-x + 0.8, 9.4, -z + 0.7], [x - 0.7, 9.4, -z + 0.7], 0.2, 6, true); rod([x - 0.7, 9.4, -z + 0.7], [x - 0.7, 9.4, z - 0.7], 0.2, 6, true) // something to hold on to
    box(-x + 0.5, 8.6, -z + 0.4, -x + 1.7, 13.2, -z + 0.62)
  }, look.cabin, true)
  add(cabin, ({ box }) => box(-x, -0.12, -z, x, 0, z), look.floor, true)
  add(cabin, ({ box }) => box(-x + 1.2, h - 0.14, -z + 1.2, x - 1.2, h - 0.04, z - 1.2), look.glow)
  add(cabin, ({ face }) => { face([0, 0, 1], [-x + t, 0, z - 0.1], [x - t, 0, z - 0.1], [x - t, h, z - 0.1], [-x + t, h, z - 0.1]); face([0, 0, 1], [-x + t, 0, -z + 0.1], [x - t, 0, -z + 0.1], [x - t, h, -z + 0.1], [-x + t, h, -z + 0.1]); face([-1, 0, 0], [x - 0.1, 0, -z + t], [x - 0.1, 0, z - t], [x - 0.1, h, z - t], [x - 0.1, h, -z + t]) }, look.glass)
  const ropes = add(object, ({ rod }) => { for (const a of [-0.45, 0.45]) for (const b of [-0.3, 0.3]) rod([a, 0, b], [a, 1, b], 0.07, 4) }, look.steel)
  const weight = add(object, ({ box }) => box(-0.45, -6, -4, 0.45, 6, 4), look.steel), line = add(object, ({ rod }) => { for (const b of [-0.3, 0.3]) rod([0, 0, b], [0, 1, b], 0.07, 4) }, look.steel)
  cabin.position.set(LIFT.x, 0, LIFT.z); ropes.position.set(LIFT.x, 0, LIFT.z); weight.position.set(LIFT.shaft[1] - 1.25, 0, LIFT.z); line.position.copy(weight.position)
  object.add(cabin)
  let at = null
  return {
    object,
    move(y) {
      if (y === at) return false
      at = y; cabin.position.y = y
      ropes.position.y = y + h + 2; ropes.scale.y = Math.max(0.1, TOP + 2.2 - ropes.position.y)
      weight.position.y = storey + 8 - y; line.position.y = weight.position.y + 6; line.scale.y = Math.max(0.1, TOP + 2 - line.position.y)
      return true
    },
  }
}
