// What the saw went through: solid ink, and on it, in chalk, how the building is made. Floors, walls and roof with their layers, the footings, the earth it stands in.
// The lines have a width in the building, not on the screen. A line thinner than a pixel gets fainter instead, so from afar the details turn into a grey tone, and they come out as the camera gets near.
import * as THREE from 'three'
import { BUILT, LIFT, OUT, PASSAGE, ROOM, TEETH } from '../layout.js'

const { w, h, d } = ROOM, F = d / 2, storey = h + BUILT.slab, eave = storey + h, WALLS = [-1, 0, 1, 2].map(i => i * (w + BUILT.between)) // the middle of every partition
const INK = 0x120806, CHALK = 0xfff8ed, WIDE = 900, DEEP = 260 // the earth goes on beyond every screen
const THICK = 0.55, HOOD = 93 // of the glass and its frame; how high the outer walls go
const [P0, P1] = LIFT.shaft
/** The same chances every time, or the drawing would change with every visit. */
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** The ink: one flat outline after the other, in x and y. */
function masses() {
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], out = OUT.left + BUILT.outer
  const all = [
    [[-WIDE, 0], [-WIDE, -DEEP], [WIDE, -DEEP], [WIDE, 0], [P1, 0], [P1, -LIFT.pit], [P0, -LIFT.pit], [P0, 0]],
    box(OUT.left, h, P0, storey), box(OUT.left, PASSAGE.h, out, HOOD), box(OUT.bay[1], 0, OUT.right, HOOD + 1), box(OUT.left - 0.5, HOOD - 0.7, out + 0.3, HOOD), box(OUT.bay[1] - 0.3, HOOD + 0.3, OUT.right + 0.5, HOOD + 1),
  ]
  for (const x of WALLS) for (const y of [0, storey]) all.push(box(x - BUILT.between / 2, y + PASSAGE.h, x + BUILT.between / 2, y + h))
  TEETH.forEach((t, k) => {
    const next = TEETH[k + 1], [fx, fy] = t.foot, [hx, hy] = t.head
    all.push([[hx - 0.7, hy - 0.7], [hx + 0.6, hy - 0.7], [hx + 0.6, hy - 0.35], [t.b, t.low], [t.b, t.low + 2.7], [hx - 0.7, hy + 2.6]], [[fx, fy - 0.2], [fx + THICK, fy - 0.2], [hx + THICK, hy], [hx, hy]])
    if (next) all.push([[t.b, eave], [next.a, eave], [next.a, next.foot[1] + 0.3], [next.a - 0.45, next.foot[1] + 0.3], [next.a - 0.45, eave + 2.2], [t.b + 0.45, eave + 2.2], [t.b + 0.45, t.low + 2.7], [t.b, t.low + 2.7]]) // the valley, with its gutter
  })
  return all
}

/** The ground on either side, as deep as the house: who comes out of it has something to stand on. One with the cut earth, whose edge is the line in front. */
function ground(ink) {
  const p = [...ink.attributes.position.array], idx = [...ink.index.array]
  for (const [a, b] of [[-WIDE, OUT.left], [OUT.right, WIDE]]) { const n = p.length / 3; p.push(a, 0, 0, b, 0, 0, b, 0, -d, a, 0, -d); idx.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  ink.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ink.setIndex(idx); ink.computeBoundingSphere()
}

/** The chalk: x, y, x, y, width. */
function strokes() {
  const out = [], rand = rng(7), FINE = 0.05, THIN = 0.075, MID = 0.13, BOLD = 0.24
  const line = (pts, wide, close) => { for (let i = 0; i < pts.length - (close ? 0 : 1); i++) out.push(...pts[i], ...pts[(i + 1) % pts.length], wide) }
  const box = (x0, y0, x1, y1, wide) => line([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], wide, true)
  const ring = (x, y, r, wide, n = 10) => line(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r]), wide, true)
  /** Slanting lines in a rectangle. `lean`: 1 = to the right. They are the same lines everywhere, so that parts side by side look like one. */
  const hatch = (x0, y0, x1, y1, gap, wide, lean = 1) => {
    const tall = y1 - y0, zero = lean > 0 ? y0 : -y1
    for (let x = Math.ceil((x0 - tall - zero) / gap) * gap + zero; x < x1; x += gap) {
      const a = Math.max(x, x0), b = Math.min(x + tall, x1)
      if (b > a) line(lean > 0 ? [[a, y0 + a - x], [b, y0 + b - x]] : [[a, y1 - (a - x)], [b, y1 - (b - x)]], wide)
    }
  }
  /** A strip with layers, from `a` to `b`; `t`: measured from its left side, looking along it. */
  const strip = (a, b, plumb) => { // `plumb`: a slope whose ends are cut upright
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = plumb ? (s, t) => [a[0] + u[0] * s, a[1] + u[1] * s - t / u[0]] : (s, t) => [a[0] + u[0] * s + u[1] * t, a[1] + u[1] * s - u[0] * t]
    return {
      l, at,
      run: (t, wide, from = 0, to = l) => line([at(from, t), at(to, t)], wide),
      across: (s, t0, t1, wide) => line([at(s, t0), at(s, t1)], wide),
      /** Insulation: a soft wave from side to side. */
      wool(t0, t1, wide, from = 0, to = l) { const n = Math.round((to - from) / 0.55), pts = []; for (let i = 0; i <= n; i++) { const e = i % 4; pts.push(at(from + (to - from) * i / n, e === 0 ? t0 + 0.08 : e === 2 ? t1 - 0.08 : (t0 + t1) / 2)) } line(pts, wide) },
      studs(t0, t1, gap, size, wide) { for (let s = gap / 2; s < l; s += gap) { const p = [at(s, t0), at(s + size, t0), at(s + size, t1), at(s, t1)]; line(p, wide, true); line([p[0], p[2]], FINE); line([p[1], p[3]], FINE) } },
    }
  }

  // the floor between the storeys: boards, screed with the heating in it, felt, a slab with hollows
  const upper = strip([OUT.left + BUILT.outer, storey], [P0, storey])
  for (const [t, wide] of [[0.32, THIN], [1.12, THIN], [1.6, THIN], [3.3, FINE]]) upper.run(t, wide)
  for (let x = OUT.left + BUILT.outer + 1.6; x < P0 - 0.6; x += 2.2) ring(x, storey - 0.74, 0.19, FINE, 8)
  upper.wool(1.12, 1.6, FINE)
  for (let x = OUT.left + BUILT.outer + 1.1; x < P0 - 0.8; x += 1.76) ring(x, storey - 2.46, 0.57, THIN)
  for (let s = 14; s < upper.l; s += 17.6) upper.across(s, 1.6, 3.3, THIN)
  line([[P0 - 0.35, h + 0.3], [P0 - 0.35, storey - 0.3]], MID)

  // the ground floor, and what it lies on, up to the pit of the lift
  const from = OUT.left, to = P0 - 1.4, low = strip([from, 0], [to, 0]), feet = [[OUT.left + 2, 2], ...WALLS.map(x => [x, 1.2])] // the footings: the middle of the wall on each, and half its width
  for (const [t, wide] of [[0.32, THIN], [1.12, THIN], [2.1, THIN], [4.3, MID]]) low.run(t, wide)
  low.wool(1.12, 2.1, FINE); hatch(from, -4.3, to, -2.1, 1.5, FINE)
  for (let x = from + 5.6; x < to - 0.6; x += 2.2) ring(x, -0.74, 0.19, FINE, 8)
  for (let x = from + 0.5; x < to - 0.4; x += 0.55 + rand() * 0.75) { const r = 0.16 + rand() * 0.3, y = -4.75 - rand() * 1.1; if (!feet.some(([v, half]) => Math.abs(v - x) < half + r + 0.1)) ring(x, y, r, FINE, 6) } // gravel
  for (const [x, half] of feet) {
    line([[x - half, -4.3], [x - half, -6.6], [x - half - 2.6, -6.6], [x - half - 2.6, -8.8], [x + half + 2.6, -8.8], [x + half + 2.6, -6.6], [x + half, -6.6], [x + half, -4.3]], MID)
    hatch(x - half - 2.6, -8.8, x + half + 2.6, -6.6, 0.9, FINE); hatch(x - half, -6.6, x + half, -4.3, 0.9, FINE)
  }
  // the pit: a tub of concrete, and the outer wall stands on its edge
  const toe = OUT.right + 2.6, sole = -8.8
  line([[to, -0.1], [to, sole], [toe, sole], [toe, -6.6], [OUT.right, -6.6], [OUT.right, -0.1], [P1, -0.1]], MID)
  hatch(to, -LIFT.pit, P0, -0.1, 0.9, FINE); hatch(to, sole, P1, -LIFT.pit, 0.9, FINE); hatch(P1, sole, toe, -6.6, 0.9, FINE); hatch(P1, -6.6, OUT.right, -0.1, 0.9, FINE)
  // the ground itself: a firm line on top, tufts of short strokes under it
  line([[-WIDE, -0.16], [OUT.left - 0.2, -0.16]], BOLD); line([[OUT.right + 0.2, -0.16], [WIDE, -0.16]], BOLD)
  const earth = (x, y, n = 4) => { for (let i = 0; i < n; i++) { const l = 1 + rand() * 1.1; line([[x + i * 0.72, y], [x + i * 0.72 - l, y - l]], i % 2 ? FINE : THIN) } }
  for (let x = -WIDE / 2; x < WIDE / 2; x += 4.2 + rand() * 3.4) if (x < OUT.left - 5 || x > OUT.right + 3) earth(x, -0.3 - (rand() > 0.6 ? 2.4 + rand() * 2 : 0))
  for (let x = OUT.left; x < P0 - 4; x += 6 + rand() * 6) if (!WALLS.concat(OUT.left + 2).some(v => Math.abs(v - x) < 7)) earth(x, -6.6 - rand() * 0.8, 3)
  ring(OUT.left + 15, -7.5, 0.95, THIN, 16); ring(OUT.left + 15, -7.5, 0.7, FINE, 16) // a drain

  // partitions: two boards on either side of the studs, and a steel box over the way through
  for (const x of WALLS) for (const y of [0, storey]) {
    const s = strip([x - 1.2, y + PASSAGE.h + 3], [x - 1.2, y + h])
    for (const t of [0.28, 0.56, 1.84, 2.12]) s.run(t, t === 0.56 || t === 1.84 ? THIN : FINE)
    s.wool(0.56, 1.84, FINE); box(x - 0.85, y + PASSAGE.h + 0.75, x + 0.85, y + PASSAGE.h + 2.7, THIN)
    line([[x - 0.85, y + PASSAGE.h + 0.75], [x + 0.85, y + PASSAGE.h + 2.7]], FINE); line([[x + 0.85, y + PASSAGE.h + 0.75], [x - 0.85, y + PASSAGE.h + 2.7]], FINE)
  }
  // outer walls: render, insulation, blocks, plaster
  for (const [x, y0, y1, s] of [[OUT.left, PASSAGE.h + 3, HOOD - 1, 1], [OUT.right, 0.3, HOOD, -1]]) {
    const at = t => x + t * s
    for (const [t, wide] of [[0.34, THIN], [1.7, THIN], [3.6, THIN]]) line([[at(t), y0], [at(t), y1]], wide)
    const v = strip([at(0.34), y0], [at(0.34), y1]); v.wool(0, 1.36 * s, FINE)
    for (let y = y0; y < y1 - 1; y += 2.35) { line([[at(1.7), y], [at(3.6), y]], THIN); hatch(Math.min(at(1.7), at(3.6)), y, Math.max(at(1.7), at(3.6)), Math.min(y1, y + 2.35), 0.95, FINE, y / 2.35 % 2 < 1 ? 1 : -1) }
  }
  box(OUT.left + 1.1, PASSAGE.h + 0.75, OUT.left + 3.4, PASSAGE.h + 2.7, THIN); line([[OUT.left + 1.1, PASSAGE.h + 0.75], [OUT.left + 3.4, PASSAGE.h + 2.7]], FINE); line([[OUT.left + 3.4, PASSAGE.h + 0.75], [OUT.left + 1.1, PASSAGE.h + 2.7]], FINE)

  // the roof: sheet, battens, insulation, rafters across, boards; the glass and the gutters
  TEETH.forEach((t, k) => {
    const [hx, hy] = t.head, [fx, fy] = t.foot, s = strip([hx - 0.6, hy + 2.5], [t.b, t.low + 2.66], true)
    s.run(0.2, MID); s.run(0.62, THIN); s.run(1.95, THIN)
    s.wool(0.62, 1.95, FINE, 1); s.studs(0.72, 1.85, 6.6, 0.8, THIN)
    line([[fx + THICK / 2, fy + 0.3], [hx + THICK / 2, hy - 0.4]], THIN)
    const next = TEETH[k + 1]
    if (!next) return
    const x = (t.b + next.a) / 2
    line([[t.b + 0.25, t.low + 2.5], [t.b + 0.25, eave + 2], [next.a - 0.25, eave + 2], [next.a - 0.25, next.foot[1]]], THIN)
    box(x - 0.75, eave + 0.3, x + 0.75, eave + 1.75, THIN); line([[x - 0.75, eave + 0.3], [x + 0.75, eave + 1.75]], FINE); line([[x + 0.75, eave + 0.3], [x - 0.75, eave + 1.75]], FINE)
  })
  return new Float32Array(out)
}

/** Back: the mass in ink with the drawing on it. */
export function section() {
  const ink = new THREE.ShapeGeometry(masses().map(p => new THREE.Shape(p.map(q => new THREE.Vector2(...q)))))
  ink.deleteAttribute('uv'); ink.deleteAttribute('normal')
  ground(ink)
  const data = strokes(), lines = new THREE.InstancedBufferGeometry(), all = new THREE.InstancedInterleavedBuffer(data, 5)
  lines.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); lines.setIndex([0, 1, 2, 0, 2, 3])
  lines.setAttribute('seg', new THREE.InterleavedBufferAttribute(all, 4, 0)); lines.setAttribute('wide', new THREE.InterleavedBufferAttribute(all, 1, 4)); lines.instanceCount = data.length / 5
  const high = { value: 900 }
  const chalk = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { high, tint: { value: new THREE.Color(CHALK) } },
    vertexShader: /* glsl */`
      attribute vec4 seg; attribute float wide; uniform float high; varying float side, reach, full;
      void main() {
        vec2 way = normalize(seg.zw - seg.xy), at = mix(seg.xy, seg.zw, position.x);
        vec4 p = modelViewMatrix * vec4(at, 0.0, 1.0);
        float k = projectionMatrix[1][1] * high * 0.5 / max(0.001, -p.z), px = wide * k; // pixels to a unit, here
        reach = max(px, 1.0) * 0.5; full = min(1.0, px * 1.15); side = position.y * (reach + 0.5);
        at += (vec2(-way.y, way.x) * side + way * (position.x * 2.0 - 1.0) * reach * 0.5) / k;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 tint; varying float side, reach, full;
      void main() { gl_FragColor = vec4(tint, full * clamp(reach + 0.5 - abs(side), 0.0, 1.0)); if (gl_FragColor.a < 0.004) discard;
        #include <colorspace_fragment>
      }`,
  })
  const object = new THREE.Group(), mass = new THREE.Mesh(ink, new THREE.MeshBasicMaterial({ color: INK, toneMapped: false })), drawing = new THREE.Mesh(lines, chalk)
  mass.position.z = F; drawing.position.z = F + 0.03; drawing.frustumCulled = false; drawing.renderOrder = 2
  drawing.onBeforeRender = r => { high.value = r.domElement.height } // a pixel is one of the picture's, not one of the page's
  object.add(mass, drawing)
  return object
}
