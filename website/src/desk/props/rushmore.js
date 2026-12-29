// The crank toy on the desk. Take the handle and turn it: four heads go up and down, each a quarter turn after the last.
// The handle has weight. Let go and it runs on, slows down, swings back once or twice and hangs still. The pointer passing by is enough to
// set it swinging. Every now and then it turns by itself, so that nobody takes it for a statue.
import * as THREE from 'three'
import { clamp, easeIO } from '../../gl/engine.js'
import { toy } from '../../gl/toy.js'

const TAU = Math.PI * 2, FAST = 15 // the most it will spin, in radians per second
const REACH = 0.26 // from the shaft to the handle

export default async ({ calm, bring }) => {
  const object = new THREE.Group(), table = new THREE.Group()
  object.add(table)
  let now = await toy('rushmore-far')
  table.add(now.object)

  // what the pointer finds: the handle with some air around it, and the box
  const wheel = new THREE.Object3D(); wheel.position.set(1.43, now.shaft.position.y, 0); object.add(wheel)
  const blind = new THREE.MeshBasicMaterial(), proxy = (g, x, y, z, kind) => { const m = new THREE.Mesh(g, blind); m.position.set(x, y, z); m.visible = false; m.userData.kind = kind; object.add(m); return m }
  const round = new THREE.CylinderGeometry(0.46, 0.46, 0.62, 16); round.rotateZ(Math.PI / 2)
  const hit = [proxy(round, 1.5, now.shaft.position.y, 0, 'crank'), proxy(new THREE.BoxGeometry(2.86, 1.66, 1.04), -0.22, 0.83, 0, 'box')]

  async function detail() {
    const fine = await toy('rushmore-near')
    fine.object.visible = false; table.add(fine.object)
    await bring(fine.object)
    fine.turn(angle); table.remove(now.object); fine.object.visible = true; now = fine
  }

  /* ---------- turning ---------- */

  let angle = 0, speed = 0
  let grip = null // while held: { by: 'crank' | 'box', from, x } and the angle the hand asks for
  let motor = null, idle = 0, wait = 1.1, was = 0
  let alone = false, owed = false // it turns by itself · it has moved, and its shadow has not
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), axis = new THREE.Vector3(), centre = new THREE.Vector3(), p = new THREE.Vector3()

  // The camera sees the handle almost from the side, so it matters on which disc the hand is taken to move: the one through the point it took hold of.
  let gx = 1.52
  const from = new THREE.Vector3(), to = new THREE.Vector3()
  function takeHold(st) {
    const y = wheel.position.y - Math.cos(angle) * REACH, z = -Math.sin(angle) * REACH
    ray.setFromCamera(st.pointer, st.camera)
    ray.ray.distanceSqToSegment(object.localToWorld(from.set(1.4, y, z)), object.localToWorld(to.set(1.64, y, z)), undefined, p)
    gx = object.worldToLocal(p).x
  }
  /** Angle of the pointer around the shaft, on that disc. Null when the disc is seen too much from the side. */
  function hand(st) {
    ray.setFromCamera(st.pointer, st.camera)
    object.localToWorld(centre.set(gx, wheel.position.y, 0)); axis.set(1, 0, 0).transformDirection(object.matrixWorld)
    if (Math.abs(ray.ray.direction.dot(axis)) < 0.14) return null
    plane.setFromNormalAndCoplanarPoint(axis, centre)
    if (!ray.ray.intersectPlane(plane, p)) return null
    wheel.worldToLocal(p)
    return Math.hypot(p.y, p.z) < 0.03 ? null : Math.atan2(-p.z, -p.y) // the handle hangs straight down at zero
  }
  const near = (a, b) => a + TAU * Math.round((b - a) / TAU) // the same angle, as close to b as it gets

  // A finger that turns the handle goes up and down as well, and the page would take that for a swipe. While the handle is held, it does not get to see it.
  const mine = e => { if (grip?.by === 'crank') { e.stopPropagation(); if (e.cancelable) e.preventDefault() } }
  addEventListener('touchmove', mine, { capture: true, passive: false })

  let brushed = null // where on the disc the pointer was a frame ago, while it is over the handle
  /** The pointer brushes past the handle and takes it along a little. */
  function brush(st, dt) {
    const at = st.over && !calm ? hand(st) : null, r = at === null ? 0 : Math.hypot(p.y, p.z)
    if (at === null || r > 0.42) { brushed = null; return }
    if (brushed !== null) { const go = near(at, brushed) - brushed; if (Math.abs(near(at, angle) - angle) < 0.7 && Math.abs(go) < 1.5) { speed = clamp(speed + clamp(go, -0.4, 0.4) * 2.6, -4, 4); if (Math.abs(go) > 0.02) { motor = null; idle = 0; alone = false } } }
    brushed = at
  }

  return {
    object, hit, detail,
    press(h, st) {
      const by = h.object.userData.kind; if (by === 'crank') takeHold(st)
      const at = by === 'crank' ? hand(st) : null
      motor = null; alone = false
      grip = { by, x: st.drag.x, y: st.drag.y, from: angle, ask: angle, off: at === null ? 0 : near(at, angle) - angle }
      return true
    },
    release() { grip = null; idle = 0; wait = 7 },
    tap(h) {
      if (h.object.userData.kind !== 'crank') return false
      speed = clamp(speed + 11, -FAST, FAST); idle = 0; wait = 7; alone = false // enough to go over the top once or twice
      return true
    },
    update(st) {
      const dt = Math.min(st.dt, 1 / 30), before = angle
      if (st.focus > 0.97 && was <= 0.97) { idle = 0; wait = 0.7 } // says hello when the camera has settled
      was = st.focus
      if (grip) {
        const at = grip.by === 'crank' ? hand(st) : null
        // round and round with the handle; anywhere else on the toy, or on a small screen, a stroke to the side does it
        if (at !== null) { grip.ask = near(at - grip.off, grip.ask); grip.x = st.drag.x; grip.from = grip.ask } else grip.ask = grip.from + (st.drag.x - grip.x) * 0.02
        speed += ((grip.ask - angle) * 260 - speed * 30) * dt
      } else if (motor && (brush(st, dt), motor)) {
        motor.t += dt / motor.time
        const goal = motor.from + (motor.to - motor.from) * easeIO(clamp(motor.t))
        speed += ((goal - angle) * 160 - speed * 24) * dt
        if (motor.t >= 1.15) motor = null
      } else {
        brush(st, dt)
        speed -= 5.2 * Math.sin(angle) * dt // the weight of the handle
        speed *= Math.exp(-1.15 * dt); speed -= Math.sign(speed) * Math.min(Math.abs(speed), 0.35 * dt)
        if (!calm && st.seen && !st.ending && Math.abs(speed) < 0.02) idle += st.dt
        if (idle > wait) { idle = 0; wait = 7 + Math.random() * 5; alone = true; motor = { t: 0, time: 2.1, from: angle, to: near(0, angle) + TAU } }
      }
      speed = clamp(speed, -FAST * 1.6, FAST * 1.6)
      angle += speed * dt
      if (Math.abs(speed) < 0.004 && Math.abs(Math.sin(angle)) < 0.002 && !grip) { speed = 0 }
      const moved = Math.abs(angle - before) > 1e-5
      if (moved) {
        now.turn(angle)
        // turned fast, it rattles
        const shake = Math.min(1, (speed / FAST) ** 2)
        now.heads.forEach((h, i) => { h.rotation.z = 0.02 * shake * Math.sin(angle * 2.3 + i * 1.7) })
        table.position.y = 0.006 * shake * Math.abs(Math.sin(angle)); table.rotation.z = 0.0022 * shake * Math.sin(angle)
      }
      // From the chair it is so small that nobody can tell whether its shadow turns along. New ones mean those of the whole room: it asks for them when the camera comes to it, or when somebody else turns it.
      owed ||= moved
      if (!owed || (alone && !(st.seen && st.focus > 0))) return false
      owed = false; return true
    },
  }
}
