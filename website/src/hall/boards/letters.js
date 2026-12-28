// The big type of the site as solid letters. The font has a width axis, and so do these: every letter can be made wider or narrower at any time, and its strokes keep their weight.
// The outlines come from models/hall/exhibition/letters.py, at three widths of the font; everything between them is a straight mix.
import * as THREE from 'three'
import DATA from './letters.json' with { type: 'json' }

const { unit, wide, space, kern, glyphs } = DATA, [THIN, , FAT] = wide
/** Height of the capitals in em, and the space between letters: more than on the page (ui/word.js), because one also sees their sides. */
const CAP = DATA.cap / unit, TRACK = 0.036
const ARC = 3 // straight bits to a curve; a full circle has twelve curves

/** Where a width lies between the three outlines: from which one to the next, and how far. */
const between = w => (w < wide[1] ? [0, (w - wide[0]) / (wide[1] - wide[0])] : [1, (w - wide[1]) / (wide[2] - wide[1])])
const mix = (v, w) => { const [i, f] = between(w); return (v[i] + (v[i + 1] - v[i]) * f) / unit }

/** One outline: its points at the three widths, and which of them are corners. */
function outline([kinds, masters]) {
  const n = kinds.length, raw = masters.map(v => { let k = 0; return Array.from(kinds, kind => ({ q: kind === 'Q' ? [v[k++], v[k++]] : null, p: [v[k++], v[k++]] })) }), corner = [], points = [[], [], []]
  const way = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), turn = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))
  for (let i = 0; i < n; i++) {
    const sharp = raw.some(ops => { const { q, p } = ops[i], next = ops[(i + 1) % n]; return turn(way(q ?? ops[(i + n - 1) % n].p, p), way(p, next.q ?? next.p)) > 0.35 })
    const steps = kinds[i] === 'Q' ? ARC : 1
    for (let j = 1; j <= steps; j++) corner.push(j === steps && sharp)
    raw.forEach((ops, m) => {
      const a = ops[(i + n - 1) % n].p, { q, p } = ops[i]
      for (let j = 1; j <= steps; j++) { const t = j / steps, s = 1 - t; points[m].push(...(q ? [0, 1].map(k => s * s * a[k] + 2 * t * s * q[k] + t * t * p[k]) : p)) }
    })
  }
  return { corner, points: points.map(p => Float32Array.from(p, v => v / unit)), n: corner.length }
}

const ready = new Map()
/** What stays the same about a letter however wide it is: its outlines, and how its points are joined up. */
function letter(ch) {
  if (ready.has(ch)) return ready.get(ch)
  const strokes = glyphs[ch].p.map(p => p.map(outline)), index = [], sides = []
  let at = 0
  for (const stroke of strokes) {
    const face = []
    for (const o of stroke) { // for every point: two on the side wall (four at a corner, where the light breaks), and one on the rim of the face
      o.from = []; for (const c of o.corner) { o.from.push(at); at += c ? 5 : 3 }
      const rim = i => o.from[i] + (o.corner[i] ? 4 : 2), into = i => o.from[i], out = i => o.from[i] + (o.corner[i] ? 2 : 0)
      for (let i = 0; i < o.n; i++) { const j = (i + 1) % o.n, a = out(i), b = into(j); index.push(a, b, b + 1, a, b + 1, a + 1, a + 1, b + 1, rim(j), a + 1, rim(j), rim(i)) }
      face.push(Array.from({ length: o.n }, (_, i) => rim(i)))
      for (let i = 0; i < o.n; i++) for (let v = into(i); v < rim(i); v++) sides.push(v)
    }
    const mid = stroke.map(o => Array.from({ length: o.n }, (_, i) => new THREE.Vector2(o.points[1][i * 2], o.points[1][i * 2 + 1]))), all = face.flat()
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(mid[0], mid.slice(1))) index.push(all[a], all[b], all[c])
  }
  const rest = new Set(sides), made = { strokes, index, count: at, sides, face: Array.from({ length: at }, (_, v) => v).filter(v => !rest.has(v)) }
  ready.set(ch, made)
  return made
}

const P = new Float32Array(2048), N = new Float32Array(2048)
/** Writes a letter `w` wide into the buffers, from vertex `at` on. `x`, `y`: where its line starts, `s`: size of an em, `back`, `front`: from where to where it reaches off the wall, `rim`: how much its edges are rounded. */
function write({ strokes }, w, { pos, nor }, at, x, y, s, back, front, rim) {
  const [m, f] = between(w)
  let k = at * 3
  const put = (px, py, pz, nx, ny, nz) => { pos[k] = px; nor[k++] = nx; pos[k] = py; nor[k++] = ny; pos[k] = pz; nor[k++] = nz }
  for (const stroke of strokes) for (const { n, corner, points } of stroke) {
    const a = points[m], b = points[m + 1]
    for (let i = 0; i < n * 2; i++) P[i] = (a[i] + (b[i] - a[i]) * f) * s
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = P[j * 2] - P[i * 2], dy = P[j * 2 + 1] - P[i * 2 + 1], l = Math.hypot(dx, dy) || 1; N[i * 2] = dy / l; N[i * 2 + 1] = -dx / l }
    for (let i = 0; i < n; i++) {
      const h = (i + n - 1) % n, ax = N[h * 2], ay = N[h * 2 + 1], bx = N[i * 2], by = N[i * 2 + 1], px = x + P[i * 2], py = y + P[i * 2 + 1], sx = ax + bx, sy = ay + by, in_ = rim / Math.max(0.35, 1 + ax * bx + ay * by)
      if (corner[i]) { put(px, py, back, ax, ay, 0); put(px, py, front - rim, ax, ay, 0); put(px, py, back, bx, by, 0); put(px, py, front - rim, bx, by, 0) } else { const l = Math.hypot(sx, sy) || 1; put(px, py, back, sx / l, sy / l, 0); put(px, py, front - rim, sx / l, sy / l, 0) }
      put(px - sx * in_, py - sy * in_, front, 0, 0, 1)
    }
  }
}

/** A line of type. All measures in em, from the ink of its first letter to the ink of its last. */
function line(text) {
  const all = [...text], gaps = [] // the space before every letter: kerning and tracking, and the word space
  const letters = []
  all.forEach((ch, i) => { if (ch === ' ') return; letters.push(ch); const was = all[i - 1], pair = kern[was + ch]; gaps.push(w => (i ? TRACK + (pair ? mix(pair, w) : 0) : 0) + (was === ' ' ? mix(space, w) + TRACK : 0)) })
  const long = widths => { let x = -mix(glyphs[letters[0]].l, widths[0]); letters.forEach((ch, i) => { x += gaps[i](widths[i]) + mix(glyphs[ch].a, widths[i]) }); const e = letters.length - 1; return x - mix(glyphs[letters[e]].a, widths[e]) + mix(glyphs[letters[e]].r, widths[e]) }
  return { letters, gaps, long }
}

/** Finds x between a and b where f, which grows, reaches `to`. */
const find = (f, a, b, to) => { if (f(a) >= to) return a; if (f(b) <= to) return b; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (f(m) > to) b = m; else a = m } return (a + b) / 2 }

/**
 * Lines of solid type in one mesh. `lines`: [{ text, color, side }], the colour of the faces and that of the sides.
 * `set(n, { x, y, w, cap, least, z, deep })` lays out a line: from `x`, `w` wide, standing on `y`, its capitals up to `cap` high, but lower if the letters would get narrower than `least`; it starts at `z` and is `deep` thick. Back come `base`, how wide its letters have to be for that, `s`, the size of an em, and `tall`, how high the capitals are.
 * `draw(n, widths, x, low)` makes the letters: `widths` says how wide each of them is, on the font's own scale from THIN to FAT, `low(i)` how far a letter has sunk.
 */
export function solidType(lines, material) {
  const list = lines.map(({ text }) => line(text)), made = list.map(l => l.letters.map(letter))
  let verts = 0, tris = 0
  const from = made.map(ls => ls.map(m => { const at = verts; verts += m.count; tris += m.index.length; return at }))
  const index = new Uint32Array(tris), pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), col = new Float32Array(verts * 3), c = new THREE.Color()
  let k = 0
  made.forEach((ls, n) => ls.forEach((m, i) => { for (const v of m.index) index[k++] = from[n][i] + v; for (const [look, set] of [[lines[n].side, m.sides], [lines[n].color, m.face]]) { c.set(look); for (const v of set) c.toArray(col, (from[n][i] + v) * 3) } }))
  const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1))
  for (const [name, a] of [['position', pos], ['normal', nor], ['color', col]]) geometry.setAttribute(name, new THREE.BufferAttribute(a, 3))
  geometry.attributes.position.usage = geometry.attributes.normal.usage = THREE.DynamicDrawUsage
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false

  const laid = lines.map(() => null)
  return {
    mesh, triangles: tris / 3,
    set(n, o) {
      const l = list[n], same = w => l.letters.map(() => w), width = w => l.long(same(w)), cap = Math.min(o.cap, o.w / width(o.least ?? THIN) * CAP)
      const w = find(v => width(v) * cap / CAP, THIN, FAT, o.w), s = Math.min(cap / CAP, o.w / width(w))
      laid[n] = { ...o, base: w, s, wide: width(w) * s, tall: s * CAP }
      return laid[n]
    },
    /** Returns where every letter is: its middle, and the two ends of its ink. */
    draw(n, widths, x = laid[n].x, low = null) {
      const l = list[n], o = laid[n], mids = [], ink = []
      let pen = -mix(glyphs[l.letters[0]].l, widths[0])
      l.letters.forEach((ch, i) => { pen += l.gaps[i](widths[i]); mids.push(x + (pen + mix(glyphs[ch].a, widths[i]) / 2) * o.s); ink.push([glyphs[ch].l, glyphs[ch].r].map(e => x + (pen + mix(e, widths[i])) * o.s)); write(made[n][i], widths[i], { pos, nor }, from[n][i], x + pen * o.s, o.y - (low?.(i) ?? 0), o.s, o.z, o.z + o.deep, 0.1); pen += mix(glyphs[ch].a, widths[i]) })
      const a = from[n][0] * 3, b = (n + 1 < from.length ? from[n + 1][0] : verts) * 3
      for (const t of [geometry.attributes.position, geometry.attributes.normal]) { t.addUpdateRange(a, b - a); t.needsUpdate = true }
      return { mids, ink }
    },
    /** How wide the line is with these letters. */
    long: (n, widths) => list[n].long(widths) * laid[n].s,
    count: n => list[n].letters.length,
    line: n => laid[n],
  }
}
export { FAT, THIN }
export const NUMBERS = DATA.numbers.map(loops => loops.map(v => v.map(x => x / 4000)))
