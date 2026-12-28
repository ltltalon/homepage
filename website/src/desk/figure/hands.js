// Talon's own hands, as he sees them: they finish a line on the keyboard, then the right one goes to the mouse and follows the visitor's pointer.
import * as THREE from 'three'
import { calm, clamp, damp, lerp } from '../../gl/engine.js'
import { PLACE } from '../layout.js'
import { loadArms } from './model.js'
import { spring, typeFingers, facePalm } from './motion.js'
import { createRig } from './rig.js'

const V = (...a) => new THREE.Vector3(...a)
const SIZE = 0.89 // a figure has big hands; from inside they should not hide the desk
// wrists, in figure space (see figure.js: the seat is the origin)
const KEYS = { at: V(1.52, 3.574, -3.391), bend: V(0.8, -1, 0) }
const LETTERS = [.273, .432, .413, .498, .616]
const GRIP = [.24, .207, .206, .441, .618]
// The mouse slides in its slightly rotated slot. Convert its displacement
// to the chair axes before aiming the wrist.
const YAW = THREE.MathUtils.degToRad(PLACE.mouse.turn)
const C = Math.cos(YAW), S = Math.sin(YAW)
const MOUSE = { at: V(PLACE.mouse.at[0] + .305, 3.296, PLACE.mouse.at[2] - 7.4 + 1.445), bend: V(0.9, -0.8, 0) }
const AWAY = { at: V(2.1, 0.9, -1.4), bend: V(1, -0.4, 0.4) }
const flip = p => ({ at: V(-p.at.x, p.at.y, p.at.z), bend: V(-p.bend.x, p.bend.y, p.bend.z) })
const POSES = { R: { keys: KEYS, mouse: MOUSE, away: AWAY }, L: { keys: flip(KEYS), away: flip(AWAY) } }

export async function createHands() {
  const { object, joints } = await loadArms(), rig = createRig(object, joints)
  const here = { L: spring(0, 90, 0.86), R: spring(0, 110, 0.84) }, over = spring(0, 70, 0.9), click = spring(0, 900, 0.7)
  const at = V(), bend = V(), palm = new THREE.Quaternion(), was = V()
  let type = 0
  object.visible = false; object.scale.setScalar(SIZE)
  rig.seated(); joints.root.position.z += .785
  rig.turn('body', .106)
  for (const s of ['L', 'R']) joints['hand' + s].scale.set(.83, .84, .8)
  const flex = new Float32Array(5)
  const poses = {}
  for (const s of ['L', 'R']) {
    poses[s] = {}
    for (const [name, p] of Object.entries(POSES[s])) {
      poses[s][name] = { ...p, at: p.at.clone().divideScalar(SIZE), palm: facePalm(new THREE.Quaternion(), s === 'R' ? 1 : -1, name === 'away' ? .28 : name === 'mouse' ? -.224 : -.118, name === 'mouse' ? .048 : 0) }
    }
  }
  return {
    object,
    /** `show`: 1 while they are on the desk · `there`: they have been on it all along, instead of coming up from below · `mouse`: 1 with the right hand on the mouse · `slide`: how far the mouse has been pushed · `press`: 1 while its button is down. */
    update({ t, dt, show, there, mouse, slide, press }) {
      if (!object.visible && !show) return false
      if (!object.visible) { object.visible = true; for (const k of ['L', 'R']) { here[k].x = calm || there ? 1 : 0; here[k].v = 0 } over.x = mouse; type = calm ? 0 : 1 }
      here.R.to(show, dt); here.L.to(show, dt); over.to(mouse, dt); click.to(press, dt)
      if (!show && here.L.x < 0.02 && here.R.x < 0.02) { object.visible = false; return true }
      type = damp(type, mouse > 0.5 || calm ? 0 : 1, 7, dt)
      for (const s of ['L', 'R']) {
        const p = poses[s], k = s === 'R' ? 1 : -1, h = here[s].x, beat = t * (s === 'R' ? 11.3 : 9.7)
        at.copy(p.away.at).lerp(p.keys.at, h); bend.copy(p.away.bend).lerp(p.keys.bend, h); palm.copy(p.away.palm).slerp(p.keys.palm, h)
        at.y += Math.sin(Math.PI * clamp(h)) * 0.55 // up over the edge of the desk, then down
        at.y += type * .011 * Math.sin(beat) + (calm ? 0 : Math.sin(t * 1.7) * .008); at.x += type * .071 * Math.sin(t * 2.7 + k)
        if (s === 'R' && over.x > 0.001) {
          const o = over.x * h
          at.lerp(p.mouse.at, o); bend.lerp(p.mouse.bend, o); palm.slerp(p.mouse.palm, o)
          at.y += Math.sin(Math.PI * clamp(over.x)) * .76
          at.x += (slide.x * C + slide.z * S) * o / SIZE
          at.z += (slide.z * C - slide.x * S) * o / SIZE
        }
        rig.reach(s, at, bend, palm)
        const o = s === 'R' ? over.x : 0
        typeFingers(t, k, type * .25, flex, LETTERS)
        // Raise the knuckles, then drop the fingertips onto the letter rows.
        // On the mouse the two outer fingers curl around the far edge.
        for (let i = 0; i < 5; i++) {
          const button = GRIP[i] + (i === 1 ? .012 * click.x : 0)
          flex[i] = lerp(.13, lerp(flex[i], button, o), h)
        }
        rig.fingers(s, flex, lerp(-.081, -.14, o))
        if (s === 'R') {
          const thumb = joints.f0R.position.copy(rig.rest.f0R.p)
          thumb.x -= .181 * o * h
          thumb.z -= .012 * o * h
          rig.turn('f4R', 0, lerp(.117, .52, o), flex[4])
        }
      }
      // The right hand finishes last in the loop. Ignore small tapping arcs.
      if (was.distanceToSquared(at) < .052 && Math.abs(here.L.v) < .05 && Math.abs(over.v) < .05) return false
      was.copy(at)
      return true
    },
  }
}

