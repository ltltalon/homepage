// The clock on the wall shows the visitor's own time. The second hand jumps and quivers, the way cheap station clocks do. A tap winds it: the hands race round and come to rest at the right time again.
import * as THREE from 'three'
import { calm } from '../../gl/engine.js'
import { spring, spun } from '../craft.js'
import { inside } from '../flight.js'
import { createParts } from '../room/parts.js'
import { slim } from '../room/plan.js'
import { metal, satin, texture } from '../room/surfaces.js'

const R = 1.02, INK = '#120806', TURN = Math.PI * 2
const dial = () => texture(512, 512, (x, w) => {
  x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2); x.fillStyle = INK
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i / 60 * TURN); i % 5 ? x.fillRect(-1.6, -w * 0.455, 3.2, w * 0.034) : i % 15 ? x.fillRect(-5, -w * 0.455, 10, w * 0.105) : x.fillRect(-8, -w * 0.455, 16, w * 0.125); x.restore() }
}, false)
const halo = () => texture(128, 128, (x, w) => {
  const g = x.createRadialGradient(w / 2, w / 2, w * 0.34, w / 2, w / 2, w / 2)
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(58, 40, 24, ${0.42 * (1 - i / 8) ** 2})`)
  x.fillStyle = g; x.fillRect(0, 0, w, w)
}, false)

export default async () => {
  const parts = createParts(), body = satin(), bright = metal(), object = new THREE.Group()
  object.userData.unmarked = true // it is not always there, see below, and its shade on the wall would stay. So it brings its own
  const shade = new THREE.Mesh(new THREE.CircleGeometry(R * 1.36, 48), new THREE.MeshBasicMaterial({ map: halo(), transparent: true, depthWrite: false })); shade.position.set(0.03, -0.09, 0.004); object.add(shade)
  parts.put(body, spun([[R - 0.06, 0], [R, 0.02], [R + 0.03, 0.08], [R + 0.03, 0.2], [R - 0.01, 0.26], [R - 0.07, 0.27], [R - 0.09, 0.2], [R - 0.09, 0.13]], 64), { turn: [90, 0, 0], tint: 0x211b19 })
  const face = new THREE.CircleGeometry(R - 0.085, 64); parts.put(new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.6, vertexColors: true }), face, { at: [0, 0, 0.14] })
  object.add(parts.build())
  /** A hand: a bar that grows a little narrower, with a tail. `z`: how high above the dial. */
  const hand = (long, tail, w0, w1, z, tint, more) => {
    const p = createParts(), s = new THREE.Shape([[-w0, -tail], [w0, -tail], [w1, long], [-w1, long]].map(q => new THREE.Vector2(...q)))
    p.put(body, new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }), { at: [0, 0, z], tint }); more?.(p)
    const g = p.build({ cast: false }); object.add(g); return g
  }
  const hour = hand(0.52, 0.15, 0.05, 0.038, 0.155, 0x120806), minute = hand(0.8, 0.17, 0.038, 0.026, 0.175, 0x120806)
  const second = hand(0.6, 0.26, 0.013, 0.009, 0.197, 0x1f4bb5, p => {
    p.put(body, spun([[0, 0], [0.075, 0], [0.075, 0.014], [0, 0.014]], 28), { at: [0, 0.64, 0.197], turn: [90, 0, 0], tint: 0x1f4bb5 })
    p.put(bright, spun([[0, 0.06], [0.03, 0.055], [0.045, 0.035], [0.045, 0]], 20), { at: [0, 0, 0.19], turn: [90, 0, 0], tint: 0xc9c6be })
  })
  // It is looked at from below and from the side, so there is a pane in front, hardly more than a gleam.
  const glass = new THREE.Mesh(new THREE.CircleGeometry(R - 0.07, 48), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, transparent: true, opacity: 0.06, depthWrite: false })); glass.position.z = 0.255; glass.material.userData.noShadow = true; object.add(glass)
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.3, 20).rotateX(Math.PI / 2)); hit.position.z = 0.15; hit.visible = false

  const jump = spring(5.2, 0.24, new Date().getSeconds()), wound = spring(0.42, 0.62) // `wound`: hours it is ahead of the real time
  let beat = jump.x
  return {
    object, hit,
    tap() { if (!calm) { wound.x += 12; wound.v += 4 } return true },
    update({ dt, u, w, h: tall, ending }) {
      // Seated, the page's menu stands on this part of the wall, so the clock goes while his eyes are closed. On a slim screen the menu is on the blue, and it may stay, unless the edge would leave only a sliver of it.
      object.visible = !inside(u) || !!ending || (slim(w, tall) && w / tall > 0.5); hit.layers.set(object.visible ? 0 : 1)
      const now = new Date(), s = now.getSeconds()
      if (s !== beat % 60) { beat += (s - beat % 60 + 60) % 60; jump.to = beat; if (calm || jump.to - jump.x > 3) { jump.x = beat; jump.v = 0 } }
      jump.step(dt); if (!wound.still) wound.step(dt); else wound.x = 0
      const m = now.getMinutes() + s / 60 + wound.x * 60, h = now.getHours() % 12 + now.getMinutes() / 60 + wound.x
      hour.rotation.z = -h / 12 * TURN; minute.rotation.z = -m / 60 * TURN; second.rotation.z = -(jump.x / 60 + wound.x * 0.5) * TURN
      return false
    },
  }
}
