// The head lifts off its standard base and comes back down. Then the finished cap drops into the one empty place on a keyboard, next to five others,
// and the visitor can type on it.
import * as THREE from 'three'
import { calm, clamp, damp, ease, easeIO, lerp, model, shadows, shadowPlane, span, stand, sun, turntable, watch } from './engine.js'
import { createBoard, NECK, U } from './keys/board.js'
import { ghost, listen } from './keys/typing.js'

const BROWN = { cap: 0xf8ecd8, mod: 0xdc9a5c, accent: 0xea4306, ink: '#4a2412', shell: 0x7a4a30, foot: 0x5a3320, plate: 0x24130a, cable: 0xf8ecd8, metal: 0xe6d3bd }
const HIGH = 34 // how far over its place the cap is shown, in mm
const CABLE = { plug: 40, coil: [[72, -86], [182, -90]], tail: [[262, 4, -88], [380, 4, -70], [640, 4, -64]] }

export const buildKeycap = () => async ({ env, stage }) => {
  const { scene, camera, need, aim } = stand(env, { fov: 20, w: 30, h: 38, power: 0.75 }), fine = stage.state.show ? 1 : 2 // half as fine on the home page: there it is one of six, and the large one takes 128 megabytes
  camera.near = 10; camera.far = 4000
  const light = sun(scene, { power: 2.5, pos: [-110, 190, 90], area: 190, map: 2048 * fine, radius: 2 * fine, bias: -0.0005 }), moved = watch(light)
  light.shadow.camera.far = 700; light.shadow.normalBias = 0.25

  const [file, board] = await Promise.all([model('keys/golden'), createBoard({ colors: BROWN, way: CABLE, without: 'F1' })])
  await board.level('near')
  const cap = file.scene.clone(true); shadows(cap)
  const head = cap.getObjectByName('head'), base = cap.getObjectByName('base'), neck = head.position.clone()
  const table = shadowPlane(1600, 0.34, 0x120400); table.rotation.x = -Math.PI / 2
  const world = new THREE.Group(); world.add(board.object, cap, table); scene.add(world)

  const seat = board.byCode.get('F1'), at = new THREE.Vector3(), lying = new THREE.Quaternion(), one = new THREE.Vector3()
  seat.rest.decompose(at, lying, one)

  let live = false, last = -1e9, landed = false, hop = -1
  const now = () => performance.now(), hands = ghost(['talon', 'hello', 'keycap'], { first: 2, pause: 4 }), typing = new Set()
  const quit = listen({
    live: () => live && now() - last < 250,
    down(code) { hands.rest(); const k = board.byCode.get(code); if (k) { k.down = true; typing.add(k) } },
    up(code) { for (const k of typing) if (!code || k.code === code) { k.down = false; typing.delete(k) } },
  })

  const ray = new THREE.Raycaster(), hand = turntable({ yaw: 0.007, pitch: 0.004, maxPitch: 0.5 }), turn = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3()
  const sight = st => { ray.setFromCamera(st.pointer, camera); return ray.ray }, rest = { x: 0, y: 0, vx: 0, vy: 0, on: false }

  return {
    scene, camera,
    press(st) { if (!live) return; hands.rest(); board.take(sight(st), st.drag.x) },
    release() { board.drop() },
    dispose() { quit(); board.dispose(); light.shadow.map?.dispose(); table.geometry.dispose(); table.material.dispose() },
    update(st) {
      const p = st.p, dt = Math.min(st.dt, 1 / 30)
      const s = hand.step(board.held ? { ...st, drag: Object.assign(rest, { x: st.drag.x, y: st.drag.y }) } : st) // a hand on the keys does not turn the keyboard
      last = now()
      const lift = st.show ? 0 : ease(span(p, 0.12, 0.3)) * (1 - easeIO(span(p, 0.4, 0.52))) // on the home page the cap only comes down: work/stage.js
      const back = easeIO(span(p, 0.52, 0.7)), slide = easeIO(st.show ? span(p, 0.52, 0.69) : span(p, 0.54, 0.72)), drop = span(p, 0.7, 0.76) ** 2 // the camera steps back, the keyboard slides in under the cap, and the cap falls into place
      if (!st.drag.on) s.yaw = damp(s.yaw, 0, 2.4 * back, dt) // the keyboard gives way to a drag, up to a point, and turns back to the front
      live = drop === 1 && st.leave < 0.6
      if (live !== landed) { landed = live; if (live) { seat.v = -160; hop = calm ? -1 : 0 } }

      /* the keyboard */
      board.object.visible = slide > 0.001
      board.object.position.set(lerp(520, 0, slide), 0, lerp(40, 0, slide))
      if (st.drag.on && board.held) board.slide(sight(st), st.drag.x)
      const hover = live && st.pointer.over && !st.drag.on ? board.pick(sight(st)) : null
      board.aim(live && st.pointer.over && !calm ? sight(st) : null)
      if (hop >= 0) { const i = Math.floor(hop / 0.08); hop += dt; const j = Math.floor(hop / 0.08); if (j !== i && j >= 1 && j <= 5) board.stars[j].until = now() + 80; if (j > 5) hop = -1 }
      if (live && !calm && !typing.size && !board.held) { const c = hands.step(dt), k = c && board.byCode.get(c); if (k) k.until = now() + 85 }
      if (board.step(dt, { hover, ease: calm ? 0 : 1 })) light.shadow.needsUpdate = true

      /* the cap: turning in the air, then one key among the others */
      const high = HIGH * (1 - easeIO(span(p, 0.54, 0.7)) * 0.45) * (1 - drop)
      cap.quaternion.setFromEuler(e.set(-lift * 0.1, lerp(-0.35 + (st.show ? 0 : p * 2.1) + s.yaw, 0, back), 0)).slerp(turn.copy(lying).multiply(new THREE.Quaternion().setFromEuler(e.set(seat.tx, 0, seat.tz))), back)
      cap.position.copy(at).add(v.set(0, high, 0)).add(v.set(0, seat.y * drop, 0).applyQuaternion(lying))
      head.quaternion.setFromEuler(e.set(seat.nod * drop, seat.yaw * drop, 0, 'YXZ')); e.order = 'XYZ'
      head.position.copy(neck).add(NECK).sub(v.copy(NECK).applyQuaternion(head.quaternion)); head.position.y += lift * 15
      table.material.opacity = 0.34 * back

      /* from a close-up of one cap to the whole keyboard */
      const near = 1 - back
      need.w = lerp(st.portrait ? 226 : 16.25 * U + 92, 30, near); need.h = lerp(6.25 * U + 104, lerp(33, 46, lift), near)
      need.x = lerp(st.portrait ? -14 : 0, at.x, near); need.y = lerp(st.portrait ? 0 : 4, at.y + HIGH + 11 + lift * 7, near)
      need.el = lerp(0.82, 0.2 - lift * 0.02, near) + s.pitch
      need.az = lerp((st.portrait ? 0.62 : -0.16) + (st.pointer.over && !calm ? st.pointer.x * 0.05 : 0) - Math.tanh(s.yaw * 0.7) * 0.5, 0, near)
      world.position.z = -at.z * near
      moved(slide, near, lift, high, seat.y, seat.nod, seat.yaw, ...cap.quaternion)
      aim(st)
    },
  }
}
