// The people on the paths. Most run round the pink loop; some leave it for the ramp in the western court, cross the net below the deck and come up again in the east.
// While the deck is up the ramps end in the air. Whoever wants to change over waits there until it is back.
import * as THREE from 'three'
import { folk } from './shelf.js'
import { route } from './sihui-tracks-mix.js'
import { DOWN, LOOP, Y } from './sihui-tracks-plan.js'

const TALL = 0.4, INK = '#1a1411'
/** the way across the net, from the foot of the western ramp to the foot of the eastern one */
const BELOW = [[-1.42, -2.0], [-2.3, -1.98], [-2.62, -2.7], [-2.5, -3.7], [-1.75, -4.55], [-0.75, -4.35], [0.1, -3.5], [0.75, -3.15], [1.4, -3.45], [2.05, -3.85]]
/** [start along the way, speed, lane from −1 to 1] */
const LAPS = [[1.5, 0.86, -1], [2.1, 0.86, 0], [9.5, 0.98, 1], [16.5, 0.8, 0], [21.4, 0.9, -1], [27, 0.84, 1], [27.6, 0.84, 0], [35.5, 0.94, 0], [41, 0.88, 1]]
const DIPS = [[3, 0.9], [14.5, 0.86], [15.4, 0.86], [27, 0.92]]
/** People who stay where they are: [x, z, facing in degrees, on 'deck' | 'net' | 'ground'] */
const STAND = [
  [-4.4, -4.9, 100, 'deck'], [-4.1, -4.7, -120, 'deck'], [-3.4, 1.9, 40, 'deck'], [3.9, 2.4, -60, 'deck'], [4.15, 2.1, 150, 'deck'], [2.2, -7.9, 170, 'deck'], [-1.5, 4.3, 20, 'deck'], [0.4, 6.3, 0, 'deck'], [0.75, 6.35, 15, 'deck'], [-2.05, 6.6, -30, 'deck'],
  [2.55, 5.0, -100, 'deck'], [-8.6, 3.4, 90, 'deck'], [8.1, 3.6, -90, 'deck'], [-11.6, 3.9, 180, 'deck'], [11.4, 4.1, 0, 'deck'], [6.4, 4.2, 90, 'deck'], [-5.6, 4.0, -90, 'deck'],
  [-2.2, 6.5, 0, 'net'], [2.6, 5.6, 60, 'net'], [1.7, 6.7, 160, 'net'], [-3.3, 1.2, 0, 'net'],
  [-9.3, 7.75, 0, 'ground'], [-6.1, 7.85, 90, 'ground'], [-2.8, 8.2, -20, 'ground'], [3.1, 8.3, 40, 'ground'], [7.7, 8.0, 180, 'ground'], [7.95, 8.1, -150, 'ground'], [12.6, 8.4, 0, 'ground'], [-13.4, 8.2, 60, 'ground'],
]

const q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), at = new THREE.Vector3(), size = new THREE.Vector3().setScalar(TALL), m4 = new THREE.Matrix4(), flat = new THREE.Vector3()

/** The round trip: along the loop from the top of the eastern ramp to that of the western one, down, across, and up again. Points carry what they stand on. */
function trip(loop) {
  const nearest = p => { let best = 1e9, at = 0; loop.plan.forEach((l, i) => { const d = Math.hypot(l[0] - p[0], l[1] - p[1]); if (d < best) { best = d; at = i } }); return at / (loop.plan.length - 1) * loop.length }
  const from = nearest(DOWN.east[0]) + 0.7, to = nearest(DOWN.west[0]) - 0.2, long = ((to - from) % loop.length + loop.length) % loop.length, pts = [], o = {}, y = Y.top + 0.03
  for (let s = 0; s <= long; s += 0.5) { loop.at(from + s, o); pts.push([o.x, y, o.z]) }
  const slope = (list, a, b) => list.map(([x, z], i) => [x, a + (b - a) * i / (list.length - 1), z]), west = slope(DOWN.west, Y.top, Y.net), east = slope([...DOWN.east].reverse(), Y.net, Y.top)
  const w = pts.length + west.length - 1, e = w + BELOW.length + 1; pts.push(...west, ...BELOW.map(([x, z]) => [x, Y.net, z]), ...east)
  const r = route(pts, { closed: true, step: 0.08 }), find = p => { let best = 1e9, at = 0; r.list.forEach((l, i) => { const d = Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]); if (d < best) { best = d; at = i } }); return at / (r.list.length - 1) * r.length }
  return { ...r, foot: [find(pts[w]), find(pts[e])] } // the two places where one steps from one level to the other
}

export function createRunners(calm) {
  const loop = route(LOOP, { closed: true, step: 0.1 }), dip = trip(loop), all = LAPS.length + DIPS.length + STAND.length
  const people = folk(Array.from({ length: all }, () => [0, 0, 0]), { h: TALL, color: INK }), spots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#120806', transparent: true, opacity: 0.26, depthWrite: false }), all)
  people.castShadow = false; spots.frustumCulled = false; spots.renderOrder = 1 // they never stop; a real shadow would have to be worked out again in every frame
  const laps = LAPS.map(([s, v, lane], i) => ({ s, v, now: v, lane, i })), dips = DIPS.map(([s, v], k) => ({ s, v, now: v, lane: 0, i: LAPS.length + k })), o = {}
  function set(i, x, y, z, a, lean, hop) {
    q.setFromAxisAngle(UP, a); if (lean) q.multiply(tilt.setFromAxisAngle(SIDE, lean))
    people.setMatrixAt(i, m4.compose(at.set(x, y + hop, z), q, size)); spots.setMatrixAt(i, m4.compose(at.set(x, y + 0.012, z), tilt.identity(), flat.setScalar(1 - hop * 5)))
  }
  const draw = (r, way, up, t) => {
    way.at(r.s, o); const side = r.lane * 0.145, on = way === loop || r.s < way.foot[0] || r.s >= way.foot[1] ? up.deck : up.net, run = r.now / r.v
    set(r.i, o.x - Math.cos(o.a) * side, o.y + on, o.z + Math.sin(o.a) * side, o.a, 0.2 * run, calm ? 0 : Math.abs(Math.sin(t * 9.2 + r.i * 1.7)) * 0.045 * (0.35 + 0.65 * run))
  }
  let was = null
  function stand(up) { STAND.forEach(([x, z, turn, on], k) => set(LAPS.length + DIPS.length + k, x, on === 'deck' ? Y.top + up.deck : on === 'net' ? Y.net + up.net : Y.ground, z, turn * Math.PI / 180, 0, 0)) }
  function step(dt, t, up) {
    for (const r of laps) { r.s = (r.s + r.v * dt) % loop.length; draw(r, loop, up, t) }
    const apart = up.deck - up.net > 0.12
    for (const r of dips) {
      let stop = 1e9 // how far it may go
      if (apart) for (const f of dip.foot) { const d = ((f - 0.12 - r.s) % dip.length + dip.length) % dip.length; stop = Math.min(stop, d) }
      for (const other of dips) if (other !== r) { const d = ((other.s - r.s) % dip.length + dip.length) % dip.length; stop = Math.min(stop, Math.max(0, d - 0.34)) }
      const v = Math.min(r.v, stop * 3); r.now += (v - r.now) * Math.min(1, dt * 8); r.s = (r.s + Math.min(r.now * dt, stop)) % dip.length; draw(r, dip, up, t)
    }
    if (was === null || was !== up.deck) { stand(up); was = up.deck }
    people.instanceMatrix.needsUpdate = spots.instanceMatrix.needsUpdate = true
  }
  const object = new THREE.Group(); object.add(people, spots); step(0, 0, { deck: 0, net: 0 })
  return { object, step, dip, loop }
}
