// The cabinet under the printer, for drawings: eight flat drawers in pale enamel on a black stand. The top one swallows the letters when the word is done.
import * as THREE from 'three'
import { brick, part, peg, plate, slab, spun } from '../../craft.js'

const W = 3.9, D = 3.5, LEG = 0.92, TOP = 5.85, SHELL = 0.07, DRAWERS = 8
export const CABINET = { w: W, d: D, top: TOP, front: D / 2 }
const enamel = { color: 0xc3c9c2, rough: 0.46 }, black = { color: 0x1d1a19, rough: 0.5 }, chrome = { color: 0xcfd1d0, metal: 0.9, rough: 0.24 }, paper = { color: 0xf7f2e6, rough: 0.95 }

export function cabinet() {
  const still = [], pitch = (TOP - LEG - SHELL * 2 - 0.03) / DRAWERS, front = pitch - 0.035, inner = W - SHELL * 2, mid = (TOP + LEG) / 2, tall = TOP - LEG
  // the shell
  still.push(part(brick(W, SHELL, D, 0.02, [16, 1, 14]), { ...enamel, at: [0, TOP - SHELL / 2, 0] }), part(brick(W, SHELL, D, 0.02, [4, 1, 4]), { ...enamel, at: [0, LEG + SHELL / 2, 0] }), part(brick(inner, tall - 0.1, 0.05, 0.01, [3, 4, 1]), { ...enamel, at: [0, mid, -D / 2 + 0.05] }))
  for (const s of [-1, 1]) still.push(part(brick(SHELL, tall - SHELL * 2 + 0.03, D, 0.012, [1, 8, 5]), { ...enamel, at: [s * (W / 2 - SHELL / 2), mid, 0] }))
  // the stand
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) still.push(part(brick(0.13, LEG - 0.03, 0.13, 0.015, [1, 3, 1]), { ...black, at: [x * (W / 2 - 0.12), (LEG - 0.03) / 2 + 0.03, z * (D / 2 - 0.14)] }), part(peg(0.08, 0.04, 12), { ...black, color: 0x2c2826, rough: 0.9, at: [x * (W / 2 - 0.12), 0, z * (D / 2 - 0.14)] }))
    still.push(part(brick(0.1, 0.1, D - 0.4, 0.012), { ...black, at: [x * (W / 2 - 0.12), LEG - 0.06, 0] }), part(brick(W - 0.36, 0.1, 0.1, 0.012), { ...black, at: [0, LEG - 0.06, x * (D / 2 - 0.14)] }), part(brick(0.07, 0.07, D - 0.4, 0.01), { ...black, at: [x * (W / 2 - 0.12), 0.24, 0] }))
  }
  // the drawers, from the top down
  const drawers = Array.from({ length: DRAWERS }, (_, i) => {
    const y = TOP - SHELL - 0.015 - pitch * (i + 0.5), z = D / 2, high = front - 0.1, long = D - 0.24, parts = [
      part(brick(inner - 0.04, front, 0.06, 0.014, [6, 1, 1]), { ...enamel, at: [0, y, z - 0.045] }), part(brick(inner - 0.2, 0.03, long, 0.006), { ...enamel, at: [0, y - high / 2, z - 0.07 - long / 2] }), part(brick(inner - 0.2, high, 0.03, 0.006), { ...enamel, at: [0, y, z - 0.07 - long] }),
      ...[-1, 1].map(s => part(brick(0.03, high, long, 0.006), { ...enamel, at: [s * (inner / 2 - 0.1), y, z - 0.07 - long / 2] })),
    ]
    for (const s of [-1, 1]) {
      const x = s * W * 0.27
      // a cup to pull, and above it a frame with an empty label
      parts.push(part(spun([[0.165, 0], [0.15, 0.05], [0.09, 0.09], [0, 0.1]], 12, 180), { ...chrome, scale: [0.75, 1, 1], turn: [0, -90, 0], at: [x, y - 0.085, z - 0.02] }), part(slab(plate(0.4, 0.15, 0.02, 2), 0.012, { bevel: 0.003 }), { ...chrome, turn: [90, 0, 0], at: [x, y + 0.125, z - 0.014] }), part(brick(0.34, 0.095, 0.006, 0.002), { ...paper, at: [x, y + 0.125, z + 0.002] }))
    }
    return { at: [0, y, z], geo: parts, floor: y - high / 2 + 0.015 }
  })
  return { still, drawers }
}
