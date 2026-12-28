// The desk: a plywood top on a light steel frame with crossed rods, the kind architects have been drawing on for seventy years.
// Underneath, a wire tray keeps the cables, and one of them goes to the socket in the wall.
import * as THREE from 'three'
import { spun, wire } from '../craft.js'
import { DESK, FLOOR, WALL } from '../layout.js'
import { between, plate, rounded } from './parts.js'
import { PLAIN, TONE, metal, satin, wood } from './surfaces.js'
import { outlet } from './walls.js'

// veneers of the plywood from top to bottom: thickness, tone
const PLY = [[0.085, 1.04], [0.05, 0.7], [0.09, 0.96], [0.05, 0.7], [0.085, 1]]
/** Birch is a little less yellow than the picture of its grain. */
const BIRCH = k => new THREE.Color(k, k * 1.03, k * 1.13)

export function buildFurniture(parts) {
  const top = wood('desk'), paint = satin(), bright = metal(), INK = 0x1b1716, ZINC = 0xb9b6ae

  /* ---------- top ---------- */
  let y = 0
  for (const [t, tone] of PLY) {
    const first = y === 0, g = plate(rounded(DESK.w - (tone < 0.8 ? 0.014 : 0), DESK.d - (tone < 0.8 ? 0.014 : 0), 0.3), t, first ? 0.012 : 0)
    // grain runs along the desk; on the edge it is stretched to fine lines
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) Math.abs(n.getZ(i)) > 0.5 ? uv.setXY(i, p.getX(i) / 13 + 0.2, p.getY(i) / 7) : uv.setXY(i, (p.getX(i) + p.getY(i)) / 9, y * 3 + p.getZ(i))
    parts.put(top, g, { at: [0, y - t, 0], turn: [-90, 0, 0], tint: BIRCH(tone), on: first ? 'desk' : undefined })
    y -= t
  }
  const under = new THREE.ShapeGeometry(new THREE.Shape(rounded(DESK.w - 0.02, DESK.d - 0.02, 0.3).map(([a, b]) => new THREE.Vector2(a, b)))), ground = under.attributes.uv
  for (let i = 0; i < ground.count; i++) ground.setXY(i, ground.getX(i) / 13, ground.getY(i) / 7)
  parts.put(top, under, { at: [0, y - 0.002, 0], turn: [90, 0, 0], tint: PLAIN })

  /* ---------- frame ---------- */
  const x = DESK.w / 2 - 1.15, z = DESK.d / 2 - 0.62, rail = y - 0.13, tube = 0.24, foot = FLOOR + 0.12, screw = spun([[0, 0], [0.04, 0], [0.055, 0.012], [0.055, 0.03], [0, 0.03]], 10)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.box(paint, [tube, rail - foot + tube / 2, tube], { at: [sx * x, (rail + tube / 2 + foot) / 2, sz * z], r: 0.03, tint: INK })
      parts.rod(bright, 0.05, 0.14, { at: [sx * x, FLOOR + 0.1, sz * z], seg: 10, tint: ZINC }); parts.put(paint, spun([[0, 0], [0.14, 0], [0.16, 0.02], [0.13, 0.07], [0, 0.07]], 18), { at: [sx * x, FLOOR, sz * z], tint: TONE.rubber })
      // a plate under the top, with two screws, holds each corner
      parts.box(paint, [0.62, 0.035, 0.62], { at: [sx * (x - 0.16), y - 0.018, sz * (z - 0.16)], r: 0.012, tint: INK })
      for (const k of [0.1, 0.36]) parts.put(bright, screw.clone(), { at: [sx * (x - k - 0.02), y - 0.034, sz * (z - 0.4 + (0.36 - k))], turn: [180, 0, 0], tint: ZINC })
      // and where the lower bar meets the leg, a bolt
      parts.put(bright, screw.clone(), { at: [sx * (x + tube / 2), foot + 0.75, sz * (z - 0.02)], turn: [0, 0, sx * -90], tint: ZINC })
    }
    parts.box(paint, [tube, tube, z * 2 - tube], { at: [sx * x, rail, 0], r: 0.03, tint: INK })
    parts.box(paint, [tube * 0.8, tube * 0.8, z * 2 - tube], { at: [sx * x, foot + 0.75, 0], r: 0.025, tint: INK })
  }
  // crossed rods at the back, held together by a clamp in the middle
  const back = -z, high = rail - 0.35, low = foot + 0.75, mid = (high + low) / 2
  for (const s of [-1, 1]) {
    parts.rod(paint, 0.052, Math.hypot(x * 2, high - low), { at: [0, mid, back + s * 0.07], turn: [0, 0, 90 - s * THREE.MathUtils.radToDeg(Math.atan2(high - low, x * 2)) * -1], seg: 10, tint: INK })
    for (const e of [[s * x, high], [-s * x, low]]) parts.rod(bright, 0.075, 0.09, { at: [e[0] - Math.sign(e[0]) * 0.02, e[1], back + s * 0.07 + 0.09], turn: [90, 0, 0], seg: 6, tint: ZINC })
  }
  parts.put(paint, spun([[0, -0.13], [0.22, -0.13], [0.25, -0.1], [0.25, 0.1], [0.22, 0.13], [0, 0.13]], 28), { at: [0, mid, back], turn: [90, 0, 0], tint: INK }); parts.rod(bright, 0.07, 0.31, { at: [0, mid, back], turn: [90, 0, 0], seg: 6, tint: ZINC })

  /* ---------- the tray, bent from wire ---------- */
  const tz = -2.55, ty = -1.35, tw = 4.4, dark = { tint: INK }
  for (const [dy, dz] of [[0, -0.42], [0, 0.42], [-0.42, -0.3], [-0.42, 0.3]]) parts.rod(paint, 0.028, tw * 2, { at: [0, ty + dy, tz + dz], turn: [0, 0, 90], seg: 6, ...dark })
  for (let i = 0; i <= 16; i++) { const rx = -tw + i * tw / 8; parts.put(paint, wire([[rx, ty, tz - 0.42], [rx, ty - 0.44, tz - 0.3], [rx, ty - 0.44, tz + 0.3], [rx, ty, tz + 0.42]], 0.02, { bend: 0.08, sides: 5, steps: 2 }), dark) }
  for (const s of [-1, 1]) for (const q of [-1, 1]) parts.put(paint, between([s * (tw - 0.5), y, tz + q * 0.42], [s * (tw - 0.5), ty, tz + q * 0.42], 0.06), dark)

  /* ---------- cables ---------- */
  parts.box(paint, [3.1, 0.24, 0.36], { at: [0.4, ty - 0.29, tz], r: 0.04, tint: TONE.white })
  for (let i = 0; i < 4; i++) { parts.rod(paint, 0.125, 0.02, { at: [-0.6 + i * 0.6, ty - 0.165, tz], seg: 18, tint: TONE.pale }); if (i < 3) parts.box(paint, [0.2, 0.22, 0.2], { at: [-0.6 + i * 0.6, ty - 0.06, tz], r: 0.04, tint: TONE.rubber }) }
  parts.box(paint, [0.2, 0.03, 0.12], { at: [1.6, ty - 0.165, tz], r: 0.01, tint: 0x8fb7c6 })
  // the cables of the keyboard, the screen and the lamp come over the back edge by themselves; from there they are led into the tray, and tied
  const cable = (pts, r = 0.05, tint = TONE.rubber) => parts.pipe(paint, pts, r, { sides: 7, seg: pts.length * 9, tint }), tie = (at, turn, r = 0.09) => parts.put(paint, new THREE.TorusGeometry(r, 0.022, 5, 14), { at, turn, tint: 0x8fb7c6 })
  cable([[0.2, -0.06, -3.99], [0.2, -0.4, -3.98], [0.1, -1.1, -3.6], [0, -1.5, -2.9], [0, ty - 0.16, tz]])
  cable([[2.62, -1.1, -3.95], [2.6, -1.5, -3.85], [2.4, -1.72, -3.3], [1.9, -1.62, -2.7], [0.6, ty - 0.16, tz]], 0.035, 0xa9ae98)
  cable([[5.05, -1.55, -3.9], [5.03, -1.9, -3.82], [4.75, -2.02, -3.3], [4.1, -1.8, -2.75], [2.6, -1.66, -2.6], [1.2, ty - 0.16, tz]], 0.027)
  // the one that feeds them all runs along the tray, down the leg and to the wall
  const down = -x - 0.02
  cable([[-1.1, ty - 0.3, tz], [-2.6, ty - 0.36, tz - 0.05], [-4.4, ty - 0.36, tz - 0.12], [-6.2, ty - 0.2, -3], [down + 0.2, -1.9, -3.36], [down, -2.6, -3.38], [down, -4.4, -3.38], [down, -6.3, -3.4], [down - 0.03, -6.95, -3.55], [-7.6, -7.05, -3.8], [-7.92, -6.6, -3.98], [-7.96, -5.98, -4.0]], 0.055)
  for (const h of [-2.75, -4.3, -5.9]) tie([down, h, -3.27], [90, 0, 0], 0.19)
  outlet(parts, [-7.6, -5.7, WALL])
  parts.put(paint, spun([[0, 0], [0.2, 0], [0.22, 0.03], [0.2, 0.26], [0.15, 0.32], [0, 0.32]], 20), { at: [-7.96, -5.7, WALL + 0.07], turn: [90, 0, 0], tint: TONE.rubber })
}
