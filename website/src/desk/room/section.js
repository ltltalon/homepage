// What the saw went through is solid ink, and on the ink stands in chalk how the thing is built, the way a section is drawn:
// a heavy line around timber that is cut, with a cross in it; a loop of thread for insulation; fine lines for boards; dots for plaster.
// All cut faces share one drawing, made here once: the left end of the model as it is, and strips for the front of the floor, the roof and the right wall.
import * as THREE from 'three'
import { FLOOR } from '../layout.js'
import { ROOM as R, ceiling } from './plan.js'
import { dice } from './parts.js'

const LOW = FLOOR - R.plank - R.slab, FULL = R.right + R.wall - R.left, OUT = R.back - R.wall
/** Middles of the joists, and of the rafters: those leave room for the skylight. */
const JOISTS = Array.from({ length: 8 }, (_, i) => R.left + 1.9 + i * 3.6)
export const RAFTERS = [R.left + 0.35, -9.8, -5.7, -1.6, 2.5, 6.6, 10.7, 14.8]
export const TIMBER = { joist: 0.62, rafter: 0.5 }

// Where things lie on the sheet, in units: [left, top] on the sheet, and the point of the room that is there.
const W = 32, H = 32, SHEET = {
  end: { at: [0.1, 0.1], from: [OUT, ceiling(OUT) + R.roof + 0.1] }, //      the left end: z to the right, y up
  floor: { at: [0.2, 26.75], from: [R.left, FLOOR] }, //                     the front edge of the floor: x to the right, y up
  roof: { at: [0.2, 29.1], from: [R.left, R.deck] }, //                      the front edge of the roof: x to the right, height above the ceiling up
  wall: { at: [19.4, 0.4], from: [R.right, ceiling(R.eave)] }, //            the right wall where it is cut upright: x to the right, y up
  cap: { at: [22, 0.4], from: [R.right, 0] }, //                             and where it is cut level: x to the right, z down the sheet
  beam: { at: [24.6, 0.5], from: [0, 0] }, //                                the end of a rafter
  plain: { at: [30, 16], from: [0, 0] },
}

/* ---------- the pens ---------- */

function draw(x, k) {
  const heavy = 0.08, plain = 0.045, fine = 0.026, thread = 0.024, roll = dice(41)
  const line = (w, ...points) => { x.lineWidth = w; x.beginPath(); points.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke() }
  /** Timber across the cut: a heavy outline and a cross. */
  const timber = (a, b, w, h) => { const i = heavy / 2; x.lineWidth = heavy; x.strokeRect(a + i, b + i, w - heavy, h - heavy); line(fine, [a + i, b + i], [a + w - i, b + h - i]); line(fine, [a + w - i, b + i], [a + i, b + h - i]) }
  /** Insulation between two lines: one thread in loops, `n` of them, as even as a machine lays it. */
  const wool = (a0, a1, b0, b1) => {
    const h = (b1 - b0) * 0.78, mid = (b0 + b1) / 2, n = Math.max(1, Math.round((a1 - a0) / (h * 0.86))), p = (a1 - a0) / n
    x.lineWidth = thread; x.strokeStyle = '#999'; x.beginPath() // in grey: the timber comes first
    for (let i = 0; i <= n * 28; i++) { const t = i / 28 * Math.PI * 2, a = a0 + p * i / 28 + p * 0.17 * Math.sin(t * 2), b = mid - h / 2 * Math.cos(t); i ? x.lineTo(a, b) : x.moveTo(a, b) }
    x.stroke(); x.strokeStyle = '#fff'
  }
  const dots = (a0, a1, b0, b1, n) => { for (let i = 0; i < n; i++) { x.beginPath(); x.arc(a0 + (a1 - a0) * roll(), b0 + (b1 - b0) * roll(), 0.016, 0, 7); x.fill() } }
  /** Draw in the coordinates of the room, on the part of the sheet that belongs to `s`. `down`: the second one runs down the sheet. */
  const on = (s, down, work) => { x.save(); x.setTransform(k, 0, 0, down ? k : -k, (s.at[0] - s.from[0]) * k, (down ? s.at[1] - s.from[1] : s.at[1] + s.from[1]) * k); work(); x.restore() }

  // layers of the floor, from the top; and of a wall, from the room outwards
  const f1 = FLOOR - R.plank, f2 = f1 - 0.17, f3 = LOW + 0.3, f4 = LOW + 0.16
  const layers = (a, dir) => ({ plaster: a + dir * 0.17, sheath: a + dir * (R.wall - 0.42), gap: a + dir * (R.wall - 0.28), skin: a + dir * R.wall })

  /* ---------- the left end ---------- */
  on(SHEET.end, false, () => {
    const l = layers(R.back, -1), foot = FLOOR + 0.02, head = ceiling(R.back)
    // floor: here the joists run along the cut, so it shows the wool between two of them
    line(plain, [l.sheath, f1], [R.front, f1]); line(fine, [l.sheath, f2], [R.front, f2]); line(plain, [OUT, f3], [R.front, f3]); line(fine, [OUT, f4], [R.front, f4])
    timber(l.sheath, f3, l.plaster - l.sheath, f2 - f3); timber(R.front - 0.72, f3, 0.62, f2 - f3)
    wool(l.plaster + 0.12, R.front - 0.84, f3, f2)
    for (let z = R.back + 0.5; z < R.front; z += 1.273) line(fine, [z, FLOOR], [z, f1])
    // wall
    line(plain, [l.plaster, foot], [l.plaster, head]); line(plain, [l.sheath, f3], [l.sheath, ceiling(l.sheath)]); line(fine, [l.gap, f3], [l.gap, ceiling(l.gap)])
    dots(l.plaster + 0.03, R.back - 0.02, foot, head, 240)
    timber(l.sheath, foot, l.plaster - l.sheath, 0.44); timber(l.sheath, head - 0.72, l.plaster - l.sheath, 0.44); timber(l.sheath, head - 0.28, l.plaster - l.sheath, 0.44)
    x.save(); x.translate(l.plaster, 0); x.rotate(Math.PI / 2); wool(foot + 0.54, head - 0.82, 0, l.plaster - l.sheath); x.restore()
    for (let y = LOW + 0.5; y < head; y += 0.86) { line(fine, [l.gap, y], [OUT, y - 0.16]); line(fine, [l.gap, y - 0.1], [OUT, y - 0.26]) } // boards outside, one over the other
    // roof
    x.save(); const a = -Math.atan(R.slope), c = Math.cos(a), end = (R.eave - R.back) / c, t = R.deck * c
    x.translate(R.back, R.top); x.rotate(a)
    line(plain, [-1.4, 0.15], [end + 0.3, 0.15]); wool(0.1, end - 0.62, 0.15, t - 0.02); timber(end - 0.52, 0.16, 0.42, t - 0.16)
    x.restore()
  })

  /* ---------- strips ---------- */
  on(SHEET.floor, false, () => {
    const r = R.left + FULL
    line(plain, [R.left, f1], [r, f1]); line(fine, [R.left, f2], [r, f2]); line(plain, [R.left, f3], [r, f3]); line(fine, [R.left, f4], [r, f4])
    for (let a = R.left + 0.64; a < R.right; a += 1.273) line(fine, [a, FLOOR], [a, f1])
    const w = TIMBER.joist, posts = [R.left + 0.1 + w / 2, ...JOISTS, R.right + 0.52]
    posts.forEach((a, i) => { timber(a - w / 2, f3, w, f2 - f3); if (i) wool(posts[i - 1] + w / 2 + 0.1, a - w / 2 - 0.1, f3, f2) })
  })
  on(SHEET.roof, false, () => {
    const r = R.left + FULL
    line(plain, [R.left, 0.16], [r, 0.16])
    for (let a = R.left + 1.2; a < r; a += 5.2) line(fine, [a, 0], [a, 0.16]) // where two sheets of plywood meet
    const w = 0.3, posts = [R.left, ...RAFTERS.slice(1), r]
    posts.forEach((a, i) => { if (i && i < posts.length - 1) timber(a - w / 2, 0.17, w, R.deck - 0.17); if (i) wool(posts[i - 1] + (i > 1 ? w / 2 : 0) + 0.08, a - (i < posts.length - 1 ? w / 2 : 0) - 0.08, 0.17, R.deck - 0.02) })
  })
  on(SHEET.wall, false, () => {
    const l = layers(R.right, 1), top = ceiling(R.eave)
    line(plain, [l.plaster, FLOOR], [l.plaster, top]); line(plain, [l.sheath, FLOOR], [l.sheath, top]); line(fine, [l.gap, FLOOR], [l.gap, top])
    dots(R.right + 0.02, l.plaster - 0.03, FLOOR, top, 300)
    x.save(); x.translate(l.sheath, 0); x.rotate(Math.PI / 2); wool(FLOOR + 0.5, top, 0, l.sheath - l.plaster); x.restore()
    for (let y = FLOOR + 0.5; y < top; y += 0.86) { line(fine, [l.gap, y], [l.skin, y - 0.16]); line(fine, [l.gap, y - 0.1], [l.skin, y - 0.26]) }
  })
  on(SHEET.cap, true, () => {
    const l = layers(R.right, 1), n = R.end - R.eave
    line(plain, [l.plaster, 0], [l.plaster, n]); line(plain, [l.sheath, 0], [l.sheath, n]); line(fine, [l.gap, 0], [l.gap, n])
    dots(R.right + 0.02, l.plaster - 0.03, 0, n, 150)
    const w = 0.44, posts = [0.1 + w / 2, n / 2, n - 0.1 - w / 2], d = l.sheath - l.plaster
    posts.forEach((b, i) => { timber(l.plaster, b - w / 2, d, w); if (i) { x.save(); x.translate(l.sheath, 0); x.rotate(Math.PI / 2); wool(posts[i - 1] + w / 2 + 0.1, b - w / 2 - 0.1, 0, d); x.restore() } })
  })
  on(SHEET.beam, true, () => timber(0, 0, TIMBER.rafter, R.rafter))
}

/* ---------- the sheet and its material ---------- */

const CHALK = new THREE.Color(0xfff6ec), INK = new THREE.Color(0x120806)
let made
/** `strength` of the chalk is a uniform, because at night the page is ink as well and the lines stand alone. */
export function sectionMaterial() {
  if (made) return made
  const k = Math.min(innerWidth, innerHeight) < 600 ? 40 : 64, cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k
  const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'
  draw(x, k)
  const map = new THREE.CanvasTexture(cv); map.format = THREE.RedFormat; map.anisotropy = 8; map.flipY = false // one channel is enough: how much chalk
  map.onUpdate = () => { cv.width = cv.height = 0 } // it is on the graphics card now
  const strength = { value: 1 }
  made = new THREE.MeshBasicMaterial({ map, toneMapped: false, shadowSide: THREE.DoubleSide }) // both sides cast a shadow: the inside of a wall has to be dark too, or the sun draws a bright line along the corner
  made.userData.strength = strength
  made.onBeforeCompile = s => {
    Object.assign(s.uniforms, { chalk: { value: CHALK }, ink: { value: INK }, strength })
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 chalk, ink; uniform float strength;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = mix(ink, chalk, min(1.0, texture2D(map, vMapUv).r * 1.25) * strength);')
  }
  return made
}

/** Texture coordinates for a point `a`, `b` of one of the drawings above. */
const place = (name, a, b) => { const s = SHEET[name]; return [(s.at[0] + a - s.from[0]) / W, (s.at[1] + (name === 'cap' || name === 'beam' ? b - s.from[1] : s.from[1] - b)) / H] }

/** Collects cut faces. `face`: points of the room, counter-clockwise from outside, and which two numbers of a point to look up on the drawing. */
export function createCut() {
  const pos = [], uv = []
  const face = (points, name = 'plain', pick = () => [0, 0]) => {
    for (let i = 1; i < points.length - 1; i++) for (const p of [points[0], points[i], points[i + 1]]) { pos.push(...p); uv.push(...place(name, ...pick(p))) }
  }
  return {
    face,
    build() {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      const m = new THREE.Mesh(g, sectionMaterial()); m.castShadow = true
      return m
    },
  }
}
