// The Mountains: what is planted on them. A cushion on every roof, shrubs along its edge, and ivy that hangs down over the white rim, mostly where the wall below has no windows.
// All of it is one mesh. Every corner keeps the point it grows from, so that a plant can come up out of its bed.
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from './the-mountains-plan.js'
import { COPING } from './the-mountains-house.js'
import { inset, sheet } from './the-mountains-sheet.js'

const tones = (...list) => list.map(h => new THREE.Color(h)).map(c => [c.r, c.g, c.b])
export const LEAF = tones('#587540', '#678348', '#789153', '#4b683b', '#859a5b'), IVY = tones('#466539', '#4f6e3f', '#3f5b37'), BED = tones('#647d45', '#6d864b', '#5c733e')
const times = (t, k) => t.map(v => Math.min(1, v * k)), mix = (a, b, k) => a + (b - a) * k, soft = v => { const x = Math.min(1, Math.max(0, v)); return x * x * (3 - 2 * x) }
const wave = (x, z) => 0.5 + 0.28 * Math.sin(x * 9.1 + Math.sin(z * 6.7) * 1.4) + 0.22 * Math.sin(z * 11.3 - x * 4.1)

/** A few shrubs, about one unit in radius, to be stamped all over: clouds of five lobes, dark in the hollows and underneath. */
function shrubs(detail) {
  return [1, 2, 3, 4, 5, 6].map(seed => {
    const d = dice(seed * 97), lobes = Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.257 + d(0, 0.8)) * d(0.3, 0.62), d(-0.1, 0.42), Math.sin(i * 1.257 + d(0, 0.8)) * d(0.3, 0.62), d(0.42, 0.66)])
    const ball = new THREE.IcosahedronGeometry(1, detail); ball.deleteAttribute('uv'); ball.deleteAttribute('normal')
    const g = mergeVertices(ball), p = g.attributes.position, v = new THREE.Vector3(), lit = []
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize()
      let far = 0.35; for (const [x, y, z, r] of lobes) { const k = v.x * x + v.y * y + v.z * z, q = r * r - x * x - y * y - z * z + k * k; if (q > 0) far = Math.max(far, k + Math.sqrt(q)) } // how far it is to the outside of the furthest lobe
      lit.push(Math.min(1.15, Math.max(0.3, 0.2 + 0.3 * v.y + far * 0.7)))
      p.setXYZ(i, v.x * far, v.y * far * (v.y < 0 ? 0.5 : 1), v.z * far)
    }
    g.computeVertexNormals()
    const index = [], all = g.index.array; for (let i = 0; i < all.length; i += 3) if ([0, 1, 2].some(k => p.getY(all[i + k]) > -0.02)) index.push(all[i], all[i + 1], all[i + 2]) // nobody sees them from below
    return { p: p.array, f: g.attributes.normal.array, lit, index }
  })
}

export async function greens({ list, open }, rails, fine, turn) {
  const m = sheet(true), many = shrubs(fine ? 1 : 0), small = shrubs(0), r = dice(411)
  /** A shrub on the point `at`, `size` wide and `high` tall, longer along `way`. `late`: when its turn comes, 0–1, among all on this unit. */
  function shrub(at, size, high, tone, light, unit, way = null, late = r(0.01, 1), kinds = many) {
    const k = kinds[Math.floor(r(0, kinds.length))], a = way ? Math.atan2(way[1], way[0]) : r(0, 6.28), [cx, cz] = [Math.cos(a), Math.sin(a)], first = m.corner, from = [at[0], at[1] - 0.04, at[2]]; let n0 = -1
    for (let i = 0; i < k.lit.length; i++) {
      const [x, y, z] = [k.p[i * 3] * size * (way ? 1.35 : 1), k.p[i * 3 + 1] * high, k.p[i * 3 + 2] * size * (way ? 0.85 : 1)], [fx, fy, fz] = [k.f[i * 3], k.f[i * 3 + 1], k.f[i * 3 + 2]]
      const n = first([at[0] + x * cx - z * cz, at[1] + high * 0.42 + y, at[2] + x * cz + z * cx], [fx * cx - fz * cz, fy, fx * cz + fz * cx], times(tone, k.lit[i]), light, unit, Math.floor(late * 999), from); if (n0 < 0) n0 = n
    }
    for (let i = 0; i < k.index.length; i += 3) m.tri(n0 + k.index[i], n0 + k.index[i + 1], n0 + k.index[i + 2])
  }
  /** A net of (`nu` + 1) × (`nv` + 1) points, smooth. `point(i, j)`: { p, tone, light, from }. */
  function net(nu, nv, point, unit, late) {
    const all = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) all.push(point(i, j))
    const get = (i, j) => all[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))].p; let n0 = -1
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [a, b, c, d] = [get(i - 1, j), get(i + 1, j), get(i, j - 1), get(i, j + 1)], [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - c[0], d[1] - c[1], d[2] - c[2]]
      const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...f) || 1, q = all[j * (nu + 1) + i], n = m.corner(q.p, f.map(v => v / l), q.tone, q.light, unit, Math.floor(late * 999), q.from); if (n0 < 0) n0 = n
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = n0 + j * (nu + 1) + i; m.tri(k, k + 1, k + nu + 2); m.tri(k, k + nu + 2, k + nu + 1) }
  }

  for (const u of list) {
    const top = u.h + COPING, tone = BED[u.n % 3], edges = u.sides.filter(s => s.edge), big = u.sides.reduce((s, d) => s + d.long, 0) / 4
    /* the bed */
    const line = inset(u.sides, s => (s.edge ? COPING + 0.03 : s.flush ? 0 : 0.02)), sky = (x, z) => 0.3 + 0.7 * open(x, u.h + 0.08, z)
    if (line.length === 4) {
      const n = fine ? 4 : 1, [a, b, c, d] = line, rim = [u.sides[0], u.sides[1], u.sides[2], u.sides[3]].map(s => !s.flush), lights = line.map(([x, z]) => sky(mix(x, u.x, 0.15), mix(z, u.z, 0.15)))
      // d ... c    the net runs from a to b and from a to d; seen from above that is clockwise, so its other way round is up
      net(n, n, (i, j) => {
        const s = j / n, t = i / n, x = mix(mix(a[0], b[0], s), mix(d[0], c[0], s), t), z = mix(mix(a[1], b[1], s), mix(d[1], c[1], s), t)
        const low = i === 0 && rim[0] || i === n && rim[2] || j === 0 && rim[3] || j === n && rim[1], k = wave(x, z)
        return { p: [x, u.h + (low && fine ? 0.012 : 0.03 + 0.055 * k), z], from: [x, u.h - 0.03, z], tone: times(tone, 0.78 + 0.4 * k), light: mix(mix(lights[0], lights[1], s), mix(lights[3], lights[2], s), t) }
      }, u.n, 0)
    } else {
      const k = line.map(([x, z]) => m.corner([x, u.h + 0.035, z], [0, 1, 0], tone, sky(mix(x, u.x, 0.2), mix(z, u.z, 0.2)), u.n, 0, [x, u.h - 0.03, z]))
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(line.map(p => new THREE.Vector2(...p)), [])) m.tri(k[a], k[c], k[b])
    }
    /* shrubs in groups along the edge, where they show; here and there one as tall as a small tree */
    const rows = fine ? edges.filter(() => r() < 0.56) : edges.length > 1 && r() < 0.45 ? [edges[0]] : []
    for (const s of rows) {
      let k = r(0.06, 0.4) * s.long; const end = s.long * r(0.55, 0.96), n = fine ? 3 : 1
      for (let i = 0; i < n && k < end; i++) {
        const size = r(0.08, 0.145), tall = size * (r() < 0.16 ? r(1.9, 2.5) : r(0.85, 1.45)), off = size * 0.75 + COPING + r(-0.03, 0.05), x = s.left[0] + s.dir[0] * k - s.face[0] * off, z = s.left[1] + s.dir[1] * k - s.face[1] * off
        shrub([x, u.h, z], size, tall, LEAF[Math.floor(r(0, LEAF.length))], 0.35 + 0.65 * open(x, u.h + 0.2, z), u.n, s.dir)
        k += size * r(1.5, 2.6)
      }
    }
    if (fine && !edges.length && r() < 0.34) { const x = u.x + r(-0.15, 0.15), z = u.z + r(-0.15, 0.15), size = r(0.13, 0.2); shrub([x, u.h, z], size, size * r(1.2, 2.1), LEAF[Math.floor(r(0, LEAF.length))], 0.4 + 0.6 * open(x, u.h + 0.2, z), u.n) } // on the large roofs
    /* ivy */
    for (const s of edges) {
      const blank = (s.blank ?? []).filter(b => b[3] > u.h - 0.01), hang = blank.length ? r() < 0.72 : r() < 0.42
      if (!hang) continue
      const [x0, x1] = blank.length ? blank[0] : [0, s.long], wide = (x1 - x0) * (blank.length ? r(0.55, 1) : r(0.3, 0.8)), start = mix(x0, x1 - wide, r()), deep = s.shows.at(-1), room = deep[1] - deep[0]
      const long = Math.min(room * 0.96, blank.length ? r(0.35, 1.3) : r(0.1, 0.3)), nu = fine ? Math.max(3, Math.round(wide / 0.085)) : 1, nv = fine ? Math.max(3, Math.round(long / 0.11)) : 1, colour = IVY[Math.floor(r(0, 3))]
      const p1 = r(0, 6.28), p2 = r(0, 6.28), fringe = Array.from({ length: nu + 1 }, (_, i) => { const f = i / nu, x = f * wide * 9; return fine ? (0.62 + 0.24 * Math.sin(x + p1) + 0.14 * Math.sin(x * 2.3 + p2)) * (0.66 + 0.34 * Math.min(1, Math.min(f, 1 - f) * 6)) : r(0.6, 1) })
      const [mx, mz] = [s.left[0] + s.dir[0] * (start + wide / 2) + s.face[0] * 0.06, s.left[1] + s.dir[1] * (start + wide / 2) + s.face[1] * 0.06]
      net(nu, nv, (i, j) => { // from right to left and down, so that it faces outwards
        const a = start + wide * (1 - i / nu), v = j / nv, rim = fine && (i === 0 || i === nu || j === nv), out = j === 0 ? -0.02 : rim ? -0.012 : 0.035 + 0.05 * r(), y = top + (j === 0 ? 0.035 : 0.015) - v * long * fringe[i]
        const on = o => [s.left[0] + s.dir[0] * a + s.face[0] * o, s.left[1] + s.dir[1] * a + s.face[1] * o], [x, z] = on(fine ? out : 0.02), [fx, fz] = on(-0.05)
        return { p: [x, y, z], from: [fx, top - 0.03, fz], tone: times(colour, rim ? 0.62 : r(0.8, 1.3)), light: 0.4 + 0.6 * open(mx, Math.min(y, u.h - 0.02), mz, s.face) }
      }, u.n, r(0.2, 0.8))
    }
    await turn()
  }
  if (fine) for (const { u, at, a, b, y, out, deep } of rails) { // flower boxes, on balconies and in loggias
    if (r() < 0.3) continue
    const n = r() < 0.4 ? 2 : 1
    for (let i = 0; i < n; i++) { const p = at(mix(a, b, r(0.2, 0.8)), y + 0.07, out); shrub(p, deep * r(0.8, 1.1), r(0.08, 0.14), LEAF[Math.floor(r(0, LEAF.length))], 0.7, u.n, null, r(0.01, 1), small) }
  }
  return { mesh: m }
}
