// The five letters, and the way the nozzle takes through them: along the edges first, then to and fro at forty-five degrees, the other way round on every second layer.
import * as THREE from 'three'

const SIZE = 0.92, HIGH = 0.82 // of the outlines below
export const LETTER = HIGH * SIZE // height of a letter
export const LAYER = 0.034, LAYERS = 7, BEAD = 0.042 // a line of plastic is this wide and this high
const TRAVEL = 3 // without plastic the head goes this much faster

const round = (cx, cy, r, n, way) => Array.from({ length: n }, (_, i) => { const a = way * i / n * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] })
/** Outer edges run counter-clockwise and holes clockwise, so the plastic is always on the left. `next`: the gap to the letter that follows. */
const SHAPES = {
  T: { w: 0.64, next: -0.05, loops: [[[0, 0.63], [0.22, 0.63], [0.22, 0], [0.42, 0], [0.42, 0.63], [0.64, 0.63], [0.64, 0.82], [0, 0.82]]] },
  A: { w: 0.78, next: 0.08, loops: [[[0, 0], [0.185, 0], [0.2416, 0.16], [0.5384, 0.16], [0.595, 0], [0.78, 0], [0.49, 0.82], [0.29, 0.82]], [[0.291, 0.3], [0.39, 0.58], [0.489, 0.3]]] },
  L: { w: 0.56, next: 0.05, loops: [[[0, 0], [0.56, 0], [0.56, 0.19], [0.2, 0.19], [0.2, 0.82], [0, 0.82]]] },
  O: { w: 0.84, next: 0.1, loops: [round(0.42, 0.41, 0.42, 34, 1), round(0.42, 0.41, 0.222, 24, -1)] },
  N: { w: 0.68, next: 0, loops: [[[0, 0], [0.19, 0], [0.19, 0.5], [0.49, 0], [0.68, 0], [0.68, 0.82], [0.49, 0.82], [0.49, 0.32], [0.19, 0.82], [0, 0.82]]] },
}
export const WORD = Object.keys(SHAPES)

/** Moves every edge of a closed line to its left. */
function inset(loop, d) {
  const n = loop.length
  return loop.map((p, i) => {
    const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n], l0 = Math.hypot(p[0] - a[0], p[1] - a[1]), l1 = Math.hypot(b[0] - p[0], b[1] - p[1])
    const n0 = [-(p[1] - a[1]) / l0, (p[0] - a[0]) / l0], n1 = [-(b[1] - p[1]) / l1, (b[0] - p[0]) / l1], k = d / Math.max(0.2, 1 + n0[0] * n1[0] + n0[1] * n1[1])
    return [p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k]
  })
}

/** Lines that fill the inside, at `way` × 45°. */
function hatch(loops, way) {
  const c = Math.SQRT1_2, s = c * way, edges = loops.flatMap(l => l.map((p, i) => [p, l[(i + 1) % l.length]])).map(e => e.map(([x, y]) => [x * c + y * s, -x * s + y * c])), ys = edges.flat().map(p => p[1]), lines = []
  for (let y = Math.min(...ys) + BEAD / 2; y < Math.max(...ys); y += BEAD) {
    const xs = edges.filter(([a, b]) => a[1] > y !== b[1] > y).map(([a, b]) => a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])).sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.012) lines.push([[xs[i], y], [xs[i + 1], y]].map(([x, v]) => [x * c - v * s, x * s + v * c]))
  }
  return lines
}

/** Ribbons of plastic, collected into one geometry. Every point knows how far along the way it lies (`at`), so that a letter can be shown up to where the nozzle is. */
function ribbons() {
  const pos = [], nor = [], at = [], index = []
  const EDGE = [[0.36, 0, 0.8, -0.6], [0.5, 0.5, 1, 0.1], [0.36, 0.96, 0.62, 0.78], [-0.5, 1, 0, 1]], LINE = [[0.5, 0.5, 0.92, 0.38], [0.2, 1, 0.28, 0.96], [-0.2, 1, -0.28, 0.96], [-0.5, 0.5, -0.92, 0.38]] // across the bead: [beside, above, normal]
  /** `points`: [x, z, at], with the way they go; `edge`: an outline, whose right side is seen from outside. */
  return {
    add(points, layer, edge, closed) {
      const n = points.length, shape = edge ? EDGE : LINE, base = pos.length / 3, w = shape.length
      points.forEach((p, i) => {
        const a = closed || i ? points[closed && !i ? n - 2 : i - 1] : p, b = closed || i < n - 1 ? points[closed && i === n - 1 ? 1 : i + 1] : p
        const l0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1e-9, l1 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1e-9
        let r0 = [-(p[1] - a[1]) / l0, (p[0] - a[0]) / l0], r1 = [-(b[1] - p[1]) / l1, (b[0] - p[0]) / l1] // to the right of the way, seen from above
        if (a === p) r0 = r1; if (b === p) r1 = r0
        const k = 1 / Math.max(0.25, 1 + r0[0] * r1[0] + r0[1] * r1[1]), r = [(r0[0] + r1[0]) * k, (r0[1] + r1[1]) * k], l = Math.hypot(...r)
        for (const [o, y, no, ny] of shape) { pos.push(p[0] + r[0] * o * BEAD, (layer + y) * LAYER, p[1] + r[1] * o * BEAD); nor.push(r[0] / l * no, ny, r[1] / l * no); at.push(p[2]) }
        if (i) for (let j = 0; j < w - 1; j++) { const q = base + (i - 1) * w + j; index.push(q, q + w, q + 1, q + 1, q + w, q + w + 1) }
      })
    },
    done() {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 1)); g.setIndex(index)
      return g
    },
  }
}

/**
 * A letter that lies on the bed with its head to the back, its middle at 0.
 * way: { x, z, y, at }, the points the nozzle passes and when · length of all that · beads: every line of plastic · solid: what of it can be seen once it is finished · shape: its outline
 */
export function letter(name) {
  const { w, loops } = SHAPES[name], lay = ([x, y]) => [(x - w / 2) * SIZE, -(y - HIGH / 2) * SIZE], scaled = loops.map(l => l.map(p => p.map(v => v * SIZE)))
  const back = ([x, y]) => [x - w / 2 * SIZE, -(y - HIGH / 2 * SIZE)]
  const rims = scaled.map(l => inset(l, BEAD / 2)), inner = scaled.map(l => inset(l, BEAD * 1.4)), fill = [hatch(inner, 1), hatch(inner, -1)]
  const way = { x: [], z: [], y: [], at: [] }, beads = ribbons(), solid = ribbons()
  let at = 0, here = null
  const go = (p, layer, speed) => { if (here) at += Math.hypot(p[0] - here[0], p[1] - here[1]) / speed; here = p; way.x.push(p[0]); way.z.push(p[1]); way.y.push((layer + 1) * LAYER); way.at.push(at) }
  for (let layer = 0; layer < LAYERS; layer++) {
    for (const rim of rims) {
      const line = [...rim, rim[0]].map(back); go(line[0], layer, TRAVEL)
      const ribbon = line.map((p, i) => { if (i) go(p, layer, 1); return [...p, at] })
      beads.add(ribbon, layer, true, true); solid.add(ribbon, layer, true, true)
    }
    const left = fill[layer % 2].map(l => l.map(back))
    while (left.length) {
      let best = 1e9, pick = 0, flip = false
      left.forEach((l, i) => l.forEach((p, k) => { const d = Math.hypot(p[0] - here[0], p[1] - here[1]); if (d < best) { best = d; pick = i; flip = k === 1 } }))
      const [l] = left.splice(pick, 1), [a, b] = flip ? [l[1], l[0]] : l, turn = best < BEAD * 2.4, from = [...here, at]
      go(a, layer, turn ? 1 : TRAVEL); if (turn) for (const s of layer === LAYERS - 1 ? [beads, solid] : [beads]) s.add([from, [...a, at]], layer, false, false)
      const start = [...a, at]; go(b, layer, 1)
      for (const s of layer === LAYERS - 1 ? [beads, solid] : [beads]) s.add([start, [...b, at]], layer, false, false)
    }
  }
  // the side that was glued to the bed is smooth
  const shape = new THREE.Shape(loops[0].map(p => new THREE.Vector2(...lay(p).map((v, i) => (i ? -v : v))))); shape.holes = loops.slice(1).map(l => new THREE.Path(l.map(p => new THREE.Vector2(...lay(p).map((v, i) => (i ? -v : v))))))
  const under = new THREE.ShapeGeometry(shape); under.rotateX(-Math.PI / 2); const u = under.index.array; for (let i = 0; i < u.length; i += 3) [u[i], u[i + 1]] = [u[i + 1], u[i]]
  // and close under the last lines lies a layer that keeps one from looking in between them
  const over = new THREE.ShapeGeometry(shape); over.rotateX(-Math.PI / 2); over.translate(0, (LAYERS - 0.45) * LAYER, 0)
  for (const g of [under, over]) { g.computeVertexNormals(); g.deleteAttribute('uv'); g.setAttribute('at', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)) }
  return { w: w * SIZE, way, length: at, shape, beads: beads.done(), solid: [solid.done(), under, over] }
}

/** Where the middles of the letters are when they stand in a row, and how long the row is. */
export function row() {
  let x = 0
  const mids = WORD.map(k => { const { w, next } = SHAPES[k], mid = x + w / 2; x += w + next; return mid })
  return mids.map(m => (m - x / 2) * SIZE)
}

/** Where the nozzle is after `at` of the way; `way.k` remembers where it was found last. */
export function point(way, at, out) {
  let k = way.k ?? 0
  while (k > 0 && way.at[k] > at) k--
  while (k < way.at.length - 2 && way.at[k + 1] < at) k++
  way.k = k
  const l = way.at[k + 1] - way.at[k], t = l > 0 ? Math.min(1, Math.max(0, (at - way.at[k]) / l)) : 1
  out.x = way.x[k] + (way.x[k + 1] - way.x[k]) * t; out.z = way.z[k] + (way.z[k + 1] - way.z[k]) * t; out.y = way.y[k + 1]
  return out
}
