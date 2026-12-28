// The floor: oak blocks, 9 by 45 centimetres, laid in a herringbone at 45 degrees. Along the walls runs a border: a dark strip and one straight course.
// Every block is cut to fit by itself, has its own piece of grain and a tone of its own.
import * as THREE from 'three'
import { FLOOR } from '../layout.js'
import { ROOM as R } from './plan.js'
import { dice } from './parts.js'
import { wood } from './surfaces.js'

const LONG = 4.5, WIDE = 0.9, GAP = 0.013, TURN = Math.SQRT1_2
const BORDER = 0.9, STRIP = 0.16

/** Cuts a convex outline to a rectangle, side by side. */
function clip(points, x0, x1, z0, z1) {
  for (const [axis, at, keep] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const out = []
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], dp = (p[axis] - at) * keep, dq = (q[axis] - at) * keep
      if (dp >= 0) out.push(p)
      if (dp * dq < 0) { const f = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]) }
    })
    points = out
    if (points.length < 3) return []
  }
  return points
}

const tone = new THREE.Color()
/** One block, seen from above: its outline, and which way its grain runs. Laid by hand, so none lies perfectly level: a hair of tilt is enough for each to take the light in its own way. */
function block(outline, dx, dz, roll, low) {
  const pos = [], uv = [], nor = [], col = [], u0 = roll(), v0 = roll(), n = new THREE.Vector3((roll() - 0.5) * 0.028, 1, (roll() - 0.5) * 0.028).normalize()
  tone.setHSL(0.07 + roll() * 0.02, 0.1 + roll() * 0.16, 0.86 + roll() * 0.13).multiplyScalar(1.04)
  const put = ([x, z]) => { pos.push(x, FLOOR + low, z); uv.push(u0 + (x * dx + z * dz) / 16, v0 + (z * dx - x * dz) * 0.085); nor.push(n.x, n.y, n.z); col.push(tone.r, tone.g, tone.b) }
  for (let i = 1; i < outline.length - 1; i++) { put(outline[0]); put(outline[i]); put(outline[i + 1]) }
  const g = new THREE.BufferGeometry(), area = (outline[1][0] - outline[0][0]) * (outline[2][1] - outline[0][1]) - (outline[1][1] - outline[0][1]) * (outline[2][0] - outline[0][0])
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(area > 0 ? [...Array(pos.length / 3).keys()].reverse() : [...Array(pos.length / 3).keys()])
  return g
}

/** Blocks between `x0` and `x1`. `right`: whether the border turns the corner there. */
export function layFloor(parts, x0, x1, { right = false, low = 0, seed = 11 } = {}) {
  const oak = wood('floor'), roll = dice(seed), edge = R.back + BORDER + STRIP, end = right ? x1 - BORDER - STRIP : x1
  // what shows between the blocks
  parts.put(oak, new THREE.PlaneGeometry(x1 - x0, R.front - R.back).rotateX(-Math.PI / 2), { at: [(x0 + x1) / 2, FLOOR - 0.03 + low, (R.front + R.back) / 2], tint: 0.34, on: 'floor' })
  // the pattern repeats along (WIDE, WIDE) and (LONG, -LONG); turned by 45 degrees the zigzags run towards the visitor
  const turn = (a, b) => [(a - b) * TURN + 1.2, (a + b) * TURN]
  const reach = Math.ceil(40 / WIDE)
  for (let i = -reach; i < reach; i++) for (let j = -6; j <= 6; j++) for (const up of [0, 1]) {
    const a = i * WIDE + j * LONG, b = i * WIDE - j * LONG, g = GAP
    const [a0, a1, b0, b1] = up ? [a + g, a + WIDE - g, b + WIDE + g, b + WIDE + LONG - g] : [a + g, a + LONG - g, b + g, b + WIDE - g]
    const corners = [turn(a0, b0), turn(a1, b0), turn(a1, b1), turn(a0, b1)], chance = [roll(), roll()]
    if (corners.every(c => c[0] < x0 || c[0] > end || c[1] < edge || c[1] > R.front)) { if (!corners.some((c, k) => { const d = corners[(k + 1) % 4]; return Math.max(c[0], d[0]) > x0 && Math.min(c[0], d[0]) < end && Math.max(c[1], d[1]) > edge && Math.min(c[1], d[1]) < R.front })) continue }
    const cut = clip(corners, x0, end - GAP, edge + GAP, R.front)
    if (cut.length > 2) parts.put(oak, block(cut, up ? -TURN : TURN, TURN, dice(1 + (chance[0] * 1e6 | 0)), low), { on: 'floor' })
  }
  // the border: along the back wall, and along the right one if it is there
  const run = (len, from, make) => { for (let s = from - roll() * 4; s < len;) { const l = 7 + roll() * 5, s0 = Math.max(from, s), s1 = Math.min(len, s + l); if (s1 - s0 > 0.1) make(s0 + GAP, s1 - GAP); s += l } }
  const strip = 0x5a3a24
  run(right ? x1 : x1, x0, (a, b) => parts.put(oak, block([[a, R.back], [b, R.back], [b, R.back + BORDER], [a, R.back + BORDER]].map(([x, z]) => [Math.min(x, right ? x1 - (z - R.back) : x), z]), 1, 0, roll, low), { on: 'floor' }))
  parts.put(oak, new THREE.PlaneGeometry(end + (right ? STRIP : 0) - x0, STRIP - GAP * 2).rotateX(-Math.PI / 2), { at: [(x0 + end + (right ? STRIP : 0)) / 2, FLOOR + low, R.back + BORDER + STRIP / 2], tint: strip, on: 'floor' })
  if (!right) return
  run(R.front, R.back, (a, b) => parts.put(oak, block([[x1 - BORDER, a], [x1, a], [x1, b], [x1 - BORDER, b]].map(([x, z]) => [x, Math.max(z, R.back + (x1 - x))]), 0, 1, roll, low), { on: 'floor' }))
  parts.put(oak, new THREE.PlaneGeometry(STRIP - GAP * 2, R.front - edge).rotateX(-Math.PI / 2), { at: [end + STRIP / 2, FLOOR + low, (R.front + edge) / 2], tint: strip, on: 'floor' })
}
