// The Mountains: the units themselves. Every one is a closed box of card, cut open where it can be seen: windows, deep loggias, balconies, glass round a corner; white edges round the roofs.
// They repeat, and no two are the same: what a wall has is thrown with dice, except on the street side, which follows the west elevation.
import { STOREY, dice } from './the-mountains-plan.js'
import { inset, sheet } from './the-mountains-sheet.js'

export const COPING = 0.05
const ROW = 1.65 * STOREY // from window to window, up a wall
const CARD = [1, 1, 1], PANE = [0.115, 0.112, 0.105], FRAME = [0.62, 0.6, 0.57], ROOF = [0.9, 0.9, 0.9], BLIND = [0.5, 0.47, 0.42]
export const GLASS = 1, FLOOR = 3, RAIL = 4 // in `mark.y`

// The two lowest steps of the elevation, face by face from the north: 1 is a window, 2 one that goes round the corner.
const LOW = '101110101110111011111000000111011110111101111101', NEXT = '000111011111011221011102210112211112200111111100'
const street = (u, s) => { const m = /^W([12]),(\d+)$/.exec(u.id); if (!m || s.next && m[1] === '1' || s.face[1] < 0.5) return null; return (m[1] === '1' ? LOW : NEXT)[+m[2] - (s.face[0] < 0 ? 1 : 0)] }

/** From the top of a wall down, in rows: [from, to] of each. What is left over goes to the lowest. */
function rows(y0, y1) {
  const list = []; let top = y1
  while (top - y0 > 1.5 * ROW) { list.push([top - ROW, top]); top -= ROW }
  list.push([y0, top])
  return list
}

/** `fine`: with everything that can be seen from nearby. `flat`: how high the block is before it grows, so that the low units reach the ground there too. `turn`: see gl/turns.js. */
export async function house({ list, open }, flat, fine, turn) {
  const m = sheet(), glass = sheet(), rails = [] // rails: where a flower box could stand
  for (const u of list) {
    const r = dice(u.n * 131 + 7), top = u.h + COPING, foot = Math.min(0, u.h - flat) - 0.6
    // Glass round the corner between two free walls: on the peaks nearly everywhere, lower down now and then.
    const corner = u.sides.map((s, k) => { const t = u.sides[(k + 1) % u.sides.length]; return s.edge && t.edge && s.long > 0.6 && !u.core && r() < (u.floors > 9 ? 0.6 : 0.16) })
    for (const s of u.sides) {
      const at = (a, y, out = 0) => [s.left[0] + s.dir[0] * a + s.face[0] * out, y, s.left[1] + s.dir[1] * a + s.face[1] * out], w = s.long
      // what stands behind the neighbour is plain; it only shows while they move
      const hidden = []; let y = foot
      for (const [a, b] of [...s.shows].sort((p, q) => p[0] - q[0])) { if (a > y + 0.01) hidden.push([y, a]); y = b }
      if (y < u.h - 0.01) hidden.push([y, u.h])
      const shade = (a, y, base) => { const x = Math.min(Math.max(a, 0.06), w - 0.06), [px, , pz] = at(x, 0, 0.05), o = open(px, Math.min(y, u.h - 0.02), pz, s.face); return (0.34 + 0.66 * o) * (1 - 0.3 * Math.exp((base - y) / 0.16)) }
      if (fine) for (const [a, b] of hidden) if (!(u.low && b <= u.low + 0.01)) { const low = u.low ? Math.max(a, u.low) : a, o = b < 0.01 ? [shade(0, 0.02, 0), shade(w, 0.02, 0)] : [0.75, 0.75]; m.quad(at(0, low), at(w, low), at(w, b), at(0, b), CARD, [...o, o[1], o[0]], u.n) }
      const mine = corner[s.k], before = corner[(s.k + u.sides.length - 1) % u.sides.length] // glass at the left end, at the right end
      const facade = r(), cols = Math.max(1, Math.round(w / 0.7)), wide = w / cols
      s.blank = []
      for (const [y0, y1] of s.shows) {
        if (y1 - y0 < 0.04) continue
        if (!fine) { const end = y1 === u.h ? top : y1; m.quad(at(0, y0), at(w, y0), at(w, end), at(0, end), CARD, [shade(0, y0, y0), shade(w, y0, y0), shade(w, end, y0), shade(0, end, y0)], u.n) }
        rows(y0, y1).forEach(([a, b], n, all) => {
          const end = b === u.h ? top : b, ground = a < 0.02 && !u.low
          for (let c = 0; c < cols; c++) {
            const x0 = c * wide, x1 = x0 + wide, o = [shade(x0, a, y0), shade(x1, a, y0), shade(x1, end, y0), shade(x0, end, y0)], drawn = street(u, s)
            let kind = facade < (s.shows[0][1] - s.shows[0][0] > 6 * STOREY ? 0.06 : 0.2) ? 'blank' : facade < 0.68 ? 'window' : facade < 0.84 ? 'loggia' : 'balcony'
            if (r() < 0.16) kind = r() < 0.6 ? 'blank' : 'window'
            if (drawn) kind = drawn === '0' ? 'blank' : drawn === '2' ? 'wide' : 'window'
            else if (ground && !u.id.startsWith('W')) kind = 'shop'
            else if (cols === 1 && mine) kind = 'left'
            else if (cols === 1 && before) kind = 'right'
            if (u.core || b - a < 0.34 || wide < 0.5 && kind !== 'shop' && r() < 0.6) kind = 'blank'
            if (kind === 'balcony' && (n === all.length - 1 && ground || !fine)) kind = 'window'
            if (kind === 'blank') { if (fine) m.quad(at(x0, a), at(x1, a), at(x1, end), at(x0, end), CARD, o, u.n); s.blank.push([x0, x1, a, b]) } else cut(m, u, at, [x0, x1], [a, b, end], kind, o, r, fine, rails)
          }
        })
      }
      if (s.edge && fine && u.floors > 3 && !u.core && r() < 0.5) glass.quad(at(0, top - 0.01, -0.025), at(w, top - 0.01, -0.025), at(w, top + 0.13, -0.025), at(0, top + 0.13, -0.025), CARD, 1, u.n, RAIL)
      if (s.edge && fine) m.quad(at(w, u.h, -COPING), at(0, u.h, -COPING), at(0, top, -COPING), at(w, top, -COPING), CARD, 0.7, u.n) // the inside of the edge
    }
    /* the roof, and the white edge round it */
    const line = inset(u.sides, s => (s.edge ? COPING : 0)), light = (p, y) => 0.42 + 0.58 * open(p[0] * 0.8 + u.x * 0.2, y, p[1] * 0.8 + u.z * 0.2)
    m.flat(line, u.h, ROOF, line.map(p => light(p, u.h + 0.02)), u.n, FLOOR)
    u.sides.forEach((s, i) => {
      if (!s.edge) return
      const a = line[(i + 1) % line.length], b = line[i], o = [light(s.left, top), light(s.right, top)]
      m.quad([s.left[0], top, s.left[1]], [s.right[0], top, s.right[1]], [b[0], top, b[1]], [a[0], top, a[1]], CARD, [o[0], o[1], o[1], o[0]], u.n)
    })
    if (u.low) { // open underneath: a ceiling, and the columns that carry it
      m.flat(u.poly, u.low, CARD, 0.5, u.n, 0, true)
      for (const p of u.poly) column(m, u, p)
    }
    await turn()
  }
  return { mesh: m, glass, rails }
}

function column(m, u, [x, z]) {
  const [px, pz] = [x + (u.x - x) * 0.12, z + (u.z - z) * 0.12], r = 0.05, c = [[-r, r], [r, r], [r, -r], [-r, -r]]
  c.forEach(([ax, az], i) => { const [bx, bz] = c[(i + 1) % 4]; m.quad([px + ax, -0.6, pz + az], [px + bx, -0.6, pz + bz], [px + bx, u.low, pz + bz], [px + ax, u.low, pz + az], CARD, [0.8, 0.8, 0.45, 0.45], u.n) })
}

/** One field of a wall with something in it. `at(along, up, out)`, `o`: how open its four corners lie. */
function cut(m, u, at, [x0, x1], [y0, , y1], kind, o, r, fine, rails) {
  const w = x1 - x0, h = y1 - y0, tall = Math.min(0.78 * ROW, h * 0.76), d = y1 - Math.min(0.1, h * 0.14) - (y1 > u.h ? COPING * 0.5 : 0), ground = kind === 'shop'
  let a = x0 + w * r(0.13, 0.2), b = x1 - w * r(0.13, 0.2), c = ground ? y0 + 0.05 : d - tall, deep = kind === 'loggia' ? 0.2 : 0.06
  if (kind === 'left') a = x0
  if (kind === 'right') b = x1
  if (kind === 'wide') { a = x0 + w * 0.08; b = x1 - w * 0.08 }
  const lit = (x, y) => { const s = (x - x0) / w, t = (y - y0) / h; return (o[0] * (1 - s) + o[1] * s) * (1 - t) + (o[3] * (1 - s) + o[2] * s) * t }
  if (!fine) return m.quad(at(a, c, 0.012), at(b, c, 0.012), at(b, d, 0.012), at(a, d, 0.012), PANE, (o[0] + o[2]) / 2, u.n, GLASS) // from afar: a dark field on the wall
  /* the wall round the hole */
  const field = (p, q, s, t) => m.quad(at(...p), at(...q), at(...s), at(...t), CARD, [lit(...p), lit(...q), lit(...s), lit(...t)], u.n)
  field([x0, y0], [x1, y0], [b, c], [a, c]); field([a, d], [b, d], [x1, y1], [x0, y1])
  if (a > x0) field([x0, y0], [a, c], [a, d], [x0, y1])
  if (b < x1) field([b, c], [x1, y0], [x1, y1], [b, d])
  /* the hole. Where glass goes round a corner both panes stop short of it, and meet there. */
  const e = a === x0 ? a + deep : a, f = b === x1 ? b - deep : b, mid = lit((a + b) / 2, (c + d) / 2)
  m.quad(at(e, d, -deep), at(f, d, -deep), at(b, d), at(a, d), CARD, [mid * 0.35, mid * 0.35, mid * 0.6, mid * 0.6], u.n)
  m.quad(at(a, c), at(b, c), at(f, c, -deep), at(e, c, -deep), CARD, [mid, mid, mid * 0.6, mid * 0.6], u.n)
  if (a > x0) m.quad(at(a, c), at(e, c, -deep), at(e, d, -deep), at(a, d), CARD, [mid * 0.9, mid * 0.5, mid * 0.45, mid * 0.8], u.n)
  if (b < x1) m.quad(at(f, c, -deep), at(b, c), at(b, d), at(f, d, -deep), CARD, [mid * 0.5, mid * 0.9, mid * 0.8, mid * 0.45], u.n)
  const v = r(0.7, 1.7), pane = [PANE[0] * v, PANE[1] * v, PANE[2] * v]
  m.quad(at(e, c, -deep), at(f, c, -deep), at(f, d, -deep), at(e, d, -deep), pane, [mid, mid, mid * 0.75, mid * 0.75], u.n, GLASS)
  if (r() < 0.24) { const y = d - (d - c) * r(0.2, 0.62), z = 0.012 - deep; m.quad(at(e, y, z), at(f, y, z), at(f, d, z), at(e, d, z), BLIND, mid * 0.8, u.n) }
  /* what stands in it */
  const post = (x, wide, out) => { // a mullion: its front and its two sides
    const p = x - wide / 2, q = x + wide / 2, i = out - 0.03
    m.quad(at(p, c, out), at(q, c, out), at(q, d, out), at(p, d, out), FRAME, mid, u.n); m.quad(at(p, c, i), at(p, c, out), at(p, d, out), at(p, d, i), FRAME, mid * 0.7, u.n); m.quad(at(q, c, out), at(q, c, i), at(q, d, i), at(q, d, out), FRAME, mid * 0.7, u.n)
  }
  if (f - e > 0.26) post(e + (f - e) * (r() < 0.5 ? 0.34 : r() < 0.5 ? 0.66 : 0.5), 0.026, 0.03 - deep)
  if (kind === 'left') post(e + 0.014, 0.028, 0.03 - deep)
  if (kind === 'right') post(f - 0.014, 0.028, 0.03 - deep)
  if (kind === 'loggia') { const t = c + 0.15; m.quad(at(a, c, -0.012), at(b, c, -0.012), at(b, t, -0.012), at(a, t, -0.012), CARD, mid, u.n); m.quad(at(b, c, -0.035), at(a, c, -0.035), at(a, t, -0.035), at(b, t, -0.035), CARD, mid * 0.6, u.n); m.quad(at(a, t, -0.012), at(b, t, -0.012), at(b, t, -0.035), at(a, t, -0.035), CARD, mid, u.n); rails.push({ u, at, a, b, y: c, out: -0.1, deep: 0.08 }) }
  if (kind === 'balcony') {
    const p = x0 + w * 0.1, q = x1 - w * 0.1, z = 0.17, t = c + 0.14, i = 0.022, low = c - 0.045
    m.quad(at(p, low, z), at(q, low, z), at(q, t, z), at(p, t, z), CARD, mid, u.n); m.quad(at(p, low), at(p, low, z), at(p, t, z), at(p, t), CARD, mid * 0.9, u.n); m.quad(at(q, low, z), at(q, low), at(q, t), at(q, t, z), CARD, mid * 0.9, u.n)
    m.quad(at(p, low), at(q, low), at(q, low, z), at(p, low, z), CARD, mid * 0.45, u.n) // from below
    m.quad(at(p + i, c, z - i), at(q - i, c, z - i), at(q - i, c), at(p + i, c), CARD, mid * 0.6, u.n)
    m.quad(at(q - i, c, z - i), at(p + i, c, z - i), at(p + i, t, z - i), at(q - i, t, z - i), CARD, mid * 0.6, u.n)
    m.quad(at(p + i, c, z - i), at(p + i, c), at(p + i, t), at(p + i, t, z - i), CARD, mid * 0.6, u.n); m.quad(at(q - i, c), at(q - i, c, z - i), at(q - i, t, z - i), at(q - i, t), CARD, mid * 0.6, u.n)
    m.quad(at(p, t, z), at(q, t, z), at(q - i, t, z - i), at(p + i, t, z - i), CARD, mid, u.n); m.quad(at(p, t), at(p, t, z), at(p + i, t, z - i), at(p + i, t), CARD, mid, u.n); m.quad(at(q, t, z), at(q, t), at(q - i, t), at(q - i, t, z - i), CARD, mid, u.n)
    rails.push({ u, at, a: p + 0.05, b: q - 0.05, y: c, out: z * 0.55, deep: 0.07 })
  }
}
