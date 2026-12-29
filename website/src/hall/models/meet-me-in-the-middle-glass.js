// Meet Me in the Middle: everything thin. The folded glass roof of the arts centre with its frames, the three glass towers, and the windows of all the other houses.
// Drawn here from the outlines in meet-me-in-the-middle-plan.js, because in a file they would weigh more than all the rest.
import * as THREE from 'three'
import { BLOCKS, GLASS, HALLS, HOUSES, SHEETS, Y } from './meet-me-in-the-middle-plan.js'
import { linear, sheet, spot } from './sihui-tracks-mix.js'

const FRAME = linear('#f6f3ec'), LINE = linear('#e9eef0'), WOOD = linear('#cfa76f'), PANE = linear('#5d5a55'), DIM = linear('#8d887f'), PALE = linear('#d8d2c6')
/** Acrylic is nearly the same whichever way it leans. So every sheet is given a tone by hand: light where it faces the lamps, blue where it turns away from them. */
const SHADY = linear('#7698a8'), BRIGHT = linear('#d3e1e5'), WALL = linear('#9fb8c1'), LAMP = [-0.52, 0.72, 0.46]
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** a bar from one point to another, `w` wide and `h` high; its upper side lies on the two points */
function beam(s, a, b, w, h, color) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, u = -(b[2] - a[2]) / l * w / 2, v = (b[0] - a[0]) / l * w / 2, c = (p, k, y) => [p[0] + u * k, p[1] + y, p[2] + v * k]
  s.quad([c(a, 1, 0), c(b, 1, 0), c(b, -1, 0), c(a, -1, 0)], color).quad([c(a, 1, -h), c(b, 1, -h), c(b, 1, 0), c(a, 1, 0)], color).quad([c(b, -1, -h), c(a, -1, -h), c(a, -1, 0), c(b, -1, 0)], color)
}
/** the walls of an outline, clockwise on the plan: `draw(at, long, a, b)` with `at(u, y, out)` for a point on the wall, `u` along it, `out` in front of it */
function walls(outline, draw) {
  outline.forEach((b, i) => {
    const a = outline.at(i - 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    draw((u, y, out = 0) => [a[0] + e[0] * u - e[1] * out, y, a[1] + e[1] * u + e[0] * out], l, a, b, i)
  })
}
/** a flat pane on a wall */
const pane = (s, at, u, w, y0, y1, color, out = 0.008) => s.quad([at(u - w / 2, y0, out), at(u + w / 2, y0, out), at(u + w / 2, y1, out), at(u - w / 2, y1, out)], color)

function tone(a, b, d) {
  const u = b.map((v, i) => v - a[i]), v = d.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n), k = Math.abs(n[0] * LAMP[0] + n[1] * LAMP[1] + n[2] * LAMP[2]) / l
  return mix(SHADY, BRIGHT, Math.min(1, Math.max(0, (k - 0.52) / 0.46)))
}
/** The folded roofs. `glass` is one mesh of acrylic, `frame` the bars and fins that hold it. `turn`: see gl/turns.js. */
export async function roofs(fine, turn) {
  const glass = sheet(), s = sheet(), up = ([x, z, y]) => [x, y, z]; s.light = () => spot(0.96, 0.96)
  for (const q of SHEETS) {
    for (let i = 1; i < q.length - 1; i++) { const t = [q[0], q[i], q[i + 1]]; glass.tri(t.map(up), tone(up(q[0]), up(q[1]), up(q[2]))); if (fine) grid(s, t, q) }
    q.forEach((b, i) => beam(s, up(q.at(i - 1)), up(b), fine ? 0.045 : 0.07, 0.03, FRAME))
    await turn()
  }
  for (const [n, h] of HALLS.entries()) { walls(h, (at, l, a, b, i) => {
    const top = u => a[2] + (b[2] - a[2]) * u / l, low = Y.ground + 0.03
    glass.quad([at(0, low), at(l, low), at(l, b[2]), at(0, a[2])], WALL)
    if (!fine) return
    for (let y = Y.ground + 0.225; y < Math.max(a[2], b[2]) - 0.06; y += 0.225) { // the edges of the floors behind it, as far as the roof is above them
      const k = (y + 0.05 - a[2]) / (b[2] - a[2] || 1e-6) * l, [u, v] = Math.min(a[2], b[2]) > y + 0.05 ? [0, l] : b[2] > a[2] ? [k, l] : [0, k]
      if (v - u > 0.05) pane(s, at, (u + v) / 2, v - u, y - 0.03, y, FRAME, 0.004)
    }
    const front = (b[0] - a[0]) / l > -0.2, m = Math.max(2, Math.round(l / (front ? 0.13 : 0.3))) // where one arrives there is timber, close together at one end and further and further apart; plain bars at the back
    for (let k = 0; k <= m; k++) {
      const f = front ? (k / m) ** 1.55 : k / m, u = 0.015 + (l - 0.03) * ((n + i) % 2 ? 1 - f : f), w = front ? 0.0125 : 0.008, d = front ? 0.03 : 0.012, y = top(u) - 0.02, c = front ? WOOD : LINE
      s.quad([at(u - w, low, d), at(u + w, low, d), at(u + w, y, d), at(u - w, y, d)], c).quad([at(u + w, low, d), at(u + w, low, 0), at(u + w, y, 0), at(u + w, y, d)], c).quad([at(u - w, low, 0), at(u - w, low, d), at(u - w, y, d), at(u - w, y, 0)], c)
    }
  }); await turn() }
  GLASS.forEach(t => {
    const top = t.map(up); for (let i = 1; i < t.length - 1; i++) glass.tri([top[0], top[i], top[i + 1]], BRIGHT)
    walls(t, (at, l, a, b) => { const y = Y.ground + 0.2; glass.quad([at(0, y), at(l, y), at(l, b[2]), at(0, a[2])], WALL); beam(s, up(a), up(b), 0.03, 0.025, FRAME); s.bar(b[0], b[1], 0.022, 0.022, y, b[2], FRAME) })
  })
  return { glass: glass.geometry(), frame: s.geometry() }
}

/** the fine lines in a sheet: one way along its longest side, the other way across */
function grid(s, t, q) {
  let long = 0, e = [1, 0]; q.forEach((b, i) => { const a = q.at(i - 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > long) { long = l; e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l] } })
  for (const [n, d] of [[[-e[1], e[0]], e], [e, [-e[1], e[0]]]]) {
    const v = t.map(p => p[0] * n[0] + p[1] * n[1]), lo = Math.min(...v), hi = Math.max(...v)
    for (let c = Math.ceil(lo / 0.3) * 0.3; c < hi; c += 0.3) {
      const ends = []
      t.forEach((b, i) => { const a = t.at(i - 1), [f, g] = [v.at(i - 1), v[i]]; if ((f - c) * (g - c) < 0) { const k = (c - f) / (g - f); ends.push([a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k + 0.008, a[1] + (b[1] - a[1]) * k]) } })
      if (ends.length < 2) continue
      const [a, b] = ends, w = 0.008, o = [n[0] * w, n[1] * w], flip = (b[0] - a[0]) * n[1] - (b[2] - a[2]) * n[0] > 0 ? 1 : -1, r = (p, k) => [p[0] + o[0] * k * flip, p[1], p[2] + o[1] * k * flip]
      s.quad([r(a, 1), r(b, 1), r(b, -1), r(a, -1)], LINE)
    }
  }
}

/** Windows: tall and narrow ones, never quite above each other, in the timber houses; bands and grids in the rest. */
export async function windows(turn) {
  const s = sheet(), r = dice(41); s.light = () => spot(0.94, 0.94)
  for (const [n, h] of HOUSES.entries()) { walls(h, (at, l, a, b, i) => {
    const top = u => a[2] + (b[2] - a[2]) * u / l - 0.07, low = Y.ground + 0.03, open = i === [2, 1, 1, 0, 3, 3, 2, 2][n], k = Math.max(1, Math.round((l - 0.1) / (open ? 0.15 : 0.2))), w = (l - 0.1) / k
    for (let j = 0; j < k; j++) pane(s, at, 0.05 + w * (j + 0.5), w - 0.035, low + 0.01, low + 0.16, PANE) // the ground floor is glass between posts
    for (let y = low + 0.215; ; y += 0.185) {
      const m = open ? k : Math.floor((l - 0.12) / 0.105); let any = false
      for (let j = 0; j < m; j++) {
        const u = (l - 0.12) * (j + 0.5) / m + 0.06, y1 = y + (open ? 0.155 : 0.125), skip = !open && r() < 0.36, off = open ? 0 : (r() - 0.5) * 0.03
        if (y1 > Math.min(top(u - 0.05), top(u + 0.05))) continue
        any = true; if (!skip) pane(s, at, u + off, open ? w - 0.03 : 0.05 + r() * 0.02, y, y1, PANE)
      }
      if (!any) break
    }
  }); await turn() }
  for (const [k, [o, y0, y1, n]] of BLOCKS.entries()) { walls(o, (at, l) => {
    const h = (y1 - y0) / n
    if (l < 0.12) return
    if (k < 2) for (let f = 0; f < n; f++) pane(s, at, l / 2, l - 0.05, y0 + h * f + h * 0.3, y0 + h * f + h * 0.86, DIM) //                      offices: bands
    else if (k < BLOCKS.length - 2) { const m = Math.max(1, Math.round(l / 0.13)); for (let f = 0; f < n; f++) for (let j = 0; j < m; j++) pane(s, at, l * (j + 0.5) / m, 0.05, y0 + 0.03 + h * f + h * 0.3, y0 + h * f + h * 0.9, DIM) } // flats
    else { const m = Math.max(1, Math.round(l / 0.13)); for (let f = 0; f < n; f++) for (let j = 0; j < m; j++) pane(s, at, l * (j + 0.5) / m, l / m - 0.03, y0 + h * f + 0.035, y0 + h * (f + 1) - 0.025, k === BLOCKS.length - 1 && f ? PALE : PANE) } // shops
  }); await turn() }
  return s.geometry()
}
