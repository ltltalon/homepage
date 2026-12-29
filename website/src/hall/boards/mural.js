// The wall of room 0. There are no drawings of the sandbox yet, but there is the neighbourhood it is about, as data: its plan is painted across the wall, black where a building stands, and the ways of the robots in their own orange.
// It is the same file the model on the stand is made from, and gl/sandbox.js.
import * as THREE from 'three'
import { file } from '../../lib/keep.js'
import { ROOM, ROOMS } from '../layout.js'
import { LIFT } from './eye.js'

const INK = [0.13, 0.1, 0.1], GREY = [0.72, 0.71, 0.7], LAWN = [0.925, 0.94, 0.88], ROAD = [0.945, 0.94, 0.93], WAY = [0.98, 0.29, 0.11, 1]
const PER = 7.35 // metres to a unit

/** Cuts a triangle to a window [x0, y0, x1, y1]. */
function clip(pts, [x0, y0, x1, y1]) {
  for (const [k, at, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const out = []
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = (p[k] - at) * s, b = (q[k] - at) * s; if (a >= 0) out.push(p); if (a * b < 0) { const f = a / (a - b); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]) } })
    pts = out; if (pts.length < 3) return []
  }
  return pts
}

let data
/** `view`: the part of the wall that is painted, [x0, y0, x1, y1]; `at`: which place of the plan, in metres, lies in its upper left corner. `turn`: see gl/turns.js. */
export async function paintPlan(view, at, turn) {
  data ??= await (await file(`${import.meta.env.BASE_URL}data/neighbourhood.json`)).json()
  const r = ROOMS[0], P = ([x, y]) => [view[0] + (x - at[0]) / PER, view[3] - (y - at[1]) / PER], coats = []
  const lay = async (tris, tone) => { const out = []; for (const t of tris) { const p = clip(t, view); for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) out.push(r.at[0] + q[0], r.at[1] + q[1], -ROOM.d / 2 + LIFT) } if (out.length) coats.push({ at: out, tone }); await turn() }
  const area = polys => polys.flatMap(poly => { const v = poly.map(p => new THREE.Vector2(...P(p))); if (v[0].distanceTo(v.at(-1)) < 1e-6) v.pop(); if (THREE.ShapeUtils.isClockWise(v)) v.reverse(); return THREE.ShapeUtils.triangulateShape(v, []).map(t => t.map(i => v[i].toArray())) })
  const lines = (sets, wide) => sets.flatMap(set => set.slice(1).flatMap((b, i) => {
    const [ax, ay] = P(set[i]), [bx, by] = P(b), l = Math.hypot(bx - ax, by - ay) || 1, x = (by - ay) / l * wide / 2, y = -(bx - ax) / l * wide / 2
    const q = [[ax - x, ay - y], [ax + x, ay + y], [bx + x, by + y], [bx - x, by - y]]
    return [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
  }))
  await turn(); await lay(area(data.greens.filter(g => g.length > 3)), LAWN)
  for (const o of data.outer) await lay(lines([o.line], o.width / PER), ROAD)
  await lay(lines(data.kerbs, 0.07), GREY)
  await lay(lines([[...data.boundary, data.boundary[0]]], 0.16), INK)
  await lay(area(data.decor), GREY); await lay(area(data.buildings.map(b => b.poly)), INK)
  const disc = (at, r, n) => { const [x, y] = P(at); return Array.from({ length: n }, (_, i) => [[x, y], ...[i, i + 1].map(k => [x + Math.cos(k / n * 2 * Math.PI) * r, y + Math.sin(k / n * 2 * Math.PI) * r])]) }
  await lay([...lines(data.edges.map(([a, b]) => [data.nodes[a], data.nodes[b]]), 0.26), ...Object.values(data.nodes).flatMap(p => disc(p, 0.13, 10)), ...data.gates.flatMap(g => disc(g.at, 1.15, 48))], WAY)
  return coats
}
