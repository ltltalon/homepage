// A wire basket with a few crumpled sheets in it. A touch sends one flying; it knocks against the rim and drops back in.
// The paper really falls: a handful of balls, the rim, the wires and one another. Before a ball is thrown the throw is tried out in advance, until one is found that hits the rim and ends inside.
// By day it stands at the left end of the desk, where it is in nobody's way. By the evening somebody has moved it over to the chair.
import * as THREE from 'three'
import { along, dice, feel, part, puppet, set, shaded, smudge, spring, spun, ware, whole } from '../craft.js'

const H = 2.35, TOP = 1.02, LOW = 0.74, FOOT = 0.09, WIRE = 0.018, RIM = 0.045, G = 40, STEP = 1 / 120
const wide = y => LOW + (TOP - LOW) * y / H, LEAN = Math.atan((TOP - LOW) / H), cosLean = Math.cos(LEAN), sinLean = Math.sin(LEAN)
const EVENING = [10.4, 7.4] // where it stands then: x and z in the room
const PAPER = [[0.42, 0xf5f0e6], [0.39, 0xf1ebdf], [0.4, 0xd3deee], [0.37, 0xf6f1e8], [0.385, 0xefe0b4]]

/** A sheet that somebody crushed: uneven flat facets, most corners at the outside, some pushed in deep. */
function crumpled(r, color, seed) {
  const roll = dice(seed), g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3(), seen = new Map(), shade = new Float32Array(p.count * 3), c = new THREE.Color(color)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const key = v.toArray().map(x => Math.round(x * 500)).join() // corners that belong together stay together
    if (!seen.has(key)) seen.set(key, { shift: new THREE.Vector3(roll(-1, 1), roll(-1, 1), roll(-1, 1)).multiplyScalar(0.17), out: 1 - Math.pow(roll(), 2) * 0.3 })
    const { shift, out } = seen.get(key), k = 1 - (1 - out) * 1.5; v.add(shift).normalize().multiplyScalar(out * r); p.setXYZ(i, v.x, v.y, v.z); shade.set([c.r * k, c.g * k * 0.995, c.b * k * 0.98], i * 3)
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setAttribute('color', new THREE.BufferAttribute(shade, 3)); g.computeVertexNormals() // every facet keeps its own side
  g.setIndex(Array.from({ length: p.count }, (_, i) => i)); return part(g, { rough: 0.95 })
}

function basket() {
  const black = { color: 0x1d1e21, rough: 0.5, metal: 0.2 }, ring = (y, r, thick, seg = 52, sides = 6) => part(along(Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r) }), thick, sides, true), black), out = []
  for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); out.push(part(along([[wide(FOOT), FOOT], [wide(H), H]].map(([r, y]) => new THREE.Vector3(c * r, y, s * r)), WIRE, 5), black)) }
  out.push(ring(H, TOP, RIM, 60, 8), ring(FOOT, wide(FOOT), 0.034), ring(H * 0.36, wide(H * 0.36), WIRE * 1.15), ring(H * 0.68, wide(H * 0.68), WIRE * 1.15))
  out.push(part(spun([[0, FOOT - 0.012], [wide(FOOT), FOOT - 0.012], [wide(FOOT), FOOT + 0.012], [0, FOOT + 0.012]], 40), black))
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.4; out.push(...set(part(spun([[0, 0], [0.055, 0], [0.06, 0.02], [0.05, FOOT], [0, FOOT]], 12), { color: 0x2c2c2e, rough: 0.9 }), { at: [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6] })) }
  return out
}

/* ---------- the paper falls ---------- */

const D = new THREE.Vector3(), T = new THREE.Vector3()
/** One moment for all balls. Returns how hard one of them has just hit the rim. */
function fall(balls) {
  let knock = 0
  for (const b of balls) {
    if (b.still) continue
    b.v.y -= G * STEP; b.v.multiplyScalar(1 - 0.35 * STEP); b.p.addScaledVector(b.v, STEP); b.on = false
    /** Pushes the ball out of something: `n` points at the ball, `deep`: how far it is in. */
    const meet = (n, deep, back, grip) => {
      b.p.addScaledVector(n, deep); const into = b.v.dot(n); if (into >= 0) return 0
      b.v.addScaledVector(n, -into * (1 + (into < -1.2 ? back : 0))); T.copy(b.v).addScaledVector(n, -b.v.dot(n)); b.v.addScaledVector(T, -grip)
      b.spin.lerp(T.crossVectors(n, T).divideScalar(b.r), 0.5); b.on = true; return -into
    }
    const far = Math.hypot(b.p.x, b.p.z) || 1e-6, x = b.p.x / far, z = b.p.z / far
    if (b.p.y < H && far < wide(b.p.y)) { // inside
      const room = (wide(b.p.y) - far) * cosLean - b.r - WIRE; if (room < 0) meet(D.set(-x * cosLean, sinLean, -z * cosLean), -room, 0.3, 0.03)
      const low = b.p.y - b.r - FOOT; if (low < 0) meet(D.set(0, 1, 0), -low, 0.3, 0.06)
    } else {
      const dx = far - TOP, dy = b.p.y - H, d = Math.hypot(dx, dy), in_ = b.r + RIM - d
      if (in_ > 0 && d > 1e-6) knock = Math.max(knock, meet(D.set(x * dx / d, dy / d, z * dx / d), in_, 0.5, 0.05))
      else if (b.p.y < H) { const room = (far - wide(b.p.y)) * cosLean - b.r - WIRE; if (room < 0) meet(D.set(x * cosLean, -sinLean, z * cosLean), -room, 0.3, 0.05) }
      if (b.p.y < b.r) meet(D.set(0, 1, 0), b.r - b.p.y, 0.3, 0.05)
    }
  }
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], b = balls[j]; if (a.still && b.still) continue
    D.subVectors(b.p, a.p); const d = D.length(), deep = a.r + b.r - d; if (deep <= 0 || d < 1e-6) continue
    D.divideScalar(d); const into = b.v.dot(D) - a.v.dot(D)
    if (into < -1.4) for (const q of [a, b]) if (q.still) { q.still = false; q.calm = q.age = 0 } // a real hit wakes the one that lay there
    const wa = a.still ? 0 : b.still ? 1 : 0.5, wb = 1 - wa; a.p.addScaledVector(D, -deep * wa); b.p.addScaledVector(D, deep * wb)
    if (into < 0) { const k = -into * (into < -1.2 ? 1.25 : 1); a.v.addScaledVector(D, -k * wa); b.v.addScaledVector(D, k * wb) }
    a.on = b.on = true
  }
  for (const b of balls) {
    if (b.still) continue
    b.age += STEP; const tired = Math.max(0, b.age - 1.2) * 9 // after a while everything drags, so that no ball goes on trembling between two others
    if (b.on) { b.v.multiplyScalar(Math.max(0, 1 - (3.4 + tired) * STEP)); b.spin.multiplyScalar(Math.max(0, 1 - (5 + tired) * STEP)) }
    if (b.on && b.p.distanceToSquared(b.mark) < 0.0012 + tired * 0.0002) b.calm += STEP; else { b.mark.copy(b.p); b.calm = 0 } // it has hardly moved for a while: that will do
    if (b.calm > 0.25) { b.still = true; b.v.set(0, 0, 0); b.spin.set(0, 0, 0) }
  }
  return knock
}
const copy = balls => balls.map(b => ({ ...b, p: b.p.clone(), v: b.v.clone(), spin: b.spin.clone(), mark: b.mark.clone() }))
const inside = b => b.p.y < H && Math.hypot(b.p.x, b.p.z) < wide(b.p.y)

/** Finds a throw for ball `k`: up without touching anything, down onto the rim, and into the basket again with all the others, also those that are still in the air. Nothing if there is none. */
function aim(balls, k, roll) {
  let safe = null
  for (let n = 0; n < 60; n++) {
    const a = roll(0, Math.PI * 2), out = roll(0.4, 2), v = new THREE.Vector3(Math.cos(a) * out, roll(15, 16.8), Math.sin(a) * out), world = copy(balls), b = world[k]; b.still = false; b.calm = b.age = 0; b.v.copy(v)
    let hits = 0, early = false, t = 0
    for (; t < 3 && !early && !world.every(x => x.still); t += STEP) { const up = b.v.y > 0, hit = fall(world); if (hit > 0 && up && !hits) early = true; if (hit > 2) hits++; if (b.p.y < 1.2 && !inside(b)) break }
    if (early || !world.every(inside)) continue
    if (hits) return v
    safe ??= v
  }
  return safe
}

export default async ({ renderer, calm, place }) => {
  const roll = dice(77), wires = basket(), balls = PAPER.map(([r], i) => ({ r, p: new THREE.Vector3(roll(-0.25, 0.25), 1.2 + i * 0.95, roll(-0.25, 0.25)), v: new THREE.Vector3(), spin: new THREE.Vector3(), mark: new THREE.Vector3(), age: 0, calm: 0, still: false, on: false }))
  for (let t = 0; t < 7 && !balls.every(b => b.still); t += STEP) fall(balls) // they fall in once, before anybody looks
  for (const b of balls) { b.still = true; b.v.set(0, 0, 0); b.spin.set(0, 0, 0) }
  await shaded(renderer, wires, { walls: [[[0, 0, 0], [0, 1, 0], 6]], dark: 0.45 })
  const parts = { basket: { geo: whole(wires) } }; balls.forEach((b, i) => { parts['ball' + i] = { geo: crumpled(PAPER[i][0], PAPER[i][1], 100 + i * 31) } })
  const doll = puppet(parts, ware(), { room: 3.6 }), object = new THREE.Group(), N = doll.node, q = new THREE.Quaternion(), axis = new THREE.Vector3(), turns = balls.map((_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(roll(0, 6), roll(0, 6), roll(0, 6)))); object.add(doll.mesh, smudge(1.9)); object.userData.unmarked = true // the room would only see it in one of its two places
  const show = () => { balls.forEach((b, i) => { const n = N('ball' + i); n.position.copy(b.p); n.quaternion.copy(turns[i]) }); doll.follow() }
  show()

  const tiltX = spring(4.2, 0.14), tiltZ = spring(4.2, 0.14), hit = feel('basket', [2.2, 2.9, 2.2], [0, 1.45, 0]); let left = 0, moving = false, late = false
  object.add(hit)
  return {
    object, hit,
    tap(hit, st) {
      if (calm) return true
      const free = balls.map((b, i) => [b, i]).filter(([b]) => b.still || (b.on && inside(b))).sort((a, b) => b[0].p.y - a[0].p.y)[0], v = free && aim(balls, free[1], roll), side = st.t * 7 % 6.28; moving = true
      tiltX.v += Math.cos(side) * 0.35; tiltZ.v += Math.sin(side) * 0.35 // the basket gets a nudge in any case
      if (v) { const [b] = free; b.v.copy(v); b.still = false; b.calm = b.age = 0; b.spin.set(roll(-9, 9), roll(-5, 5), roll(-9, 9)) }
      return true
    },
    update(st) {
      const turned = late !== st.ending > 0
      if (turned) { late = !late; object.position.set(late ? EVENING[0] - place.at[0] : 0, 0, late ? EVENING[1] - place.at[2] : 0) }
      if (!moving) return turned
      const dt = Math.min(st.dt, 1 / 30)
      for (left += dt; left >= STEP; left -= STEP) {
        const hit = fall(balls); if (hit > 1.5) { const b = balls.reduce((a, c) => (c.v.lengthSq() > a.v.lengthSq() ? c : a)); tiltX.v += b.p.z * hit * 0.035; tiltZ.v -= b.p.x * hit * 0.035 }
        balls.forEach((b, i) => { const w = b.spin.length(); if (w > 0.05) turns[i].premultiply(q.setFromAxisAngle(axis.copy(b.spin).divideScalar(w), w * STEP)) })
      }
      tiltX.step(dt); tiltZ.step(dt); N('basket').rotation.set(tiltX.x, 0, tiltZ.x); show()
      moving = !(balls.every(b => b.still) && tiltX.still && tiltZ.still); if (!moving) { N('basket').rotation.set(0, 0, 0); doll.follow() }
      return true
    },
  }
}
