// The room in numbers. It is a studio under the roof, built like an architect's model and sawn open towards the visitor:
// the left end and the front are cuts; the right wall is cut low in front, so that the sun and the eye get in.
import * as THREE from 'three'
import { FLOOR, WALL } from '../layout.js'

export const ROOM = {
  left: -13.2, right: 15.6, back: WALL, front: 12.4,
  wall: 1.4, slab: 1.7, plank: 0.2, //  how thick walls and floor are; the planks lie on the slab
  top: 15, slope: 0.3, eave: 2.2, //    height of the ceiling at the back wall, how much it falls per unit, and where the saw went through the roof
  deck: 0.72, roof: 0.96, rafter: 0.72, // the roof: its lower layers, all of its layers, and how far the rafters hang into the room
  low: -1.2, end: 9.6, //               the right wall in front of the roof: how high it still is, and where it stops
}
const R = ROOM
/** Height of the ceiling, which is the underside of the boards on the rafters. */
export const ceiling = z => R.top - R.slope * (z - R.back)

/** The window in the back wall: [left, right, bottom, top]. Seen from every stop, its blue keeps clear of the words and the bar. */
export const WINDOW = [7.9, 12.4, 0.9, 6.6]
/** How deep in the wall its frame sits. */
export const FRAME = WALL - 0.92
/** The skylight on the slope: [left, right], and how far from the back wall it begins and ends, measured level. The sun carries it onto the wall above the words. */
export const SKYLIGHT = { x: [-1.3, 6.3], z: [1.2, 3.9] }

/** Upright and as narrow as this, the screen shows the whole roof when he sits down. There the words stand on the blue above it, everywhere else on the wall. */
export const slim = (w, h) => w / h < 0.72

/** Outermost corners of the model, for the camera. */
export const CORNERS = (() => {
  const out = [], low = FLOOR - R.plank - R.slab, V = (...p) => out.push(new THREE.Vector3(...p))
  for (const x of [R.left, R.right + R.wall]) {
    for (const z of [R.back - R.wall, R.front]) V(x, low, z)
    for (const z of [R.back - R.wall, R.eave]) V(x, ceiling(z) + R.roof, z)
  }
  return out
})()
/** The roof as it shows from the chair, as [y, z]. `RIM`: what hangs lowest, the ends of the rafters or the ceiling at the back wall; `RIDGE`: what stands highest, the ridge or the open pane of the skylight. */
export const RIM = [[ceiling(R.eave) - R.rafter, R.eave], [R.top, R.back]], RIDGE = [[16.7, R.back - R.wall - 0.28], [17, -0.28]]
