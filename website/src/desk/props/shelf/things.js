// What stands on the shelf. Every function gives finished parts that stand on 0 with their front towards us.
import * as THREE from 'three'
import { aim, along, bar, brick, dice, part, peg, plate, put, set, slab, spun, wire } from '../../craft.js'

/** A clothbound book with its spine towards us. */
export function book(w, h, d, color) {
  const cloth = { color, rough: 0.92 }, c = 0.028, bulge = 0.03, r = (w * w / 4 + bulge * bulge) / 2 / bulge, arc = 2 * Math.asin(Math.min(1, w / 2 / r))
  const spine = spun([[r - c, 0], [r, 0], [r, h], [r - c, h]], 6, arc * 180 / Math.PI)
  return [
    part(spine, { ...cloth, turn: [0, -arc * 90 / Math.PI, 0], at: [0, 0, d / 2 - r + bulge] }),
    ...[-1, 1].map(s => part(brick(c, h, d - 0.03, 0.01, [1, 3, 3]), { ...cloth, at: [s * (w / 2 - c / 2), h / 2, -0.015] })),
    part(brick(w - c * 2, h - 0.07, d - 0.07, 0.004, [1, 2, 2]), { of: 'pages', stack: ['x', 0.6], color: 0xf3ead8, rough: 0.95, at: [0, h / 2, -0.02] }),
  ]
}

/** The four solids everybody learns to draw first; in every modelling program they are the first four buttons as well. Three are plaster. The cube is cast concrete, like the ones that are made on a building site to be tested. */
export const solids = () => {
  const plaster = { color: 0xf5f1e8, rough: 0.96 }, ring = 0.3, thick = 0.125, ball = 0.33, rest = thick + Math.sqrt((ball + thick) ** 2 - ring * ring)
  // light from everywhere makes all upright faces alike, and like the wall behind them: the front is a little paler than the sides. It rolls around that axis, so this stays right
  const cube = part(brick(0.76, 0.76, 0.76, 0.022), { of: 'concrete', color: 0xc3c2bd, rough: 0.95, at: [0, 0.38, 0] }), c = cube.attributes.color, n = cube.attributes.normal
  for (let i = 0; i < c.count; i++) { const k = 0.8 + 0.2 * Math.abs(n.getZ(i)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k) }
  return {
    cube,
    cone: part(spun([[0, 0], [0.37, 0], [0.385, 0.015], ...[0.2, 0.4, 0.6, 0.8].map(t => [0.385 * (1 - t), 0.015 + t * 0.97]), [0.012, 0.98], [0, 0.99]], 40), plaster),
    ring: part(new THREE.TorusGeometry(ring, thick, 14, 40), { ...plaster, turn: [90, 0, 0], at: [0, thick, 0] }),
    ball: part(new THREE.SphereGeometry(ball, 32, 22), { ...plaster, at: [0, rest, 0] }), // it sits in the ring
  }
}

/** Samples of materials, in a rack: [what, colour, metalness, roughness]. */
const CHIPS = [[null, 0x3f62b4, 0, 0.95], [null, 0xd9b27c, 0, 0.7], ['marble', 0xffffff, 0, 0.2], ['steel', 0xc9a257, 0.95, 0.34], ['concrete', 0xaeada8, 0, 0.92], [null, 0x6d4c38, 0, 0.6], ['terrazzo', 0xffffff, 0, 0.35], ['steel', 0xc3c7cb, 0.95, 0.36]]
export function chips() {
  const step = 0.195, long = step * CHIPS.length + 0.1, foot = part(brick(long, 0.13, 0.34, 0.012, [10, 1, 2]), { wood: 'x', color: 0xe2c79c, rough: 0.7, at: [0, 0.065, 0] })
  return {
    foot,
    all: CHIPS.map(([of, color, metal, rough], i) => {
      const x = (i - (CHIPS.length - 1) / 2) * step
      return { at: [x, 0.07, 0], geo: part(brick(0.6, 0.64, 0.055, 0.01, [3, 3, 1]), { of, wood: of || !i ? undefined : 'y', color, metal, rough, grain: of ? 1.4 : 2.4, shift: i * 0.31, at: [0, 0.32, 0] }) }
    }).map(({ at, geo }) => ({ at, geo: put(put(geo, { turn: [-9, 38, 0] }), { at }) })),
  }
}

/** The small film camera from the photo in “About”: a dark body, a silver front with a green band, a flash, and a red light that says it is ready. */
export function camera() {
  const dark = { color: 0x23262b, rough: 0.62 }, black = { color: 0x131417, rough: 0.4 }, silver = { color: 0xc9ccce, metal: 0.55, rough: 0.42 }, z = 0.17, y = 0.32, px = -0.048
  const flat = (r, h, o, seg = 24) => part(peg(r, h, seg), { turn: [90, 0, 0], ...o })
  const cord = [[-0.57, 0.5, 0.02], [-0.66, 0.42, 0.1], [-0.68, 0.2, 0.26], [-0.6, 0.03, 0.4], [-0.42, 0.02, 0.5], [-0.24, 0.02, 0.44], [-0.3, 0.02, 0.33], [-0.46, 0.03, 0.34], [-0.62, 0.16, 0.24], [-0.63, 0.36, 0.06], [-0.57, 0.48, -0.01]]
  return [
    part(brick(1.15, 0.6, 0.34, 0.06, [6, 4, 2]), { ...dark, at: [0, y, 0] }),
    part(brick(0.3, 0.52, 0.05, 0.025), { ...dark, color: 0x2b2f35, at: [-0.44, y - 0.01, z + 0.01] }), // the grip
    part(brick(0.53, 0.36, 0.035, 0.01, [3, 3, 1]), { ...silver, at: [px, y - 0.09, z + 0.012] }),
    part(brick(0.53, 0.17, 0.045, 0.012), { color: 0x3f8a6a, rough: 0.5, at: [px, y + 0.187, z + 0.014] }),
    part(brick(0.53, 0.014, 0.046, 0.004), { color: 0xc8402c, rough: 0.5, at: [px, y + 0.095, z + 0.014] }),
    part(brick(0.24, 0.125, 0.03, 0.01), { ...black, rough: 0.12, at: [px, y + 0.185, z + 0.034] }), // the window one looks through
    flat(0.175, 0.05, { ...black, at: [px - 0.012, y - 0.075, z + 0.02] }, 30), flat(0.15, 0.1, { ...black, rough: 0.55, at: [px - 0.012, y - 0.075, z + 0.03] }, 30),
    part(spun([[0.09, 0], [0.118, 0], [0.122, 0.02], [0.09, 0.012]], 30), { ...black, rough: 0.3, turn: [90, 0, 0], at: [px - 0.012, y - 0.075, z + 0.128] }),
    part(new THREE.SphereGeometry(0.16, 20, 8, 0, Math.PI * 2, 0, 0.6), { color: 0x1c2f4a, metal: 0.2, rough: 0.06, turn: [90, 0, 0], at: [px - 0.012, y - 0.075, z - 0.015] }), // glass
    part(brick(0.03, 0.15, 0.03, 0.008), { ...black, at: [0.175, y - 0.1, z + 0.03] }),
    part(brick(0.24, 0.135, 0.03, 0.012), { color: 0xb9bcc0, metal: 0.4, rough: 0.4, at: [0.355, y + 0.19, z + 0.004] }), part(brick(0.2, 0.1, 0.012, 0.004), { lamp: 1, color: 0xfbf7ee, rough: 0.25, at: [0.355, y + 0.19, z + 0.018] }), // the flash
    part(peg(0.062, 0.05, 18), { ...silver, at: [-0.36, y + 0.285, 0] }), part(peg(0.12, 0.05, 26), { ...black, at: [0.4, y + 0.285, 0.0] }), part(brick(0.2, 0.03, 0.16, 0.01), { ...black, at: [0.02, y + 0.31, 0] }),
    part(new THREE.SphereGeometry(0.026, 10, 8), { lamp: 2, color: 0xd9281c, rough: 0.3, at: [0.1, y + 0.31, 0.1] }),
    part(wire(cord, 0.013, { bend: 0.09, sides: 5, closed: true, steps: 3 }), { ...black, rough: 0.85 }),
  ]
}

/** One heart-shaped leaf from its stem at 0 along +y, folded along the middle; both sides are there. */
function leaf(long, wide, color, back) {
  const S = [0, 0.04, 0.1, 0.19, 0.3, 0.43, 0.57, 0.71, 0.84, 0.94, 1], W = [0.2, 0.54, 0.78, 0.95, 1, 0.93, 0.77, 0.55, 0.32, 0.13, 0], pos = [], index = [], col = [], c = new THREE.Color()
  for (const face of [0, 1]) S.forEach((t, i) => { for (const s of [-1, 0, 1]) { pos.push(s * W[i] * wide / 2, t * long - (s ? (1 - t) ** 4 * 0.13 * long : 0), (Math.abs(s) * 0.16 * wide * W[i] - t * t * 0.16 * long) + (face ? -0.004 : 0.004)); c.set(face ? back : color); if (!s && !face) c.offsetHSL(0, 0, 0.05); col.push(c.r, c.g, c.b) } })
  for (const face of [0, 1]) for (let i = 0; i < S.length - 1; i++) for (const k of [0, 1]) { const a = face * S.length * 3 + i * 3 + k, b = a + 1, d = a + 3, e = d + 1; face ? index.push(a, d, b, b, d, e) : index.push(a, b, d, b, e, d) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals()
  return g
}
/** A plant that hangs over the edge of its pot. Every vine is a part of its own: { pot, vines: [{ at, geo }] }. `runs`: [direction in degrees, how far it hangs down] of each vine. */
export function trailer(runs) {
  const roll = dice(41), greens = [[0x5f7d52, 0x8a9f74], [0x6d8a5a, 0x93a87c], [0x547349, 0x809669]], top = 0.5, wide = 0.36
  const pot = [
    part(spun([[0, 0], [0.25, 0], [0.275, 0.03], [0.35, top], [0.362, top + 0.02], [0.35, top + 0.035], [0.325, top + 0.02], [0.31, top - 0.08]], 32), { color: 0xe9e4da, rough: 0.5 }),
    part(spun([[0.32, top - 0.07], [0.2, top - 0.05], [0, top - 0.04]].toReversed().map(([r, y]) => [r, y]).reverse(), 16), { color: 0x4a3a2e, rough: 1 }),
  ]
  const vines = runs.map(([way, drop], k) => {
    const a = way * Math.PI / 180, out = [Math.sin(a), Math.cos(a)], at = [out[0] * wide * 0.8, top + 0.03, out[1] * wide * 0.8], line = [], n = 6 + Math.round(drop * 5), parts = []
    for (let i = 0; i <= n; i++) { const t = i / n, far = wide * 0.45 + Math.min(1, t * 4) * 0.24 + Math.sin(t * 7 + k) * 0.03; line.push(new THREE.Vector3(out[0] * far + Math.sin(t * 5 + k * 2) * 0.05, top - 0.05 + Math.sin(Math.min(1, t * 3.4) * Math.PI * 0.62) * 0.19 - Math.max(0, t - 0.12) * drop * 1.1, out[1] * far + Math.cos(t * 6 + k) * 0.04)) }
    parts.push(part(along(line, t => 0.014 - 0.006 * t, 5), { color: 0x7c8a58, rough: 0.8 }))
    for (let i = 1; i <= n; i++) {
      const p = line[i], [front, back] = greens[Math.floor(roll(0, 3))], young = i / n, size = (0.34 - 0.13 * young) * roll(0.82, 1.15), side = i % 2 ? 1 : -1, face = way + side * roll(18, 62)
      parts.push(part(put(put(leaf(size, size * 0.86, front, back), { turn: [180 - roll(16, 52), 0, 0] }), { turn: [0, face, side * roll(4, 18)], at: [p.x, p.y, p.z] }), { rough: 0.55 }))
    }
    return { at, geo: parts }
  })
  return { pot, vines }
}

/** A box for papers, in grey board with a metal frame for the label. */
export function box(w, h, d) {
  const board = { color: 0xa9b0ab, rough: 0.94 }, metal = { color: 0x8c8d8a, metal: 0.8, rough: 0.4 }
  return [
    part(brick(w - 0.03, h, d - 0.03, 0.012, [3, 3, 3]), { ...board, at: [0, h / 2, 0] }), part(brick(w, h * 0.34, d, 0.014, [3, 1, 3]), { ...board, color: 0xb1b8b3, at: [0, h * 0.84, 0] }),
    part(slab(plate(0.36, 0.2, 0.02), 0.012, { bevel: 0.003 }), { ...metal, turn: [90, 0, 0], at: [0, h * 0.4, d / 2 - 0.02] }), part(brick(0.3, 0.14, 0.006, 0.002), { color: 0xf6f1e6, rough: 0.9, at: [0, h * 0.4, d / 2 - 0.006] }),
  ]
}

/** Drawings, rolled up, lying with their ends towards us; `list`: [x, y, radius, length]. */
export const rolls = list => list.map(([x, y, r, l], i) => [
  part(spun([[r * 0.62, 0], [r - 0.006, 0], [r, 0.006], [r, l - 0.006], [r - 0.006, l], [r * 0.62, l], [r * 0.62, 0]], 22), { color: [0xf4eee1, 0xeae3d3, 0xf7f3ea][i % 3], rough: 0.95, turn: [90, 0, 0], at: [x, y, -l / 2] }),
  part(spun([[r + 0.001, 0], [r + 0.008, 0.004], [r + 0.008, 0.036], [r + 0.001, 0.04]], 22), { color: 0x4d6da8, rough: 0.8, turn: [90, 0, 0], at: [x, y, l * 0.2] }),
])

/** One side of the shelf: bent wire, with a rung for every place a board can have. `rungs`: their heights. */
export function ladder(x, low, high, back, front, rungs) {
  const steel = { color: 0xf3efe6, rough: 0.42 }, r = 0.03
  return [
    part(wire([[x, low, back], [x, high, back], [x, high, front], [x, low, front]], r, { bend: 0.2, sides: 7, closed: true, steps: 5 }), steel),
    ...rungs.map(y => part(bar([x, y, back], [x, y, front], r * 0.82, 6), steel)),
    ...[low + 0.42, high - 0.42].flatMap(y => [part(brick(0.15, 0.26, 0.03, 0.01), { ...steel, at: [x, y, 0.016] }), part(peg(0.034, 0.02, 12), { color: 0xb9b6ae, metal: 0.8, rough: 0.35, turn: [90, 0, 0], at: [x - Math.sign(x) * 0.045, y + 0.07, 0.03] })]),
  ]
}

/** The light of a flash, for the moment it lasts: a star with a soft halo. `burst.power` 0–1. */
export function burst(at) {
  const m = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'uniform float power; varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy * (1.5 + power * 1.3), 0.35, 0.0)); }',
    fragmentShader: 'uniform float power; varying vec2 v; void main() { float r = length(v), ray = max(0.0, 1.0 - abs(v.x) * 34.0) * max(0.0, 1.0 - abs(v.y) * 1.1) + max(0.0, 1.0 - abs(v.y) * 26.0) * max(0.0, 1.0 - abs(v.x)); float glow = 0.05 / (r * r * 9.0 + 0.045) - 0.0055; gl_FragColor = vec4(vec3(1.0, 0.98, 0.94) * max(0.0, glow + ray * 0.5) * power * smoothstep(1.0, 0.75, r), 1.0); }',
  }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
  o.position.set(...at); o.visible = false; o.renderOrder = 5; o.raycast = () => {}
  return { object: o, set(power) { o.visible = power > 0.01; m.uniforms.power.value = power } }
}
