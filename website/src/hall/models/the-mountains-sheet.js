// What The Mountains are cut from: a mesh in the making. Every corner knows which unit it belongs to, so that one mesh can move in 354 parts.
import * as THREE from 'three'

/** `rooted`: every corner also keeps the point it grows from, for what is planted. */
export function sheet(rooted = false) {
  const at = [], face = [], tone = [], mark = [], root = [], index = []
  let n = 0
  const s = {
    get count() { return index.length / 3 },
    /** One corner: [x, y, z], [nx, ny, nz], its tone [r, g, b], how open it lies, its unit, and what it is: see `mark.y` in the shader. Returns its number. */
    corner(p, f, t, open, unit, what = 0, from = p) {
      at.push(p[0], p[1], p[2]); face.push(f[0] * 127, f[1] * 127, f[2] * 127, 0); tone.push(t[0] * 255, t[1] * 255, t[2] * 255, open * 255); mark.push(unit, what)
      if (rooted) root.push(from[0], from[1], from[2])
      return n++
    },
    tri(a, b, c) { index.push(a, b, c) },
    /** Four corners, counter-clockwise as one looks at it. `open`: one number for all or one for each. */
    quad(a, b, c, d, t, open, unit, what) {
      const f = across(a, b, d), o = i => (typeof open === 'number' ? open : open[i]), k = s.corner(a, f, t, o(0), unit, what)
      s.corner(b, f, t, o(1), unit, what); s.corner(c, f, t, o(2), unit, what); s.corner(d, f, t, o(3), unit, what)
      // the crease goes where the light changes least, or the shade of a corner would run the wrong way
      if (Math.abs(o(0) - o(2)) <= Math.abs(o(1) - o(3))) index.push(k, k + 1, k + 2, k, k + 2, k + 3); else index.push(k, k + 1, k + 3, k + 1, k + 2, k + 3)
    },
    /** A level piece with any outline [[x, z] …], seen from above, or from below with `under`. `open`: one number for each corner, or for all. */
    flat(poly, y, t, open, unit, what, under = false) {
      const k = n, f = [0, under ? -1 : 1, 0]
      poly.forEach((p, i) => s.corner([p[0], y, p[1]], f, t, typeof open === 'number' ? open : open[i], unit, what))
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(poly.map(p => new THREE.Vector2(...p)), [])) { const up = turn(poly[a], poly[b], poly[c]) < 0; if (up !== under) index.push(k + a, k + b, k + c); else index.push(k + a, k + c, k + b) }
    },
    /** A plate with straight sides: its top, and what goes down from there. */
    plate(poly, y0, y1, t, open, unit, what, side = t) {
      s.flat(poly, y1, t, open, unit, what)
      const sign = area(poly) > 0 ? 1 : -1
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], [l, r] = sign > 0 ? [q, p] : [p, q], o = typeof open === 'number' ? open : Math.min(...open); s.quad([l[0], y0, l[1]], [r[0], y0, r[1]], [r[0], y1, r[1]], [l[0], y1, l[1]], side, o * 0.8, unit, what) })
    },
    async geometry(turn) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(face), 4, true)); await turn()
      g.setAttribute('color', new THREE.BufferAttribute(new Uint8ClampedArray(tone), 4, true)); g.setAttribute('mark', new THREE.BufferAttribute(new Uint16Array(mark), 2)); await turn()
      if (rooted) g.setAttribute('root', new THREE.Float32BufferAttribute(root, 3))
      g.setIndex(index); await turn(); g.computeBoundingSphere()
      return g
    },
  }
  return s
}

const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
export const area = poly => poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0) / 2
function across(a, b, d) {
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - a[0], d[1] - a[1], d[2] - a[2]], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
/** The outline of a unit with every side moved inwards by its own distance. */
export function inset(sides, by) {
  const line = s => { const d = by(s); return [s.right[0] - s.face[0] * d, s.right[1] - s.face[1] * d, -s.dir[0], -s.dir[1]] }
  return sides.map((s, i) => { // the corner where this side meets the one before it
    const [ax, az, ux, uz] = line(sides[(i + sides.length - 1) % sides.length]), [bx, bz, vx, vz] = line(s), cross = ux * vz - uz * vx
    if (Math.abs(cross) < 1e-4) return [bx, bz]
    const k = ((bx - ax) * vz - (bz - az) * vx) / cross
    return [ax + ux * k, az + uz * k]
  })
}
