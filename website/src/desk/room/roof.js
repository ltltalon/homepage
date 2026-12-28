// The roof: rafters, plywood, insulation, boards, and metal sheets with standing seams. Towards the two cuts every layer stops a little earlier than the one below it, so the roof can be read like a book.
// In it a skylight, a steel frame on a kerb with four panes across; one of them opens. The sun comes through and draws all of it on the wall.
import * as THREE from 'three'
import { calm } from '../../gl/engine.js'
import { spring } from '../craft.js'
import { ROOM as R, SKYLIGHT, ceiling } from './plan.js'
import { createParts, face, hexa } from './parts.js'
import { RAFTERS, TIMBER } from './section.js'
import { PLAIN, TONE, card, matt, satin, wood } from './surfaces.js'

const OUT = R.back - R.wall, RIGHT = R.right + R.wall, TILT = Math.atan(R.slope)
const HOLE = { x0: SKYLIGHT.x[0], x1: SKYLIGHT.x[1], z0: R.back + SKYLIGHT.z[0], z1: R.back + SKYLIGHT.z[1] }
const KERB = 0.44, GLASS = R.roof + KERB // the kerb stands above the roof, and the glass lies on it
const PANES = 4, BAR = 0.13
/** New fir is paler and greyer than the oak of the desk, and no two boards are the same. */
const FIR = new THREE.Color(1.03, 1.08, 1.2), PLANKS = [1, 0.93, 1.05, 0.97].map(k => new THREE.Color(k, k * 1.05, k * 1.16))

/** A slab that follows the slope, between two heights above the ceiling, with upright ends. */
const slab = (x0, x1, z0, z1, h0, h1, o) => {
  const at = (x, z, h) => [x, ceiling(z) + h, z]
  return hexa([at(x0, z1, h0), at(x1, z1, h0), at(x1, z1, h1), at(x0, z1, h1)], [at(x0, z0, h0), at(x1, z0, h0), at(x1, z0, h1), at(x0, z0, h1)], o)
}
/** The same with room left for the skylight. */
const around = (x0, x1, z0, z1, make, gap = 0) => {
  const a = HOLE.x0 - gap, b = HOLE.x1 + gap, c = HOLE.z0 - gap, d = HOLE.z1 + gap
  if (x1 <= a || x0 >= b || z1 <= c || z0 >= d) return make(x0, x1, z0, z1)
  if (x0 < a) make(x0, a, z0, z1)
  if (x1 > b) make(b, x1, z0, z1)
  const l = Math.max(x0, a), r = Math.min(x1, b)
  if (z0 < c) make(l, r, z0, c)
  if (z1 > d) make(l, r, d, z1)
}

export function buildRoof(parts, cut) {
  const plain = matt(), oak = wood('desk'), plaster = card('wall'), along = { across: [0, -Math.sin(TILT), Math.cos(TILT)], along: [1, 0, 0], scale: 9 }, over = { across: [1, 0, 0], along: [0, -Math.sin(TILT), Math.cos(TILT)], scale: 9 }

  /* ---------- rafters, and the boards on them ---------- */
  const w = TIMBER.rafter / 2, beam = (x0, x1, z0, z1, o) => parts.put(oak, slab(x0, x1, z0, z1, -R.rafter, 0.01, o), { tint: FIR })
  for (const x of RAFTERS) {
    if (x > HOLE.x0 && x < HOLE.x1) { beam(x - w, x + w, R.back, HOLE.z0 - 0.4, along); beam(x - w, x + w, HOLE.z1 + 0.4, R.eave, along) } else beam(x - w, x + w, R.back, R.eave, along)
    const y = ceiling(R.eave), z = R.eave + 0.004
    cut.face([[x - w, y - R.rafter, z], [x + w, y - R.rafter, z], [x + w, y, z], [x - w, y, z]], 'beam', p => [p[0] - x + w, y - p[1]])
  }
  for (const [z0, z1] of [[HOLE.z0 - 0.42, HOLE.z0], [HOLE.z1, HOLE.z1 + 0.42]]) beam(-1.6 + w, 6.6 - w, z0, z1, over)
  around(R.left, R.right, R.back, R.eave, (x0, x1, z0, z1) => {
    const p = (x, z) => [x, ceiling(z), z]
    parts.put(plaster, face([p(x0, z0), p(x1, z0), p(x1, z1), p(x0, z1)], { across: [1, 0, 0], along: [0, 0, 1] }), { tint: PLAIN, on: 'under' })
  })

  /* ---------- what lies on them ---------- */
  const top = (h, x0, x1, z0, z1) => { const p = (x, z) => [x, ceiling(z) + h, z]; return [p(x0, z1), p(x1, z1), p(x1, z0), p(x0, z0)] }
  // insulation boards of pressed wood, with a batten over every rafter
  around(R.left, RIGHT, OUT, R.eave, (x0, x1, z0, z1) => parts.put(plain, face(top(R.deck, x0, x1, z0, z1)), { tint: 0xa8926f }), 0.1)
  for (const x of RAFTERS) if (x > R.left + 1 && !(x > HOLE.x0 && x < HOLE.x1)) parts.put(oak, slab(x - 0.17, x + 0.17, R.eave - 1.6, R.eave - 0.02, R.deck, R.deck + 0.1, along), { tint: FIR })
  for (const x of RAFTERS) if (x > HOLE.x0 && x < HOLE.x1) parts.put(oak, slab(x - 0.17, x + 0.17, R.eave - 1.6, R.eave - 0.02, R.deck, R.deck + 0.1, along), { tint: FIR })
  // boards across the battens
  const BOARDS = { x: R.left + 0.75, z: R.eave - 0.85 }, SHEETS = { x: R.left + 1.6, z: R.eave - 2.05 }
  for (let z = BOARDS.z, i = 0; z > OUT; z -= 0.62, i++) {
    const visible = z > SHEETS.z - 0.7
    const make = (x0, x1, z0, z1) => parts.put(oak, slab(x0, x1, z0, z1, R.deck + 0.1, R.deck + 0.2, over), { tint: PLANKS[(i * 7) % 4] })
    if (visible) around(BOARDS.x, RIGHT, Math.max(z - 0.59, OUT), z, make, 0.12); else around(BOARDS.x, SHEETS.x + 0.1, Math.max(z - 0.59, OUT), z, make, 0.12)
  }
  // metal, in sheets between standing seams
  const h = R.deck + 0.2, seam = 3.04, x0 = SHEETS.x, n = Math.round((RIGHT + 0.1 - x0) / seam), back = OUT - 0.16, zinc = satin()
  for (let i = 0; i < n; i++) {
    const a = x0 + i * seam, b = i === n - 1 ? RIGHT + 0.1 : a + seam, tone = [1, 0.965, 1.02, 0.985, 1.01][i % 5]
    around(a, b, back, SHEETS.z, (p, q, z0, z1) => parts.put(zinc, slab(p, q, z0, z1, h, h + 0.045, { skip: ['back'] }), { tint: new THREE.Color(TONE.roof).multiplyScalar(tone) }), 0.16)
    if (i) around(a - 0.045, a + 0.045, back, SHEETS.z + 0.02, (p, q, z0, z1) => parts.put(zinc, slab(p, q, z0, z1, h, h + 0.27, { skip: ['back'] }), { tint: TONE.roof }), 0.16)
  }
  parts.put(zinc, slab(RIGHT + 0.1, RIGHT + 0.2, back, SHEETS.z, h - 0.3, h + 0.24), { tint: TONE.roof }) // the gable end
  parts.put(zinc, slab(SHEETS.x - 0.05, RIGHT + 0.2, back - 0.12, back + 0.62, h + 0.2, h + 0.28), { tint: TONE.roof }); parts.put(zinc, slab(SHEETS.x - 0.05, RIGHT + 0.2, back - 0.12, back - 0.04, h - 0.4, h + 0.28), { tint: TONE.roof }) // the ridge

  /* ---------- skylight ---------- */
  const { x0: l, x1: r, z0: b, z1: f } = HOLE, t = 0.14
  // the kerb in metal, lined with white board
  for (const [a, c, d, e] of [[l - t, l, b - t, f + t], [r, r + t, b - t, f + t], [l, r, b - t, b], [l, r, f, f + t]]) parts.put(zinc, slab(a, c, d, e, h, GLASS), { tint: 0x7d878c })
  const up = (x, z, k) => [x, ceiling(z) + k, z], i0 = l + 0.02, i1 = r - 0.02, k0 = b + 0.02, k1 = f - 0.02, lining = [[[i0, k1], [i0, k0]], [[i0, k0], [i1, k0]], [[i1, k0], [i1, k1]], [[i1, k1], [i0, k1]]]
  for (const [[ax, az], [cx, cz]] of lining) parts.put(plaster, face([up(ax, az, 0), up(cx, cz, 0), up(cx, cz, GLASS), up(ax, az, GLASS)]), { tint: 1.06 })
  // glazing bars: a frame around, three down the slope, one across
  const dark = satin(), iron = (a, c, d, e, lo = GLASS, hi = GLASS + 0.16) => parts.put(dark, slab(a, c, d, e, lo, hi), { tint: TONE.frame }), wide = (r - l) / PANES, m = (b + f) / 2
  iron(l - t - 0.03, l + 0.06, b - t, f + t); iron(r - 0.06, r + t + 0.03, b - t, f + t); iron(l, r, b - t, b + 0.05); iron(l, r, f - 0.05, f + t)
  for (let i = 1; i < PANES; i++) iron(l + wide * i - BAR / 2, l + wide * i + BAR / 2, b, f)
  const OPEN = 2 // counted from the left: the pane that opens
  for (let i = 0; i < PANES; i++) if (i !== OPEN) iron(l + wide * i, l + wide * (i + 1), m - BAR / 2, m + BAR / 2, GLASS + 0.03, GLASS + 0.13)

  // The pane that opens hangs from its upper edge; a stay on either side holds it.
  const sash = new THREE.Group(), own = createParts(), deep = (f - b) / Math.cos(TILT), sw = wide - BAR - 0.05, H = 0.13, D = 0.12
  sash.position.set(l + wide * (OPEN + 0.5), ceiling(b) + GLASS + 0.17, b); own.box(dark, [D, H, deep], { at: [-sw / 2 + D / 2, 0, deep / 2], tint: TONE.frame }); own.box(dark, [D, H, deep], { at: [sw / 2 - D / 2, 0, deep / 2], tint: TONE.frame })
  own.box(dark, [sw, H, D], { at: [0, 0, D / 2], tint: TONE.frame }); own.box(dark, [sw, H, D * 1.3], { at: [0, 0, deep - D * 0.65], tint: TONE.frame }); own.box(dark, [sw, H * 0.7, BAR * 0.8], { at: [0, 0, deep / 2], tint: TONE.frame })
  own.box(dark, [0.5, 0.07, 0.16], { at: [0, -0.08, deep - 0.3], tint: TONE.zinc })
  sash.add(own.build()); sash.rotation.order = 'XYZ'

  // the glass: next to nothing, so that the room below stays clear, and a breath of sky on it
  const glass = new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false })
  glass.userData.noShadow = true
  const pane = (x0, x1, z0, z1) => { const p = (x, z) => [x, ceiling(z) + GLASS + 0.09, z]; return face([p(x0, z1), p(x1, z1), p(x1, z0), p(x0, z0)]) }
  const fixed = createParts(); for (let i = 0; i < PANES; i++) if (i !== OPEN) fixed.put(glass, pane(l + wide * i, l + wide * (i + 1), b, f))
  const panes = fixed.build({ cast: false, receive: false }), leaf = new THREE.Mesh(new THREE.PlaneGeometry(sw - D, deep - D).rotateX(-Math.PI / 2).translate(0, 0.02, deep / 2), glass)
  leaf.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3)); sash.add(leaf)

  const object = new THREE.Group(); object.add(panes, sash)
  const touch = new THREE.Mesh(slab(l, r, b, f, GLASS - 0.1, GLASS + 0.7)); touch.visible = false
  const AJAR = 0.55, lift = spring(1.5, 0.2, AJAR) // the angle it stands open, in radians: heavy, and it bounces on its stays
  let moving = false
  const pose = () => { sash.rotation.x = TILT - lift.x }
  pose()
  return {
    object, hits: [touch],
    /** A push: it falls shut, or springs open again. */
    push() { lift.to = lift.to ? 0 : AJAR; if (calm) lift.x = lift.to; moving = true },
    /** True while it moves. */
    update({ dt }) {
      if (!moving) return false
      lift.step(dt); if (lift.x < 0) { lift.x = 0; lift.v *= -0.35 } // it lands on the frame
      moving = !lift.still; pose()
      return true
    },
  }
}
