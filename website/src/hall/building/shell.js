// Every surface of the building that keeps still, as plain numbers: corners, colour, and the piece of the light map that belongs to it.
// The page draws this list. models/hall/building/bake.py reads the same list and works out how much light falls on every piece, so after a change here the light has to be baked again.
import * as THREE from 'three'
import { BUILT, LIFT, OUT, PASSAGE, ROOM, ROOMS, STAIRS, TEETH } from '../layout.js'

/** The light map is this many pixels wide and high. */
export const ATLAS = 2048
/** What a surface is: that decides how it is drawn. */
export const KIND = { wall: 0, floor: 1, out: 2 }

const lin = hex => new THREE.Color(hex).toArray(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const PAINT = { white: lin('#f4f0e7'), floor: lin('#d9d4c8'), gap: lin('#2a221e'), pit: lin('#8d867b'), zinc: lin('#c9cdd0') }
/** The ceiling and the light wells of a room are its colour, thinned with white. */
export const pale = r => mix(lin(r.c), [1, 1, 1], 0.55)

const X = [1, 0, 0], UP = [0, 1, 0], FRONT = [0, 0, 1], BACK = [0, 0, -1], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const rect = (w, h, x = 0, y = 0) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]

/** Puts the rectangles on the map, the highest first, each as far down as it goes. */
function pack(charts) {
  let sky = [[0, 0, ATLAS]] // the outline of what is filled so far: x, y, width
  for (const c of [...charts].sort((a, b) => b.h - a.h || b.w - a.w)) {
    const w = c.w + 4, h = c.h + 4 // a border, or the filter would mix in the neighbours
    let best = null
    for (let i = 0; i < sky.length; i++) {
      if (sky[i][0] + w > ATLAS) break
      let y = 0
      for (let k = i, left = w; left > 0; k++) { y = Math.max(y, sky[k][1]); left -= sky[k][2] }
      if (!best || y < best.y) best = { x: sky[i][0], y }
    }
    if (!best || best.y + h > ATLAS) throw new Error('the light map is full')
    c.x = best.x + 2; c.y = best.y + 2
    const end = best.x + w
    sky = sky.flatMap(([x, y, wide]) => {
      const out = []
      if (x < best.x) out.push([x, y, Math.min(wide, best.x - x)])
      if (x + wide > end) { const from = Math.max(x, end); out.push([from, y, x + wide - from]) }
      return out
    })
    sky.push([best.x, best.y + h, w]); sky.sort((a, b) => a[0] - b[0])
  }
  return Math.max(...sky.map(s => s[1])) / ATLAS
}

function sheet() {
  const charts = [], position = [], normal = [], color = [], tag = [], index = []
  /**
   * A flat piece. `o`: a point, `u`, `v`: two directions of length 1; it faces where u × v points. `pts`: its outline, measured along them.
   * `room`: whose light it gets, 8 is the bay with the stairs. `px`: pixels of the light map to a unit.
   */
  function flat(o, u, v, pts, { c, room = 8, kind = KIND.wall, px = 5.6, name }) {
    const n = cross(u, v), at = position.length / 3, [xs, ys] = [0, 1].map(k => pts.map(p => p[k])), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
    const chart = { at, count: pts.length, x0, y0, wide: w, high: h, w: Math.max(2, Math.ceil(w * px - 1e-6) + 1), h: Math.max(2, Math.ceil(h * px - 1e-6) + 1), pts, room, name }
    for (const [s, t] of pts) { position.push(...o.map((v0, i) => v0 + u[i] * s + v[i] * t)); normal.push(...n); color.push(...c); tag.push(room, kind) }
    const p2 = pts.map(p => new THREE.Vector2(...p))
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(p2, [])) {
      const turn = (p2[b].x - p2[a].x) * (p2[d].y - p2[a].y) - (p2[b].y - p2[a].y) * (p2[d].x - p2[a].x)
      if (Math.abs(turn) > 1e-9) index.push(at + a, at + (turn > 0 ? b : d), at + (turn > 0 ? d : b))
    }
    charts.push(chart)
    return chart
  }
  return {
    flat,
    done() {
      const full = pack(charts), uv = []
      for (const c of charts) for (const [s, t] of c.pts) uv.push((c.x + 0.5 + (s - c.x0) / c.wide * (c.w - 1)) / ATLAS, (c.y + 0.5 + (t - c.y0) / c.high * (c.h - 1)) / ATLAS) // the outer pixels lie on the very edge, so that two pieces that meet have the same light there
      return { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), tag: new Float32Array(tag), uv: new Float32Array(uv), index: new Uint32Array(index), charts, full }
    },
  }
}

const { w, h, d } = ROOM, B = -d / 2, F = d / 2, DEEP = F - PASSAGE.from // how far the way through reaches in from the cut
const GAP = 0.5, KICK = 0.55 // the walls end just above the floor, over a dark joint: how deep it is and how high

/** The walls of a saw-tooth and the slope between them. Its left side is glass. */
function tooth(flat, t, eave, look) {
  look = { ...look, name: 'well' }
  const wide = t.b - t.a, run = t.b - t.head[0], fall = t.low - t.head[1], long = Math.hypot(run, fall)
  flat([t.a, 0, B], X, UP, [[0, eave], [wide, eave], [wide, t.low], [t.head[0] - t.a, t.head[1]], [0, t.foot[1]]], { ...look, px: 4 })
  flat([t.head[0], t.head[1], B], [run / long, fall / long, 0], FRONT, rect(long, d), { ...look, px: 3 })
  flat([t.a, eave, F], BACK, UP, rect(d, t.foot[1] - eave), { ...look, px: 3 })
  flat([t.b, eave, B], FRONT, UP, rect(d, t.low - eave), { ...look, px: 3 })
}

function rooms(flat) {
  const at = {}
  for (const r of ROOMS) {
    const [x, y] = r.at, l = x - w / 2, c = lin(r.c), look = { c, room: r.n }, dark = { c: PAINT.gap, room: r.n, px: 2 }, shut = r.up && r.col === 0
    const wayIn = shut ? GAP : r.col ? BUILT.between / 2 : BUILT.outer, half = BUILT.between / 2 // the floor goes on through the openings, as far as the middle of the wall
    at[r.n] = {
      floor: flat([l, y, F], X, BACK, [[-wayIn, 0], [w + half, 0], [w + half, DEEP], [w + GAP, DEEP], [w + GAP, d + GAP], [-GAP, d + GAP], [-GAP, shut ? d : DEEP], [-wayIn, shut ? d : DEEP]].filter((p, i, all) => p + '' !== all[(i + 1) % all.length] + ''), { c: PAINT.floor, room: r.n, kind: KIND.floor }),
      back: flat([l, y, B], X, UP, rect(w, h - KICK, 0, KICK), look),
      left: flat([l, y, F], BACK, UP, shut ? rect(d, h - KICK, 0, KICK) : [[DEEP, KICK], [d, KICK], [d, h], [0, h], [0, PASSAGE.h], [DEEP, PASSAGE.h]], look),
      right: flat([l + w, y, B], FRONT, UP, [[0, KICK], [d - DEEP, KICK], [d - DEEP, PASSAGE.h], [d, PASSAGE.h], [d, h], [0, h]], look),
    }
    // the ends of the walls at the way through, and what is overhead there: plaster
    for (const [x0, wide] of [[l + w, BUILT.between], ...(r.up || r.col ? [] : [[OUT.left, BUILT.outer]])]) {
      const plaster = { c: PAINT.white, room: r.n, px: 4, name: 'reveal' }
      flat([x0, y, PASSAGE.from], X, UP, rect(wide, PASSAGE.h), plaster); flat([x0, y + PASSAGE.h, PASSAGE.from], X, FRONT, rect(wide, DEEP), plaster)
    }
    flat([l - GAP, y, B - GAP], X, UP, rect(w + GAP * 2, KICK), dark)
    flat([l - GAP, y, shut ? F : PASSAGE.from], BACK, UP, rect((shut ? d : d - DEEP) + GAP, KICK), dark); flat([l + w + GAP, y, B - GAP], FRONT, UP, rect(d - DEEP + GAP, KICK), dark)
    const above = { c: pale(r), room: r.n }
    if (!r.up) { flat([l, y + h, B], X, FRONT, rect(w, d), { ...above, px: 2.8 }); continue }
    const [one, two] = [TEETH[r.col * 2], TEETH[r.col * 2 + 1]]
    tooth(flat, one, y + h, above); tooth(flat, two, y + h, above)
    flat([one.b, y + h, B], X, FRONT, rect(two.a - one.b, d), { ...above, px: 3 }) // the beam in the valley
  }
  return at
}

/** The bay at the right end: open from the ground to the roof at the back, where the stairs are, and in front around the lift. */
function bay(flat) {
  const [l, r] = OUT.bay, wide = r - l, white = { c: PAINT.white, px: 4 }, storey = h + BUILT.slab, eave = storey + h, dark = { c: PAINT.gap, px: 2 }
  const s0 = LIFT.shaft[0] - l, hole = F - LIFT.shaft[2], strip = STAIRS.flights[0].to[0] - l, edge = F - STAIRS.edge, floor = { c: PAINT.floor, kind: KIND.floor, px: 4.4 }
  const half = BUILT.between / 2, plate = [[-half, 0], [s0, 0], [s0, hole], [wide, hole], [wide, d], [strip, d], [strip, edge], [-GAP, edge], [-GAP, DEEP], [-half, DEEP]]
  flat([l, 0, F], X, BACK, [[-half, 0], [s0, 0], [s0, hole], [wide + GAP, hole], [wide + GAP, d + GAP], [-GAP, d + GAP], [-GAP, DEEP], [-half, DEEP]], floor)
  flat([l, storey, F], X, BACK, plate, floor); flat([l, h, F], X, FRONT, plate.map(([s, t]) => [Math.max(0, s), -t]), { ...white, px: 2.6 })
  // the edges of the upper floor, round the shaft and along the opening
  flat([l + s0, h, F], BACK, UP, rect(hole, BUILT.slab), white); flat([l + s0, h, F - hole], X, UP, rect(wide - s0, BUILT.slab), white)
  flat([l + strip, h, B], FRONT, UP, rect(d - edge, BUILT.slab), white); flat([l + strip, h, F - edge], [-1, 0, 0], UP, rect(strip, BUILT.slab), { ...white, px: 1.5 })
  flat([l, 0, B], X, UP, rect(wide, eave - KICK, 0, KICK), white)
  flat([l, 0, F], BACK, UP, [[DEEP, KICK], [d, KICK], [d, eave], [0, eave], [0, storey + PASSAGE.h], [DEEP, storey + PASSAGE.h], [DEEP, storey], [0, storey], [0, PASSAGE.h], [DEEP, PASSAGE.h]], white)
  flat([r, 0, B], FRONT, UP, rect(d, eave - KICK, 0, KICK), white)
  flat([l - GAP, 0, B - GAP], X, UP, rect(wide + GAP * 2, KICK), dark); flat([l - GAP, 0, PASSAGE.from], BACK, UP, rect(d - DEEP + GAP, KICK), dark); flat([r + GAP, 0, B - GAP], FRONT, UP, rect(d - hole + GAP, KICK), dark)
  tooth(flat, TEETH[8], eave, white)
  // the pit under the lift
  const pit = { c: PAINT.pit, px: 3 }, [p0, p1, back] = LIFT.shaft
  flat([p0, -LIFT.pit, F], X, BACK, rect(p1 - p0, hole), pit); flat([p0, -LIFT.pit, F], BACK, UP, rect(hole, LIFT.pit), pit)
  flat([p1, -LIFT.pit, back], FRONT, UP, rect(hole, LIFT.pit + KICK), pit); flat([p0, -LIFT.pit, back], X, UP, rect(p1 - p0, LIFT.pit), pit)
}

const THICK = 0.55 // of the plate that is folded into steps
function stairs(flat) {
  const white = { c: PAINT.white, px: 4 }, half = STAIRS.wide / 2, [one, two] = STAIRS.flights, turn = 1.2
  for (const { from: [x0, y0, z], to: [x1, y1] } of STAIRS.flights) {
    const s = Math.sign(x1 - x0), n = STAIRS.n, go = (x1 - x0) / (n - 1), rise = (y1 - y0) / n, along = s > 0 ? X : [-1, 0, 0], across = s > 0 ? BACK : FRONT, z0 = s > 0 ? z + half : z - half, over = [], under = []
    const aside = s > 0 ? FRONT : BACK, z1 = s > 0 ? z - half : z + half
    for (let i = 0; i < n; i++) {
      const x = x0 + go * i, y = y0 + rise * i
      flat([x, y, z1], aside, UP, rect(half * 2, rise), white) // the riser, facing whoever climbs
      over.push([(x - x0) * s, y], [(x - x0) * s, y + rise]); under.push([(x - x0) * s + THICK, Math.max(y0, y - THICK)], [(x - x0) * s + THICK, y + rise - THICK])
      if (i === n - 1) continue
      flat([x, y + rise, z0], along, across, rect(Math.abs(go), half * 2), white)
      flat([x + s * THICK, y + rise - THICK, z1], along, aside, rect(Math.abs(go), half * 2), { ...white, px: 2.6 })
    }
    flat([x0, 0, z + half], X, UP, [...over, ...under.reverse()].map(([a, b]) => [a * s, b]), { ...white, px: 3 }) // the zigzag of its edge
  }
  const [zb, zf] = [one.from[2] - half, two.from[2] + half], landing = (x0, x1, y) => {
    flat([x0, y, zf], X, BACK, rect(x1 - x0, zf - zb), white); flat([x0, y - turn, zb], X, FRONT, rect(x1 - x0, zf - zb), { ...white, px: 2.6 })
    flat([x0, y - turn, zf], X, UP, rect(x1 - x0, turn), white); flat([x0, y - turn, zb], FRONT, UP, rect(zf - zb, turn), white)
  }
  landing(one.to[0], OUT.bay[1], one.to[1]); landing(OUT.bay[0], two.to[0], two.to[1])
}

/** What is seen of the outside from above, before the camera has come down: the roof. Its light is not worked out. */
function roof(flat) {
  for (const t of TEETH) {
    const x0 = t.head[0] - 0.7, y0 = t.head[1] + 2.6, run = t.b - x0, fall = t.low + 2.7 - y0, long = Math.hypot(run, fall)
    flat([x0, y0, F], [run / long, fall / long, 0], BACK, rect(long, d + BUILT.outer), { c: PAINT.zinc, kind: KIND.out, px: 0.1 })
  }
  for (const [x, wide] of [[OUT.left, BUILT.outer], [OUT.bay[1], BUILT.outer]]) flat([x, TEETH[0].foot[1] + 1, F], X, BACK, rect(wide, d + BUILT.outer), { c: PAINT.zinc, kind: KIND.out, px: 0.1 })
}

/** Back: the arrays of a geometry, `charts`: where each piece is on the map, `at`: the pieces of every room by name, `full`: how much of the map is taken. */
export function shell() {
  const { flat, done } = sheet(), at = rooms(flat)
  bay(flat); stairs(flat); roof(flat)
  return { ...done(), at }
}
