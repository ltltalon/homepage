// Where things stand close together, less light gets in. This works out how open to the sky every point of the floor, the walls and the desk top is,
// by looking at the room from many sides, and keeps the answer in one small picture that the materials use as their aoMap.
// It is done again, a few looks per frame, whenever something has landed; so whatever is put on the desk gets a soft shadow under it.
import * as THREE from 'three'
import { clamp, scout } from '../../gl/engine.js'

const DEPTH = 1024
const vertexShader = /* glsl */`
  attribute vec3 world, face; attribute vec2 cell;
  uniform mat4 eye; uniform vec3 ray;
  varying vec3 vSpot; varying float vCos;
  void main() {
    vec4 p = eye * vec4(world + face * 0.05, 1.0);
    vSpot = p.xyz / p.w * 0.5 + 0.5; vCos = dot(face, ray);
    gl_Position = vec4(cell * 2.0 - 1.0, 0.0, 1.0);
  }`
const fragmentShader = /* glsl */`
  uniform sampler2D depth; uniform float sky; varying vec3 vSpot; varying float vCos;
  void main() {
    if (vCos <= 0.0) discard;
    vec2 px = vec2(1.0 / ${DEPTH}.0); float open = 0.0;
    for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 3 ? -0.5 : 0.5, i < 2 ? -0.5 : 0.5); open += step(vSpot.z - 0.0008, texture2D(depth, vSpot.xy + o * px).r) * 0.25; }
    float w = vCos * sky;
    gl_FragColor = vec4(open * w, w, 0.0, 1.0);
  }`
const showFragment = /* glsl */`
  uniform sampler2D sum; uniform vec2 px; uniform float floorLight, part; varying vec2 vUv;
  void main() {
    vec2 s = vec2(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 t = texture2D(sum, vUv + vec2(x, y) * px).rg; s += t * (x == 0 && y == 0 ? 2.0 : 1.0); }
    float open = s.g > 0.0 ? s.r / s.g : 1.0;
    gl_FragColor = vec4(vec3(mix(floorLight, 1.0, open)), part);
  }`

/** The one of this room, for pieces that lie flat on one of its surfaces and want to show the shadows that fall there. */
export let shared = null

/** `surfaces`: { name: { at, u, v, px } }: a corner, the two edges from there, and how many pixels one unit gets. */
export function createContact(surfaces, { rays = 128, center = [1.2, 1, 4], radius = 25 } = {}) {
  // lay the surfaces out next to each other on one picture
  const list = Object.entries(surfaces).map(([name, s]) => ({ name, at: new THREE.Vector3(...s.at), u: new THREE.Vector3(...s.u), v: new THREE.Vector3(...s.v), w: 0, h: 0, px: s.px }))
  for (const s of list) { s.w = Math.ceil(s.u.length() * s.px); s.h = Math.ceil(s.v.length() * s.px); s.n = new THREE.Vector3().crossVectors(s.u, s.v).normalize() }
  const W = 1024, pad = 3
  let x = pad + 4, y = pad, row = 0
  for (const s of list.sort((a, b) => b.h - a.h)) { if (x + s.w + pad > W) { x = pad; y += row + pad * 2; row = 0 } s.x = x; s.y = y; x += s.w + pad * 2; row = Math.max(row, s.h) }
  const H = Math.ceil((y + row + pad) / 4) * 4
  const by = Object.fromEntries(list.map(s => [s.name, s]))

  const sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  const shown = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  shown.texture.channel = 1
  const seen = new THREE.WebGLRenderTarget(DEPTH, DEPTH, { depthTexture: new THREE.DepthTexture(DEPTH, DEPTH, THREE.UnsignedIntType) })

  // every surface as a rectangle on the picture that knows its place in the room
  const g = new THREE.BufferGeometry(), world = [], face = [], cell = [], index = [], v = new THREE.Vector3()
  list.forEach((s, i) => {
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const ea = a ? pad / s.w : -pad / s.w, eb = b ? pad / s.h : -pad / s.h // a little over the edge, so that no seam shows
      v.copy(s.at).addScaledVector(s.u, a + ea).addScaledVector(s.v, b + eb); world.push(...v); face.push(...s.n)
      cell.push((s.x + (a + ea) * s.w) / W, (s.y + (b + eb) * s.h) / H)
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  })
  g.setAttribute('position', new THREE.Float32BufferAttribute(world, 3)); g.setAttribute('world', new THREE.Float32BufferAttribute(world, 3))
  g.setAttribute('face', new THREE.Float32BufferAttribute(face, 3)); g.setAttribute('cell', new THREE.Float32BufferAttribute(cell, 2)); g.setIndex(index)
  const gather = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { eye: { value: new THREE.Matrix4() }, ray: { value: new THREE.Vector3() }, depth: { value: seen.depthTexture }, sky: { value: 1 } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false })
  const show = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: showFragment, uniforms: { sum: { value: sum.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, floorLight: { value: 0.34 }, part: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
  const quads = new THREE.Mesh(g, gather); quads.frustumCulled = false
  const full = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), show); full.frustumCulled = false
  const a = new THREE.Scene(), b = new THREE.Scene(), flat = new THREE.Camera(); a.add(quads); b.add(full)
  const eye = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 1, radius * 2 + 10), mid = new THREE.Vector3(...center)
  const solid = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })
  const was = new THREE.Color()

  /** Directions spread evenly over the ball, in an order that is already even after the first few. */
  const ray = i => { let f = 0, d = 0.5; for (let k = i + 1; k; k >>= 1) { f += d * (k & 1); d /= 2 } const h = 1 - 2 * f, r = Math.sqrt(1 - h * h), t = i * 2.399963; return v.set(Math.cos(t) * r, h, Math.sin(t) * r) }

  let next = rays, fade = 0, first = true, steps = 14 // `fade`: how many of the `steps` are left in which the new picture replaces the old one
  function look(renderer, scene, i) {
    const d = ray(i)
    eye.position.copy(mid).addScaledVector(d, radius + 5); eye.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); eye.lookAt(mid); eye.updateMatrixWorld()
    renderer.setRenderTarget(seen); renderer.clear(); scene.overrideMaterial = solid; renderer.render(scene, eye); scene.overrideMaterial = null
    gather.uniforms.eye.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); gather.uniforms.ray.value.copy(d); gather.uniforms.sky.value = 0.55 + 0.45 * Math.max(0, d.y)
    renderer.setRenderTarget(sum); renderer.render(a, flat)
  }
  return shared = {
    texture: shown.texture,
    /** What everything in the room is drawn with, to see what stands in the way: for `scene.userData.plain`, see `compile`. */
    solid,
    /** Asks for its own programs, see `scout`. */
    ask(renderer, programs) { const r = scout(renderer, programs); r.render(a); r.render(b) },
    /** Second set of texture coordinates for a piece of a surface; anything else gets a spot that is fully lit. */
    uv(geometry, name) {
      const s = by[name], p = geometry.attributes.position, out = new Float32Array(p.count * 2)
      for (let i = 0; i < p.count; i++) {
        if (!s) { out[i * 2] = 1 / W; out[i * 2 + 1] = 1 / H; continue }
        v.fromBufferAttribute(p, i).sub(s.at)
        out[i * 2] = (s.x + clamp(v.dot(s.u) / s.u.lengthSq()) * s.w) / W; out[i * 2 + 1] = (s.y + clamp(v.dot(s.v) / s.v.lengthSq()) * s.h) / H // past the edge it goes on as it was at the edge
      }
      geometry.setAttribute('uv1', new THREE.BufferAttribute(out, 2))
      return geometry
    },
    /** Something has landed: look again. `now`: the old picture is not to be seen, and the new one can take its place at once. */
    renew(now = false) { next = 0; fade = 0; steps = now ? 1 : 14 },
    get busy() { return next < rays || fade > 0 },
    /** A few looks at the scene. `hide`: things that move about on their own and should not leave a mark; whatever has `userData.unmarked` says so itself. `keep`: things that count even if they are out of sight just now. */
    step(renderer, scene, looks = 4, hide = [], keep = []) {
      if (!first && !this.busy) return
      const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear, back = []
      renderer.getClearColor(was); renderer.shadowMap.autoUpdate = false; renderer.autoClear = false
      if (first) { first = false; renderer.setRenderTarget(shown); renderer.setClearColor(0xffffff, 1); renderer.clear() }
      renderer.setClearColor(0x000000, 0)
      if (next < rays) {
        scene.traverseVisible(o => { if (hide.includes(o) || o.userData.unmarked || (o.isMesh && [o.material].flat().some(m => m.transparent || m.userData.noShadow))) back.push(o) })
        const off = keep.filter(o => !o.visible)
        for (const o of back) o.visible = false
        for (const o of off) o.visible = true
        if (next === 0) { renderer.setRenderTarget(sum); renderer.clear() }
        for (let i = 0; i < looks && next < rays; i++) look(renderer, scene, next++)
        for (const o of back) o.visible = true
        for (const o of off) o.visible = false
        if (next >= rays) fade = steps
      } else {
        show.uniforms.part.value = 1 / fade--
        renderer.setRenderTarget(shown); renderer.render(b, flat)
      }
      renderer.setRenderTarget(old); renderer.setClearColor(was, alpha); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear
    },
  }
}
