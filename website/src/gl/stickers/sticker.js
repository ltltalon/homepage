// One sticker as a thin sheet of vinyl: a grid of points that lies on the suitcase, on its backing paper, or hangs from the hand.
// `fill` works out where every point is. Whatever changes abruptly (picked up, put back, undone) is smoothed by `melt`, which starts from the shape on screen.
import * as THREE from 'three'
import { REACH } from './art.js'
import { GROOVE_GLSL, lay } from './shell.js'

const CELL = 0.066
/** Radius of the roll when a corner is pulled back. */
const ROLL = 0.075
/** The line around a picked sticker runs this far outside its edge. */
export const RING = 0.075

/* ---------- vinyl ---------- */

/** The die-cut outline, its rim and the shadow around it are all read from the distance picture. */
export function vinyl({ map, cut }) {
  const u = { uCut: { value: cut }, uSize: { value: 1 }, uFront: { value: 0 } }
  const material = new THREE.MeshStandardMaterial({ map, color: new THREE.Color().setScalar(0.73), roughness: 0.62, envMapIntensity: 0.8, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFlat;\nvarying vec3 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = aFlat;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
varying vec3 vFlat; // place on the flat sheet, and height above the shell
uniform sampler2D uCut;
uniform float uSize, uFront;
${GROOVE_GLSL}
vec3 bumped(vec3 P, vec3 N, vec2 dh) { // dh: how the height changes from this pixel to the next
  vec3 dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * N - sign(det) * (dh.x * r1 + dh.y * r2));
}`)
      .replace('#include <map_fragment>', /* glsl */`
if (uFront > 0.5 && !gl_FrontFacing) discard;
float gap = (texture2D(uCut, vMapUv).r - 0.5) * ${(REACH * 2).toFixed(5)} * uSize; // distance to the cut edge, positive inside
float soft = max(fwidth(gap) * 0.7, 1e-4), face = smoothstep(-soft, soft, gap);
float low = 1.0 - smoothstep(0.02, 0.07, vFlat.z);
vec2 dip = grooveDip(vFlat.x) * low; // close to the shell it sinks into the grooves a little
#include <map_fragment>
if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.8, 0.78, 0.73);
diffuseColor.rgb *= (1.0 - 0.1 * dip.x) * mix(0.74, 1.0, smoothstep(0.0, 0.02, gap));`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
float rim = 0.3 * (1.0 - smoothstep(0.004, 0.02, gap)); // the cut edge is rounded off
normal = bumped(-vViewPosition, normal, (rim * vec2(dFdx(gap), dFdy(gap)) - 0.01 * dip.y * vec2(dFdx(vFlat.x), dFdy(vFlat.x))) * faceDirection);`)
      .replace('#include <opaque_fragment>', /* glsl */`#include <opaque_fragment>
{ // the sticker, and around it the shadow it throws on what it lies on
  float near = 1.0 - smoothstep(0.0, 0.05, max(-gap, 0.0)), shade = (1.0 - face) * 0.36 * low * near * near, a = face + shade * (1.0 - face);
  if (a < 0.004) discard;
  gl_FragColor = vec4(gl_FragColor.rgb * face / a, a);
}`)
  }
  material.customProgramCacheKey = () => 'vinyl'
  return { material, u }
}

/** The line around a picked sticker. It has a mesh of its own, so that it also shows where another sticker lies on top. `on(sticker, strength)` */
export function buildLine(cut) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCut: { value: cut }, uSize: { value: 1 }, uOn: { value: 0 } },
    vertexShader: 'attribute vec3 aFlat; varying vec2 v; varying float vUp; void main() { v = uv; vUp = aFlat.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; varying float vUp; uniform sampler2D uCut; uniform float uSize, uOn;
void main() {
  float away = (0.5 - texture2D(uCut, v).r) * ${(REACH * 2).toFixed(5)} * uSize, soft = max(fwidth(away), 1e-4), off = abs(away - ${RING.toFixed(3)});
  float line = 1.0 - smoothstep(0.012, 0.012 + soft * 1.3, off), dark = (1.0 - smoothstep(0.012, 0.045, off)) * 0.22, a = max(line, dark) * uOn * (1.0 - smoothstep(0.022, 0.05, vUp)); // it stops where a corner comes off
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(line), a);
}`,
  })
  const mesh = new THREE.Mesh(undefined, material); mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 95
  let on = 0
  return {
    mesh,
    show(s, goal, dt) {
      if (s && s.mesh.geometry !== mesh.geometry) { mesh.geometry = s.mesh.geometry; on = 0 }
      if (s && mesh.parent !== s.mesh.parent) s.mesh.parent.add(mesh)
      on = s ? goal + (on - goal) * Math.exp(-18 * dt) : 0
      mesh.visible = on > 0.01; material.uniforms.uOn.value = on; if (s) material.uniforms.uSize.value = s.size
    },
    dispose() { material.dispose() },
  }
}

/** Its shadow, cut out along the same outline. */
function shadowOf(cut) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    s.uniforms.uCut = { value: cut }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;\nuniform sampler2D uCut;').replace('#include <map_fragment>', '#include <map_fragment>\nif (texture2D(uCut, vCut).r < 0.5) discard;')
  }
  m.customProgramCacheKey = () => 'vinyl-shadow'
  return m
}

/** Points over a sticker, from its middle, and what they show of the picture. */
export function grid({ w, h, uv: [u, v, uw, vh] }, cell = CELL) {
  const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), n = (nx + 1) * (ny + 1), base = new Float32Array(n * 2), uv = new Float32Array(n * 2), index = []
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 2) {
    base[k] = (i / nx - 0.5) * w; base[k + 1] = (j / ny - 0.5) * h; uv[k] = u + (i / nx) * uw; uv[k + 1] = v + (j / ny) * vh
    if (i < nx && j < ny) { const a = j * (nx + 1) + i, c = a + nx + 1; index.push(a, a + 1, c + 1, a, c + 1, c) }
  }
  return { nx, ny, n, base, uv, index }
}

/* ---------- a sticker ---------- */

const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3()

export class Sticker {
  /** `paper(x, y, p, n, o)`: the shape of the backing paper, called like `lay`. */
  constructor(art, files, paper) {
    const g = grid(art), { n } = g, buffer = new THREE.BufferGeometry(), wide = k => new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    Object.assign(this, { id: art.id, art, paper, ...g })
    buffer.setAttribute('position', wide()); buffer.setAttribute('normal', wide()); buffer.setAttribute('aFlat', wide())
    buffer.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); buffer.setIndex(new THREE.BufferAttribute(new Uint16Array(g.index), 1).setUsage(THREE.DynamicDrawUsage))
    this.pos = buffer.attributes.position.array; this.nor = buffer.attributes.normal.array; this.flat = buffer.attributes.aFlat.array
    this.look = vinyl(files)
    this.mesh = new THREE.Mesh(buffer, this.look.material)
    this.mesh.customDepthMaterial = shadowOf(files.cut); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false

    this.where = 'sheet' //                                       'sheet' | 'case' | 'hand'
    this.at = { side: 1, x: 0, y: 0, turn: 0, size: 1 } //        on the case; in the hand: where it would go
    this.slot = { x: 0, y: 0, turn: 0, size: 1 } //               on the paper
    this.card = new THREE.Matrix4(); this.cling = 0 //            in the hand: the flat card facing the viewer, and how much of it lies along the case instead
    this.rank = 0; this.lift = 0; this.grab = [0, 0] //           height above whatever is below, and the point it is held by
    this.press = null //                                          { t, dur, lift }: being pressed down, from the grabbed point outwards
    this.curl = { turn: 0, far: 0 } //                            a corner rolled back: which way it points, as an angle on the sticker, and how much of the sticker is rolled up
    this.blend = null; this.dirty = true; this.was = null; this.sorted = null
  }

  get size() { return this.where === 'sheet' ? this.slot.size : this.at.size }
  /** How far the outline reaches from the middle, in direction `a` (an angle on the sticker), at size 1. */
  reach(a) { const c = Math.cos(a), s = Math.sin(a); let far = -1e9, at = null; for (const p of this.art.hull) { const d = p[0] * c + p[1] * s; if (d > far) { far = d; at = p } } return { far, at } }

  /** Starts from the shape that is on screen now, and reaches the right one `dur` seconds later. `hop`: how far it swings out on the way, as a vector in the space of its parent. */
  melt(dur, hop = null) {
    this.was ??= new Float32Array(this.n * 4)
    for (let i = 0; i < this.n; i++) { this.was[i * 4] = this.pos[i * 3]; this.was[i * 4 + 1] = this.pos[i * 3 + 1]; this.was[i * 4 + 2] = this.pos[i * 3 + 2]; this.was[i * 4 + 3] = this.flat[i * 3 + 2] }
    this.blend = { t: 0, dur: Math.max(dur, 1e-3), hop }
    this.dirty = true
  }
  /** Hangs it under another parent, without moving it on screen. */
  move(parent) {
    if (this.mesh.parent === parent) return
    if (this.mesh.parent) {
      m4.copy(parent.matrixWorld).invert().multiply(this.mesh.parent.matrixWorld)
      for (let i = 0; i < this.pos.length; i += 3) { v3.fromArray(this.pos, i).applyMatrix4(m4).toArray(this.pos, i) }
    }
    parent.add(this.mesh); this.mesh.matrixWorldNeedsUpdate = true
  }

  /** Every frame. Returns whether its shape has changed. */
  step(dt) {
    if (this.blend) { this.blend.t += dt / this.blend.dur; this.dirty = true; if (this.blend.t >= 1) this.blend = null }
    if (this.press) { this.press.t += dt / this.press.dur; this.dirty = true; if (this.press.t >= 1) { this.press = null; this.lift = 0 } }
    if (!this.dirty) return false
    this.dirty = false
    this.fill()
    return true
  }

  fill() {
    const { base, pos, flat, n, blend, press, where } = this, at = where === 'sheet' ? this.slot : this.at
    const c = Math.cos(at.turn) * at.size, s = Math.sin(at.turn) * at.size, [ga, gb] = this.grab, gx = ga * c - gb * s, gy = ga * s + gb * c
    // the roll: everything further than `line` in direction (px, py) goes round a cylinder and comes back over the sticker
    const a = this.curl.turn + at.turn, px = Math.cos(a), py = Math.sin(a), far = this.curl.far, line = far > 1e-4 ? this.reach(this.curl.turn).far * at.size - far : 1e9
    const under = where === 'hand' ? 0 : 0.006 + this.rank * 0.0012, held = where === 'hand', on = this.cling
    // the wave that presses it down starts at the finger
    const wide = 0.75 * at.size, edge = press ? smooth(press.t) * (this.art.far * at.size + Math.hypot(gx, gy) + wide) : 0
    const k = blend ? smooth(blend.t) : 1, arc = blend?.hop ? 4 * k * (1 - k) : 0, up = arc ? blend.hop.map(v => v * arc) : null, e = this.card.elements
    let top = 0
    for (let i = 0, o = 0, b = 0; i < n; i++, o += 3, b += 2) {
      let u = base[b] * c - base[b + 1] * s, v = base[b] * s + base[b + 1] * c, h = under
      const away = Math.hypot(u - gx, v - gy)
      if (press) h += press.lift * smooth((away - edge) / wide + 1)
      else if (this.lift) h += this.lift * (held ? 1 - 0.45 * smooth(away / 1.6) : 1) // held up by a finger, the rest hangs back a little
      const d = u * px + v * py - line
      if (d > 0) { const t = Math.min(d / ROLL, Math.PI), m = ROLL * Math.sin(t) - Math.max(0, d - ROLL * Math.PI) - d; u += px * m; v += py * m; h += ROLL * (1 - Math.cos(t)) }
      let X, Y, Z
      if (where === 'sheet') { this.paper(at.x + u, at.y + v, P, N); X = P[0] + N[0] * h; Y = P[1] + N[1] * h; Z = P[2] + N[2] * h; flat[o] = 99 }
      else {
        if (!held || on > 0) { lay(at.x + u, at.y + v, at.side, P, N); X = P[0] + N[0] * h; Y = P[1] + N[1] * h; Z = P[2] + N[2] * h }
        if (held && on < 1) {
          const z = h - this.lift, x = e[0] * u + e[4] * v + e[8] * z + e[12], y = e[1] * u + e[5] * v + e[9] * z + e[13], w = e[2] * u + e[6] * v + e[10] * z + e[14]
          if (on > 0) { X = x + (X - x) * on; Y = y + (Y - y) * on; Z = w + (Z - w) * on } else { X = x; Y = y; Z = w }
        }
        flat[o] = at.x + u; flat[o + 1] = at.y + v
      }
      if (blend) { const w = this.was, q = i * 4; X = w[q] + (X - w[q]) * k; Y = w[q + 1] + (Y - w[q + 1]) * k; Z = w[q + 2] + (Z - w[q + 2]) * k; h = w[q + 3] + (h - w[q + 3]) * k + arc * 0.2; if (up) { X += up[0]; Y += up[1]; Z += up[2] } }
      pos[o] = X; pos[o + 1] = Y; pos[o + 2] = Z; flat[o + 2] = h; if (h > top) top = h
    }
    this.normals()
    if (far > 1e-4) this.sort(this.curl.turn); else if (this.sorted !== null) this.sort(null)
    this.mesh.castShadow = top > 0.05 && where !== 'sheet' && (!held || on > 0.3)
    const g = this.mesh.geometry.attributes; g.position.needsUpdate = g.normal.needsUpdate = g.aFlat.needsUpdate = true
  }

  /** The way the surface faces, from the points around each point. */
  normals() {
    const { pos, nor, nx, ny } = this, W = nx + 1
    for (let j = 0, o = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, o += 3) {
      const l = i ? o - 3 : o, r = i < nx ? o + 3 : o, d = j ? o - W * 3 : o, t = j < ny ? o + W * 3 : o
      const ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[t] - pos[d], by = pos[t + 1] - pos[d + 1], bz = pos[t + 2] - pos[d + 2]
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, m = Math.hypot(x, y, z) || 1
      nor[o] = x / m; nor[o + 1] = y / m; nor[o + 2] = z / m
    }
  }

  /** The rolled part covers the rest, so it has to be drawn last. */
  sort(turn) {
    if (turn !== null && this.sorted !== null && Math.abs(turn - this.sorted) < 0.05) return
    this.sorted = turn
    const { index, base } = this, to = this.mesh.geometry.index
    if (turn === null) to.array.set(index)
    else {
      const c = Math.cos(turn), s = Math.sin(turn), cells = Array.from({ length: index.length / 6 }, (_, i) => { const a = index[i * 6] * 2, b = index[i * 6 + 2] * 2; return [(base[a] + base[b]) * c + (base[a + 1] + base[b + 1]) * s, i] }).sort((p, q) => p[0] - q[0])
      cells.forEach(([, i], k) => { for (let q = 0; q < 6; q++) to.array[k * 6 + q] = index[i * 6 + q] })
    }
    to.needsUpdate = true
  }

  dispose() { this.mesh.geometry.dispose(); this.look.material.dispose(); this.mesh.customDepthMaterial.dispose() }
}
const P = [0, 0, 0], N = [0, 0, 0]

/** How much has to be rolled up so that the tip of a corner lands `gone` away from where it lay. */
export function rolled(gone) {
  if (gone >= Math.PI * ROLL) return (gone + Math.PI * ROLL) / 2
  let lo = 0, hi = Math.PI * ROLL
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (m - ROLL * Math.sin(m / ROLL) < gone) lo = m; else hi = m }
  return hi
}
