// Night in the room, stop by stop. Outside it is the light of the last picture of the page. From the chair the eye gets used to the dark, some light comes in through the door behind it,
// and the desk lamp turns its head to what is being looked at.
import * as THREE from 'three'
import { ease, lerp, span } from '../gl/engine.js'
import { BLINK } from './flight.js'
import { LAST, STOPS } from './layout.js'

// `moon`, `sky`: the light from outside · `lamp`, `glow`, `cone`: the desk lamp, the air around it, and how wide it shines · `screen` · `door`, `tone`: the light through the door, and its colour
// `pose`: the joints of the lamp, in radians: lower arm, upper arm, head up and down, all of it round the clamp, head to the side
const NIGHT = {
  intro: { moon: 0.5, sky: 0.3, lamp: 230, glow: 30, cone: 1.3, screen: 40, door: 1.4, tone: 0xffe6d0, pose: [-0.5, 0.39, 0.16, -0.38, 0.19] },
  desk: { moon: 0.5, sky: 0.3, lamp: 165, glow: 17, cone: 1.3, screen: 40, door: 0.22, tone: 0xffd2a0, pose: [-0.42, 0.32, -0.01, 0.01, -0.3] },
  relief: { moon: 0.42, sky: 0.3, lamp: 300, glow: 8, cone: 0.9, screen: 30, door: 0.15, tone: 0xffd2a0, pose: [-0.05, 0.2, 0.81, -0.87, -0.3] },
  rushmore: { moon: 0.6, sky: 0.28, lamp: 230, glow: 10, cone: 0.62, screen: 12, door: 1.6, tone: 0xdfe6ff, pose: [-0.89, 0.08, 0.53, 0.17, -1.19] },
  viewer: { moon: 0.42, sky: 0.3, lamp: 110, glow: 10, cone: 1.1, screen: 40, door: 0.35, tone: 0xffd2a0, pose: [0, 0, 0, 0.03, -0.14] },
  keycap: { moon: 0.42, sky: 0.24, lamp: 130, glow: 10, cone: 0.6, screen: 14, door: 0.35, tone: 0xffd2a0, pose: [-0.92, 0.05, 0.24, 0.2, -0.82] },
  keychain: { moon: 0.42, sky: 0.26, lamp: 170, glow: 12, cone: 0.62, screen: 10, door: 0.6, tone: 0xfff0e0, pose: [-0.88, 0.09, 0.16, -0.02, 1.48] },
  graffiti: { moon: 0.6, sky: 0.32, lamp: 175, glow: 20, cone: 1.3, screen: 10, door: 1, tone: 0xffd2a0, pose: [-0.34, 0.62, -0.02, 1.18, 0.25] },
  out: { moon: 0.42, sky: 0.34, lamp: 175, glow: 22, cone: 1.3, screen: 40, door: 0, tone: 0xffd2a0, pose: [0, 0, 0, 0, 0] },
}
const RIGS = STOPS.map(s => NIGHT[s.id]), rig = structuredClone(NIGHT.intro), tone = new THREE.Color(), other = new THREE.Color()

/** The light at `u`, somewhere between two stops. Behind closed eyes it changes at once. */
export function rigAt(u) {
  let i = Math.min(Math.floor(u), STOPS.length - 2), f = u - i
  if (i === 0) f = u < BLINK ? 0 : 1; else f = i === LAST ? ease(span(f, 0, 0.6)) : ease(f)
  const a = RIGS[i], b = RIGS[i + 1]
  for (const k in rig) if (typeof a[k] === 'number') rig[k] = lerp(a[k], b[k], f)
  rig.outside = u < BLINK; rig.tone = tone.set(a.tone).lerp(other.set(b.tone), f)
  a.pose.forEach((x, n) => { rig.pose[n] = lerp(x, b.pose[n], f) })
  return rig
}
