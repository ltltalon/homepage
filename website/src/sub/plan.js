// From a list of parts and flows to a floor plan: every part is a room, every flow a way through a door, and what goes in or comes out stands outside.
// Numbers in, numbers and path strings out; nothing here touches the page. The six products are wired differently, so they come out as six different buildings.

const at = (c, r) => c + ',' + r

/**
 * The building without any sizes: which cells of the grid each room takes, and which cells a thing crosses from one part to the next.
 * → { cols, rows, spots: Map(id → spot), ways: Map('from>to' → way), doors, roomy, gardens }
 */
export function survey({ parts, flows }) {
  const rank = k => { const used = [...new Set(parts.map(p => p.at[k]))].sort((a, b) => a - b); return p => used.indexOf(p.at[k]) } // rows and columns nobody stands in are left out
  const col = rank(0), row = rank(1)
  const spots = new Map(parts.map(p => [p.id, { id: p.id, end: !p.tech, c: col(p), r: row(p), c0: col(p), c1: col(p), r0: row(p), r1: row(p), side: false, shaft: false }]))
  const all = [...spots.values()], cols = Math.max(...all.map(s => s.c)) + 1, rows = Math.max(...all.map(s => s.r)) + 1
  const owner = new Map(all.map(s => [at(s.c, s.r), s])), room = (c, r) => { const o = owner.get(at(c, r)); return o && !o.end ? o : null }
  const links = flows.map(([a, b]) => [spots.get(a), spots.get(b)]).filter(([a, b]) => a && b)

  // Two rooms with something to hand over need a wall in common. Where they only meet at a corner, the busier one is built out into the empty cell.
  const meet = (a, b) => ((a.c1 + 1 === b.c0 || b.c1 + 1 === a.c0) && a.r0 <= b.r1 && b.r0 <= a.r1) || ((a.r1 + 1 === b.r0 || b.r1 + 1 === a.r0) && a.c0 <= b.c1 && b.c0 <= a.c1)
  const busy = s => links.filter(l => l.includes(s)).length
  for (;;) {
    const apart = links.filter(([a, b]) => !a.end && !b.end && !meet(a, b))
    let best = null
    for (const s of new Set(apart.flat())) for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const t = { ...s, c0: s.c0 + Math.min(dc, 0), c1: s.c1 + Math.max(dc, 0), r0: s.r0 + Math.min(dr, 0), r1: s.r1 + Math.max(dr, 0) }, cells = []
      for (let c = t.c0; c <= t.c1; c++) for (let r = t.r0; r <= t.r1; r++) if (owner.get(at(c, r)) !== s) cells.push([c, r])
      if (t.c0 < 0 || t.r0 < 0 || t.c1 >= cols || t.r1 >= rows || cells.some(([c, r]) => owner.has(at(c, r)))) continue
      const gain = apart.filter(([a, b]) => meet(a === s ? t : a, b === s ? t : b)).length, score = gain * 10 + busy(s) - (dc ? 0.5 : 0)
      if (gain && score > (best?.score ?? 0)) best = { score, s, t, cells }
    }
    if (!best) break
    const { s, t, cells } = best
    Object.assign(s, { c0: t.c0, c1: t.c1, r0: t.r0, r1: t.r1 }); for (const [c, r] of cells) owner.set(at(c, r), s)
  }

  /** The cells from `a` to `b`: straight through the wall they share, or around the outside. Few steps, few turns, and rather first across and then up or down. */
  function route(a, b) {
    let best = null
    const zone = (c, r) => { if (c < 0 || r < 0 || c >= cols || r >= rows) return -1; const o = owner.get(at(c, r)); return !o ? 1 : o === a ? +a.end : o === b ? 2 - b.end : -1 } // 0: still in `a`, 1: outside, 2: in `b`
    const step = (path, cost, z) => {
      const p = path.at(-1), before = path.at(-2)
      if (best && cost >= best.cost) return
      if (p.c === b.c && p.r === b.r) { best = { cost, path }; return }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
        const n = { c: p.c + dc, r: p.r + dr }, y = zone(n.c, n.r)
        if (y < z || path.some(q => q.c === n.c && q.r === n.r)) continue
        step([...path, n], cost + 1 + (before && p.c - before.c !== dc ? 0.35 : 0) + (dc ? 0.02 * path.length : 0) + (y === 1 ? 0.05 : 0), y)
      }
    }
    step([{ c: a.c, r: a.r }], 0, zone(a.c, a.r))
    return best?.path ?? [{ c: a.c, r: a.r }, { c: b.c, r: b.r }]
  }

  const ways = new Map(), doors = new Map(), trodden = new Set()
  for (const [a, b] of links) {
    const cells = route(a, b), way = { id: a.id + '>' + b.id, from: a, to: b, cells, doors: [] }
    cells.forEach(({ c, r }) => trodden.add(at(c, r)))
    for (let i = 1; i < cells.length; i++) {
      const p = cells[i - 1], q = cells[i], here = room(p.c, p.r), there = room(q.c, q.r)
      if (p.c === q.c) for (const s of all) { // a way up or down keeps to the right-hand side of a room; the words and the work make room for it
        if (s.end || p.c < s.c0 || p.c > s.c1) continue
        if (Math.min(p.r, q.r) === s.r0 - 1) s.shaft = s.shaft === false ? p.c : Math.min(s.shaft, p.c)
        if (p.c === s.c && (p.r === s.r || q.r === s.r)) s.side = true
      }
      if (here === there) continue
      const across = p.r === q.r, d = { axis: across ? 'v' : 'h', i: across ? Math.max(p.c, q.c) : p.c, j: across ? p.r : Math.max(p.r, q.r), dir: across ? q.c - p.c : q.r - p.r, out: !here || !there }
      const key = d.axis + at(d.i, d.j)
      if (!doors.has(key)) doors.set(key, d)
      way.doors.push(doors.get(key))
    }
    ways.set(way.id, way)
  }
  for (const s of all) if (s.end) s.door = room(s.c + 1, s.r) ? 1 : room(s.c - 1, s.r) ? -1 : 0 // on which side of it the building is
  const roomy = Array.from({ length: cols }, (_, c) => all.some(s => !s.end && c >= s.c0 && c <= s.c1))
  const gardens = []
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (roomy[c] && !owner.has(at(c, r))) gardens.push({ c, r, path: trodden.has(at(c, r)) })
  return { cols, rows, spots, ways, doors: [...doors.values()], room, roomy, gardens }
}

/* ---------- sizes ---------- */

/** Shares `total` out: `fixed[i]` px where that is given, the rest by weight, but nobody gets less than `least[i]`. → the lines between them, starting at 0 */
export function share(total, weights, fixed = [], least = []) {
  const size = weights.map((_, i) => fixed[i] ?? null), open = new Set(size.flatMap((s, i) => (s === null ? [i] : [])))
  let left = total - size.reduce((a, b) => a + (b ?? 0), 0)
  for (let again = true; again;) {
    again = false
    const sum = [...open].reduce((a, i) => a + weights[i], 0)
    for (const i of open) if (left * weights[i] / sum < (least[i] ?? 0)) { size[i] = least[i]; left -= least[i]; open.delete(i); again = true; break }
    if (!again) for (const i of open) size[i] = left * weights[i] / sum
  }
  return size.reduce((lines, s) => (lines.push(lines.at(-1) + s), lines), [0])
}

/**
 * The building at one moment. `X`, `Y`: the lines of the grid in px; `size`: how big the things are that walk through it; `wall`: thickness of the outer walls; `gap`: air.
 * Things walk along the bottom of a room, so that the words above stay free.
 */
export function site(b, { X, Y, size, wall, gap }) {
  const thin = Math.max(3, wall * 0.5), wide = size * 0.94 // of the inner walls; of a door
  const lane = r => Y[r + 1] - wall / 2 - gap - size / 2
  const shaft = c => (b.roomy[c] ? X[c + 1] - wall / 2 - gap - size / 2 : (X[c] + X[c + 1]) / 2)
  /** Where things stand in a room. `broad`: how wide one is for its height. `step`: how far apart, in sizes, if there are `n` of them; closer in a narrow room. `spare`: how many times their width there is. */
  const spot = s => {
    const a = X[s.end ? s.c : s.c0] + wall / 2 + gap * (s.end ? 0.3 : 0.6), z = s.end ? X[s.c + 1] - wall / 2 - gap * 0.3 : s.side ? shaft(s.c) - size / 2 - gap * 0.3 : X[s.c1 + 1] - wall / 2 - gap * 0.6
    const n = s.n ?? 1, one = n > 1 ? 1.12 : s.broad ?? 1, step = n > 1 ? Math.min(0.3, Math.max(0.17, ((z - a) / size - one) / (n - 1))) : 0, w = size * (one + step * (n - 1)) // several of them lean, and take a little more
    const mid = (a + z) / 2, clear = w / 2 + wall / 2 + gap * 0.7
    return { x: !s.end ? Math.max(mid, a + w / 2) : s.door > 0 ? Math.min(mid, X[s.c + 1] - clear) : s.door < 0 ? Math.max(mid, X[s.c] + clear) : mid, y: lane(s.r), step, spare: (z - a) / w }
  }
  const words = s => (s.shaft !== false ? shaft(s.shaft) - size / 2 + Math.min(3, gap * 0.4) : X[s.c1 + 1] - wall / 2 - gap * 0.7) - X[s.c0] - wall / 2 - gap * 0.7 // how wide the text in a room may be
  const door = d => (d.axis === 'v' ? { x: X[d.i], y: lane(d.j) } : { x: shaft(d.i), y: Y[d.j] })

  const bend = (a, p, z) => { // where a round corner at `p` begins and ends
    const la = Math.hypot(a.x - p.x, a.y - p.y), lz = Math.hypot(z.x - p.x, z.y - p.y), k = Math.min(size * 0.42, la / 2, lz / 2)
    return [{ x: p.x + (a.x - p.x) / la * k, y: p.y + (a.y - p.y) / la * k }, { x: p.x + (z.x - p.x) / lz * k, y: p.y + (z.y - p.y) / lz * k }]
  }
  /** The way a thing walks: straight lines and corners. */
  function corners(way) {
    const raw = [spot(way.from)], go = (x, y) => { const q = raw.at(-1); if (Math.abs(q.x - x) + Math.abs(q.y - y) > 0.5) raw.push({ x, y }) }
    for (let i = 1; i < way.cells.length; i++) { const p = way.cells[i - 1], q = way.cells[i]; if (p.c === q.c) { go(shaft(p.c), lane(p.r)); go(shaft(q.c), lane(q.r)) } }
    const e = spot(way.to); go(e.x, e.y)
    return raw.filter((p, i) => { const a = raw[i - 1], z = raw[i + 1]; return !a || !z || Math.abs((p.x - a.x) * (z.y - p.y) - (p.y - a.y) * (z.x - p.x)) > 1 || (p.x - a.x) * (z.x - p.x) + (p.y - a.y) * (z.y - p.y) < 0 })
  }
  /** The same with round corners, as a row of points, and `far`: how far it is to each of them. */
  function trail(way) {
    const pts = corners(way), out = [pts[0]]
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i], [s, f] = bend(pts[i - 1], p, pts[i + 1])
      for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; out.push({ x: u * u * s.x + 2 * u * t * p.x + t * t * f.x, y: u * u * s.y + 2 * u * t * p.y + t * t * f.y }) }
    }
    if (pts.length > 1) out.push(pts.at(-1))
    const far = [0]; for (let i = 1; i < out.length; i++) far.push(far[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y))
    return { pts: out, far }
  }

  /** All the ways together. Where several share a stretch it is drawn once, or its dots would crowd. */
  function paths() {
    const runs = new Map(), arcs = new Map(), f = v => v.toFixed(1)
    const run = (p, q) => { const v = Math.abs(p.x - q.x) < 0.5, key = (v ? 'x' : 'y') + f(v ? p.x : p.y), ends = v ? [p.y, q.y] : [p.x, q.x]; if (!runs.has(key)) runs.set(key, []); runs.get(key).push(ends.sort((a, z) => a - z)) }
    for (const way of b.ways.values()) {
      const pts = corners(way), cut = pts.map((p, i) => (i && i < pts.length - 1 ? bend(pts[i - 1], p, pts[i + 1]) : [p, p]))
      for (let i = 1; i < pts.length; i++) run(cut[i - 1][1], cut[i][0])
      for (let i = 1; i < pts.length - 1; i++) { const [s, e] = cut[i], one = `M${f(s.x)} ${f(s.y)}Q${f(pts[i].x)} ${f(pts[i].y)} ${f(e.x)} ${f(e.y)}`; arcs.set([f(s.x) + f(s.y), f(e.x) + f(e.y)].sort().join(), one) }
    }
    let d = [...arcs.values()].join('')
    for (const [key, list] of runs) {
      const joined = []; for (const [a, z] of list.sort((a, z) => a[0] - z[0])) { const l = joined.at(-1); if (l && a <= l[1] + 1) l[1] = Math.max(l[1], z); else joined.push([a, z]) }
      for (const [a, z] of joined) d += key[0] === 'x' ? `M${key.slice(1)} ${f(a)}V${f(z)}` : `M${f(a)} ${key.slice(1)}H${f(z)}`
    }
    return d
  }

  /** Walls as thick lines, with gaps for doors and windows. `out`: the outer ones, `in`: the inner ones, `glass`: what fills the windows. */
  function walls() {
    const d = { out: '', in: '', glass: '' }
    const side = (axis, i, j, a, z) => { // one side of one cell; `a`, `z`: the rooms on either side of it
      if (a === z) return
      const v = axis === 'v', fix = v ? X[i] : Y[j], from = v ? Y[j] : X[i], to = v ? Y[j + 1] : X[i + 1], kind = !a || !z ? 'out' : 'in', w = kind === 'out' ? wall : thin
      const put = (s, e) => { if (e > s) d[kind] += v ? `M${fix} ${s}V${e}` : `M${s} ${fix}H${e}` } // the round-off at the ends is square: half a wall further
      const way = b.doors.find(q => q.axis === axis && q.i === i && q.j === j), half = way ? wide / 2 : kind === 'out' && to - from > size * 1.5 ? Math.min((to - from) * 0.2, size * 0.8) : 0
      if (!half) return put(from, to)
      const mid = way ? (v ? lane(j) : shaft(i)) : (from + to) / 2
      put(from, mid - half - w / 2); put(mid + half + w / 2, to)
      if (!way) for (const o of [-w / 2 + 0.75, 0, w / 2 - 0.75]) d.glass += v ? `M${fix + o} ${mid - half}V${mid + half}` : `M${mid - half} ${fix + o}H${mid + half}`
    }
    for (let j = 0; j < b.rows; j++) for (let i = 0; i <= b.cols; i++) side('v', i, j, b.room(i - 1, j), b.room(i, j))
    for (let j = 0; j <= b.rows; j++) for (let i = 0; i < b.cols; i++) side('h', i, j, b.room(i, j - 1), b.room(i, j))
    return d
  }

  /** The leaves of a door, `open` from 0 (shut) to 1. It swings the way things go through it; outer doors have two leaves. */
  function leaf(d, open) {
    const { x, y } = door(d), n = d.out ? 2 : 1, L = wide / n, s = Math.sin(open * Math.PI / 2) * L * d.dir, k = Math.cos(open * Math.PI / 2) * L
    const one = (h, f) => (d.axis === 'v' ? `M${x} ${y + h}L${x + s} ${y + h + f * k}` : `M${x + h} ${y}L${x + h + f * k} ${y + s}`)
    return one(-wide / 2, 1) + (n > 1 ? one(wide / 2, -1) : '')
  }
  /** The line its edge draws on the floor. */
  function swing(d) {
    const { x, y } = door(d), n = d.out ? 2 : 1, L = wide / n
    const one = (h, f) => (d.axis === 'v' ? `M${x} ${y + h + f * L}A${L} ${L} 0 0 ${d.dir * f > 0 ? 0 : 1} ${x + d.dir * L} ${y + h}` : `M${x + h + f * L} ${y}A${L} ${L} 0 0 ${d.dir * f > 0 ? 1 : 0} ${x + h} ${y + d.dir * L}`)
    return one(-wide / 2, 1) + (n > 1 ? one(wide / 2, -1) : '')
  }
  /** The solid triangle that says: in here. */
  function arrow(d) {
    const { x, y } = door(d), a = size * 0.13, o = -d.dir * (wall / 2 + a * 2.1)
    return d.axis === 'v' ? `M${x + o} ${y - a}L${x + o + d.dir * a * 1.5} ${y}L${x + o} ${y + a}Z` : `M${x - a} ${y + o}L${x} ${y + o + d.dir * a * 1.5}L${x + a} ${y + o}Z`
  }
  return { spot, words, door, trail, paths, walls, leaf, swing, arrow }
}

/** Where on a trail something is after `t` (0–1) of it. */
export function along({ pts, far }, t) {
  const d = far.at(-1) * t; let i = 1
  while (i < far.length - 1 && far[i] < d) i++
  const a = pts[i - 1], b = pts[i] ?? a, k = far[i] > far[i - 1] ? (d - far[i - 1]) / (far[i] - far[i - 1]) : 0
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
}

/** A tree seen from above, as one path around 0, 0. `seed` makes no two alike. */
export function tree(radius, seed) {
  const n = 11, rnd = i => { const v = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return v - Math.floor(v) }
  const p = Array.from({ length: n }, (_, i) => { const a = (i + rnd(i) * 0.5) / n * Math.PI * 2, r = radius * (0.84 + rnd(i + 20) * 0.16); return [Math.cos(a) * r, Math.sin(a) * r, a] })
  const f = v => v.toFixed(1)
  const crown = p.map(([x, y], i) => { const [u, v] = p[(i + 1) % n], c = Math.hypot(u - x, v - y) * 0.62; return `${i ? '' : `M${f(x)} ${f(y)}`}A${f(c)} ${f(c)} 0 0 1 ${f(u)} ${f(v)}` }).join('')
  const twigs = p.map(([, , a], i) => { const r = radius * (0.34 + rnd(i + 40) * 0.42), s = radius * 0.12; return `M${f(Math.cos(a) * s)} ${f(Math.sin(a) * s)}L${f(Math.cos(a + 0.12) * r)} ${f(Math.sin(a + 0.12) * r)}` }).join('')
  return crown + 'Z' + twigs
}
