// What the camera sees from where it stops: where a place in a room is on the screen, and the other way round. The titles, the numbers and the robot are put where they can be seen from there.
import * as THREE from 'three'
import { settle } from '../../gl/framing.js'
import { pose } from '../flight.js'
import { ROOM } from '../layout.js'

export const LIFT = 0.04 // paint off the wall

const eye = new THREE.PerspectiveCamera(), v = new THREE.Vector3(), o = new THREE.Vector3()
/** The camera as it stands at a stop. The two that follow go by it. */
export function standAt(stop, st) { settle(eye, pose(stop, st), { ...st, aspect: st.w / st.h }); return eye }
/** Where a place in a room is on the screen, in px. */
export const onScreen = (r, x, y, z, st) => { v.set(r.at[0] + x, r.at[1] + y, z).project(eye); return [(v.x + 1) / 2 * st.w, (1 - v.y) / 2 * st.h] }
/** The place on the back wall, or on the left one, that is seen at a point of the screen. */
export function onWall(r, [px, py], st, side = false) {
  v.set(px / st.w * 2 - 1, 1 - py / st.h * 2, 0.5).unproject(eye); o.copy(eye.position); v.sub(o)
  const t = side ? (r.at[0] - ROOM.w / 2 + LIFT - o.x) / v.x : (-ROOM.d / 2 + LIFT - o.z) / v.z
  return [o.x + v.x * t, o.y + v.y * t, o.z + v.z * t]
}
