// Meet Me in the Middle: the one who walks, the one who cycles, the flags that go up behind them, and the wind pump that stands where they meet, as in the photograph on the invitation.
// They are far too large for the city, so that they can be seen from across the room.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { spring, tint } from '../../desk/craft.js'
import { stuff } from './shelf.js'
import { route } from './sihui-tracks-mix.js'
import { RIDE, WALK, Y } from './meet-me-in-the-middle-plan.js'

const INK = '#1f1712', STEEL = '#8d8f90', PAPER = '#d9b27c', WHITE = '#f4f1ea'
const FLOOR = Y.ground + 0.045, TALL = 0.9, POLE = 0.62 // how tall the one who walks is, and a flag
const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), size = V(1, 1, 1), at = V(0, 0, 0), dir = V(0, 0, 0), c = new THREE.Color()

/**
 * Draws many small round and square things as four meshes. Every step says again where all of them are, always in the same order: `begin()`, then as many `bar`, `ball`, `box` and `ring` as there are, then `end()`.
 * What is said about a figure is in its own place: x to its left, y up, z the way it goes.
 */
function pen(room) {
  const plain = stuff('card', { color: '#ffffff' }), kinds = { bar: [new THREE.CylinderGeometry(1, 1, 1, 8), 44], ball: [new THREE.SphereGeometry(1, 14, 10), 14], box: [new THREE.BoxGeometry(1, 1, 1), 14], ring: [new THREE.TorusGeometry(1, 0.085, 6, 26), 3] }, object = new THREE.Group(), n = {}, mesh = {}, place = new THREE.Matrix4()
  for (const k in kinds) { const [g, most] = kinds[k]; g.deleteAttribute('uv'); mesh[k] = new THREE.InstancedMesh(g, plain, most); mesh[k].castShadow = true; mesh[k].receiveShadow = false; mesh[k].frustumCulled = false; object.add(mesh[k]) }
  let first = true
  const put = (k, color) => { const i = n[k]++; mesh[k].setMatrixAt(i, m.compose(at, q, size).premultiply(place)); if (first) mesh[k].setColorAt(i, c.set(color)) }
  return {
    object,
    begin() { for (const k in kinds) n[k] = 0 },
    end() { for (const k in kinds) { mesh[k].count = n[k]; mesh[k].instanceMatrix.needsUpdate = true } first = false },
    /** the place of the next figure: where it stands, which way it goes, how far it leans */
    here(x, y, z, a, lean, tall) { place.compose(at.set(x, y, z), q.setFromAxisAngle(up, a).multiply(q2.setFromAxisAngle(V(1, 0, 0), lean)), size.setScalar(tall)) },
    bar(a, b, r, color, flat = 1) { dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = dir.length(); q.setFromUnitVectors(up, dir.divideScalar(l || 1)); at.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); size.set(r, l, r * flat); put('bar', color) },
    ball(p, r, color, turn = 0) { q.setFromAxisAngle(V(1, 0, 0), turn); at.set(...p); size.set(...[r, r, r].map((v, i) => Array.isArray(r) ? r[i] : v)); put('ball', color) },
    box(p, s, color, turn = 0) { q.setFromAxisAngle(V(1, 0, 0), turn); at.set(...p); size.set(...s); put('box', color) },
    ring(p, r, color) { q.setFromAxisAngle(up, Math.PI / 2); at.set(...p); size.setScalar(r); put('ring', color) },
  }
}

/** where a knee or an elbow is: between `a` and `b`, the two halves `l` and `k` long, bent towards `way` (in the plane of y and z) */
function joint(a, b, l, k, way) {
  const y = b[1] - a[1], z = b[2] - a[2], d = Math.min(Math.hypot(y, z), l + k - 1e-4), t = (l * l - k * k + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l * l - t * t)) * way
  return [(a[0] + b[0]) / 2, a[1] + y / d * t + z / d * h, a[2] + z / d * t - y / d * h]
}

/** One unit tall. `s`: how far it has gone, in its own heights, `go`: how fast (0–1), `cheer`: how far the bag is held out (0–1). */
function walker(p, color, s, go, cheer) {
  const w = s * 3.4, bob = Math.abs(Math.sin(w)) * 0.022 * go, hip = 0.47 + bob
  for (const k of [-1, 1]) {
    const f = Math.sin(w) * k * go, foot = [k * 0.045, Math.max(0.03, 0.03 + Math.max(0, Math.cos(w) * k) * 0.1 * go), f * 0.19], knee = joint([k * 0.045, hip, 0], foot, 0.235, 0.235, 1)
    p.bar([k * 0.045, hip, 0], knee, 0.046, INK); p.bar(knee, foot, 0.036, INK); p.box([foot[0], foot[1] - 0.005, foot[2] + 0.025], [0.062, 0.05, 0.12], INK)
  }
  p.bar([0, hip - 0.03, 0], [0, 0.78 + bob, 0.012], 0.092, color, 0.68); p.ball([0, 0.785 + bob, 0.012], [0.094, 0.05, 0.065], color); p.ball([0, 0.915 + bob, 0.02], 0.083, INK)
  const swing = -Math.sin(w) * go, free = [0.115, 0.53 + bob, -swing * 0.13]; p.bar([0.1, 0.77 + bob, 0], free, 0.03, color)
  const hand = [-0.115, 0.52 + bob + cheer * 0.2, swing * 0.09 + cheer * 0.24]; p.bar([-0.1, 0.77 + bob, 0], hand, 0.03, color); p.box([hand[0], hand[1] - 0.09, hand[2]], [0.09, 0.15, 0.13], PAPER) // lunch
}

/** The same, on a bicycle, with bottles in the basket. */
function rider(p, color, s, go, cheer) {
  const R = 0.2, w = s / R * 0.42, back = [0, R, -0.27], front = [0, R, 0.27], pedal = [0, 0.19, -0.02], saddle = [0, 0.5, -0.1], head = [0, 0.52, 0.19], bars = [0, 0.6, 0.17], t = 0.016
  p.ring(back, R - 0.015, INK); p.ring(front, R - 0.015, INK)
  for (const h of [back, front]) for (let i = 0; i < 3; i++) { const a = w * 1.6 + i * Math.PI / 3, y = Math.cos(a) * (R - 0.02), z = Math.sin(a) * (R - 0.02); p.bar([0, h[1] + y, h[2] + z], [0, h[1] - y, h[2] - z], 0.005, STEEL) }
  for (const [a, b] of [[pedal, saddle], [pedal, head], [[0, 0.46, -0.09], [0, 0.49, 0.18]], [back, pedal], [back, [0, 0.46, -0.09]], [front, bars]]) p.bar(a, b, t, color)
  p.bar([-0.1, 0.61, 0.15], [0.1, 0.61, 0.15], 0.013, INK); p.box([0, 0.515, -0.11], [0.06, 0.03, 0.13], INK); p.box([0, 0.5, 0.3], [0.16, 0.11, 0.13], PAPER) // saddle and basket
  const hip = [0, 0.57, -0.09], neck = [0, 0.93 - 0.02 * go, 0.03 + 0.03 * go]
  for (const k of [-1, 1]) {
    const a = w + (k > 0 ? Math.PI : 0), foot = cheer > 0.02 && k > 0 ? [k * 0.06, pedal[1] + Math.cos(a) * 0.075 * (1 - cheer) - 0.15 * cheer, pedal[2] + Math.sin(a) * 0.075] : [k * 0.055, pedal[1] + Math.cos(a) * 0.075, pedal[2] + Math.sin(a) * 0.075], h = [k * 0.045, hip[1], hip[2]], knee = joint(h, foot, 0.235, 0.245, 1)
    p.bar(h, knee, 0.045, INK); p.bar(knee, foot, 0.034, INK)
    const hand = k > 0 ? [k * 0.09, 0.625, 0.15] : [k * 0.1, 0.625 + cheer * 0.17, 0.15 + cheer * 0.2]; p.bar([k * 0.095, neck[1] - 0.03, neck[2]], hand, 0.028, color)
    if (k < 0) p.bar([hand[0], hand[1] - 0.05 * cheer, hand[2] + 0.01], [hand[0], hand[1] + 0.13 * cheer + 0.001, hand[2] + 0.01], 0.026 * Math.min(1, cheer * 6) + 0.001, WHITE) // a drink
  }
  p.bar(hip, neck, 0.09, color, 0.68); p.ball(neck, [0.094, 0.05, 0.065], color); p.ball([0, neck[1] + 0.125, neck[2] + 0.025], 0.083, INK)
  p.bar([-0.035, 0.52, 0.3], [-0.035, 0.63, 0.3], 0.024, WHITE); p.bar([0.035, 0.52, 0.3], [0.035, 0.62, 0.3], 0.024, WHITE)
}

/** A flag on a pin, one unit high. The cloth takes the colour of its path. */
function flag() {
  const pin = tint(new THREE.CylinderGeometry(0.02, 0.026, 1, 6).translate(0, 0.5, 0), INK), cloth = new THREE.BufferGeometry(), t = 0.012
  const a = [0.02, 0.98, t], b = [0.02, 0.54, t], d = [0.62, 0.78, t], back = p => [p[0], p[1], -t], tris = [a, b, d, back(a), back(d), back(b), a, back(a), back(b), a, back(b), b, a, d, back(d), a, back(d), back(a), b, back(b), back(d), b, back(d), d]
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)); cloth.computeVertexNormals(); tint(cloth, '#ffffff')
  const g = mergeGeometries([pin.toNonIndexed(), cloth].map(g => { g.deleteAttribute('uv'); return g })); pin.dispose(); return g
}

/** The wind pump: four legs that come together, and a wheel with many blades. */
function pump([yellow, blue]) {
  const bars = [], H = 1.6, foot = 0.19, bar = (a, b, r, color) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); bars.push(tint(new THREE.CylinderGeometry(r, r, l, 5).applyMatrix4(new THREE.Matrix4().compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), V(1, 1, 1))), color)) }
  const corner = (i, h) => { const k = foot * (1 - h * 0.86), [x, z] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][i % 4]; return [x * k, h * H, z * k] }
  for (let i = 0; i < 4; i++) { bar(corner(i, 0), corner(i, 1), 0.015, INK); for (const [h, g] of [[0.05, 0.36], [0.36, 0.64], [0.64, 0.92]]) { bar(corner(i, h), corner(i + 1, g), 0.0085, INK); bar(corner(i, g), corner(i + 1, g), 0.0085, INK) } }
  bar([0, H, -0.26], [0, H, 0.13], 0.02, INK)
  const vane = tint(new THREE.BoxGeometry(0.014, 0.2, 0.2).translate(0, H + 0.01, -0.33), WHITE), still = mergeGeometries([...bars, vane].map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g }))
  const blades = []; for (let i = 0; i < 12; i++) blades.push(tint(new THREE.BoxGeometry(0.15, 0.3, 0.01).rotateY(0.45).translate(0, 0.27, 0).rotateZ(i * Math.PI / 6), [WHITE, yellow, WHITE, blue][i % 4]))
  blades.push(tint(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10).rotateX(Math.PI / 2), INK), tint(new THREE.TorusGeometry(0.27, 0.009, 4, 28), INK))
  const wheel = mergeGeometries(blades.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g })), paint = stuff('card', { color: '#ffffff', shaded: true }), mast = new THREE.Mesh(still, paint), turning = new THREE.Mesh(wheel, paint), object = new THREE.Group()
  turning.position.set(0, H, 0.15); mast.castShadow = turning.castShadow = true; object.add(mast, turning); return { object, turning }
}

export function createTwo(colors, calm) {
  const object = new THREE.Group(), draw = pen(), walk = route(WALK, { step: 0.08 }), ride = route(RIDE, { step: 0.08 }), start = [3.6, 3.3], mill = pump(colors)
  const ways = [walk, ride].map((r, i) => ({ r, from: start[i], long: r.length - start[i], o: {}, flags: [] }))
  mill.object.position.set(-0.03, Y.ground + 0.02, -0.72); mill.object.rotation.y = 0.32
  // a flag every step of the way, on the path itself: whoever comes along has passed it before it stands
  const list = []; ways.forEach((w, i) => { const n = 11, gap = (w.long - 1.45) / (n - 1); for (let k = 0; k < n; k++) { const s = 0.3 + gap * k, p = w.r.at(w.from + s); const f = { s, p, i, way: w, up: spring(3.1 + (k % 3) * 0.25, 0.42), turn: -0.42 + Math.sin(k * 2.3) * 0.2 }; list.push(f); w.flags.push(f) } })
  const flags = new THREE.InstancedMesh(flag(), stuff('card', { color: '#ffffff', shaded: true }), list.length); flags.castShadow = true; flags.frustumCulled = false
  list.forEach((f, k) => flags.setColorAt(k, c.set(colors[f.i])))
  object.add(draw.object, flags, mill.object); draw.object.visible = flags.visible = false // nobody can make them out from another room

  let p = 0, v = 0, to = 0, wait = 0, cheer = 0, spin = 0, wave = 0, clock = 0, was = ''
  const place = () => {
    draw.begin()
    ways.forEach(({ r, from, long, o }, i) => {
      const s = p * long, fast = Math.min(1, Math.abs(v) / 0.3), home = v < -0.004 || (to === 0 && p < 0.985 && p > 0.004), y = (cheer * (wait > 0 ? 0.05 : 0) + (wave > 0.6 ? 0.07 : 0)) * Math.max(0, Math.sin(clock * 9 + i))
      r.at(from + s, o); turn[i] += (((home ? Math.PI : 0) - turn[i])) * ease
      draw.here(o.x, FLOOR + y, o.z, o.a + turn[i], 0.05 * fast * (i ? 0.5 : 1), TALL); (i ? rider : walker)(draw, colors[i], (from + s) / TALL * (i ? 1 : 0.8), fast, Math.max(cheer, Math.min(1, wave) * (i ? 0.6 : 1)))
    })
    draw.end()
  }
  const turn = [0, 0]; let ease = 1
  function stand() { list.forEach((f, k) => { const h = Math.max(0.001, f.up.x) * POLE; m.compose(at.set(f.p.x, FLOOR - 0.01, f.p.z), q.setFromAxisAngle(up, f.turn), size.set(POLE * Math.min(1, h * 6), h, POLE)); flags.setMatrixAt(k, m) }); flags.instanceMatrix.needsUpdate = true; flags.visible = list.some(f => f.up.x > 0.001) }
  place(); stand()

  return {
    object,
    /** the visitor is near enough to see who is there */
    show() { draw.object.visible = true },
    get out() { return to === 1 },
    /** off to the middle, or back home */
    go(meet, at_once) { to = meet ? 1 : 0; wait = 0; if (at_once) { p = to; v = 0; cheer = to; for (const f of list) f.up.x = f.up.to = to, f.up.v = 0; ease = 1; place(); stand() } },
    hello() { wave = 1.5 },
    /** `near`: somebody is about to click; the first flag of each side looks out */
    step(dt, near) {
      clock += dt; ease = 1 - Math.exp(-dt * 9)
      const want = Math.max(-0.42, Math.min(0.42, (to - p) * 3.2)); v += (want - v) * Math.min(1, dt * 5.5); p = Math.min(1, Math.max(0, p + v * dt)); if (Math.abs(to - p) < 0.0008 && Math.abs(v) < 0.004) { p = to; v = 0 }
      if (to === 1 && p > 0.99 && !calm) { wait += dt; if (wait > 1.9) { to = 0; wait = 0 } }
      const together = to === 1 && p > 0.97 ? 1 : 0; cheer += (together - cheer) * Math.min(1, dt * 9); if (cheer < 0.001) cheer = 0; wave = Math.max(0, wave - dt * 1.1)
      let busy = v !== 0 || cheer > 0 || wave > 0
      list.forEach((f, k) => { const gone = p * f.way.long; f.up.to = gone > f.s + 0.22 ? 1 : (near || wave > 0.4) && p === 0 && (k === 0 || k === f.way.flags.length) ? (wave > 0.4 ? 1 : 0.6) : 0; if (!f.up.still) { f.up.step(dt); busy = true } else f.up.x = f.up.to; if (f.up.x < 0) { f.up.x = 0; f.up.v *= -0.2 } })
      spin += ((calm ? 0 : 0.5 + cheer * 9) - spin) * Math.min(1, dt * 1.6); mill.turning.rotation.z -= spin * dt
      const now = `${busy}`; if (busy || was !== now) { place(); stand() } was = now
      return busy
    },
  }
}
