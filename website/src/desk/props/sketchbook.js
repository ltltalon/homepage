// A sketchbook, open on the desk, with the things around it drawn in ink: ten pages, two for each project. The drawings are made from the real models, see models/desk/props.
// A touch turns a leaf. There are four of them, all real: each has a front and a back, bends on its way over and stays where it lands. After the last one they all run back.
import * as THREE from 'three'
import { picture } from '../../gl/picture.js'
import { keeper } from '../../lib/keep.js'
import { brick, extent, feel, part, plate, puppet, sees, shaded, slab, smudge, spring, spun, ware, whole } from '../craft.js'

const W = 1.27, D = 1.8, ROUND = 0.07, COVER = 0.03 // a page, how round its corners are, and the thickness of the cover
const S = [0, 0.012, 0.028, 0.05, 0.08, 0.12, 0.17, 0.24, 0.34, 0.46, 0.58, 0.7, 0.81, 0.91, 1] // where a page can bend: mostly near the spine
const Z = [-1, -0.996, -0.982, -0.957, -0.922, -0.35, 0.35, 0.922, 0.957, 0.982, 0.996, 1].map(z => z * D / 2)
const RIGHT = { at: 0.042, bend: 1.15, fall: 0.078 }, LEFT = { at: 0.042, bend: 1.0, fall: 0.048 } // how the pages rise out of the spine on either side
const SUBJECTS = 5, LEAVES = SUBJECTS - 1, UNDER = -0.022
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = THREE.MathUtils.smoothstep

/** The slope of a page that lies open, `s` from the spine. */
const slope = (side, s) => side.bend * Math.exp(-s / side.fall) - 0.022 * smooth(s, 0.2, 1.1)
/** How far a page reaches at depth z: less in the round corners. */
const reach = z => { const over = Math.abs(z) - (D / 2 - ROUND); return over > 0 ? W - ROUND + Math.sqrt(Math.max(0, ROUND * ROUND - over * over)) : W }

const keep = keeper()
const PAGES = 'models/desk/pages.webp', drawings = () => keep('pages', () => picture(PAGES))
/** Paper that nobody has drawn on yet. */
function blank() { const t = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }

/** Four leaves and the two pages under them, as one mesh. A leaf is `turned` 0 on the right and 1 on the left. */
function leaves(map) {
  const nx = S.length, nz = Z.length, one = nx * nz, n = (LEAVES + 2) * 2 * one, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), index = []
  const list = Array.from({ length: LEAVES + 2 }, (_, k) => ({ k: k - 1, turned: k === 0 ? 1 : 0, puff: 0, drop: 0 })) // the first and the last stay where they are
  for (const [k, leaf] of list.entries()) for (const back of [0, 1]) {
    const from = (k * 2 + back) * one, column = leaf.k + back
    leaf.from = k * 2 * one
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const o = from + j * nx + i, across = S[i] * reach(Z[j]) / W, u = back ? 1 - across : across, inside = 0.003
      uv[o * 2] = (clamp(column, 0, SUBJECTS - 1) + inside + u * (1 - inside * 2)) / SUBJECTS; uv[o * 2 + 1] = (back ? 0.5 : 0) + (0.5 - Z[j] / D) * 0.5 * 0.996 + 0.001
      const dark = 1 - 0.55 * Math.exp(-S[i] * W / 0.06); col.set([dark, dark, dark], o * 3)
      if (i < nx - 1 && j < nz - 1 && column >= 0 && column < SUBJECTS) { const a = o, b = o + 1, c = o + nx, d = c + 1; back ? index.push(a, b, d, a, d, c) : index.push(a, d, b, a, c, d) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(index)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2.2)
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color: 0xf7f1e4, roughness: 0.96, vertexColors: true, shadowSide: THREE.DoubleSide }))
  mesh.castShadow = mesh.receiveShadow = true

  /** Bends one leaf to where it is now. The outer edge is ahead while it is picked up and comes last when it falls; the near corner leaves first. */
  function bend({ from, turned: t, puff, drop }) {
    const ahead = 0.105 * Math.sin(t * Math.PI * 2), twist = 0.075 * Math.sin(t * Math.PI)
    for (let j = 0; j < nz; j++) {
      const long = reach(Z[j]); let x = 0, y = 0, last = 0
      for (let i = 0; i < nx; i++) {
        const s = S[i] * long, w = S[i], mid = (s + last) / 2, p = clamp(t + ahead * (w - 0.12) * 1.15 + twist * w * (Z[j] / D) + puff * w * w)
        const a = slope(RIGHT, mid) * (1 - p) + (Math.PI - slope(LEFT, mid)) * p; x += Math.cos(a) * (s - last); y += Math.sin(a) * (s - last); last = s
        const lift = drop + 0.006 * Math.sin(t * Math.PI)
        for (const back of [0, 1]) { const o = (from + back * one + j * nx + i) * 3, k = back ? -1 : 1; pos[o] = x; pos[o + 1] = RIGHT.at + y + lift; pos[o + 2] = Z[j]; nor[o] = -Math.sin(a) * k; nor[o + 1] = Math.cos(a) * k; nor[o + 2] = 0 }
      }
    }
  }
  return { mesh, list: list.slice(1, -1), all: list, show() {
    // of the pages that lie still only the topmost on either side is seen, the others wait a little lower, inside the book
    const left = list.filter(l => l.turned >= 1), right = list.filter(l => l.turned <= 0)
    left.forEach((l, i) => { l.drop = i === left.length - 1 ? 0 : UNDER }); right.forEach((l, i) => { l.drop = i ? UNDER : 0 })
    for (const l of list) { if (l.turned > 0 && l.turned < 1) l.drop = 0.004; bend(l) }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
  } }
}

/** The pages below, as a block with rounded corners: its top follows the open page, its sides show the edges of the paper. */
function block(side, flip) {
  const pos = [], nor = [], uv = [], index = [], nx = S.length, nz = Z.length, top = [], rim = []
  const at = (i, j) => { const long = reach(Z[j]) - 0.006; let x = 0, y = 0, last = 0; for (let k = 0; k <= i; k++) { const s = S[k] * long, a = slope(side, (s + last) / 2); x += Math.cos(a) * (s - last); y += Math.sin(a) * (s - last); last = s } return [x * flip, side.at + y - 0.006, Z[j] * 0.996] }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { top.push(at(i, j)); pos.push(...top.at(-1)); nor.push(0, 1, 0); uv.push(-1, -1); if (i < nx - 1 && j < nz - 1) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; flip > 0 ? index.push(a, d, b, a, c, d) : index.push(a, b, d, a, d, c) } }
  for (let i = 0; i < nx; i++) rim.push(top[i]); for (let j = 1; j < nz; j++) rim.push(top[j * nx + nx - 1]); for (let i = nx - 2; i >= 0; i--) rim.push(top[(nz - 1) * nx + i])
  let run = 0
  rim.forEach((p, k) => {
    const a = rim[Math.max(0, k - 1)], b = rim[Math.min(rim.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, n = [(b[2] - a[2]) / l * flip, 0, -(b[0] - a[0]) / l * flip], u = (1 + 0.02 + (run * 0.4) % 0.96) / 4
    if (k) run += Math.hypot(p[0] - a[0], p[2] - a[2])
    const base = pos.length / 3; pos.push(...p, p[0] - n[0] * 0.012, COVER, p[2] - n[2] * 0.012); nor.push(...n, ...n); uv.push(u, 0.49, u, 0.27)
    if (k) flip > 0 ? index.push(base - 2, base, base + 1, base - 2, base + 1, base - 1) : index.push(base - 2, base + 1, base, base - 2, base - 1, base + 1)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index)
  const done = part(g, { color: 0xf2ead9, rough: 0.95 }); done.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return done
}

/** A ribbon along a row of points [x, y, z], `wide` across x. Seen from both sides. */
function ribbon(points, wide) {
  const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))).getPoints(18), pos = [], nor = [], index = [], t = new THREE.Vector3()
  for (const back of [0, 1]) line.forEach((p, i) => {
    t.copy(line[Math.min(18, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize(); const o = pos.length / 3, k = back ? -1 : 1
    for (const s of [-0.5, 0.5]) { pos.push(p.x + s * wide * -t.z, p.y, p.z + s * wide * t.x); nor.push(0, -t.z * k * -1, t.y * k * -1) }
    if (i) back ? index.push(o - 2, o - 1, o + 1, o - 2, o + 1, o) : index.push(o - 2, o + 1, o - 1, o - 2, o, o + 1)
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g
}

/** A drawing pen with a needle for a tip, lying along z with the tip away from us. Its middle is at 0. */
function pen() {
  const on = (outline, o, seg = 20) => part(spun(outline, seg).rotateX(-Math.PI / 2), o), R = 0.052, black = { color: 0x1b1c20, rough: 0.38 }, steel = { color: 0xd0d3d5, metal: 0.9, rough: 0.25 }
  return [
    on([[0, -0.7], [0.036, -0.7], [0.044, -0.69], [0.046, -0.4], [R, -0.38], [R, 0.18], [0.049, 0.2]], black), on([[0.049, 0.2], [0.0545, 0.205], [0.0545, 0.245], [0.049, 0.25]], { color: 0x0a37b4, rough: 0.4 }),
    on([[0.049, 0.25], [0.048, 0.3], [0.038, 0.44], [0.036, 0.5], [0.026, 0.51]], { color: 0xd9d8d3, rough: 0.5 }), ...[0.31, 0.345, 0.38, 0.415].map(y => on([[0.036, y - 0.008], [0.0505 - (y - 0.3) * 0.075, y], [0.036, y + 0.008]], { color: 0xb9b9b5, rough: 0.6 })),
    on([[0.026, 0.505], [0.024, 0.55], [0.012, 0.6], [0.0065, 0.605], [0.0065, 0.68], [0, 0.681]], steel, 12), part(brick(0.016, 0.012, 0.36, 0.005), { ...steel, at: [0, R + 0.012, -0.18] }), part(brick(0.018, 0.026, 0.03, 0.005), { ...steel, at: [0, R + 0.002, -0.35] }),
  ]
}

export default async ({ renderer, calm, place, turn: pause, later }) => {
  const book = leaves(blank()), object = new THREE.Group(), LYING = [2.04, 0.054, 0.02], ALONG = -31
  const cover = [part(slab(plate(W * 2 + 0.1, D + 0.08, 0.09), COVER, { bevel: 0.009, curve: 5 }), { color: 0x1a1b1f, rough: 0.72, of: 'cloth', grain: 2.4 }), part(brick(0.13, 0.014, D + 0.075, 0.005), { color: 0x101114, rough: 0.7, at: [0, COVER + 0.002, 0] })]
  const paper = [block(RIGHT, 1), block(LEFT, -1)], mark = part(ribbon([[0.01, 0.05, 0.8], [0.012, 0.055, 0.93], [0.03, 0.018, 1.04], [0.07, 0.01, 1.16], [0.09, 0.012, 1.3]], 0.075), { color: 0x0b3de0, rough: 0.95 })
  const tool = pen().map(g => g.rotateY(THREE.MathUtils.degToRad(ALONG)).translate(...LYING))
  const still = [...cover, ...paper, mark]
  await shaded(renderer, [...still, ...tool], { walls: [[[0, 0, 0], [0, 1, 0], 5]], dark: 0.4 })
  const doll = puppet({ book: { geo: whole(still) }, pen: { geo: whole(tool), at: LYING } }, ware())
  const under = smudge(0.17, { long: 1.24, dark: 0.55 }), aim = THREE.MathUtils.degToRad(ALONG); under.position.set(LYING[0], 0.003, LYING[2]); under.rotation.y = aim
  object.add(doll.mesh, book.mesh, under); book.show()
  later([PAGES], async () => { const map = await drawings(); renderer.initTexture(map); await pause(); book.mesh.material.map.dispose(); book.mesh.material.map = map })

  /* ---------- turning ---------- */
  const go = book.list.map(() => ({ hand: spring(2.1, 1), leaf: spring(1.9, 1), wait: 0, to: 0 })), breeze = spring(1.6, 0.3); let open = 0, moving = false
  const state = i => { const s = go[i], x = s.leaf.x; return x < 0.0015 ? 0 : x > 0.9985 ? 1 : x }
  function turn(i, to, wait) { const s = go[i]; s.to = to; s.wait = wait; moving = true }
  // the pen spins on the desk; friction slows it evenly, and it is sent off with just the speed that brings it back to where it lay
  const DRAG = 8.5; let left = 0, speed = 0
  const spot = extent(place).expandByScalar(0.9), hit = [feel('book', [W * 2 + 0.1, 0.26, D + 0.1], [0, 0.12, 0]), feel('pen', [0.34, 0.24, 1.5], [LYING[0], 0.1, LYING[2]], THREE.MathUtils.degToRad(ALONG))]
  return {
    object, hit,
    tap(h) {
      if (h.object.userData.name === 'pen') { if (!calm) { left += Math.PI * (left > 0 ? 2 : 4); left = Math.min(left, Math.PI * 12); speed = Math.sqrt(2 * DRAG * left) } return true }
      if (open < LEAVES) turn(open++, 1, 0)
      else { open = 0; for (let i = 0; i < LEAVES; i++) turn(i, 0, (LEAVES - 1 - i) * 0.085) }
      if (calm) { go.forEach((s, i) => { s.hand.x = s.hand.to = s.leaf.x = s.leaf.to = s.to; book.list[i].turned = s.to }); book.show(); moving = false }
      return true
    },
    update(st) {
      if (!sees(st, spot)) return false
      const dt = Math.min(st.dt, 1 / 30); let changed = false
      if (moving) {
        moving = false
        go.forEach((s, i) => {
          if ((s.wait -= dt) > 0) { moving = true; return }
          s.hand.to = s.to; s.leaf.to = s.hand.step(dt); s.leaf.step(dt)
          if (Math.abs(s.leaf.x - s.to) > 0.0015 || Math.abs(s.leaf.v) > 0.01) moving = true; else { s.leaf.x = s.hand.x = s.to; s.leaf.v = s.hand.v = 0 }
          book.list[i].turned = state(i)
        })
        changed = true
      }
      // when the camera rushes past, the open page lifts its edge
      if (!calm) { breeze.to = st.gust > 0.04 ? Math.min(0.13, st.gust * 0.16) : 0; const was = breeze.x; if (!breeze.still || breeze.to) { breeze.step(dt); changed ||= Math.abs(breeze.x - was) > 1e-4 } }
      if (changed) { const top = book.all.find(l => l.turned <= 0); for (const l of book.all) l.puff = l === top ? Math.max(0, breeze.x) : 0; book.show() }
      if (left > 0) { left = Math.max(0, left - speed * dt); speed = Math.sqrt(2 * DRAG * left); const n = doll.node('pen'); n.rotation.y = left < 0.002 ? (left = 0) : -left; n.rotation.z = Math.sin(left * 3) * Math.min(1, speed / 8) * 0.03; under.rotation.y = aim + n.rotation.y; doll.follow(); changed = true }
      return changed && st.gust < 0.05
    },
  }
}
