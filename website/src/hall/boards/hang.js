// What hangs where. One rail runs around every room at the height of the eye: the title stands on it, the pictures hang from it.
// That is the same everywhere. How the pictures hang follows from the project, so no two rooms are alike.
import SIZE from '../../img.json' with { type: 'json' }
import { PASSAGE, ROOMS } from '../layout.js'

/** The rail: its upper edge, how thick, how deep, and where it ends on the side walls, over the way through. Seen from where the camera stops it is level with the horizon, so it is one straight line across all three walls. */
export const RAIL = { y: 31.3, h: 0.3, deep: 1.7, end: PASSAGE.from }
/** How much lower everything hangs in a room than it is drawn here. On an upright screen the camera is high up, and downstairs the ceiling and its lamps would cover the title: boards.js. */
export const DOWN = ROOMS.map(() => 0)
/** How far a board hangs off the wall, and how thick it is. */
export const BOARD = { gap: 0.5, deep: 0.5 }
const FRONT = BOARD.gap + BOARD.deep, TOP = 29.8
const MID = 5.5 // the middle of what hangs on the back wall: its left end stays free for the number
const LEFT = -20

/*
 * A board: [picture, left edge, width, more]. Measured from the middle of the room; on the right wall along z, towards the visitor.
 * more: `y` its upper edge · `wall` 'back' or 'right' · `cut` the part of the picture that is shown, [left, top, right, bottom] in parts of 1 · `off` hangs further off the wall by so much
 *       `shape` sawn along an outline, points in parts of the board · `straps` where it hangs, in parts of its width · `paint` printed on the wall itself, without a board · `say` false: no caption · `behind` what stands in front of its caption: how high the trees on the table are, and where, [y, z]
 */
const ratio = p => SIZE[p][0] / SIZE[p][1]
/** Pictures of one height next to each other, from `x` on. */
const row = (names, x, h, gap, more) => names.map(p => { const b = [p, x, h * ratio(p), more]; x += b[2] + gap; return b })

/** Rounds a run of points: a curve through all of them, `n` steps from one to the next. */
const round = (pts, n = 5) => pts.flatMap((p, i) => {
  const q = pts[i + 1]; if (!q) return [p]
  const o = pts[i - 1] ?? p, r = pts[i + 2] ?? q
  return Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map(j => 0.5 * (2 * p[j] + (q[j] - o[j]) * t + (2 * o[j] - 5 * p[j] + 4 * q[j] - r[j]) * t * t + (3 * p[j] - o[j] - 3 * q[j] + r[j]) * t ** 3)) })
})
/** The west elevation of The Mountains, sawn along its roofs and round the trees. In px of the picture. */
const ELEVATION = [[0, 395], ...round([[84, 395], [80, 350], [88, 296], [112, 256], [150, 238], [196, 232], [246, 232], [276, 250], [292, 290], [298, 322]]), [315, 322], [315, 176], [466, 176], [466, 67], [524, 67], [524, 49], [591, 49], [591, 67], [630, 67], [630, 155], [645, 155], [645, 176], [715, 176], [715, 159], [781, 159], [781, 219], [821, 219], [821, 260], [843, 260], [843, 240], [867, 240], [867, 198], [885, 198], [885, 133], [906, 133], [906, 67], [981, 67], [981, 49], [1049, 49], [1049, 67], [1107, 67], [1107, 133], [1126, 133], [1126, 177], [1145, 177], [1145, 199], [1255, 199], [1255, 181], [1323, 181], [1323, 218], [1341, 218], [1341, 281], [1362, 281], ...round([[1376, 290], [1392, 262], [1420, 236], [1462, 222], [1512, 226], [1552, 246], [1578, 280], [1583, 320], [1570, 350], [1540, 372], [1534, 395]]), [1600, 395], [1600, 414], [0, 414]].map(([x, y]) => [x / 1600, y / 414])
/** The layered drawing of the Academy, printed on the wall itself. Its lower right corner is left out: from here the north arrow there is only a speck. */
const LAYERS = { paint: true, y: 30.4, cut: [0.02, 0.02, 0.98, 0.98], shape: [[0, 0], [1, 0], [1, 0.9], [0.885, 0.9], [0.885, 1], [0, 1]] }
const STEP = [[6, 311], [375, 686], [743, 1057], [1113, 1421], [1483, 1791]].map(([a, b]) => [a / 1800, 0.02, b / 1800, 1])

const wide = {
  // nothing is drawn yet for this one: the plan of the neighbourhood is painted across the wall instead (mural.js)
  sandbox: [],
  // a train of pictures that has just come round the corner
  'sihui-tracks': [...row(['sihui/roof', 'sihui/rails', 'sihui/inside'], LEFT, 12, 0.7), ...row(['sihui/train', 'sihui/market'], -23.4, 12, 0.7, { wall: 'right' })],
  // two sides, and the note in the middle
  'meet-me-in-the-middle': [['middle/north', LEFT, 20.6], ['middle/south', 10.4, 20.6], ['middle/note', MID - 4.5, 9, { y: 30.2, off: 0.9 }], ['middle/layers', -18.4, 10.6, { wall: 'right', say: false }]],
  // one long section. The wall has cracked, and everything to the right of the crack has slipped, see FAULT
  'crack-trees-and-komorebi': [['crack/perspective', LEFT, 43, { behind: [17.2, -5.2] }], ['crack/steps', -20, 11.6, { wall: 'right' }]],
  // a grid, black and white
  'in-water': [['water/front', LEFT, 12], ['water/section', LEFT, 12, { y: 22.2 }], ...row(['water/atrium', 'water/gate', 'water/hall'], -6.4, 18.4, 0.8)],
  // the layers of the building, printed on the wall
  'academy-of-arts-and-design': [['academy/axon', LEFT - 0.5, 15.4, LAYERS], ['academy/both', -2.4, 28], ['academy/hall', -21, 17, { wall: 'right' }]],
  // the mountains themselves
  'the-mountains': [['mountains/corner', LEFT, 8.4], ['mountains/elevation', -9.4, 40, { y: 30.2, shape: ELEVATION, straps: [0.348, 0.634] }], ...STEP.map((cut, i) => ['mountains/steps', -23.6 + i * 6.5, 5.7, { wall: 'right', y: 20.4 + i * 2.35, cut, say: i === 0, straps: [0.5] }])],
  // from the middle of the yard, all the way round
  'courtyard-community-center': (() => {
    const h = 11.5, joint = 0.1, out = []; let x = LEFT
    for (const p of ['courtyard/yard', 'courtyard/bar']) { out.push([p, x, h * ratio(p)]); x += h * ratio(p) + joint }
    const w = h * ratio('courtyard/street'), a = 32 - FRONT - 0.04 - x, z = -25 + FRONT + 0.04 // this one turns the corner
    out.push(['courtyard/street', x, a, { cut: [0, 0, a / w, 1] }], ['courtyard/street', z, w - a, { wall: 'right', cut: [a / w, 0, 1, 1], say: false }], ['courtyard/entrance', z + w - a + joint, Math.min(h * ratio('courtyard/entrance'), 8.9 - (z + w - a + joint)), { wall: 'right', h }])
    return out
  })(),
}

/** On an upright screen only the right part of the back wall is seen, from about -18. The number stands at its left end. */
const EDGE = -8.2
const upright = {
  sandbox: [],
  'sihui-tracks': row(['sihui/roof', 'sihui/rails', 'sihui/inside'], EDGE, 11, 0.6),
  'meet-me-in-the-middle': [['middle/north', EDGE, 16.4], ['middle/south', 15.2, 16.4], ['middle/note', 11.7 - 4.2, 8.4, { y: 30.2, off: 0.9 }]],
  'crack-trees-and-komorebi': [['crack/perspective', EDGE, 39]],
  'in-water': row(['water/atrium', 'water/gate', 'water/hall'], EDGE, 16.4, 0.7),
  'academy-of-arts-and-design': [['academy/axon', EDGE, 14.4, LAYERS], ['academy/both', 6.8, 24.4]],
  'the-mountains': [['mountains/elevation', EDGE, 39, { y: 30.2, shape: ELEVATION, straps: [0.348, 0.634] }]],
  'courtyard-community-center': row(['courtyard/yard', 'courtyard/bar'], EDGE, 11, 0.1),
}

const read = list => list.map(([p, x, w, more]) => {
  const b = { p, x, w, y: TOP, wall: 'back', cut: [0, 0, 1, 1], off: 0, ...more }, whole = (b.cut[3] - b.cut[1]) / (b.cut[2] - b.cut[0]) / ratio(p) * w
  if (b.h) { const k = 1 / (whole / b.h); b.cut = [b.cut[0], b.cut[1], b.cut[0] + (b.cut[2] - b.cut[0]) * Math.min(1, 1 / k), b.cut[3]] } // a little of it is cut off at the right
  return { ...b, h: b.h ?? whole }
})
export const HANG = Object.fromEntries(ROOMS.map(r => [r.id, { wide: read(wide[r.id]), upright: read(upright[r.id]) }]))

/** A straight piece of a crack never stays straight: two more corners in each, always the same ones. */
const rough = (line, wild) => line.flatMap(([y, x, w], i) => {
  const next = line[i + 1]; if (!next) return [[y, x, w]]
  const dent = k => { const a = Math.sin((i * 3 + k) * 127.1 + line.length) * 43758.5453; return (a - Math.floor(a) - 0.5) * wild }
  return [[y, x, w], ...[0.31, 0.68].map((t, k) => [y + (next[0] - y) * (t + dent(k) * 0.1), x + (next[1] - x) * (t + (k ? 0.14 : -0.12)) + dent(k), (w + (next[2] - w) * t) * (0.86 + dent(k + 1) * 0.3)])]
})
/**
 * The crack in the wall of room 3. It runs through the space between two words of the title, `after` so many letters, and what lies to the right of it has slipped down by `drop`.
 * `line`: how far to the side it is, from the top of the wall to the floor, [height, x, how wide it gapes]. `twigs`: finer ones that leave it.
 */
export const FAULT = {
  room: 'crack-trees-and-komorebi', after: 11, drop: 0.85,
  line: rough([[42, 1.5, 0.08], [40.1, 0.5, 0.2], [38.2, 0.95, 0.22], [35.9, -0.15, 0.42], [33.4, 0.2, 0.46], [31, -0.1, 0.52], [29.2, 0.75, 0.56], [26.8, -0.35, 0.66], [24.4, 1.3, 0.72], [22.2, 0.8, 0.62], [19.4, 2.4, 0.66], [16.4, 1.5, 0.52], [13.5, 2.8, 0.5], [9.4, 1.9, 0.36], [6.2, 2.9, 0.28], [2.8, 2.4, 0.18], [0, 3, 0.1]], 0.5),
  twigs: [[[38.2, 0.95, 0.2], [39.5, 2.2, 0.13], [40.2, 3.7, 0.09], [41.4, 4.6, 0.02]], [[35.9, -0.15, 0.2], [37.3, -1.5, 0.12], [38, -3.1, 0.07], [39.5, -3.7, 0.02]], [[16.4, 1.5, 0.22], [14.9, 0.1, 0.14], [13.8, -0.4, 0.1], [12.7, -1.9, 0.02]], [[9.4, 1.9, 0.18], [7.6, 3.5, 0.12], [6.9, 4.7, 0.07], [5.2, 5.4, 0.02]]].map(t => rough(t, 0.3)),
}
/** Where the crack is at a height, from the middle of the room: its middle and half its width. */
export function crackAt(y, x0) {
  const { line } = FAULT; let i = 1; while (i < line.length - 1 && line[i][0] > y) i++
  const [ya, xa, wa] = line[i - 1], [yb, xb, wb] = line[i], f = Math.min(1, Math.max(0, (ya - y) / (ya - yb)))
  return [x0 + xa + (xb - xa) * f, (wa + (wb - wa) * f) / 2]
}
