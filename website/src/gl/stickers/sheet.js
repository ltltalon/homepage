// The backing paper the stickers come on. On a wide screen it hangs into the picture from above; on a phone it is a band across the screen.
// Taking a sticker leaves its cut outline behind.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ART } from './art.js'

/** `w`, `h`: the part with stickers on it. `at`: [x, y, turn, size] of each, from the middle of that part. `past`: how far the paper goes on, to [the sides, the top, the bottom]. */
const SHEETS = {
  tall: {
    w: 4.4, h: 6.3, past: [0, 6, 0], undo: [-1.62, -2.92],
    at: {
      talon: [1.05, -2.57, 0, 0.79], tree: [1.16, 1.01, -0.12, 0.84], skyline: [-0.86, 2.52, -0.09, 0.79], loop: [-0.43, -1.87, -0.06, 0.84],
      note: [-1.37, 1.22, 0.07, 0.84], scale: [-1.4, -1.27, 0.03, 0.94], sketch: [-0.96, -0.21, 0.02, 0.84], water: [1.05, -1.58, 0.04, 0.84],
      axon: [1.18, 2.36, -0.12, 0.84], plan: [0.9, -0.36, -0.09, 0.84], pit: [-1.48, -2.29, -0.04, 0.94], site: [0.03, 1.5, 0.06, 0.84],
    },
    // it hangs: a little rounded from side to side, and the lower edge comes forward
    rise: (x, y) => 0.035 * x * x + 0.45 * Math.exp(-(y + 3.15) / 0.42),
  },
  wide: {
    w: 3.9, h: 1.5, past: [1.2, 0.02, 0.02], undo: [-1.62, -0.6],
    at: {
      talon: [-1.07, -0.02, 0.02, 0.315], tree: [1.41, -0.41, -0.12, 0.335], skyline: [1.45, 0.12, 0.06, 0.315], loop: [-0.76, 0.47, 1.63, 0.335],
      note: [0.7, -0.29, 0.04, 0.335], scale: [-0.08, 0.42, 0.03, 0.375], sketch: [-0.8, -0.44, -0.05, 0.335], water: [-0.01, -0.47, -0.12, 0.335],
      axon: [-1.54, 0.35, 0, 0.335], plan: [0.53, 0.43, -0.02, 0.335], pit: [-0.01, -0.12, 0.11, 0.375], site: [1.17, 0.48, 0.02, 0.335],
    },
    rise: (x, y) => -0.03 * x * x - 0.12 * y * y,
  },
}

/** The same on the home page, where the menu lies above it: it begins under that. */
SHEETS.short = { ...SHEETS.tall, past: [0, 0.1, 0] }

/** The places where stickers were: a slightly darker, smoother paper inside a cut line. */
function places(cut) {
  const m = new THREE.MeshStandardMaterial({ color: 0xe0d6c4, roughness: 0.55, transparent: true, depthWrite: false })
  m.onBeforeCompile = s => {
    s.uniforms.uCut = { value: cut }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;\nuniform sampler2D uCut;')
      .replace('#include <map_fragment>', 'float gap = texture2D(uCut, vCut).r - 0.5, soft = max(fwidth(gap), 1e-3), inside = smoothstep(-soft, soft, gap), line = 1.0 - smoothstep(soft * 0.6, soft * 1.8, abs(gap));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.27, 0.22), line * 0.8); diffuseColor.a = max(inside, line * 0.8);')
  }
  return m
}

export function buildSheet({ cut }) {
  const object = new THREE.Group()
  const stock = new THREE.MeshStandardMaterial({ color: 0xefe8da, roughness: 0.85, side: THREE.DoubleSide })
  const holes = places(cut)
  // what the paper throws on whatever is behind it; the page itself is not in the scene, so this is painted rather than cast
  const shade = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uHalf: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 v; uniform vec2 uHalf; void main() { vec2 q = abs(v) - uHalf; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); float a = 1.0 - smoothstep(-0.32, 0.4, d); gl_FragColor = vec4(0.0, 0.07, 0.09, a * a * 0.5); }',
  })
  const paper = new THREE.Mesh(new THREE.BufferGeometry(), stock), marks = new THREE.Mesh(new THREE.BufferGeometry(), holes), under = new THREE.Mesh(new THREE.BufferGeometry(), shade)
  under.renderOrder = 20; paper.renderOrder = 21; marks.renderOrder = 22
  for (const m of [under, paper, marks]) { m.frustumCulled = false; object.add(m) }

  let kind = null, now = SHEETS.tall
  /** A point of the paper, and the way it faces there. Called like `lay` in shell.js. */
  function on(x, y, p, n, o = 0) {
    const e = 0.01, z = now.rise(x, y), dx = (now.rise(x + e, y) - z) / e, dy = (now.rise(x, y + e) - z) / e, l = Math.hypot(dx, dy, 1)
    p[o] = x; p[o + 1] = y; p[o + 2] = z; n[o] = -dx / l; n[o + 1] = -dy / l; n[o + 2] = 1 / l
  }
  function bent(g, lift, shift = [0, 0]) {
    const a = g.attributes.position, b = g.attributes.normal, p = [0, 0, 0], n = [0, 0, 0]
    for (let i = 0; i < a.count; i++) { on(a.getX(i) + shift[0], a.getY(i) + shift[1], p, n); a.setXYZ(i, p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift); b.setXYZ(i, ...n) }
    return g
  }
  return {
    object, on,
    get now() { return now },
    dim(k) { stock.color.set(0xefe8da).multiplyScalar(k); holes.color.set(0xe0d6c4).multiplyScalar(k) },
    /** Returns whether the shape has changed. */
    use(name) {
      if (kind === name) return false
      kind = name; now = SHEETS[name]
      const { w, h, past: [side, top, low], at } = now, W = w + side * 2, H = h + top + low
      paper.geometry.dispose(); paper.geometry = bent(new THREE.PlaneGeometry(W, H, 30, Math.round(H * 9)), 0, [0, (top - low) / 2])
      under.geometry.dispose(); under.geometry = new THREE.PlaneGeometry(W + 1.4, H + 1.4)
      under.position.set(0.09, (top - low) / 2 - 0.13, -0.3); shade.uniforms.uHalf.value.set(W / 2 - 0.05, H / 2 - 0.05)
      marks.geometry.dispose()
      marks.geometry = mergeGeometries(Object.entries(at).map(([id, [x, y, turn, size]]) => {
        const { w, h, uv: [u, v, uw, vh] } = ART.get(id), g = new THREE.PlaneGeometry(w * size, h * size, 8, 8), t = g.attributes.uv
        for (let i = 0; i < t.count; i++) t.setXY(i, u + t.getX(i) * uw, v + t.getY(i) * vh)
        return bent(g.rotateZ(turn), 0.003, [x, y])
      }))
      return true
    },
    dispose() { for (const m of [paper, marks, under]) m.geometry.dispose(); for (const m of [stock, holes, shade]) m.dispose() },
  }
}
