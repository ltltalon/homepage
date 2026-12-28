// Travel is a reversible function of the robot's stop progress. Local +Z
// points out of the cut in the building. The two landings deliberately differ:
// on a phone he must go round the left end of the table, never through it.
import * as THREE from 'three'
import { ease, lerp, span } from '../../gl/engine.js'
import { ROOMS } from '../layout.js'

const { PI, sin } = Math
const smooth = (v, a, b) => ease(span(v, a, b))
// Keep his face to the left of the canopy and courtyard, including when a
// room is still showing its full-height placeholder.
const mobileX = [-9.2, -10.6, -9.1, -12.36, -10.34, -9.06, -8.62, -13.05]
const up = new THREE.Vector3(0, 1, 0)
const side = new THREE.Quaternion().setFromAxisAngle(up, -PI / 2)

export function journey(robot, rider) {
  const rotation = new THREE.Quaternion(), at = new THREE.Vector3(), grip = new THREE.Vector3()
  const ride = { grip }
  const seat = robot.seat
  // The little flag is sprung independently of the lid. Read its actual
  // transform, so that the rider holds on even on the bends.
  const flag = seat.parent.children.find(o => o.isGroup && o.position.z < -1.5)
  return st => {
    const { u, portrait, leave } = st
    const bye = leave > 0 && u > 7.9 && robot.parked < 1
    const p = bye ? 1 : robot.parked, n = Math.max(0, Math.round(u) - 1)
    const [x, floor] = ROOMS[n].at
    const land = portrait ? .57 : .68
    const jump = span(p, .024, land), fly = 4 * jump * (1 - jump)
    const stride = span(p, land, 1), walk = smooth(stride, 0, .15) * (1 - smooth(stride, .82, 1))
    const step = sin(stride * PI * (portrait ? 6 : 2))
    const face = n === 5 || n === 6 ? .09 : .27
    // Side-saddle, with the shoes clear of the left pair of wheels.
    seat.getWorldQuaternion(rider.quaternion)
    rider.position.set(-1.18, .396, -.25).applyQuaternion(rider.quaternion).add(seat.getWorldPosition(at))
    rider.quaternion.multiply(side)
    if (flag) flag.localToWorld(grip.set(0, 1.46, 0))
    else seat.localToWorld(grip.set(-2.03, .98, -3.95))
    grip.sub(rider.position).applyQuaternion(rotation.copy(rider.quaternion).invert())

    if (p > 0) {
      const start = portrait ? (n === 5 ? -12.72 : -11.94) : n === 7 ? -16.1 : -16.9
      const stop = portrait ? mobileX[n] : n === 7 ? -15.65 : n === 3 ? -14.6 : -14.15
      const back = portrait ? (n === 5 ? -17.9 : -15.8) : n === 7 ? -17.55 : -13.5
      const approach = portrait ? smooth(stride, n === 5 ? .79 : .72, 1) : ease(stride)
      const along = portrait ? smooth(stride, 0, .83) : 1
      const toX = x + lerp(start, stop, approach)
      const toZ = lerp(3.6, back, along)
      // Lift the soles above the closed lid before turning across it.
      const arc = smooth(jump, .19, .93)
      const tuck = smooth(jump, 0, .31) * (1 - smooth(jump, .34, .81))
      rider.position.x = lerp(rider.position.x, toX, portrait ? smooth(jump, .207, .846) : arc)
      rider.position.z = lerp(rider.position.z, toZ, arc)
      rider.position.y = lerp(rider.position.y, floor, jump * jump) + (portrait ? 4.63 : 2.8) * fly + 3.18 * tuck + .21 * step * step * walk
      const towards = portrait ? lerp(-PI, face - 2 * PI, smooth(stride, .64, 1)) : lerp(1.42, face, ease(stride))
      rider.quaternion.slerp(rotation.setFromAxisAngle(up, towards), smooth(jump, .215, .94))
    }
    Object.assign(ride, {
      n, p, fly, walk, bye, sit: 1 - smooth(jump, .255, .87), present: smooth(stride, .65, 1),
      hold: 1 - smooth(jump, 0, .24), step: step * walk,
      lift: smooth(u, 4.17, 4.28) * (1 - smooth(u, 4.715, 4.83)), kick: sin(u * PI * 6) * .126, arch: 1 - smooth(u, .31, .66),
      land: sin(PI * span(p, land - .08, land + .09)),
    })
    return ride
  }
}

