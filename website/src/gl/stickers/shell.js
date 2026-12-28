// The shell of the suitcase, as a flat sheet.
// Each half of the case is a box with rounded edges. A face is flat and an edge bends one way only, so a half can be unrolled like the net
// of a paper model: the front in the middle, the sides, top and bottom folded out around it. A sticker is laid on that flat sheet and folded
// back together with it, which is why it turns an edge without a cut, a crease or any stretching.
// A corner bends two ways and cannot be laid flat. The eight corners carry metal guards, and a sticker slides off them (`settle`).
// Units as on the desk: 1 = 10 cm. Origin: the middle of the shell. A half has its own x, to the right as you look at it from outside.

export const SHELL = { w: 3.9, h: 5.4, d: 2.3, r: 0.46 }
const { w, h, d, r } = SHELL
/** Half sizes of the flat parts, and the length of a rounded edge once it is unrolled. */
export const A = w / 2 - r, B = h / 2 - r, C = d / 2 - r, Q = (r * Math.PI) / 2
/** Half the width of the frame where the two halves meet, and how far a corner guard reaches onto the flat parts. */
export const FRAME = 0.1, GUARD = 0.3

/* ---------- flat → folded ---------- */

/** One direction of the fold: `s` along the sheet, `flat` half the flat part, `depth` how far away the face is. Writes [across, towards the viewer, normal across, normal towards]. */
const out = [0, 0, 0, 0]
function bend(s, flat, k) {
  const g = Math.sign(s) || 1, over = Math.abs(s) - flat
  if (over <= 0 || k < 1e-4) { out[0] = s; out[1] = 0; out[2] = 0; out[3] = 1; return }
  // half way through the fold the edge is a longer, flatter arc: its length stays what it is on the sheet
  const R = r / k, end = (Math.PI / 2) * k, t = Math.min(over / R, end), rest = Math.max(0, over - R * end)
  const sin = Math.sin(t), cos = Math.cos(t)
  out[0] = g * (flat + R * sin + rest * cos); out[1] = -(R * (1 - cos) + rest * sin); out[2] = g * sin; out[3] = cos
}

/**
 * A point of the flat sheet, on the shell. `side`: 1 for the front half, -1 for the back. `k`: how far the sheet is folded, 0–1.
 * Writes three numbers for the place and three for the direction the surface faces, starting at `o`.
 */
export function lay(x, y, side, p, n, o = 0, k = 1) {
  let X, Y, Z, nx, ny, nz
  const ox = Math.abs(x) - A, oy = Math.abs(y) - B
  bend(x, A, k); const x0 = out[0], x1 = out[1], x2 = out[2], x3 = out[3]
  bend(y, B, k); const y0 = out[0], y1 = out[1], y2 = out[2], y3 = out[3]
  if (oy <= 0) { X = x0; Y = y; Z = x1; nx = x2; ny = 0; nz = x3 }
  else if (ox <= 0) { X = x; Y = y0; Z = y1; nx = 0; ny = y2; nz = y3 }
  else {
    // under a guard: nothing is ever stuck here, but the clear margin of a sticker may reach in, so keep it continuous
    const f = oy / (ox + oy), l = Math.hypot(x2 * (1 - f), y2 * f, x3 * (1 - f) + y3 * f)
    X = x0; Y = y0; Z = Math.min(x1, y1); nx = (x2 * (1 - f)) / l; ny = (y2 * f) / l; nz = (x3 * (1 - f) + y3 * f) / l
  }
  p[o] = X * side; p[o + 1] = Y; p[o + 2] = (Z + d / 2) * side
  n[o] = nx * side; n[o + 1] = ny; n[o + 2] = nz * side
}

/** The other way round: where on which half a point of the shell lies. */
export function unlay(X, Y, Z) {
  const side = Z >= 0 || (Y > B && Z > -0.3) ? 1 : -1, x = X * side, z = Math.max(0, Z * side)
  const ax = Math.abs(x) - A, ay = Math.abs(Y) - B, un = (over, z) => (z > C ? r * Math.atan2(over, z - C) : Q + C - z)
  if (ax <= 0 && ay <= 0) return { side, x, y: Y }
  if (ay <= 0 || ax > ay) return { side, x: Math.sign(x) * (A + (ax > 0 ? un(ax, z) : 0)), y: Math.max(-B, Math.min(B, Y)) }
  return { side, x: Math.max(-A, Math.min(A, x)), y: Math.sign(Y) * (B + un(ay, z)) }
}

/* ---------- where a ray meets it ---------- */

const outside = (x, y, z) => Math.hypot(Math.max(0, Math.abs(x) - A), Math.max(0, Math.abs(y) - B), Math.max(0, Math.abs(z) - C)) - r
/** `o`, `v`: origin and direction, in the shell's own space. Finds the place it hits, or the place it passes closest to: `miss` is how far off. */
export function trace(o, v) {
  let t = Math.max(0, Math.hypot(o.x, o.y, o.z) - Math.hypot(w, h, d) / 2), best = 1e9, bt = t
  for (let i = 0; i < 80; i++) {
    const s = outside(o.x + v.x * t, o.y + v.y * t, o.z + v.z * t)
    if (s < best) { best = s; bt = t }
    if (s < 1e-4 || t > 400) break
    if (s > best + 3) break
    t += s
  }
  const x = o.x + v.x * bt, y = o.y + v.y * bt, z = o.z + v.z * bt
  // the closest point of the shell to where the ray got
  const cx = Math.max(-A, Math.min(A, x)), cy = Math.max(-B, Math.min(B, y)), cz = Math.max(-C, Math.min(C, z)), l = Math.hypot(x - cx, y - cy, z - cz) || 1
  const p = [cx + ((x - cx) / l) * r, cy + ((y - cy) / l) * r, cz + ((z - cz) / l) * r]
  return { ...unlay(...p), p, miss: Math.max(0, best) }
}

/* ---------- where a sticker may lie ---------- */

const RIM = 0.03 // clear space next to metal
const SIDE = A + Q + C - FRAME - RIM, LOCKS = A + Q + C - 0.27 // the locks and the handle on the right stick out further than the frame
/** The part of each half that takes stickers: [left, right, bottom, top]. The top of the back half belongs to the trolley. */
export const ROOM = { 1: [-SIDE, LOCKS, -(B + Q * 0.8), B + Q + C - FRAME - RIM], [-1]: [-LOCKS, SIDE, -(B + Q * 0.8), B + Q * 0.35] }
const KX = A - GUARD - RIM, KY = B - GUARD - RIM, KR = 0.2 // inner corner of a guard, and its rounding
const TRY = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * (Math.PI / 2); return [Math.cos(a), Math.sin(a)] })

/** Moves a sticker by as little as possible, so that it lies clear of the frame and of the corner guards. `pts`: its outline around (0, 0), already turned and scaled. */
export function settle(side, x, y, pts) {
  const [l, r, b, t] = ROOM[side]
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
  for (const [a, c] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c) }
  const into = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)))
  for (let i = 0; i < 40; i++) {
    if (i % 10 === 9) { x *= 0.8; y *= 0.8 } // wedged between two guards: try again closer to the middle of the face
    x = into(x, l - x0, r - x1); y = into(y, b - y0, t - y1)
    let clear = true
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      // the smallest push that puts a straight line between the outline and the rounded inner corner of the guard
      let push = 1e9, nx = 0, ny = 0
      for (const [cx, cy] of TRY) {
        let far = -1e9
        for (const p of pts) far = Math.max(far, (p[0] + x) * sx * cx + (p[1] + y) * sy * cy)
        const over = far - ((KX + KR) * cx + (KY + KR) * cy - KR)
        if (over < push) { push = over; nx = sx * cx; ny = sy * cy }
      }
      if (push > 1e-4) { x -= nx * (push + 1e-3); y -= ny * (push + 1e-3); clear = false }
    }
    if (clear) break
  }
  return [x, y]
}

/* ---------- grooves ---------- */

/** Straight grooves run up the front, over the top, and along the sides. On the flat sheet every one of them is a vertical line. */
export const GROOVE = { width: 0.13, depth: 0.034, pitch: 0.3, side: [A + Q + 0.15, A + Q + 0.4] }
export const GROOVES = [...Array.from({ length: 10 }, (_, i) => (i - 4.5) * GROOVE.pitch), ...GROOVE.side, ...GROOVE.side.map(v => -v)].sort((a, b) => a - b)
/** Depth of the shell's surface at `x`, and its slope. */
export function groove(x) {
  for (const g of GROOVES) { const u = (x - g) / (GROOVE.width / 2); if (Math.abs(u) < 1) { const c = Math.cos((u * Math.PI) / 2); return [GROOVE.depth * c * c, (-GROOVE.depth * Math.PI * Math.sin(u * Math.PI)) / GROOVE.width] } }
  return [0, 0]
}
/** The same for a shader: the print dips into the grooves a little, as vinyl does. */
export const GROOVE_GLSL = /* glsl */`
float grooveAt(float x) { float a = abs(x); return a < ${(5 * GROOVE.pitch).toFixed(3)} ? abs(fract(a / ${GROOVE.pitch.toFixed(3)}) - 0.5) * ${GROOVE.pitch.toFixed(3)} : min(abs(a - ${GROOVE.side[0].toFixed(4)}), abs(a - ${GROOVE.side[1].toFixed(4)})); }
vec2 grooveDip(float x) { // how deep it sinks, 0–1, and how that changes along x
  float w = ${(GROOVE.width * 0.62).toFixed(4)}, d = grooveAt(x), u = clamp(d / w, 0.0, 1.0) * 3.14159265;
  return vec2(0.5 + 0.5 * cos(u), -0.5 * sin(u) * 3.14159265 / w * sign(grooveAt(x + 0.001) - d));
}`
