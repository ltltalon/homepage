// A rail with pegs on the wall to the right: a working jacket, a cap and a canvas bag. Jacket and bag are real cloth in the way they hang: cut from patterns, sewn and left to
// fall by a simulation, see models/desk/props. Whatever is touched swings on its peg: the jacket slowly, with its sleeves behind it, the bag with a twist, the cap like a bell.
import * as THREE from 'three'
import { model } from '../../gl/engine.js'
import { brick, extent, feel, part, peg, sees, set, shaded, spring, spun, ware, whole } from '../craft.js'

const HIGH = 2.62, OUT = 0.45, PEGS = Array.from({ length: 8 }, (_, i) => -2.45 + i * 0.65), wood = { wood: 'x', rough: 0.7 }
// where each one hangs and how askew, what it is made of, how deep its joints lie below the peg, how heavy it is, and how it swings: per second, how soon it stops, and how much the cloth below lags
const THINGS = {
  bag: { at: [PEGS[1], HIGH, OUT], rest: 0, weight: 1, cloth: { bag: 0xeee5d2, strap: 0x1240bd, base: 0x1240bd }, joints: [0, 2.1, 3.2], swing: [0.86, 0.075], lag: 0.45, size: [2.3, 4.5, 0.9], push: { sway: 1.05, out: -0.9, twist: 2.6 } },
  cap: { at: [PEGS[3], HIGH - 0.03, OUT + 0.17], rest: -0.1, weight: 0.3, cloth: { cap: 0x9b8263, peak: 0x8e7556 }, joints: [0], swing: [1.55, 0.06], lag: 0, size: [1.6, 2.5, 1.1], push: { sway: 2.7, out: -1.3, twist: 4.2 } },
  coat: { at: [PEGS[6], HIGH, OUT], rest: 0, weight: 3, cloth: { coat: 0x566c9c, pocket: 0x5d74a6, button: 0x211d1b }, joints: [0, 1.7, 3.3, 4.7], swing: [0.74, 0.085], lag: 0.55, size: [2.8, 5.7, 1], push: { sway: 0.95, out: -0.75, twist: 0.5 } },
}
// who can bump into whom: the left one, the right one, how deep below the pegs they meet, how far apart they are there, and how springy the bump is
const BUMPS = [['cap', 'coat', 1.7, -0.04, 0.5], ['bag', 'coat', 3.8, 0.55, 0.3], [null, 'bag', 4, 0.04, 0.35]]
const SHOULDER = [1.1, -2.1, 0], clamp = THREE.MathUtils.clamp

/** How much each joint carries of a point `d` below the peg: always two of them, so that cloth bends and does not break. */
function carried(joints, d) {
  const mid = joints.map((j, i) => (i + 1 < joints.length ? (j + joints[i + 1]) / 2 : j + 0.6)); let i = 0
  while (i < mid.length - 1 && d > mid[i + 1]) i++
  if (d <= mid[0] || mid.length === 1) return [[0, 1]]
  if (i >= mid.length - 1) return [[mid.length - 1, 1]]
  const t = clamp((d - mid[i]) / (mid[i + 1] - mid[i]), 0, 1); return [[i, 1 - t], [i + 1, t]]
}

export default async ({ renderer, calm, place }) => {
  const { scene } = await model('desk/wardrobe'), object = new THREE.Group(), bones = [new THREE.Bone()], parts = []
  const bone = (parent, at) => { const b = new THREE.Bone(); b.position.set(...at); parent.add(b); bones.push(b); return bones.length - 1 }
  /** Says for every point which joints move it. */
  const bind = (g, of) => {
    const p = g.attributes.position, n = p.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) of(p, i).slice(0, 4).forEach(([b, w], k) => { index[i * 4 + k] = b; weight[i * 4 + k] = w })
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); return g
  }

  /* ---------- the rail ---------- */
  const knob = spun([[0, 0], [0.075, 0], [0.062, 0.05], [0.056, 0.3], [0.06, 0.52], [0.088, 0.6], [0.1, 0.68], [0.088, 0.76], [0.045, 0.805], [0, 0.812]], 16), rail = [
    part(brick(5.12, 0.52, 0.13, 0.03, [10, 1, 1]), { ...wood, color: 0xf3dfbd, at: [(PEGS[0] + PEGS[7]) / 2, HIGH + 0.02, 0.065] }),
    ...PEGS.map((x, i) => part(knob.clone(), { ...wood, wood: 'z', color: 0xecd2a8, shift: i * 0.23, turn: [84, 0, 0], at: [x, HIGH - 0.06, 0.12] })),
    ...[PEGS[0] + 0.325, (PEGS[3] + PEGS[4]) / 2, PEGS[6] + 0.325].map(x => part(peg(0.05, 0.02, 12, 0.006), { color: 0xbfc3c5, metal: 0.9, rough: 0.3, turn: [90, 0, 0], at: [x, HIGH + 0.02, 0.128] })),
  ]
  for (const g of rail) parts.push(bind(g, () => [[0, 1]]))

  /* ---------- what hangs on it ---------- */
  const things = Object.entries(THINGS).map(([name, t]) => {
    const chain = []; t.joints.forEach((d, i) => chain.push(bone(i ? bones[chain[i - 1]] : bones[0], i ? [0, t.joints[i - 1] - d, 0] : t.at)))
    const arms = name === 'coat' ? [-1, 1].map(s => bone(bones[chain[1]], [SHOULDER[0] * s, SHOULDER[1] + t.joints[1], SHOULDER[2]])) : []
    for (const [k, color] of Object.entries(t.cloth)) {
      const src = scene.getObjectByName(k), g = src.geometry.clone(), mark = g.attributes._mark, sleeve = name === 'coat' && mark
      src.updateMatrix(); const plain = new THREE.BufferGeometry(), n = g.attributes.position.count, pos = new Float32Array(n * 3), v = new THREE.Vector3()
      for (let i = 0; i < n; i++) v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(src.matrix).toArray(pos, i * 3)
      plain.setAttribute('position', new THREE.BufferAttribute(pos, 3)); plain.setIndex([...g.index.array]); plain.computeVertexNormals()
      const done = part(plain, { color, rough: k === 'button' ? 0.4 : 0.93 })
      if (k === 'cap') { const c = done.attributes.color; for (let i = 0; i < c.count; i++) if (mark.getX(i) > 0.5) c.setXYZ(i, c.getX(i) * 0.45, c.getY(i) * 0.45, c.getZ(i) * 0.45) } // the seams between its panels
      bind(done, (p, i) => { const s = sleeve ? sleeve.getX(i) : 0, body = carried(t.joints, -p.getY(i)).map(([j, w]) => [chain[j], w * (1 - s)]); return s > 0.002 ? [...body, [arms[p.getX(i) > 0 ? 1 : 0], s]] : body })
      parts.push(done.translate(...t.at))
    }
    const lag = () => t.joints.slice(1).map((_, i) => spring(1.25 + i * 0.28, 0.16))
    return { name, ...t, chain, arms, sway: spring(...t.swing, t.rest), out: spring(t.swing[0] * 1.15, 0.14), turn: spring(t.swing[0] * 1.3, 0.1), sideLag: lag(), outLag: lag(), armSide: arms.map((_, i) => spring(1.05 + i * 0.09, 0.09)), armOut: arms.map((_, i) => spring(0.98 + i * 0.1, 0.1)), awake: true }
  }), named = Object.fromEntries(things.map(t => [t.name, t]))
  await shaded(renderer, parts, { walls: [[[0, 0, 0], [0, 0, 1], 12]], dark: 0.3 })

  const mesh = new THREE.SkinnedMesh(whole(parts), ware({ side: THREE.DoubleSide })); mesh.add(bones[0]); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = true
  mesh.geometry.computeBoundingSphere(); mesh.boundingSphere = mesh.geometry.boundingSphere.clone(); mesh.boundingSphere.radius += 1.2; mesh.raycast = () => {}; object.add(mesh)

  /* ---------- how it swings ---------- */
  function step(t, dt) {
    const was = [t.sway.v, t.out.v]
    t.sway.step(dt); t.out.step(dt); t.turn.step(dt)
    if (t.out.x > 0) { t.out.x = 0; if (t.out.v > 0) { t.sway.v += t.out.v * 0.05; t.out.v *= -0.28 } } // back against the wall, with a soft knock
    // cloth further down is late: it only feels how the part above it speeds up and slows down
    const pull = (list, dv) => { for (const s of list) { const v = s.v; s.v -= dv * t.lag; s.step(dt); dv = dv * 0.7 + (s.v - v) } }
    pull(t.sideLag, t.sway.v - was[0]); pull(t.outLag, t.out.v - was[1])
    for (const s of t.armSide) { s.v -= (t.sway.v - was[0]) * 0.5; s.step(dt) }
    for (const s of t.armOut) { s.v -= (t.out.v - was[1]) * 0.7; s.step(dt) }
    const b = i => bones[t.chain[i]].rotation; b(0).set(t.out.x, t.turn.x, t.sway.x)
    const room = 0.01 - t.out.x * 0.5; t.sideLag.forEach((s, i) => b(i + 1).set(clamp(t.outLag[i].x, -0.3, room), 0, clamp(s.x, -0.35, 0.35))) // never into the wall
    t.arms.forEach((a, i) => bones[a].rotation.set(clamp(t.armOut[i].x, -0.4, room), 0, clamp(t.armSide[i].x, -0.2, 0.2)))
    const all = [t.sway, t.out, t.turn, ...t.sideLag, ...t.outLag, ...t.armSide, ...t.armOut]; t.awake = !all.every(s => Math.abs(s.v) < 0.012 && Math.abs(s.to - s.x) < 0.0025)
  }

  /** Whoever swings into a neighbour pushes it along, the lighter one further than the heavier one. */
  function bump([left, right, deep, gap, bounce]) {
    const a = named[left], b = named[right], over = (a ? a.sway.x * deep : 0) - b.sway.x * deep - gap; if (over <= 0) return
    const wa = a ? b.weight / (a.weight + b.weight) : 0, wb = 1 - wa, into = (a ? a.sway.v : 0) - b.sway.v
    if (a) a.sway.x -= over * wa / deep; b.sway.x += over * wb / deep
    if (into <= 0) return
    const k = into * (1 + (into > 0.12 ? bounce : 0)); if (a) { a.sway.v -= k * wa; a.turn.v += k * wa * 0.5; a.awake = true } b.sway.v += k * wb; b.turn.v -= k * wb * 0.5; b.awake = true
  }

  const spot = extent(place), hit = things.map(t => feel(t.name, t.size, [t.at[0], t.at[1] - t.size[1] / 2 + 0.15, 0.5])), p = new THREE.Vector3(); let side = 1
  return {
    object, hit,
    tap(h) {
      if (calm) return true
      const t = things.find(x => x.name === h.object.userData.name) ?? things[0], x = h.point ? object.worldToLocal(p.copy(h.point)).x - t.at[0] : 0; side = Math.abs(x) > 0.2 ? -Math.sign(x) : -side // it goes away from the finger
      const push = (s, v) => { s.v = clamp(s.v + v, -Math.abs(v) * 1.8, Math.abs(v) * 1.8) }
      push(t.sway, side * t.push.sway); push(t.out, t.push.out); push(t.turn, side * t.push.twist); t.awake = true
      for (const o of things) if (o !== t) { o.sway.v += side * t.push.sway * 0.07; o.awake = true } // they hang on the same board
      return true
    },
    update(st) {
      if (!sees(st, spot)) return false
      const dt = Math.min(st.dt, 1 / 30), wind = calm || st.gust < 0.03 ? 0 : st.gust; let moving = false
      things.forEach((t, i) => { t.sway.to = t.rest + wind * 0.05 * (1 + i * 0.12); t.out.to = -wind * 0.045; if (wind) t.awake = true; if (t.awake) { step(t, dt); moving = true } })
      if (moving) for (const b of BUMPS) bump(b)
      return moving && st.gust < 0.05 // while the camera is on its way nobody looks at their shadows
    },
  }
}
