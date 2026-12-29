// Everything that is fixed to the walls, for all rooms at once: the rail, the boards and what they hang by, and the pictures on them.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ROOM, ROOMS } from '../layout.js'
import { BOARD, DOWN, FAULT, HANG, RAIL, crackAt } from './hang.js'
import { BLACK, WHITE, ZINC, block, painted, piece } from './kit.js'

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
/** From the measures on a wall to the building: x along the wall from left to right, y up from the floor, as drawn in hang.js, z off the wall. */
export function frame(r, wall) {
  const x = r.at[0], y = r.at[1] - DOWN[r.n], m = new THREE.Matrix4()
  if (wall === 'right') return m.makeBasis(Z, Y, X.clone().negate()).setPosition(x + ROOM.w / 2, y, 0)
  if (wall === 'left') return m.makeBasis(Z.clone().negate(), Y, X).setPosition(x - ROOM.w / 2, y, 0)
  return m.makeBasis(X, Y, Z).setPosition(x, y, -ROOM.d / 2)
}
const FRONT = BOARD.gap + BOARD.deep
/** The rail is black where the title is, and pale where that is white. */
export const pale = r => new THREE.Color(r.i).r > 0.5
const steelOf = r => (pale(r) ? [0xcfcac0, 0.4] : BLACK)

/* ---------- boards with an outline of their own ---------- */

/** The outline of a board on the wall, counterclockwise. `crack`: where the wall is broken; then a board across it comes in two parts, and the right one has slipped. */
export function outlines(r, b, crack) {
  const { x, y, w, h } = b
  if (b.shape) return [{ low: 0, pts: ccw(b.shape.map(([u, v]) => [x + u * w, y - v * h])) }]
  if (r.id === FAULT.room && b.wall === 'back' && crack !== null) {
    const ys = [y, ...FAULT.line.map(l => l[0]).filter(v => v < y && v > y - h), y - h], side = s => ys.map(v => { const [m, half] = crackAt(v, crack); return [m + s * half, v] })
    const right = side(1).map(([a, v]) => [a, v]), left = side(-1)
    return [{ low: 0, pts: ccw([[x, y], [x, y - h], ...left.toReversed()]) }, { low: FAULT.drop, pts: ccw([[x + w, y - h], [x + w, y], ...right]) }]
  }
  return [{ low: r.id === FAULT.room && b.wall === 'right' ? FAULT.drop : 0, pts: [[x, y], [x, y - h], [x + w, y - h], [x + w, y]], plain: true }]
}
const ccw = p => (p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y }, 0) < 0 ? p.toReversed() : p)
const split = pts => THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), [])

/** A board sawn along an outline: its face, and its edge all round. */
function sawn(pts, back, front) {
  const at = [], nor = [], index = [], n = pts.length
  pts.forEach(([x, y]) => { at.push(x, y, front); nor.push(0, 0, 1) }); for (const t of split(pts)) index.push(...t)
  pts.forEach(([x, y], i) => { const [a, b] = pts[(i + 1) % n], l = Math.hypot(a - x, b - y) || 1, k = at.length / 3; for (const [px, py, pz] of [[x, y, back], [a, b, back], [a, b, front], [x, y, front]]) { at.push(px, py, pz); nor.push((b - y) / l, -(a - x) / l, 0) } index.push(k, k + 1, k + 2, k, k + 2, k + 3) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index)
  return piece(g, WHITE)
}
/** How high an outline reaches at `x`. */
const topAt = (pts, x) => Math.max(...pts.map(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; return (ax - x) * (bx - x) <= 0 && ax !== bx ? ay + (by - ay) * (x - ax) / (bx - ax) : -99 }))

/* ---------- steel ---------- */

function* rail(crack) {
  const back = [], sides = [], { y, h, deep, end } = RAIL, half = ROOM.w / 2, far = ROOM.d / 2
  const run = (list, r, wall, a, b, low = 0) => {
    const m = frame(r, wall), n = Math.max(1, Math.round((b - a) / 9)), step = (b - a) / n, look = steelOf(r), top = y - low
    list.push(block(look, b - a, h, deep, (a + b) / 2, top - h / 2, deep / 2, 0.06).applyMatrix4(m))
    for (let i = 0; i < n; i++) list.push(block(look, 0.2, 1, 0.3, a + step * (i + 0.5), top - h - 0.46, 0.15, 0.04).applyMatrix4(m), block(look, 0.2, 0.2, deep - 0.4, a + step * (i + 0.5), top - h - 0.09, (deep - 0.4) / 2, 0.04).applyMatrix4(m))
  }
  for (const r of ROOMS) {
    const broken = r.id === FAULT.room && crack !== null, low = broken ? FAULT.drop : 0
    if (broken) { const [a, wa] = crackAt(y - h / 2, crack), [b, wb] = crackAt(y - low - h / 2, crack); run(back, r, 'back', -half, a - wa); run(back, r, 'back', b + wb, half, low) } else run(back, r, 'back', -half, half)
    run(sides, r, 'left', -end, far - deep); run(sides, r, 'right', -far + deep, end, low); yield
  }
  return [back, sides]
}

/** What a board hangs by: straps from the rail, with a clamp each. */
function hanger(list, r, b, pts, low, xs, m) {
  const top = RAIL.y - RAIL.h - low, z = BOARD.gap + b.off + BOARD.deep / 2
  for (const x of xs) {
    const y = topAt(pts, x) - low
    list.push(block(pale(r) ? steelOf(r) : ZINC, 0.16, top - y + 0.1, 0.07, x, (top + y) / 2, z, 0.02).applyMatrix4(m), block(steelOf(r), 0.62, 0.36, BOARD.deep + 0.16, x, y - 0.06, z, 0.05).applyMatrix4(m))
  }
}

/** Between the pictures of Sihui, which follow each other like the carriages of a train: the buffers, and the hook. */
const coupling = (a, b, y, z) => [block(BLACK, b - a + 0.1, 0.16, 0.16, (a + b) / 2, y + 0.42, z, 0.03), ...[-1, 1].flatMap(s => { const x = s < 0 ? a : b; return [block(BLACK, 0.26, 0.2, 0.2, x - s * 0.13, y, z, 0.03), block(BLACK, 0.12, 0.66, 0.4, x - s * 0.28, y, z, 0.05)] })]

/** The steel and the boards: what throws a shadow, and what does not: the rods on the side walls, whose shadows would be drawn right across the back wall. In steps, a room at a time. */
export function* hardware(mode, crack) {
  const [back, sides] = yield* rail(crack)
  for (const r of ROOMS) { for (const [i, b] of HANG[r.id][mode].entries()) {
    if (b.paint) continue
    const m = frame(r, b.wall), z = BOARD.gap + b.off, parts = outlines(r, b, crack)
    for (const { pts, low, plain } of parts) {
      if (plain) back.push(block(WHITE, b.w, b.h, BOARD.deep, b.x + b.w / 2, b.y - low - b.h / 2, z + BOARD.deep / 2, 0.06).applyMatrix4(m)); else back.push(sawn(pts.map(([x, y]) => [x, y - low]), z, z + BOARD.deep).applyMatrix4(m))
      const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), inset = Math.min(2.2, (x1 - x0) * 0.2) + (plain || b.shape ? 0 : 1.6) // not where it has broken
      hanger(b.wall === 'back' ? back : sides, r, b, pts, low, b.straps ? b.straps.map(s => b.x + s * b.w) : [x0 + inset, x1 - inset], m)
    }
    const next = HANG[r.id][mode][i + 1]
    if (r.id === 'sihui-tracks' && next?.wall === b.wall) back.push(...coupling(b.x + b.w, next.x, b.y - b.h + 1.5, z + BOARD.deep / 2).map(g => g.applyMatrix4(m)))
  } yield }
  const all = []; for (const list of [back, sides]) { all.push(mergeGeometries(list)); yield }
  return all
}
export const hardwareMeshes = () => [true, false].map(casts => { const m = new THREE.Mesh(new THREE.BufferGeometry(), painted()); m.castShadow = casts; m.receiveShadow = true; m.raycast = () => {}; return m })

/* ---------- pictures ---------- */

/** The faces of boards: `list` of [room, board]. `uv`: which part of the file a board shows. */
export function sheets(list, uv, crack, lift = 0) {
  const at = [], nor = [], tex = [], index = [], v = new THREE.Vector3()
  for (const [r, b] of list) {
    const m = frame(r, b.wall), z = (b.paint ? 0.05 : FRONT + b.off + 0.004) + lift, [u0, v0, u1, v1] = uv(b)
    for (const { pts, low, plain } of outlines(r, b, crack)) {
      const k = at.length / 3, e = plain && !b.paint ? 0.07 : 0, cx = b.x + b.w / 2, cy = b.y - b.h / 2 // a hair of the board's white edge stays free
      for (const [px, py] of pts) {
        const x = px - Math.sign(px - cx) * e, y = py - Math.sign(py - cy) * e
        at.push(...v.set(x, y - low, z).applyMatrix4(m).toArray()); nor.push(...v.set(0, 0, 1).transformDirection(m).toArray()); tex.push(u0 + (u1 - u0) * (x - b.x) / b.w, v0 + (v1 - v0) * (b.y - y) / b.h)
      }
      for (const t of split(pts)) index.push(...t.map(i => i + k))
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [name, a, n] of [['position', at, 3], ['normal', nor, 3], ['uv', tex, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n))
  return g.setIndex(index)
}
export const everyBoard = (mode, paint) => ROOMS.flatMap(r => HANG[r.id][mode].filter(b => !!b.paint === paint).map(b => [r, b]))
