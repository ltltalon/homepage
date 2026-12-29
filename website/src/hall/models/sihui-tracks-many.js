// What there is many of in the model of Sihui Tracks, and always the same: sleepers and rails, the columns under the deck, railings, the windows of the old flats.
// Drawn here from the outlines in sihui-tracks-plan.js, because in a file they would weigh more than all the rest.
import * as THREE from 'three'
import { COLUMNS, FENCES, METRE, RAILS, STOREY, WALLS, Y } from './sihui-tracks-plan.js'
import { linear, onBoard, route, sheet, spot } from './sihui-tracks-mix.js'
import { stuff } from './shelf.js'

const BED = linear('#a08a75'), RAIL = linear('#2a211c'), TIE = linear('#8a735f'), POST = linear('#efebe2'), PANE = linear('#6d6962'), RAILING = linear('#d6d1c7'), INK = linear('#1a1411'), PIN = linear('#8f8a82')

/** Tracks and columns. `ground(x, z)`, `bed(x, z)`: where the ground, and the gravel of the four main lines, lie in the picture of light and shade. `turn`: see gl/turns.js. */
export async function railway(ground, bed, fine, turn) {
  const s = sheet()
  for (const [k, points] of RAILS.entries()) {
    const main = k < 4, y = Y.ground + (main ? 0.021 : 0.012), on = main ? bed : ground, line = route(points, { step: points.length > 2 ? 0.45 : 40 })
    for (const part of onBoard(line.plan)) {
      s.light = on
      if (!main) s.band(part, 0.31, y, BED)
      if (!fine) { s.band(part, 0.05, y + 0.012, RAIL); continue }
      for (const side of [-0.1, 0.1]) s.band(beside(part, side), 0.034, y, RAIL, 0.045)
      for (const p of spaced(part, 0.165)) {
        const [u, v] = [Math.cos(p.a), Math.sin(p.a)], c = (e, n) => [p.x + u * e - v * n, y + 0.007, p.z + v * e + u * n]
        s.quad([c(-0.03, 0.14), c(0.03, 0.14), c(0.03, -0.14), c(-0.03, -0.14)], TIE)
      }
      await turn()
    }
  }
  const high = { d: Y.deck - 0.1, n: Y.net - 0.07, t: Y.run - 0.07 }
  COLUMNS.plan.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === ' ' || (!fine && j > 1 && j < 17 && c === 'd')) return
    const x = COLUMNS.x + COLUMNS.bay * i, z = Math.max(-8.94, COLUMNS.z + COLUMNS.bay * j), deep = Math.min(20 - j, j + 2) // the further from the open edges, the darker as long as the deck is down
    s.light = (_, __, y) => spot(Math.max(0.05, 0.75 - deep * 0.16) * (y > high[c] - 0.1 ? 0.6 : 1), 0.72)
    s.bar(x, z, 0.115, 0.115, Y.ground, high[c], POST)
  }))
  await turn()
  return s.geometry()
}

/** What belongs to the deck: railings round the courts, and the windows of the old flats. */
export async function fittings(turn) { const s = sheet(); s.light = () => spot(1, 1); await railings(s, turn); await windows(s, turn); return s.geometry() }

/** thin posts close together, from afar a grey veil, and a dark rail on top */
async function railings(s, turn) {
  for (const [closed, points] of FENCES) {
    const line = route(points, { closed, step: 0.18 }).plan, y = Y.top
    s.band(line, 0.016, y, PIN, 0.022); s.band(line, 0.024, y + 0.122, INK, 0.018)
    for (const p of spaced(line, 0.066)) {
      const u = Math.cos(p.a) * 0.008, v = Math.sin(p.a) * 0.008, q = [[p.x - u, y, p.z - v], [p.x + u, y, p.z + v], [p.x + u, y + 0.124, p.z + v], [p.x - u, y + 0.124, p.z - v]]
      s.quad(q, PIN); s.quad([...q].reverse(), PIN)
    }
    await turn()
  }
}

/** The windows of the blocks of flats as they are in the renderings: two wide ones, a small one, two balconies, and back again. */
async function windows(s, turn) {
  const kinds = { a: 3.3, b: 2.4, c: 3.4 }, bay = [...'aabccbaa']
  for (const [x0, z0, x1, z1, floors] of WALLS) {
    const long = Math.hypot(x1 - x0, z1 - z0) / METRE, e = [(x1 - x0) / long, (z1 - z0) / long], out = [e[1] / METRE, -e[0] / METRE], n = Math.round(long / 24.8), whole = long / (24.8 * n)
    const row = n && whole > 0.8 && whole < 1.25 ? Array.from({ length: n }, () => bay).flat() : long > 4.5 ? Array(Math.floor(long / 3.4)).fill('a') : ['b'], k = long / row.reduce((t, w) => t + kinds[w], 0)
    let u = 0
    for (const kind of row) {
      const m = u + kinds[kind] * k / 2; u += kinds[kind] * k
      for (let f = 0; f < floors; f++) {
        const p = (at, up, o) => [x0 + e[0] * at + out[0] * o, Y.top + f * STOREY + up * METRE, z0 + e[1] * at + out[1] * o], q = (w, low, high, color, o = 0.007) => s.quad([p(m + w, low, o), p(m - w, low, o), p(m - w, high, o), p(m + w, high, o)], color)
        if (kind === 'a') q(0.95, 0.95, 2.45, PANE)
        else if (kind === 'b') q(0.45, 1.05, 2.4, PANE)
        else { q(1.45, 1.1, 2.65, PANE); q(1.5, 0.15, 1.1, RAILING, 0.014) }
      }
    }
    await turn()
  }
}

/**
 * When the levels are apart, threads show what belongs together, as the dashed lines do in the drawing: from the foot of every ramp down to the net, and from the ends of the net to the straight track.
 * They have no length while the model is closed. `stretch(deck, net)`: how far the two are up.
 */
export function createThreads(color) {
  const s = sheet(), c = linear(color), ends = [[[-1.29, -2.36], [-1.02, -2.24], 1], [[2.79, -3.35], [3.01, -3.48], 1], [[-1.95, 4.76], [-1.85, 5.08], 1], [[0.02, -5.52], [0.36, -5.52], 0], [[0.02, 4.32], [0.36, 4.32], 0]], upper = []
  for (const [a, b, level] of ends) for (const t of [0, 1 / 3, 2 / 3, 1]) { s.bar(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.026, 0.026, 0, 1, c); for (let i = 0; i < 20; i++) upper.push(level) }
  const geometry = s.geometry(), at = geometry.attributes.position, home = at.array.slice(), object = new THREE.Mesh(geometry, stuff('card', { color: '#ffffff', shaded: true }))
  object.castShadow = false; object.receiveShadow = true; object.frustumCulled = false; object.visible = false
  return {
    object,
    stretch(deck, net) {
      object.visible = net > 0.05 || deck > 0.05; if (!object.visible) return
      for (let i = 0; i < at.count; i++) { const [low, high] = upper[i] ? [Y.net + net, Y.net + deck] : [Y.run, Y.run + net]; at.array[i * 3 + 1] = low + (high - low) * home[i * 3 + 1] }
      at.needsUpdate = true
    },
  }
}

/** a line next to another one */
const beside = (line, by) => line.map((p, i) => { const a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, line.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * by, p[1] + (b[0] - a[0]) / l * by] })
/** places along a line at even distances, with its direction there */
function* spaced(line, step) {
  let left = step / 2
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (; left < l; left += step) yield { x: a[0] + (b[0] - a[0]) * left / l, z: a[1] + (b[1] - a[1]) * left / l, a: dir }
    left -= l
  }
}
