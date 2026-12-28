// A small cloth solver. Not loaded by the site: tools/models.mjs runs it once to sew the bag, and saves the result.
// Particles joined by distances (XPBD). Every sheet has a flat pattern, which gives the lengths, and a place in space, where it starts.

/** `position`: where the points start. `rest`: the pattern, as [u, v] or [x, y, z] per point. `index`: triangles. */
export function cloth({ position, rest, index }) {
  const n = position.length / 3, k = rest.length / n, x = Float64Array.from(position), old = x.slice(), v = new Float64Array(n * 3), w = new Float64Array(n).fill(1)
  const dist = (a, b) => { let s = 0; for (let c = 0; c < k; c++) s += (rest[a * k + c] - rest[b * k + c]) ** 2; return Math.sqrt(s) }

  const edges = new Map()
  for (let i = 0; i < index.length; i += 3) for (let j = 0; j < 3; j++) {
    const a = index[i + j], b = index[i + (j + 1) % 3], c = index[i + (j + 2) % 3], key = a < b ? a * 1e6 + b : b * 1e6 + a
    if (edges.has(key)) edges.get(key).push(c); else edges.set(key, [a, b, c])
  }
  const links = []
  const link = (a, b, long, soft, push = 0) => links.push([a, b, long, soft, push]) // `push`: only keeps them apart, never pulls them together
  return {
    n, x, v, w, index, links, link, dist,
    /** Joins the points along the edges of the triangles. `stretch`, `bend`: how easily it gives, 0 for not at all. `slack`: extra length. All three may be functions of the edge. */
    weave({ stretch = 0, bend = 0.02, slack = 1 } = {}) {
      const of = (x, a, b) => (typeof x === 'function' ? x(a, b) : x)
      for (const [a, b, c, d] of edges.values()) {
        const s = of(slack, a, b)
        link(a, b, dist(a, b) * s, of(stretch, a, b))
        if (d !== undefined) link(c, d, dist(c, d) * s, of(bend, a, b))
      }
      return this
    },
    /** Heavy cloth does not fold sharply: points `span` cells apart keep at least `most` of their distance. For sheets only. */
    stiffen(s, span, most, soft = 0) {
      for (let j = 0; j <= s.nv; j++) for (let i = 0; i < s.cols; i++) {
        if (s.cols === s.nu || i + span < s.cols) { const a = s.id(i, j), b = s.id(i + span, j); link(a, b, dist(a, b) * most, soft, 1) }
        if (j + span <= s.nv) { const a = s.id(i, j), b = s.id(i, j + span); link(a, b, dist(a, b) * most, soft, 1) }
      }
      return this
    },
    /**
     * Lets it settle. `force(i, x, out)`: what pulls on a point besides its weight. `stop(i, x)`: keeps a point out of other things.
     * `press(y, i)`: pressure from inside, in the same measure as the weight.
     */
    settle({ steps = 120, sub = 12, dt = 1 / 60, weight = 30, drag = 1.5, force, stop, press, watch } = {}) {
      const h = dt / sub, count = links.length, A = new Uint32Array(count), B = new Uint32Array(count), L = new Float64Array(count), S = new Float64Array(count), P = new Uint8Array(count), f = [0, 0, 0], N = new Float64Array(n * 3), size = new Float64Array(n)
      // the cloth around a point is what the pressure lifts, so a finer mesh behaves like a coarse one
      for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]], l = dist(a, b), m = dist(b, c), o = dist(c, a), q = (l + m + o) / 2, area = Math.sqrt(Math.max(1e-12, q * (q - l) * (q - m) * (q - o))); size[a] += area; size[b] += area; size[c] += area }
      links.forEach(([a, b, l, s, push], i) => { A[i] = a; B[i] = b; L[i] = l; S[i] = s / (h * h); P[i] = push })
      for (let t = 0; t < steps; t++) {
        if (press) {
          N.fill(0)
          for (let i = 0; i < index.length; i += 3) {
            const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
            const ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], uz = x[b + 2] - x[a + 2], vx = x[c] - x[a], vy = x[c + 1] - x[a + 1], vz = x[c + 2] - x[a + 2]
            const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
            for (const j of [a, b, c]) { N[j] += nx; N[j + 1] += ny; N[j + 2] += nz }
          }
        }
        for (let s = 0; s < sub; s++) {
          const keep = Math.exp(-drag * h)
          for (let i = 0; i < n; i++) {
            const o = i * 3; old[o] = x[o]; old[o + 1] = x[o + 1]; old[o + 2] = x[o + 2]
            if (!w[i]) continue
            f[0] = 0; f[1] = -weight; f[2] = 0
            if (press) { const p = press(x[o + 1], i) / size[i] / 2; f[0] += N[o] * p; f[1] += N[o + 1] * p; f[2] += N[o + 2] * p }
            force?.(i, x, f)
            for (let c = 0; c < 3; c++) { v[o + c] = (v[o + c] + f[c] * h) * keep; x[o + c] += v[o + c] * h }
          }
          for (let j = 0; j < count; j++) {
            const i = (s & 1) ? count - 1 - j : j, a = A[i], b = B[i], wa = w[a], wb = w[b], ws = wa + wb
            if (!ws) continue
            const p = a * 3, q = b * 3, dx = x[p] - x[q], dy = x[p + 1] - x[q + 1], dz = x[p + 2] - x[q + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9
            if (P[i] && d > L[i]) continue
            const g = (d - L[i]) / (ws + S[i]) / d
            x[p] -= dx * g * wa; x[p + 1] -= dy * g * wa; x[p + 2] -= dz * g * wa
            x[q] += dx * g * wb; x[q + 1] += dy * g * wb; x[q + 2] += dz * g * wb
          }
          if (stop) for (let i = 0; i < n; i++) if (w[i]) stop(i, x)
          for (let i = 0; i < n * 3; i++) v[i] = (x[i] - old[i]) / h
        }
        watch?.(t, x)
      }
      return this
    },
  }
}

/** A sheet of `nu` × `nv` cells. `at(u, v)` → [x, y, z] and `flat(u, v)` → [u, v], both for u, v in 0–1. `wrap`: the last column is the first again. */
export function sheet(nu, nv, at, flat, { wrap = false, flip = false } = {}) {
  const cols = wrap ? nu : nu + 1, position = [], rest = [], index = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { position.push(...at(i / nu, j / nv, i, j)); rest.push(...flat(i / nu, j / nv, i, j)) }
  const id = (i, j) => j * cols + (wrap ? i % nu : i)
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1)
    // the diagonal changes direction from cell to cell, so that the cloth has no grain of its own
    const t = (i + j) % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]
    if (flip) t.reverse()
    index.push(...t)
  }
  return { position, rest, index, id, nu, nv, cols }
}

/** Distance to the nearest surface, measured once on a grid and then looked up. Positive outside. `distance(x, y, z)` gives the exact value. */
export function field(min, max, cell, distance) {
  const dim = [0, 1, 2].map(c => Math.ceil((max[c] - min[c]) / cell) + 1), g = new Float32Array(dim[0] * dim[1] * dim[2])
  for (let k = 0, o = 0; k < dim[2]; k++) for (let j = 0; j < dim[1]; j++) for (let i = 0; i < dim[0]; i++) g[o++] = distance(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell)
  const at = (x, y, z) => {
    const a = Math.min(dim[0] - 1.001, Math.max(0, (x - min[0]) / cell)), b = Math.min(dim[1] - 1.001, Math.max(0, (y - min[1]) / cell)), c = Math.min(dim[2] - 1.001, Math.max(0, (z - min[2]) / cell))
    const i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k, o = (k * dim[1] + j) * dim[0] + i, X = 1, Y = dim[0], Z = dim[0] * dim[1]
    return (1 - w) * ((1 - v) * (g[o] * (1 - u) + g[o + X] * u) + v * (g[o + Y] * (1 - u) + g[o + Y + X] * u)) + w * ((1 - v) * (g[o + Z] * (1 - u) + g[o + Z + X] * u) + v * (g[o + Z + Y] * (1 - u) + g[o + Z + Y + X] * u))
  }
  const e = cell * 0.5
  return {
    at,
    /** Moves a point out until it keeps `gap` from the surface. */
    out(i, x, gap) {
      const o = i * 3, d = at(x[o], x[o + 1], x[o + 2])
      if (d >= gap) return false
      let gx = at(x[o] + e, x[o + 1], x[o + 2]) - at(x[o] - e, x[o + 1], x[o + 2]), gy = at(x[o], x[o + 1] + e, x[o + 2]) - at(x[o], x[o + 1] - e, x[o + 2]), gz = at(x[o], x[o + 1], x[o + 2] + e) - at(x[o], x[o + 1], x[o + 2] - e)
      const l = Math.hypot(gx, gy, gz) || 1, m = (gap - d) / l
      x[o] += gx * m; x[o + 1] += gy * m; x[o + 2] += gz * m
      return true
    },
  }
}
