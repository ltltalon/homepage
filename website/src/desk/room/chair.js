// A swivel chair: a moulded shell with a rolled rim and a slot to pull it by, a sewn wool pad in it, and below that a tilt, a gas spring and a star of five legs.
import * as THREE from 'three'
import { along, spun } from '../craft.js'
import { SEAT } from '../figure.js'
import { FLOOR } from '../layout.js'
import { createParts, dice } from './parts.js'
import { metal, satin } from './surfaces.js'

// Where the sitter touches it, from the front edge of the seat to the top of the back: z, y, half width, how far the sides are pulled in. The pad lies there, the shell behind it.
const LINE = [[-2.2, -1.04, 1.66, 0.03], [-1.98, -0.55, 1.98, 0.12], [-1.1, -0.34, 2.2, 0.3], [0.2, -0.4, 2.32, 0.42], [1.27, -0.2, 2.32, 0.5], [1.88, 0.52, 2.26, 0.62], [2.14, 1.5, 2.12, 0.66], [2.34, 2.5, 1.9, 0.5], [2.52, 3.25, 1.5, 0.28]]
const PAD = 0.21, SHELL = 0.15, SLOT = { t: 0.912, long: 0.5, r: 0.2 }
const path = new THREE.CatmullRomCurve3(LINE.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), side = new THREE.CatmullRomCurve3(LINE.map(([, , w, c]) => new THREE.Vector3(w, c, 0)), false, 'centripetal')
const LONG = path.getLength(), X = new THREE.Vector3(1, 0, 0)

/** A point of the sitting surface. `v`: -1 to 1 across, `t`: 0 to 1 along. */
const p = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), step = THREE.MathUtils.smoothstep
function flat(v, t, out) {
  const l = THREE.MathUtils.clamp(t - 0.03 * v * v * step(t, 0.7, 1) + 0.022 * v * v * step(1 - t, 0.75, 1), 0, 1) // both ends are a little rounded
  path.getPoint(l, p); side.getPoint(l, s); path.getTangent(l, n); n.cross(X)
  const lift = s.y * Math.abs(v) ** 2.6
  return out.set(v * s.x, p.y - n.y * lift, p.z - n.z * lift)
}
/** The corners are cut round: how much of the width is left at `t`. */
const trim = t => { const end = Math.min(t, 1 - t) * 6.2; return end < 1 ? 0.62 + 0.38 * Math.sqrt(1 - (1 - end) ** 2) : 1 }
/** The same, `off` towards the sitter, with `u` counted from edge to edge. */
function at(u, t, off, normal = new THREE.Vector3()) {
  const e = 0.004, v = u * trim(t), o = flat(v, t, new THREE.Vector3()), m = v > 0.99 ? -e : e, k = t > 0.985 ? -e : e
  a.copy(flat(v + m, t, a)).sub(o).multiplyScalar(Math.sign(m)); b.copy(flat(v, t + k, b)).sub(o).multiplyScalar(Math.sign(k)); normal.crossVectors(b, a).normalize()
  return o.addScaledVector(normal, off)
}
/** Rows lie closer together near both ends, where the outline turns. */
const row = f => f - Math.sin(f * Math.PI * 2) / (Math.PI * 2) * 0.86
/** A sheet of `cols` by `rows` over part of it. `off(u, t)`: how high above the line; `flip`: seen from behind. */
function sheet(cols, rows, u1, t0, t1, off, flip) {
  const pos = [], uv = [], index = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const u = (i / cols * 2 - 1) * u1, t = t0 + (t1 - t0) * (t0 ? j / rows : row(j / rows)), q = at(u, t, off(i / cols * 2 - 1, j / rows)); pos.push(...q); uv.push(q.x, t * LONG) }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * (cols + 1) + i, l = k + cols + 1; flip ? index.push(k, k + 1, l, k + 1, l + 1, l) : index.push(k, l, k + 1, k + 1, l, l + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals()
  return g
}

/* ---------- what can be sat on ---------- */

const VERMILION = 0xff4a1c
/** The shell: two skins, a round bead where they meet, and another one around the slot. */
function moulded(parts) {
  const material = new THREE.MeshStandardMaterial({ color: VERMILION, roughness: 0.4, side: THREE.DoubleSide, vertexColors: true }), mid = -PAD - SHELL / 2, slot = SLOT.t * LONG
  material.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSheet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheet = uv;')
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSheet;').replace('#include <map_fragment>', `if (vSheet.y > 0.0 && length(vec2(max(abs(vSheet.x) - ${SLOT.long.toFixed(3)}, 0.0), vSheet.y - ${slot.toFixed(4)})) < ${SLOT.r.toFixed(3)}) discard;`)
  }
  parts.put(material, sheet(22, 44, 1, 0, 1, () => -PAD)); parts.put(material, sheet(22, 44, 1, 0, 1, () => -PAD - SHELL, true))
  const rim = [], hole = [], N = 44, M = 14
  for (let j = 0; j < N; j++) rim.push(at(1, row(j / N), mid)); for (let i = 0; i < M; i++) rim.push(at(1 - i / M * 2, 1, mid)); for (let j = 0; j < N; j++) rim.push(at(-1, 1 - row(j / N), mid)); for (let i = 0; i < M; i++) rim.push(at(i / M * 2 - 1, 0, mid))
  const plain = g => { g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(-1), 2)); return g }
  parts.put(material, plain(along(rim, 0.115, 8, true)))
  const wide = at(1, SLOT.t, 0).x
  for (let i = 0; i < 28; i++) { const k = i / 28 * Math.PI * 2, x = Math.cos(k) * SLOT.r + Math.sign(Math.cos(k)) * SLOT.long, y = Math.sin(k) * SLOT.r; hole.push(at(x / wide, SLOT.t + y / LONG, mid)) }
  parts.put(material, plain(along(hole, 0.08, 7, true)))
}

const SEAMS = [0.2, 0.36, 0.52, 0.66]
/** The pad: wool over foam, sewn through across, with a stitched border. The thread and the weave are drawn by the material. */
function pad(parts) {
  const T0 = 0.05, T1 = 0.835, wide = 0.9, full = (T1 - T0) * LONG, seam = SEAMS.map(t => (t - T0) * LONG)
  const material = new THREE.MeshStandardMaterial({ color: 0xf5481f, roughness: 0.95, vertexColors: true })
  material.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pad; varying vec4 vPad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPad = pad;')
    q.fragmentShader = q.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec4 vPad; // across, along, how far from the side edge and from the ends
      float thread(float d, float run) { float w = fwidth(d), dash = smoothstep(0.0, 0.1, 0.33 - abs(fract(run * 8.0) - 0.5)); return (1.0 - smoothstep(0.007, 0.011 + w, abs(d))) * dash; }`)
      .replace('#include <map_fragment>', /* glsl */`
      vec2 th = vPad.xy * 24.0, fw = fwidth(th); float fine = 1.0 - smoothstep(0.35, 1.0, max(fw.x, fw.y));
      float over = step(0.5, fract((floor(th.x) + floor(th.y)) * 0.5)), yarn = mix(sin(fract(th.y) * 3.1416), sin(fract(th.x) * 3.1416), over);
      float fleck = fract(sin(dot(floor(th * vec2(0.34, 1.0)), vec2(12.99, 78.23))) * 43758.5);
      diffuseColor.rgb *= mix(0.94, 0.8 + 0.22 * yarn, fine) * (0.95 + 0.1 * fleck * fine);
      float d = 9.0; ${seam.map(y => `d = min(d, abs(vPad.y - ${y.toFixed(3)}));`).join(' ')}
      float hem = min(vPad.z, vPad.w), run = vPad.z < vPad.w ? vPad.y : vPad.x;
      diffuseColor.rgb *= 1.0 - 0.45 * exp(-d * d * 260.0) - 0.35 * smoothstep(0.1, 0.0, hem);
      float sewn = max(thread(d - 0.075, vPad.x), thread(hem - 0.17, run) * step(0.12, d));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.42, 0.24), sewn);`)
  }
  const cols = 24, rows = 78, sag = (v, d) => v * Math.sqrt(1 - (1 - Math.min(1, Math.max(0, d) / v * 0.9)) ** 2) / v
  const width = t => at(1, t, 0).x * wide
  const g = sheet(cols, rows, wide, T0, T1, (i, j) => {
    const t = T0 + (T1 - T0) * j, edge = Math.min((1 - Math.abs(i)) * width(t), j * full, (1 - j) * full), d = Math.min(...seam.map(y => Math.abs(j * full - y)))
    return -PAD - 0.01 + (PAD + 0.04) * sag(0.3, edge) * (1 - 0.42 * Math.exp(-((d / 0.13) ** 2)))
  })
  const info = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const u = i / cols * 2 - 1, w = width(T0 + (T1 - T0) * j / rows); info.push(u * w, j / rows * full, (1 - Math.abs(u)) * w, Math.min(j / rows, 1 - j / rows) * full) }
  const m = new THREE.Mesh(g, material); g.setAttribute('pad', new THREE.Float32BufferAttribute(info, 4)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3))
  m.castShadow = m.receiveShadow = true
  return m
}

/* ---------- what holds it ---------- */

const ALU = 0xd4d1c9, BLACK = 0x231e1c
/** A leg of the star: it grows thinner and falls towards its end, and its back is round. */
function leg(from, to, y0, y1) {
  const N = 9, line = [[-1, -0.5], [-1, -0.05], [-0.82, 0.24], [-0.45, 0.44], [0, 0.5], [0.45, 0.44], [0.82, 0.24], [1, -0.05], [1, -0.5]], K = line.length, pos = [], index = []
  for (let i = 0; i <= N; i++) { const f = i / N, x = from + (to - from) * f, y = y0 + (y1 - y0) * f ** 1.5, w = 0.25 - 0.09 * f, h = 0.42 - 0.2 * f; for (const [z, k] of line) pos.push(x, y + k * h, z * w) }
  for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const q = i * K + k, r = q + K; index.push(q, q + 1, r, q + 1, r + 1, r) }
  const under = pos.length / 3; for (let i = 0; i <= N; i++) for (const k of [0, K - 1]) pos.push(...pos.slice((i * K + k) * 3, (i * K + k) * 3 + 3))
  for (let i = 0; i < N; i++) { const q = under + i * 2; index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals()
  return g
}

/** `turning`: what goes round with the sitter, origin on the seat. `standing`: the star on the floor. */
export function buildChair() {
  const dark = satin(), bright = metal(), top = createParts(), foot = createParts(), down = FLOOR + 0.05 - SEAT[1], roll = dice(9) // the castors stand on the rug
  moulded(top)

  // the tilt: a plate, a cast box that grows narrower towards the back, a knob for its spring, and a lever on either side
  const base = -0.4 - PAD - SHELL
  top.box(dark, [1.9, 0.09, 1.7], { at: [0, base - 0.05, 0.1], r: 0.03, tint: BLACK })
  for (const [x, z] of [[-0.78, -0.55], [0.78, -0.55], [-0.78, 0.75], [0.78, 0.75]]) top.put(bright, spun([[0, 0], [0.075, 0], [0.09, 0.02], [0.09, 0.04], [0, 0.04]], 12), { at: [x, base - 0.13, z], tint: ALU })
  top.box(dark, [1.02, 0.4, 1.5], { at: [0, base - 0.28, 0.12], r: 0.09, tint: BLACK }); top.box(dark, [0.72, 0.2, 0.9], { at: [0, base - 0.56, 0.05], r: 0.07, tint: BLACK })
  top.put(dark, spun([[0, 0], [0.2, 0], [0.24, 0.03], [0.24, 0.3], [0.2, 0.34], [0, 0.34]], 14), { at: [0, base - 0.3, -0.6], turn: [-90, 0, 0], tint: 0x2f2926 })
  for (const k of [-1, 1]) {
    top.pipe(bright, [[k * 0.48, base - 0.26, 0.42], [k * 1.2, base - 0.27, 0.46], [k * 1.72, base - 0.2, 0.52], [k * 2.05, base - 0.17, 0.55]], 0.05, { tint: ALU, sides: 8 })
    top.box(dark, [0.5, 0.09, 0.24], { at: [k * 2.2, base - 0.165, 0.565], turn: [0, -k * 5, k * 4], r: 0.035, tint: BLACK })
  }
  top.put(dark, spun([[0.15, 0], [0.24, 0], [0.26, 0.03], [0.26, 0.3], [0.15, 0.32]], 22), { at: [0, base - 0.92, 0], tint: BLACK })

  // the gas spring: a bright rod in a sleeve of three
  const hub = down + 1.06
  foot.rod(bright, 0.15, 1.5, { at: [0, hub + 2, 0], seg: 20, open: true, tint: 0xe6e4de })
  foot.put(dark, spun([[0.33, 0], [0.33, 0.62], [0.3, 0.66], [0.28, 0.66], [0.28, 1.1], [0.25, 1.14], [0.23, 1.14], [0.23, 1.5], [0.2, 1.54], [0.15, 1.54]], 26), { at: [0, hub + 0.1, 0], tint: BLACK })
  foot.put(bright, spun([[0, -0.3], [0.38, -0.3], [0.44, -0.24], [0.46, 0.06], [0.42, 0.17], [0.34, 0.22], [0.32, 0.22]], 30), { at: [0, hub, 0], tint: ALU })
  for (let i = 0; i < 5; i++) {
    const turn = new THREE.Matrix4().makeRotationY(i / 5 * Math.PI * 2 + 0.35), r = 2.62
    foot.put(bright, leg(0.36, r, hub, down + 0.76), { matrix: turn, tint: ALU })
    foot.put(bright, spun([[0, -0.13], [0.15, -0.13], [0.17, -0.1], [0.17, 0.08], [0.13, 0.13], [0, 0.14]], 16), { at: [r, down + 0.76, 0], matrix: turn, tint: ALU })
    // the castor swings behind its pin, and every one has stopped at another angle
    const own = turn.clone().multiply(new THREE.Matrix4().makeTranslation(r, down, 0)).multiply(new THREE.Matrix4().makeRotationY(roll() * 6.28))
    foot.rod(dark, 0.06, 0.24, { at: [0, 0.54, 0], matrix: own, seg: 10, tint: BLACK })
    for (const k of [-1, 1]) foot.put(dark, spun([[0, 0.015], [0.1, 0.015], [0.12, 0], [0.19, 0], [0.21, 0.025], [0.255, 0.035], [0.27, 0.06], [0.27, 0.12], [0.255, 0.145], [0, 0.145]], 20), { at: [0.1, 0.27, k * 0.2], turn: [k * -90, 0, 0], matrix: own, tint: 0x3a3330 })
    foot.put(dark, spun([[0.25, -0.17], [0.29, -0.17], [0.31, -0.14], [0.31, 0.14], [0.29, 0.17], [0.25, 0.17]], 14, 150), { at: [0.1, 0.27, 0], turn: [90, 0, 0], matrix: own.clone().multiply(new THREE.Matrix4().makeTranslation(0.1, 0.27, 0)).multiply(new THREE.Matrix4().makeRotationZ(0.35)).multiply(new THREE.Matrix4().makeTranslation(-0.1, -0.27, 0)), tint: BLACK })
  }
  const turning = top.build(); turning.add(pad())
  return { turning, standing: foot.build() }
}
