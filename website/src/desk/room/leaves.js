// Komorebi: the light that comes through leaves. A tree nobody sees stands between the sun and the room; its shadow is drawn into a small
// picture, a little differently every frame, and the sun projects that picture onto whatever is in its way. No material has to know about it.
import * as THREE from 'three'
import { dice } from './parts.js'

const SIZE = 1024

const vertexShader = /* glsl */`
  attribute vec4 place;   // where on the picture, size, angle
  attribute vec4 twig;    // root of its branch, stiffness, phase
  attribute vec2 kind;    // softness, 1 for wood
  uniform float time, wind;
  varying vec2 vAt; varying vec2 vKind;
  mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  void main() {
    vAt = position.xy; vKind = kind;
    float slow = sin(time * 0.62 + twig.w) * 0.6 + sin(time * 0.37 + twig.w * 1.7) * 0.4;
    float quick = sin(time * 2.3 + twig.w * 5.0 + place.x * 40.0);
    float bough = (0.028 + 0.05 * wind) * slow * twig.z;
    vec2 c = twig.xy + turn(bough) * (place.xy - twig.xy);
    float flutter = (0.1 + 0.34 * wind) * quick * (1.0 - kind.y);
    vec2 p = turn(place.w + bough + flutter) * (position.xy * vec2(kind.y > 0.5 ? kind.x : 0.46, 1.0) * place.z);
    p.x *= 1.0 - 0.3 * abs(flutter) * (1.0 - kind.y);
    gl_Position = vec4((c + p) * 2.0 - 1.0, 0.0, 1.0);
  }`
const fragmentShader = /* glsl */`
  varying vec2 vAt; varying vec2 vKind;
  uniform float dark;
  void main() {
    float d;
    if (vKind.y > 0.5) d = 1.0 - abs(vAt.x);
    else { float w = pow(max(0.0, 1.0 - vAt.y * vAt.y), 0.8) * (1.0 - 0.28 * vAt.y); d = w - abs(vAt.x); }
    float a = smoothstep(0.0, vKind.y > 0.5 ? 0.9 : vKind.x, d);
    gl_FragColor = vec4(vec3(1.0 - dark * a), 1.0);
  }`

/**
 * `boughs`: [{ from: [u, v], angle, length, leaves, size, soft, stiff }] on the picture, 0–1.
 * Gives back { texture, draw(renderer, time, wind) }.
 */
export function createLeaves(boughs, { dark = 0.88 } = {}) {
  const roll = dice(23), place = [], twig = [], kind = []
  const leaf = (x, y, s, a, root, stiff, ph, soft) => { place.push(x, y, s, a); twig.push(...root, stiff, ph); kind.push(soft, 0) }
  const wood = (x0, y0, x1, y1, thick, root, stiff, ph) => { const l = Math.hypot(x1 - x0, y1 - y0); place.push((x0 + x1) / 2, (y0 + y1) / 2, l / 2, Math.atan2(-(x1 - x0), y1 - y0)); twig.push(...root, stiff, ph); kind.push(thick / l * 2, 1) }
  for (const b of boughs) {
    const ph = roll() * 6.28, n = 7
    let [x, y] = b.from, a = b.angle
    for (let i = 0; i < n; i++) {
      const l = b.length / n, x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l
      wood(x, y, x1, y1, 0.0055 * (1 - i / n) + 0.0016, b.from, b.stiff ?? 1, ph)
      // twigs to both sides, with leaves that alternate along them
      for (const side of [-1, 1]) {
        const ta = a + side * (0.55 + roll() * 0.5), tl = b.length * (0.2 + roll() * 0.16) * (1 - i / n * 0.45), m = Math.max(3, Math.round(b.leaves / n / 2))
        const tx = x + (x1 - x) * roll(), ty = y + (y1 - y) * roll()
        wood(tx, ty, tx + Math.cos(ta) * tl, ty + Math.sin(ta) * tl, 0.0018, b.from, b.stiff ?? 1, ph)
        for (let k = 0; k < m; k++) {
          const f = (k + 0.6 + roll() * 0.4) / m, s = b.size * (0.7 + roll() * 0.6), la = ta + (k % 2 ? 1 : -1) * (0.5 + roll() * 0.5)
          const lx = tx + Math.cos(ta) * tl * f + Math.cos(la) * s * 0.8, ly = ty + Math.sin(ta) * tl * f + Math.sin(la) * s * 0.8
          leaf(lx, ly, s, la - Math.PI / 2, b.from, b.stiff ?? 1, ph + k * 0.7, b.soft * (0.7 + roll() * 0.9))
        }
      }
      x = x1; y = y1; a += (roll() - 0.5) * 0.36 + (b.curl ?? 0) / n
    }
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4))
  g.setAttribute('twig', new THREE.InstancedBufferAttribute(new Float32Array(twig), 4))
  g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 2))
  g.instanceCount = place.length / 4
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { time: { value: 0 }, wind: { value: 0 }, dark: { value: dark } },
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
  })
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false
  const scene = new THREE.Scene(); scene.add(mesh)
  const camera = new THREE.Camera(), target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: false }), was = new THREE.Color()
  return {
    texture: target.texture,
    draw(renderer, time, wind) {
      material.uniforms.time.value = time; material.uniforms.wind.value = wind
      const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate
      renderer.getClearColor(was); renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, camera)
      renderer.setRenderTarget(old); renderer.setClearColor(was, alpha); renderer.shadowMap.autoUpdate = auto
    },
  }
}
