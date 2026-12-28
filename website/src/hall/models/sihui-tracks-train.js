// The trains that pass under the deck. One stands at the platform; when it leaves, the next one comes in from the other side and takes its place.
// At the edge of the board they are cut off like everything else: whatever would stick out is pushed back on to the edge, so the cut face is always there, in black.
import * as THREE from 'three'
import { stuff } from './shelf.js'
import { linear, sheet } from './sihui-tracks-mix.js'
import { RAILS, Y } from './sihui-tracks-plan.js'

const SKIN = linear('#f3f1ec'), GLASS = linear('#1d1815'), BAND = linear('#a9a7a2')
const CARS = 6, CAR = 2.13, GAP = 0.07, LONG = CARS * CAR + (CARS - 1) * GAP, EDGE = 15, STANDS = -2.4
/** How far apart the two trains are. When one has gone this far, the other one stands where it stood. */
export const NEXT = 46

/** one side of the section, from the roof down: [distance from the middle, height] */
const SECTION = [[0.06, 0.645], [0.145, 0.61], [0.188, 0.53], [0.194, 0.4], [0.19, 0.09], [0.16, 0.05]]

function build() {
  const cars = [], s = sheet(), y = Y.ground + 0.075, z = RAILS[3][0][1], ring = [...SECTION.map(([a, h]) => [a, h]), ...SECTION.map(([a, h]) => [-a, h]).reverse()]
  for (const from of [STANDS - LONG / 2, STANDS - LONG / 2 - NEXT]) for (let k = 0; k < CARS; k++) {
    const x0 = from + k * (CAR + GAP), x1 = x0 + CAR, nose = h => 0.2 * Math.max(0, (h - 0.16) / 0.48), back = h => x0 + (k === 0 ? nose(h) : 0), front = h => x1 - (k === CARS - 1 ? nose(h) : 0)
    ring.forEach(([a, h], i) => { const [b, g] = ring[(i + 1) % ring.length]; s.quad([[front(h), y + h, z + a], [front(g), y + g, z + b], [back(g), y + g, z + b], [back(h), y + h, z + a]], SKIN) })
    for (const [at, dir] of [[back, -1], [front, 1]]) for (let i = 0; i < SECTION.length - 1; i++) { // the ends are black: between two cars there is nothing to see, and in front there is a pane
      const [[a, h], [b, g]] = [SECTION[i], SECTION[i + 1]], q = [[at(h), y + h, z + a], [at(h), y + h, z - a], [at(g), y + g, z - b], [at(g), y + g, z + b]]; s.quad(dir > 0 ? q : q.reverse(), GLASS)
    }
    for (const side of [-1, 1]) {
      const strip = (u0, u1, h0, h1, color) => { const w = z + side * 0.199, q = [[u0, y + h0, w], [u1, y + h0, w], [u1, y + h1, w], [u0, y + h1, w]]; s.quad(side > 0 ? q : q.reverse(), color) }
      const a = x0 + 0.13, w = (CAR - 0.26) / 5
      for (let i = 0; i < 5; i++) { strip(a + i * w + 0.05, a + (i + 1) * w - 0.05, 0.31, 0.49, GLASS); if (i < 4) strip(a + (i + 1) * w - 0.014, a + (i + 1) * w + 0.014, 0.07, 0.52, BAND) }
    }
    if (k < CARS - 1) s.bar(x1 + GAP / 2, z, GAP, 0.24, y + 0.1, y + 0.54, GLASS)
    s.bar((x0 + x1) / 2, z, CAR - 0.3, 0.2, Y.ground + 0.03, y + 0.06, GLASS)
    cars.push([x0, x1 + GAP, s.count]) // from, to, and the last of its points
  }
  return { geometry: s.geometry(), cars }
}

export function createTrain() {
  const { geometry, cars } = build(), at = geometry.attributes.position, home = at.array.slice(), object = new THREE.Mesh(geometry, stuff('metal', { color: '#ffffff', shaded: true, roughness: 0.5, metalness: 0.12 }))
  object.castShadow = object.receiveShadow = true; object.frustumCulled = false
  let x = 0, v = 0, to = 0, drawn = null
  function place() {
    if (x === drawn) return false
    let i = 0
    for (const [from, to, end] of cars) {
      const out = from + x >= EDGE || to + x <= -EDGE // nothing of it is left on the board
      for (; i < end; i++) { at.array[i * 3] = Math.min(EDGE, Math.max(-EDGE, home[i * 3] + x)); at.array[i * 3 + 1] = out ? 0.5 : home[i * 3 + 1] }
    }
    at.needsUpdate = true; drawn = x
    return true
  }
  place()
  return {
    object,
    /** `there`: the next train has come */
    go(there, at_once) { to = there ? NEXT : 0; if (at_once) { x = to; v = 0 } },
    get still() { return x === to },
    /** It starts gently, runs, and brakes in time to stop exactly where it should. */
    step(dt) {
      if (x !== to) {
        const left = to - x, dir = Math.sign(left), most = Math.sqrt(2 * 26 * Math.abs(left)), speed = Math.max(-34, Math.min(34, v + dir * 30 * dt))
        v = dir * Math.min(dir * speed, most); x += v * dt
        if (Math.abs(to - x) < 0.02 || Math.sign(to - x) !== dir) { x = to; v = 0 }
      }
      return place()
    },
  }
}
