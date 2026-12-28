// What stands and hangs under the desk: drawers on wheels, a computer, a pair of headphones on a hook. All three can be played with.
import * as THREE from 'three'
import { calm, clamp, damp } from '../../gl/engine.js'
import { spring, spun, wire } from '../craft.js'
import { DESK, FLOOR } from '../layout.js'
import { createParts, dice } from './parts.js'
import { TONE, matt, metal, satin, texture } from './surfaces.js'

const DARK = 0x1a1513, WHITE = 0xe9e5dc
/** A box nobody sees, for the pointer. */
const touch = (w, h, d, at) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(...at); m.visible = false; return m }

/* ---------- drawers ---------- */

const CHEST = { at: [-5.35, FLOOR, 0.78], w: 3.2, h: 4.95, d: 4.5, foot: 0.62, rows: [0.86, 0.86, 1.3, 1.63] }
export function buildDrawers(parts) {
  const c = CHEST, m = new THREE.Matrix4().makeTranslation(...c.at), body = satin(), front = c.d / 2, o = { matrix: m }
  parts.box(body, [c.w, c.h, c.d], { at: [0, c.foot + c.h / 2, -0.08], r: 0.05, tint: WHITE, ...o })
  parts.put(matt(), new THREE.PlaneGeometry(c.w - 0.16, c.h - 0.16), { at: [0, c.foot + c.h / 2, front - 0.078], tint: DARK, ...o })
  // every front stops short of the one above it: that gap is the handle
  let y = c.foot + c.h - 0.08
  const face = (p, h, at, more) => { p.box(body, [c.w - 0.18, h - 0.13, 0.14], { at, r: 0.03, tint: WHITE, ...more }); p.box(body, [c.w - 0.18, 0.03, 0.05], { at: [at[0], at[1] + h / 2 - 0.065, at[2] + 0.045], turn: [28, 0, 0], tint: 1.02, ...more }) }
  const top = { y: y - c.rows[0] / 2 - 0.035 }
  c.rows.forEach((h, i) => { if (i) face(parts, h, [0, y - h / 2 - 0.035, front - 0.02], o); y -= h })
  for (const x of [-1, 1]) for (const z of [-1, 1]) { // wheels
    parts.box(satin(), [0.5, 0.05, 0.42], { at: [x * 1.2, c.foot - 0.025, z * 1.75 - 0.08], r: 0.015, tint: 0x3a3330, ...o })
    for (const k of [-1, 1]) parts.put(satin(), spun([[0, 0], [0.18, 0], [0.22, 0.03], [0.22, 0.09], [0.18, 0.12], [0, 0.12]], 16), { at: [x * 1.2 + k * 0.03, 0.22, z * 1.75 - 0.02], turn: [0, 0, k * -90], tint: 0x2f2926, ...o })
    parts.box(satin(), [0.1, 0.38, 0.12], { at: [x * 1.2, 0.42, z * 1.75 - 0.06], tint: 0x3a3330, ...o })
  }

  /* the upper one slides, with what an architect keeps in it */
  const own = createParts(), h = c.rows[0], long = 3.6, floor = -h / 2 + 0.2, roll = dice(3), w = c.w - 0.5
  face(own, h, [0, 0, 0]); own.put(metal(), spun([[0, 0], [0.09, 0], [0.09, 0.03], [0.07, 0.045], [0, 0.045]], 16), { at: [c.w / 2 - 0.42, 0.02, 0.07], turn: [90, 0, 0], tint: 0xd8d5cd }); own.box(satin(), [0.02, 0.07, 0.01], { at: [c.w / 2 - 0.42, 0.02, 0.12], tint: DARK })
  own.box(matt(), [w, 0.04, long], { at: [0, floor, -long / 2 - 0.07], tint: 0xcfc9bd }); own.box(matt(), [w, h - 0.34, 0.05], { at: [0, 0.02, -long - 0.05], tint: 0xcfc9bd })
  for (const k of [-1, 1]) { own.box(matt(), [0.05, h - 0.34, long], { at: [k * w / 2, 0.02, -long / 2 - 0.07], tint: 0xdad5ca }); own.box(metal(), [0.05, 0.14, long * 0.98], { at: [k * (w / 2 + 0.07), -0.04, -long / 2 - 0.12], tint: 0xb9b6ae }) }
  own.box(matt(), [0.04, 0.26, long - 0.2], { at: [0.25, floor + 0.13, -long / 2 - 0.07], tint: 0xdad5ca })
  for (const [i, tint] of [0x002fa7, 0x1f1a18, 0x9cc8d8, 0x3b5634, 0xf1ede4, 0x002fa7, 0x5b6d7a].entries()) { // pencils
    const len = 1.5 + roll() * 0.5, at = [-1.2 + i * 0.17, floor + 0.075, -0.45 - len / 2 - roll() * 0.3], turn = [90, (roll() - 0.5) * 7, 0]
    own.rod(satin(), 0.052, len, { at, turn, seg: 6, tint }); own.rod(matt(), 0.052, 0.16, { at: [at[0] + Math.sin(turn[1] * Math.PI / 180) * -(len / 2 + 0.08), at[1], at[2] - (len / 2 + 0.08)], turn: [-90, turn[1], 0], top: 0.012, seg: 6, tint: 0xe3c9a0 })
  }
  own.put(satin(), new THREE.CylinderGeometry(0.17, 0.17, 2.6, 3), { at: [1.05, floor + 0.12, -1.55], turn: [90, 3, 0], tint: 0xf4f0e6 }) // the scale rule
  own.put(satin(), spun([[0.27, 0], [0.42, 0], [0.43, 0.02], [0.43, 0.2], [0.42, 0.22], [0.27, 0.22], [0.27, 0]], 26), { at: [0.62, floor + 0.03, -0.72], tint: 0x8fb7c6 }); own.put(matt(), spun([[0.23, 0], [0.27, 0], [0.27, 0.22], [0.23, 0.22], [0.23, 0]], 26), { at: [0.62, floor + 0.03, -0.72], tint: 0xcdbb9a })
  const object = own.build(), slide = spring(1.25, 0.42), home = front - 0.02
  object.position.set(c.at[0], c.at[1] + top.y, c.at[2] + home)
  const hit = touch(c.w, c.h, c.d + 0.2, [c.at[0], c.at[1] + c.foot + c.h / 2, c.at[2]]), out = touch(c.w, h, long, [0, 0, -long / 2]); object.add(out)
  let moving = false
  return {
    object, hits: [hit, out],
    push() { slide.to = slide.to ? 0 : 2.5; if (calm) slide.x = slide.to; moving = true },
    update({ dt }) {
      if (!moving) return false
      slide.step(dt); if (slide.x < 0) { slide.x = 0; slide.v *= -0.28 } if (slide.x > 2.75) { slide.x = 2.75; slide.v *= -0.3 } // it meets the back, and its stop
      object.position.z = c.at[2] + home + slide.x; moving = !slide.still
      return true
    },
  }
}

/* ---------- the computer ---------- */

const BOX = { at: [5.3, FLOOR, 0.5], w: 2, h: 4.45, d: 4.2, foot: 0.17 }
const FAN = { y: 1.12, r: 0.74 }
/** Its front is a sheet with holes, small ones at the top and larger ones further down, where the air goes in. */
const holes = () => new THREE.MeshStandardMaterial({ roughness: 0.5, vertexColors: true, map: texture(384, 896, (x, w, h) => {
  const k = w / (BOX.w - 0.24), pitch = 0.108 * k
  x.fillStyle = '#d3d0c8'; x.fillRect(0, 0, w, h)
  for (let j = 0, y = pitch * 1.6; y < h - pitch; y += pitch * 0.866, j++) for (let a = pitch * (j % 2 ? 1.1 : 1.6); a < w - pitch * 0.9; a += pitch) {
    const down = y / h, far = Math.hypot(a - w / 2, y - (h - FAN.y * k)) / k, r = pitch * (0.1 + 0.3 * THREE.MathUtils.smoothstep(down, 0.12, 0.8))
    if (far < FAN.r + 0.1) continue
    x.fillStyle = '#1b1614'; x.beginPath(); x.arc(a, y, r, 0, 7); x.fill()
  }
  x.fillStyle = '#17120f'; x.beginPath(); x.arc(w / 2, h - FAN.y * k, FAN.r * k, 0, 7); x.fill()
}, false) })
export function buildComputer(parts) {
  const b = BOX, m = new THREE.Matrix4().makeTranslation(...b.at), o = { matrix: m }, mid = b.foot + b.h / 2, z = b.d / 2, low = b.foot + 0.12, y = low + FAN.y, shell = 0xc9c6be
  parts.box(satin(), [b.w, b.h, b.d], { at: [0, mid, 0], r: 0.1, tint: shell, ...o })
  parts.put(holes(), new THREE.PlaneGeometry(b.w - 0.24, b.h - 0.24), { at: [0, mid, z + 0.004], ...o })
  parts.put(satin(), wire([[-b.w / 2 + 0.11, b.foot + 0.11, 0], [b.w / 2 - 0.11, b.foot + 0.11, 0], [b.w / 2 - 0.11, b.foot + b.h - 0.11, 0], [-b.w / 2 + 0.11, b.foot + b.h - 0.11, 0]], 0.02, { closed: true, bend: 0.05, sides: 5 }), { at: [0, 0, z], tint: 0xe6e3da, ...o })
  parts.put(satin(), wire([[b.w / 2, b.foot + 0.3, z - 0.35], [b.w / 2, b.foot + b.h - 0.3, z - 0.35], [b.w / 2, b.foot + b.h - 0.3, -z + 0.3], [b.w / 2, b.foot + 0.3, -z + 0.3]], 0.012, { closed: true, bend: 0.08, sides: 4 }), { tint: 0x8d8a83, ...o }) // where the side comes off
  parts.put(satin(), wire([[-b.w / 2, b.foot + 0.3, z - 0.35], [-b.w / 2, b.foot + b.h - 0.3, z - 0.35], [-b.w / 2, b.foot + b.h - 0.3, -z + 0.3], [-b.w / 2, b.foot + 0.3, -z + 0.3]], 0.012, { closed: true, bend: 0.08, sides: 4 }), { tint: 0x8d8a83, ...o })
  for (const [x, q] of [[-0.75, z - 0.4], [0.75, z - 0.4], [-0.75, -z + 0.4], [0.75, -z + 0.4]]) parts.put(satin(), spun([[0, 0], [0.16, 0], [0.18, 0.02], [0.15, b.foot], [0, b.foot]], 16), { at: [x, 0, q], tint: DARK, ...o })
  // a guard of wire in front of the fan
  for (const r of [0.2, 0.4, 0.6, FAN.r + 0.02]) parts.put(metal(), new THREE.TorusGeometry(r, r > 0.7 ? 0.03 : 0.016, 6, 36), { at: [0, y, z + 0.06], tint: 0xc9c6be, ...o })
  for (const t of [45, 135]) parts.rod(metal(), 0.018, FAN.r * 2, { at: [0, y, z + 0.05], turn: [0, 0, t], seg: 6, tint: 0xc9c6be, ...o })
  // the button, and beside it a light
  parts.put(satin(), spun([[0, 0.03], [0.07, 0.03], [0.09, 0.015], [0.1, 0]], 20), { at: [0.62, b.foot + b.h - 0.3, z + 0.005], turn: [90, 0, 0], tint: 0xeceae3, ...o })
  // cables: up from the back and over into the tray
  const back = [b.at[0], 0, b.at[2] - z], pipe = (x, h, r, end, tint) => parts.pipe(satin(), [[back[0] + x, FLOOR + h, back[2] + 0.02], [back[0] + x, FLOOR + h, back[2] - 0.3], [back[0] + x - 0.1, FLOOR + h + 0.8, back[2] - 0.62], [end + 0.6, -2.1, -2.75], [end, -1.62, -2.6], [end - 1, -1.66, -2.55]], r, { sides: 6, seg: 40, tint })
  pipe(0.4, 1.2, 0.05, 3.9, TONE.rubber); pipe(0, 3, 0.036, 3.6, 0x6d6862); pipe(-0.4, 2.6, 0.036, 3.75, 0xa9ae98)

  /* the fan */
  const own = createParts(), r = FAN.r - 0.06
  for (let i = 0; i < 7; i++) {
    const pos = [], index = [], a0 = i / 7 * Math.PI * 2 // a blade: it sweeps back towards its tip and stands at an angle
    for (let j = 0; j <= 5; j++) for (const k of [0, 1]) { const f = j / 5, q = 0.2 + (r - 0.2) * f, a = a0 + f * 0.5 + (k ? 0.62 : 0); pos.push(Math.cos(a) * q, Math.sin(a) * q, k ? 0.035 : 0.004) }
    for (let j = 0; j < 5; j++) { const q = j * 2; index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); own.put(satin(), g, { tint: 0x5a5550 })
  }
  own.put(satin(), spun([[0, 0.05], [0.19, 0.045], [0.22, 0.02], [0.22, 0]], 22), { turn: [90, 0, 0], tint: 0x6b655f })
  const fan = own.build({ cast: false }), object = new THREE.Group(); fan.position.set(b.at[0], b.at[1] + y, b.at[2] + z + 0.008)
  const light = new THREE.Mesh(new THREE.CircleGeometry(0.032, 14), new THREE.MeshBasicMaterial({ color: 0xd8fff0, toneMapped: false })); light.position.set(b.at[0] + 0.36, b.at[1] + b.foot + b.h - 0.3, b.at[2] + z + 0.01); light.material.userData.noShadow = true
  object.add(fan, light)
  let speed = 2.2, rush = 0
  return {
    object, hits: [touch(b.w, b.h, b.d, [b.at[0], b.at[1] + mid, b.at[2]])],
    push() { rush = 1 },
    update({ t, dt }) {
      if (calm) return false
      rush = damp(rush, 0, 0.55, dt); speed = damp(speed, 2.2 + rush * 34, rush > 0.4 ? 1.6 : 0.8, dt)
      fan.rotation.z -= speed * dt
      light.scale.setScalar(rush > 0.02 ? 1 : 0.8 + 0.2 * Math.sin(t * 1.6)) // asleep it breathes, at work it burns
      return false
    },
  }
}

/* ---------- headphones ---------- */

export function buildPhones(parts) {
  const edge = [-DESK.w / 2, 0, 2.35], iron = metal(), own = createParts(), hook = [edge[0] - 0.62, -0.42, edge[2] + 0.42]
  // a clamp on the edge of the desk, and an arm that swings out from under it
  parts.box(satin(), [0.5, 0.05, 0.46], { at: [edge[0] + 0.22, 0.025, edge[2]], r: 0.02, tint: DARK }); parts.box(satin(), [0.05, 0.86, 0.46], { at: [edge[0] - 0.025, -0.38, edge[2]], r: 0.02, tint: DARK }); parts.box(satin(), [0.5, 0.05, 0.46], { at: [edge[0] + 0.22, -0.8, edge[2]], r: 0.02, tint: DARK })
  parts.rod(iron, 0.05, 0.42, { at: [edge[0] + 0.28, -0.62, edge[2]], seg: 10, tint: 0xb9b6ae }); parts.put(satin(), spun([[0, 0], [0.15, 0], [0.17, 0.03], [0.17, 0.09], [0.15, 0.12], [0, 0.12]], 12), { at: [edge[0] + 0.28, -0.98, edge[2]], tint: 0x3a3330 })
  parts.put(satin(), wire([[edge[0] - 0.03, -0.5, edge[2]], [edge[0] - 0.3, -0.5, edge[2] + 0.2], [hook[0], -0.5, hook[2]], [hook[0] - 0.42, -0.5, hook[2] + 0.29], [hook[0] - 0.5, -0.28, hook[2] + 0.35]], 0.055, { bend: 0.12, sides: 8 }), { tint: DARK })

  // The headphones, hung by their band. Across: x, down: -y.
  const grey = 0x2b2725, soft = 0x4a423d, R = 0.86, arc = [], N = 22
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 1.06 - Math.PI * 0.03; arc.push(new THREE.Vector3(Math.cos(a) * R * (0.93 + 0.07 * Math.sin(a)), Math.sin(a) * R - R, 0)) }
  const strap = (w, t, r, tint, m) => { // a band of rectangular section along the arc
    const pos = [], index = [], uv = []
    arc.forEach((q, i) => { const a = (i / N) * Math.PI * 1.06 - Math.PI * 0.03, nx = Math.cos(a), ny = Math.sin(a), sw = w * (0.62 + 0.38 * Math.sin(Math.max(0, Math.min(Math.PI, a)))); for (const [k, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(q.x + nx * (r + k * t), q.y + ny * (r + k * t), z * sw); uv.push(0, 0) } })
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const q = i * 4 + k, l = i * 4 + (k + 1) % 4; index.push(q, q + 4, l, l, q + 4, l + 4) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); const f = g.toNonIndexed(); f.computeVertexNormals(); own.put(m, f, { tint })
  }
  strap(0.17, 0.035, 0.07, grey, satin()); strap(0.15, 0.055, -0.02, soft, matt())
  for (const k of [-1, 1]) {
    const x = k * 0.79, tilt = k * 9
    own.box(iron, [0.045, 0.62, 0.12], { at: [k * 0.835, -1.12, 0], r: 0.015, tint: 0xc4c1b8 })
    const m = new THREE.Matrix4().makeTranslation(x, -1.62, 0).multiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(tilt)))
    own.put(satin(), wire([[k * 0.05, 0.36, 0], [k * 0.07, 0.36, 0.3], [k * 0.07, 0.02, 0.5], [k * 0.07, -0.1, 0.5]], 0.035, { bend: 0.16, sides: 6 }), { matrix: m, tint: grey }); own.put(satin(), wire([[k * 0.05, 0.36, 0], [k * 0.07, 0.36, -0.3], [k * 0.07, 0.02, -0.5], [k * 0.07, -0.1, -0.5]], 0.035, { bend: 0.16, sides: 6 }), { matrix: m, tint: grey })
    own.put(satin(), spun([[0, 0.24], [0.34, 0.24], [0.41, 0.2], [0.45, 0.12], [0.46, 0], [0.45, -0.08]], 26), { turn: [0, 0, -90 * k], matrix: m, tint: grey })
    own.put(iron, spun([[0.2, 0.243], [0.22, 0.252], [0.25, 0.252], [0.27, 0.243]], 26), { turn: [0, 0, -90 * k], matrix: m, tint: 0xc4c1b8 })
    own.put(matt(), spun([[0.44, -0.06], [0.48, -0.1], [0.485, -0.2], [0.44, -0.28], [0.34, -0.3], [0.27, -0.25], [0.25, -0.12], [0, -0.1]], 26), { turn: [0, 0, -90 * k], matrix: m, tint: soft })
  }
  const object = own.build(); object.position.set(hook[0] - 0.12, hook[1] + 0.02, hook[2] + 0.08); object.rotation.order = 'YXZ'; object.rotation.y = -Math.PI * 0.305
  const hit = touch(2.1, 2.4, 1.1, [0, -1.05, 0]); object.add(hit)
  // a pendulum: it hangs by its band and swings along the hook; a second, smaller swing goes to and fro
  let a = 0, v = 0, b = 0, w = 0, moving = false
  const nudge = (k, j = 0) => { v += k; w += j; moving = true }
  return {
    object, hits: [hit],
    push() { if (!calm) nudge(3.4, 1.1) },
    update({ dt, gust = 0 }) {
      if (!calm && gust > 0.25 && !moving) nudge(gust * 0.5, gust * 0.3)
      if (!moving) return false
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); v += (-30 * Math.sin(a) - 0.75 * v) * h; a = clamp(a + v * h, -1.1, 1.1); w += (-46 * b - 1.6 * w) * h; b += w * h }
      object.rotation.z = a; object.rotation.x = b
      if (Math.abs(a) + Math.abs(b) < 0.0015 && Math.abs(v) + Math.abs(w) < 0.01) { moving = false; object.rotation.z = object.rotation.x = 0 }
      return true
    },
  }
}
