// Delivery robot sandbox: what follows the outline of a house. The parapet, the foot it stands on, and the little houses of the lifts on the roofs; a file full of these would weigh more than all the rest.
import { HOMES, LIFTS, OTHERS, Y } from './sandbox-plan.js'
import { linear, sheet, spot } from './sihui-tracks-mix.js'

const CARD = linear('#efebe2'), FOOT = linear('#dcd7cc')

/** An outline moved outwards by `by`. It runs clockwise on the plan, so outside is to its left. */
function out(line, by) {
  return line.map((p, i) => {
    const a = line.at(i - 1), b = line[(i + 1) % line.length], l = Math.hypot(p[0] - a[0], p[1] - a[1]), k = Math.hypot(b[0] - p[0], b[1] - p[1]), u = [-(p[1] - a[1]) / l, (p[0] - a[0]) / l], v = [-(b[1] - p[1]) / k, (b[0] - p[0]) / k]
    const m = [u[0] + v[0], u[1] + v[1]], n = Math.hypot(...m) || 1, d = by / Math.max(0.45, (m[0] * u[0] + m[1] * u[1]) / n); return [p[0] + m[0] / n * d, p[1] + m[1] / n * d]
  })
}

/** `turn`: see gl/turns.js. */
export async function houses(turn) {
  const s = sheet(), open = () => spot(0.97, 0.97), low = () => spot(0.62, 0.62)
  for (const [floors, line] of [...HOMES.map(h => [h[2], h[4]]), ...OTHERS]) {
    const top = Y.ground + floors * Y.storey, a = out(line, 0.014), b = out(line, -0.018), f = out(line, 0.055), y = Y.ground + 0.02
    line.forEach((_, i) => {
      const j = (i + 1) % line.length, wall = (p, y0, y1, color, flip) => { const [u, v] = flip ? [p[j], p[i]] : [p[i], p[j]]; s.quad([[u[0], y0, u[1]], [v[0], y0, v[1]], [v[0], y1, v[1]], [u[0], y1, u[1]]], color) }, flat = (p, q, h, color) => s.quad([[p[i][0], h, p[i][1]], [p[j][0], h, p[j][1]], [q[j][0], h, q[j][1]], [q[i][0], h, q[i][1]]], color)
      s.light = open; wall(a, top - 0.036, top, CARD); flat(a, b, top, CARD); s.light = low; wall(b, top - 0.036, top, CARD, true)
      flat(f, line, y, FOOT); wall(f, Y.ground, y, FOOT)
    })
    await turn()
  }
  s.light = open
  for (const [x, z, turn, top] of LIFTS) for (const [w, d, y0, y1] of [[0.3, 0.2, -0.035, 0.095], [0.13, 0.14, 0.095, 0.145]]) {
    const c = Math.cos(turn), n = Math.sin(turn), p = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => [x + u * w / 2 * c - v * d / 2 * n, z + u * w / 2 * n + v * d / 2 * c])
    p.forEach((q, i) => { const r = p[(i + 1) % 4]; s.quad([[q[0], top + y0, q[1]], [r[0], top + y0, r[1]], [r[0], top + y1, r[1]], [q[0], top + y1, q[1]]], CARD) }); s.quad(p.map(q => [q[0], top + y1, q[1]]), CARD)
  }
  return s.geometry()
}
