// The rug: a UV grid, the chequered picture that everybody who works in 3D puts on a model to see how its surface runs, knotted in wool.
// The pile leans one way. A hand that strokes it leaves a trace that slowly fades, and at a tap the nearest corner flips up and falls flat again.
import * as THREE from 'three'
import { calm, clamp } from '../../gl/engine.js'
import { spring, touchAt } from '../craft.js'
import { shared } from '../room/contact.js'
import { dice } from '../room/parts.js'

const W = 13.5, D = 8.5, CELL = 1.25, EDGE = 0.5, THICK = 0.06, COLS = 54, ROWS = 34
const LIGHT = 0xd1c9ba, DEEP = 0xa9a194, NAVY = 0x2b3658
/** The cells with a colour, as on every such grid: [column from the left, row from the back, colour]. */
const COLOURS = [[1, 4, 0x2f4a8c], [0, 1, 0x7fa3b0], [8, 4, 0x2f4a8c], [6, 5, 0x74876f], [9, 1, 0x7fa3b0], [2, 0, 0x74876f], [3, 5, 0x7fa3b0]]
const TRACE = [90, 57] // how fine the traces of the hand are

/** Everything lies flat at first: [x, height, z], and `kind`: 0 the pile, 1 its edge, 2 a tassel. */
function weave() {
  const at = [], kind = [], index = [], roll = dice(23)
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) { at.push((i / COLS - 0.5) * W, THICK, (j / ROWS - 0.5) * D); kind.push(0) }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = j * (COLS + 1) + i, b = a + COLS + 1; index.push(a, b, a + 1, a + 1, b, b + 1) }
  // the edge, all the way round
  const ring = []; for (let i = 0; i < COLS; i++) ring.push([i, ROWS]); for (let j = ROWS; j > 0; j--) ring.push([COLS, j]); for (let i = COLS; i > 0; i--) ring.push([i, 0]); for (let j = 0; j < ROWS; j++) ring.push([0, j])
  const from = at.length / 3; for (const [i, j] of ring) for (const y of [THICK, 0]) { at.push((i / COLS - 0.5) * W, y, (j / ROWS - 0.5) * D); kind.push(1) }
  ring.forEach((_, k) => { const a = from + k * 2, b = from + (k + 1) % ring.length * 2; index.push(a, a + 1, b, b, a + 1, b + 1) })
  // tassels at both ends: three threads each, tied where they leave the edge, and none of them lies quite like the next
  for (const s of [-1, 1]) for (let z = -D / 2 + 0.07; z < D / 2; z += 0.155) for (let k = -1; k <= 1; k++) {
    const x = s * W / 2, long = 0.4 + roll() * 0.12, turn = k * 0.13 + (roll() - 0.5) * 0.22, w = 0.024, n = at.length / 3, bend = (roll() - 0.5) * 0.12
    for (const [f, h, r] of [[0, 0.036, w * 0.8], [0.35, 0.05, w * 1.15], [1, 0.012, w * 0.7]]) for (const q of [-1, 0, 1]) { at.push(x + s * f * long, q ? 0.004 : h, z + k * 0.03 + Math.sin(turn) * f * long + bend * f * f + q * r); kind.push(2) }
    for (let f = 0; f < 2; f++) for (let q = 0; q < 2; q++) { const a = n + f * 3 + q, b = a + 3; s > 0 ? index.push(a, a + 1, b, a + 1, b + 1, b) : index.push(a, b, a + 1, a + 1, b, b + 1) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('rest', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(index); g.computeVertexNormals()
  return g
}

/** `trace`: which way the hand has pushed the pile. `at`: where in the room the rug lies. */
function wool(trace, at) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), rgb = hex => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})` }
  m.userData.noShadow = true // the floor's soft shadows are looked up as if it were not there, and shown on it
  m.onBeforeCompile = s => {
    s.uniforms.trace = { value: trace }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute float kind; varying vec3 vRest; varying float vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest; vKind = kind;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      uniform sampler2D trace; varying vec3 vRest; varying float vKind;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), f.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + 1.0), f.x), f.y); }
      vec2 lean; // which way the pile leans here`)
      .replace('#include <map_fragment>', /* glsl */`
      vec2 at = vRest.xz, half2 = vec2(${(W / 2).toFixed(3)}, ${(D / 2).toFixed(3)});
      // knots: in rows, and every one a little different
      vec2 knot = at * vec2(12.0, 14.0); knot.x += step(1.0, mod(knot.y, 2.0)) * 0.5; vec2 id = floor(knot), in1 = fract(knot) - 0.5, fw = fwidth(knot);
      float fine = 1.0 - smoothstep(0.4, 1.2, max(fw.x, fw.y)), one = chance(id);
      // up close the knots do not know about straight lines: every edge of a colour wanders a little
      vec2 q = at + (vec2(one, chance(id + 7.0)) - 0.5) * 0.045 * fine, grid = q / ${CELL.toFixed(3)} + vec2(5.0, 3.0), cell = floor(grid), soft = fwidth(at) / ${CELL.toFixed(3)} + 0.004;
      vec2 wave = clamp((abs(fract(grid * 0.5) - 0.5) - 0.25) / soft * 2.0, -0.5, 0.5); // below 0 in one column, above it in the next, and soft in between
      vec3 yarn = mix(${rgb(LIGHT)}, ${rgb(DEEP)}, 0.5 + 2.0 * wave.x * wave.y);
      ${COLOURS.map(([a, b, c]) => `{ vec2 d = smoothstep(vec2(0.5) + soft * 0.5, vec2(0.5) - soft * 0.5, abs(grid - vec2(${a}.5, ${b}.5))); yarn = mix(yarn, ${rgb(c)}, d.x * d.y); }`).join('\n      ')}
      // the border is woven flat: a line, a band of slanting threads, and a binding
      vec2 rim = half2 - abs(at); float edge = min(rim.x, rim.y), run = rim.x < rim.y ? at.y : at.x, blur = max(fwidth(at.x), fwidth(at.y)) * 0.6 + 0.002, twill = fract((run + edge * 1.2) * 7.0), few = 1.0 - smoothstep(0.25, 0.7, fwidth(run) * 7.0);
      vec3 band = mix(${rgb(LIGHT)}, ${rgb(NAVY)}, mix(0.4, smoothstep(0.5, 0.62, twill) * smoothstep(1.0, 0.88, twill), few) * 0.8);
      yarn = mix(yarn, ${rgb(LIGHT)}, 1.0 - smoothstep(${EDGE.toFixed(3)} - blur, ${EDGE.toFixed(3)} + blur, edge)); yarn = mix(yarn, band, 1.0 - smoothstep(0.38 - blur, 0.38 + blur, edge)); yarn = mix(yarn, ${rgb(LIGHT)}, 1.0 - smoothstep(0.15 - blur, 0.15 + blur, edge)); yarn = mix(yarn, ${rgb(NAVY)}, 1.0 - smoothstep(0.07 - blur, 0.07 + blur, edge));
      bool flat1 = edge < ${EDGE.toFixed(3)};
      vec4 hand = texture2D(trace, at / vec2(${W.toFixed(3)}, ${D.toFixed(3)}) + 0.5);
      lean = vec2(0.12, 0.3) + (vec2(cloud(at * 0.9), cloud(at * 0.9 + 9.0)) - 0.5) * 0.5 + (hand.xy * 2.0 - 1.0) * 2.4; // it was walked over, and stroked
      if (vKind > 1.5) { yarn = ${rgb(LIGHT)}; lean = vec2(0.0); }
      float round1 = 1.0 - dot(in1, in1) * 1.5;
      yarn *= 1.0 + ((one - 0.5) * 0.18 + (round1 - 0.75) * 0.4) * fine * step(vKind, 0.5) * (flat1 ? 0.35 : 1.0);
      // pile that leans towards the eye shows its dark insides, and the backs of its threads when it leans away
      vec3 eye = normalize(cameraPosition - vRest - vec3(${at.map(n => n.toFixed(3)).join(', ')}));
      yarn *= 1.0 - 0.22 * dot(lean, eye.xz) * step(vKind, 0.5) * (flat1 ? 0.2 : 1.0);
      if (!gl_FrontFacing) yarn = ${rgb(0xb7a88f)} * (0.9 + 0.2 * step(0.5, fract(at.x * 6.0)) * step(0.5, fract(at.y * 6.0)));
      diffuseColor.rgb = yarn;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vKind < 0.5) normal = normalize(normal + (viewMatrix * vec4(lean.x, 0.0, lean.y, 0.0)).xyz * 0.16 * (gl_FrontFacing ? 1.0 : -1.0));')
  }
  if (shared) { m.aoMap = shared.texture }
  return m
}

export default async ({ place, calm: still = calm }) => {
  const [TX, TZ] = TRACE, field = new Float32Array(TX * TZ * 2), px = new Uint8Array(TX * TZ * 4).fill(128), trace = new THREE.DataTexture(px, TX, TZ)
  trace.minFilter = trace.magFilter = THREE.LinearFilter; trace.needsUpdate = true
  const g = weave(), material = wool(trace, place.at), mesh = new THREE.Mesh(g, material), rest = g.attributes.rest.array, pos = g.attributes.position
  mesh.receiveShadow = true; mesh.castShadow = true
  if (shared) { // where on the picture of soft shadows it lies: it is on the floor, so it borrows the floor's
    const flat = new THREE.BufferGeometry(), a = new Float32Array(rest); for (let i = 0; i < a.length; i += 3) { a[i] += place.at[0]; a[i + 1] = place.at[1]; a[i + 2] += place.at[2] }
    flat.setAttribute('position', new THREE.BufferAttribute(a, 3)); shared.uv(flat, 'floor'); g.setAttribute('uv1', flat.attributes.uv1)
  }
  const object = new THREE.Group(); object.add(mesh)
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.8, D).rotateX(-Math.PI / 2)); hit.position.y = THICK; hit.visible = false

  /* ---------- a corner that flips ---------- */
  const flips = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => ({ sx, sz, lift: spring(1.05, 0.34), hold: 0 }))
  const R = 0.5 // how tightly it rolls
  function bend() {
    const a = pos.array; a.set(rest)
    for (const { sx, sz, lift } of flips) {
      if (lift.x < 0.002) continue
      const far = lift.x * 2.3, dx = sx * 0.78, dz = sz * 0.626, edge = W / 2 * 0.78 + D / 2 * 0.626 - far, most = 0.4 + lift.x * 2.1 // beyond this line it leaves the floor, up to this angle. Just short of his shoes
      for (let i = 0; i < a.length; i += 3) {
        const d = rest[i] * dx + rest[i + 2] * dz - edge; if (d <= 0) continue
        const t = Math.min(d / R, most), over = d - t * R, h = rest[i + 1], along = Math.sin(t) * R + Math.cos(t) * over - Math.sin(t) * h - d, up = (1 - Math.cos(t)) * R + Math.sin(t) * over + Math.cos(t) * h
        a[i] += dx * along; a[i + 2] += dz * along; a[i + 1] = up
      }
    }
    pos.needsUpdate = true; g.computeVertexNormals()
  }

  /* ---------- the hand ---------- */
  let last = null, warm = 0, moving = false
  function stroke(p, vx, vz, r = 0.75, k = 1) {
    const cx = (p.x / W + 0.5) * TX - 0.5, cz = (p.z / D + 0.5) * TZ - 0.5, rx = r / W * TX, rz = r / D * TZ
    for (let j = Math.max(0, Math.floor(cz - rz)); j <= Math.min(TZ - 1, cz + rz); j++) for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(TX - 1, cx + rx); i++) {
      const q = 1 - ((i - cx) / rx) ** 2 - ((j - cz) / rz) ** 2; if (q <= 0) continue
      const o = (j * TX + i) * 2, w = q * k; field[o] += (vx - field[o]) * w; field[o + 1] += (vz - field[o + 1]) * w
    }
    warm = 9
  }
  const point = st => touchAt(st, mesh, [0, 1, 0], [0, THICK, 0])
  return {
    object, hit,
    tap(_, st) {
      const p = point(st); if (!p) return true
      if (still) return true
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; stroke({ x: p.x + Math.cos(a) * 0.8, z: p.z + Math.sin(a) * 0.8 }, Math.cos(a), Math.sin(a), 0.5, 0.8) } // the pile parts around the finger
      const f = flips.reduce((a, b) => (Math.hypot(b.sx * W / 2 - p.x, b.sz * D / 2 - p.z) < Math.hypot(a.sx * W / 2 - p.x, a.sz * D / 2 - p.z) ? b : a))
      f.lift.to = 1; f.hold = 0.42; moving = true
      return true
    },
    update(st) {
      const { dt } = st
      if (st.over && !still && !st.portrait) {
        const p = point(st)
        if (p && last) { const x = p.x - last.x, z = p.z - last.z, l = Math.hypot(x, z); if (l > 0.02 && l < 4) { const n = Math.ceil(l / 0.3); for (let i = 1; i <= n; i++) stroke({ x: last.x + x * i / n, z: last.z + z * i / n }, x / l * 0.9, z / l * 0.9, 0.7, 0.5); last = p } } else last = p
      } else last = null
      if (warm > 0) {
        warm -= dt; const k = warm <= 0 ? 0 : Math.exp(-dt * 0.38)
        for (let i = 0; i < field.length; i++) field[i] *= k
        for (let i = 0; i < field.length; i += 2) { px[i * 2] = 128 + clamp(field[i], -1, 1) * 127; px[i * 2 + 1] = 128 + clamp(field[i + 1], -1, 1) * 127 }
        trace.needsUpdate = true
      }
      if (!moving) return false
      moving = false
      for (const f of flips) {
        if (f.hold > 0 && (f.hold -= dt) <= 0) f.lift.to = 0
        f.lift.step(dt); if (f.lift.x < 0) { f.lift.x = 0; f.lift.v *= -0.22 }
        if (f.hold > 0 || !f.lift.still) moving = true
      }
      bend()
      return true
    },
  }
}
