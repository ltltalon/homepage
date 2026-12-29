// Talon rides with the little courier. The gallery and the other exhibits
// can already run while his skinned mesh and the shared face sheet load.
import * as THREE from 'three'
import { DESK_SCALE, loadHost } from '../desk/figure/model.js'
import { later } from '../lib/keep.js'
import { softDark } from './boards/soft.js'
import { journey } from './host/trip.js'
import { createPerformer } from './host/perform.js'

/** `enter`: shows him when all of him is on the graphics card. */
export function createHost(ctx, robot, enter) {
  const object = new THREE.Group(), rider = new THREE.Group(), hit = []
  const travel = journey(robot, rider), shade = softDark(2)
  object.name = 'Guide'
  object.add(rider, shade.mesh)
  rider.scale.setScalar(1.7 / DESK_SCALE)
  shade.mesh.visible = false
  let performer, lastShade = -1
  async function board(actor) {
    actor.object.rotation.y = Math.PI
    actor.meshes.Shell.boundingSphere = new THREE.Sphere(new THREE.Vector3(-0.35, 4.45, -0.37), 5.7) // where he is among what is drawn before and after him. To find out, three would move each of his 32,000 corners with its bones
    await enter(actor.object, rider)
    // Small pick volumes follow the bones. No whole-body raycast per move.
    const sphere = new THREE.SphereGeometry(1, 12, 8)
    function target(name, x, y, z, w, h, d) {
      const proxy = new THREE.Mesh(sphere)
      proxy.position.set(x, y, z); proxy.scale.set(w, h, d)
      proxy.visible = false; actor.joints[name].add(proxy); hit.push(proxy)
    }
    target('head', 0, 1.92, 0, 1.99, 2.01, 1.68)
    target('body', 0, 1, 0, 1.12, 1.42, .91)
    for (const side of ['R', 'L']) {
      target('hand' + side, side === 'R' ? -.58 : .58, 0, 0, .72, .33, .48)
      target('leg' + side, 0, -1.28, 0, .49, 1.89, .56)
    }
    performer = createPerformer(actor, ctx.calm)
  }
  const ready = loadHost().then(board).catch(err => { console.error('[hall] host', err); later(loadHost).then(actor => actor && board(actor)) })

  return {
    object, hit, ready,
    update(st) {
      if (!performer) return false
      const trip = travel(st)
      shade.mesh.visible = trip.present > 0
      if (shade.mesh.visible && (lastShade !== trip.present || !shade.mesh.position.equals(rider.position))) {
        shade.mesh.position.copy(rider.position)
        for (let i = 0; i < 2; i++) {
          const k = i ? 1 : -1
          shade.put(i, { x: k * 1.84 + .17, y: 0, z: .6 - k * .42, w: 1.54, d: 2.58, turn: .27 + k * .17, dark: trip.present * .54, soft: .62 })
        }
      }
      lastShade = trip.present
      return performer.update(st, trip)
    },
    tap() { performer?.tap() },
  }
}
