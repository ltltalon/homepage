// The Mountains: the ground they stand on, traced from the ground floor plan in its own pixels: the road round the site, the diagonal paths, the lawns between them, and the paving in front of the shops.
// The board cuts the plan off, as a model does.
import { STOREY, dice, px } from './the-mountains-plan.js'
import { inset } from './the-mountains-sheet.js'

const ROAD = [[3, 130], [16, 104], [84, 42], [120, 24], [176, 21], [790, 284], [817, 305], [828, 335], [828, 828], [905, 828], [905, 890], [828, 890], [828, 1455], [812, 1486], [772, 1496], [34, 1266], [12, 1246], [3, 1215]]
const PAVED = [[50, 150], [62, 128], [166, 66], [186, 68], [770, 318], [783, 338], [783, 828], [828, 828], [828, 890], [783, 890], [783, 1420], [766, 1434], [76, 1221], [58, 1208], [50, 1190]]
const LAWNS = [
  [[77, 125], [160, 70], [184, 70], [344, 142], [344, 392]], //                                                   the corner in the north
  [[50, 152], [63, 137], [344, 416], [344, 521], [262, 604], [262, 655], [90, 655], [50, 617]], //                along the west block, up to the way through
  [[50, 770], [90, 735], [262, 735], [262, 930], [322, 1008], [253, 1076], [253, 1273], [76, 1219], [58, 1206], [50, 1188]],
  [[344, 602], [535, 793], [322, 1005], [262, 944], [262, 684]], //                                               the large one in the middle of the court
  [[371, 156], [778, 330], [783, 345], [783, 450], [612, 450], [545, 482], [410, 602], [371, 563]],
  [[428, 619], [548, 500], [640, 590], [640, 730], [590, 780]],
  [[555, 812], [612, 868], [612, 1200], [420, 1200], [281, 1084]],
  [[281, 1086], [420, 1200], [500, 1330], [740, 1355], [783, 1300], [783, 1418], [764, 1430], [281, 1282]],
]
/** Where trees stand, and how tall, in floors. */
const TREES = [
  [100, 128, 2.6], [148, 104, 3.1], [172, 166, 2.8], [205, 122, 3.2], [240, 232, 3.3], [298, 156, 3], [322, 222, 2.7], [322, 310, 2.9], [262, 180, 2.4], //                              north
  [72, 208, 2.2], [70, 300, 2.5], [72, 392, 2.1], [72, 480, 2.4], [70, 612, 2.2], [70, 852, 2.5], [72, 945, 2.1], [76, 1012, 2.4], [84, 1130, 2.7], [120, 1202, 2.9], [176, 1190, 2.6], [218, 1236, 2.8], [236, 1112, 2.5], // the street
  [318, 440, 2.4], [304, 520, 2.2], [292, 728, 2.6], [294, 812, 2.4], [345, 640, 2.8], [330, 884, 3.3], [372, 906, 2.9], [312, 962, 2.5], [404, 700, 2.2], //                            court
  [394, 196, 2.7], [398, 318, 2.4], [396, 470, 2.7], [398, 560, 2.5], [444, 560, 2.8], [500, 498, 2.5], [470, 640, 2.7], [540, 560, 2.4], [542, 715, 2.8], [592, 700, 2.3],
  [556, 850, 2.7], [446, 962, 3.2], [490, 975, 2.7], [480, 1036, 2.9], [560, 1000, 2.5], [310, 1086, 2.7],
  [640, 292, 2.8], [700, 338, 2.6], [752, 380, 2.9], [300, 1240, 2.7], [366, 1290, 2.5], [585, 1372, 2.9], [660, 1396, 2.6], [752, 1350, 2.8], //                                       behind
]
/** The park goes on where the plan ends; there the board is left bare. [x, z, floors] */
const BEYOND = [[-14.1, -7.6, 2.6], [-13.2, -6.9, 2.2], [-14.2, -4.6, 2.9], [13.7, 7.9, 2.8], [14.2, 6.6, 2.3], [12.9, 6.2, 2.5], [14.2, 2.6, 2.7]]
const PEOPLE = [
  [112, 706, 80], [140, 700, 100], [164, 716, -70], [190, 698, -95], [60, 700, 95], [70, 716, 60], [300, 640, 30], [312, 655, 200], [345, 560, 120], [357, 480, 10], [357, 470, 15], [356, 300, 180], [440, 690, 130], [452, 700, -50], [520, 760, 100], [575, 800, 90], [585, 840, 90], [600, 850, -90], [660, 850, 95], [690, 866, -80], [720, 842, 100], [470, 890, 45], [395, 1008, 40], [340, 1030, 230], [266, 1120, 0], [268, 1200, 185], [560, 900, 90], [548, 880, 70], [360, 176, 0],
]

/** What of a polygon lies on the board. */
function trim(poly, w = 14.96, d = 8.96) {
  for (const [k, sign, max] of [[0, 1, w], [0, -1, w], [1, 1, d], [1, -1, d]]) {
    const out = [], far = p => p[k] * sign - max
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = far(p), b = far(q); if (a <= 0) out.push(p); if (a * b < 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) } })
    poly = out
  }
  return poly
}
const traced = list => trim(list.map(p => px(...p)))

export const UP = 0.1 // the paving lies this much above the board
/** Cuts the ground out of the same sheets as the house, `ground`, and its planting, `lawns`. */
export function site({ list }, ground, lawns) {
  const road = traced(ROAD), paved = traced(PAVED)
  ground.plate(road, -UP - 0.01, -0.05, [0.5, 0.49, 0.47], 1, 0, 2); ground.plate(paved, -0.06, 0, [0.86, 0.85, 0.83], 1, 0, 2)
  for (const p of LAWNS) lawns.plate(traced(p), -0.01, 0.035, [0.3, 0.36, 0.17], 1, 0, 1000, [0.2, 0.24, 0.12])
  /* a square of paving in front of every tooth of the eastern block */
  const taken = new Set(list.map(u => name(u.x, u.z))), r = dice(77)
  for (const u of list) for (const s of u.sides) {
    if (s.next || u.id.startsWith('W') || u.poly.length !== 4 || Math.abs(s.long - u.sides[(s.k + 1) % 4].long) > 0.01) continue
    const x = u.x + s.face[0] * s.long, z = u.z + s.face[1] * s.long
    if (taken.has(name(x, z)) || Math.abs(z) > 8.6) continue
    taken.add(name(x, z))
    const tile = u.sides.map(d => ({ ...d, right: [d.right[0] + x - u.x, d.right[1] + z - u.z] })), t = r(0.84, 0.96)
    ground.plate(inset(tile, () => 0.018), 0, 0.05, [t, t * 0.985, t * 0.96], 1, 0, 2)
  }
  /* the way down to the car park; the board cuts off the other one */
  for (const poly of [[[720, 313], [793, 345], [783, 370], [710, 338]]]) { const p = poly.map(q => px(...q)); ground.plate(p, 0, 0.36, [0.95, 0.94, 0.92], 1, 0, 2) }
  return {
    trees: [...TREES.map(([x, y, h]) => [...px(x, y), 0.02, h]), ...BEYOND.map(([x, z, h]) => [x, z, -UP, h])].filter(([x, z]) => Math.abs(x) < 14.5 && Math.abs(z) < 8.6).map(([x, z, y, h]) => [x, y, z, h * STOREY]),
    people: PEOPLE.map(([x, y, turn]) => { const [a, b] = px(x, y); return [a, 0, b, turn + 90] }),
  }
}
const name = (x, z) => Math.round(x * 20) + ' ' + Math.round(z * 20)

/** A picture of how open the ground lies, for the shader: one number for every tenth of a unit or so. */
export async function shadeOfGround({ open }, turn, w = 200, h = 120) {
  const data = new Uint8Array(w * h)
  for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) data[j * w + i] = 255 * (0.2 + 0.8 * open((i + 0.5) / w * 30 - 15, 0.02, (j + 0.5) / h * 18 - 9)); await turn() }
  return { data, w, h }
}
