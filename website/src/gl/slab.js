// The relief itself, for the wall and for its own page. What we store is a picture and a grid of heights; the browser extrudes the slab from them,
// which is also what the product does. The heights are the original's, sample for sample, so nothing is lost up close.
// Light is worked out per pixel from the heights: slopes, how open each spot lies, and the shadow every ridge throws. That is what makes low light over it look right.
import * as THREE from 'three'
import { file, keeper } from '../lib/keep.js'
import { compile } from './engine.js'
import { picture as load } from './picture.js'
import { turns } from './turns.js'

/** Size of the original in millimetres: width, height, how far the relief rises, thickness of the plate under it. */
export const REAL = { w: 31.012, h: 60, rise: 2.9952, plate: 1 }

/* ---------- loading ---------- */

const keep = keeper()
/** The picture on the relief. `relief-far` is the same one, small. */
export const picture = (name = 'relief') => keep(name, () => load(`models/${name}.webp`))

/** The heights, 0–1, bottom row first: { w, h, z }. The file keeps, for each height, only how far it is from what its neighbours suggest. */
export const heights = () => keep('heights', async () => {
  const buf = await (await file(import.meta.env.BASE_URL + 'models/relief.bin')).arrayBuffer(), [w, h, bits] = new Uint16Array(buf, 4, 3), turn = turns()
  const r = new Uint8Array(await new Response(new Blob([new Uint8Array(buf, 12)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
  const n = w * h, u = new Uint16Array(n), z = new Float32Array(n), top = 2 ** bits - 1
  for (let y = 0, k = 0; y < h; y++) {
    for (let x = 0; x < w; x++, k++) {
      const L = x ? u[k - 1] : y ? u[k - w] : 0, U = y ? u[k - w] : L, C = x && y ? u[k - w - 1] : U
      const lo = L < U ? L : U, hi = L < U ? U : L, s = r[k] | (r[n + k] << 8)
      u[k] = (C >= hi ? lo : C <= lo ? hi : L + U - C) + ((s >> 1) ^ -(s & 1))
      z[(h - 1 - y) * w + x] = u[k] / top
    }
    await turn()
  }
  return { w, h, z }
})

/* ---------- light, worked out from the heights ---------- */

const PASS = `
in vec2 vUv; out vec4 o; uniform sampler2D uZ; uniform vec2 uGrid; uniform vec3 uSize;
float z(ivec2 p) { return texelFetch(uZ, clamp(p, ivec2(0), ivec2(uGrid) - 1), 0).r * uSize.z; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec2 cell = uSize.xy / (uGrid - 1.);
  float here = z(p);
  ivec2 a = max(p - 1, ivec2(0)), b = min(p + 1, ivec2(uGrid) - 1);
  vec2 slope = vec2(z(ivec2(b.x, p.y)) - z(ivec2(a.x, p.y)), z(ivec2(p.x, b.y)) - z(ivec2(p.x, a.y))) / (vec2(b - a) * cell);
  // how much of the sky each spot sees: the highest horizon in sixteen directions
  float open = 0.;
  for (int d = 0; d < 16; d++) {
    float g = (float(d) + .5) * .3926991; vec2 dir = vec2(cos(g), sin(g)); float horizon = 0.;
    for (int s = 1; s <= 11; s++) { float r = .9 * pow(1.52, float(s)); horizon = max(horizon, (z(p + ivec2(round(dir * r))) - here) / (r * cell.x)); }
    open += 1. - horizon / sqrt(1. + horizon * horizon);
  }
  o = vec4(normalize(vec3(-slope, 1.)).xy, here / uSize.z, open / 16.);
}`

let baked
/** One texture with everything the light needs: the way the surface faces (xy), its height (z), how open it lies (w). Made once. */
export const surface = (renderer, grid) => (baked ??= bake(renderer, grid))
async function bake(renderer, { w, h, z }) {
  const heights = new THREE.DataTexture(z, w, h, THREE.RedFormat, THREE.FloatType); heights.needsUpdate = true
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 })
  const pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uZ: { value: heights }, uGrid: { value: new THREE.Vector2(w, h) }, uSize: { value: new THREE.Vector3(REAL.w, REAL.h, REAL.rise) } },
    vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D;' + PASS,
  }))
  pass.frustumCulled = false
  const eye = new THREE.Camera()
  await compile(renderer, pass, eye)
  const was = renderer.getRenderTarget()
  renderer.setRenderTarget(target); renderer.render(pass, eye); renderer.setRenderTarget(was)
  pass.geometry.dispose(); pass.material.dispose(); heights.dispose()
  return target.texture
}

/* ---------- the slab ---------- */

/** The front of the slab as a mesh of `nx` × `ny` points, `size` = [width, height, rise], standing on z = 0, and a skirt down to there. `turn`: see turns.js. */
export async function front({ w, h, z }, [W, H, D], nx, ny, turn = turns()) {
  const at = (x, y) => { // heights between the samples
    const fx = x * (w - 1), fy = y * (h - 1), i = Math.min(w - 2, fx | 0), j = Math.min(h - 2, fy | 0), a = fx - i, b = fy - j, k = j * w + i
    return (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + w] * (1 - a) + z[k + w + 1] * a) * b
  }
  const rim = 2 * (nx + ny), n = nx * ny + rim * 2
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), idx = new Uint32Array(((nx - 1) * (ny - 1) + rim) * 6)
  let v = 0, f = 0
  const put = (x, y, up, a, b, c) => { const i = v * 3, j = v * 4, k = v * 2; pos[i] = (x - 0.5) * W; pos[i + 1] = (y - 0.5) * H; pos[i + 2] = up; nor[j] = a * 127; nor[j + 1] = b * 127; nor[j + 2] = c * 127; uv[k] = x; uv[k + 1] = y; return v++ }
  const tri = (a, b, c) => { idx[f] = a; idx[f + 1] = b; idx[f + 2] = c; f += 3 }
  for (let y = 0; y < ny; y++) { for (let x = 0; x < nx; x++) put(x / (nx - 1), y / (ny - 1), at(x / (nx - 1), y / (ny - 1)) * D, 0, 0, 1); await turn() }
  for (let y = 0; y < ny - 1; y++) { for (let x = 0; x < nx - 1; x++) { const a = y * nx + x, b = a + 1, c = a + nx, d = c + 1; tri(a, b, d); tri(a, d, c) } await turn() }
  const faces = f
  const side = (count, point, a, b) => { // one strip of the skirt
    for (let i = 0; i < count; i++) {
      const [x, y] = point(i / (count - 1)), t = put(x, y, at(x, y) * D, a, b, 0); put(x, y, 0, a, b, 0)
      if (i) { tri(t - 2, t - 1, t + 1); tri(t - 2, t + 1, t) }
    }
  }
  side(nx, t => [t, 0], 0, -1); side(ny, t => [1, t], 1, 0); side(nx, t => [1 - t, 1], 0, 1); side(ny, t => [0, 1 - t], -1, 0)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, v * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, v * 2), 2))
  g.setIndex(new THREE.BufferAttribute(idx.subarray(0, f), 1))
  g.addGroup(0, faces, 0); g.addGroup(faces, f - faces, 1)
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-W / 2, -H / 2, 0), new THREE.Vector3(W / 2, H / 2, D)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere())
  return g
}

/**
 * Teaches a standard material to be the surface of the relief.
 * `uniforms`: uGrow    how far the relief has risen, 0 (a flat picture) to 1
 *             uWave    0: everywhere at once; 1: the rise runs across the slab from `uFrom` and overshoots a little
 *             uSun     direction to the sun, in the slab's own space. The sun is the first directional light, or else the first spot light; see `sunOver`
 *             uLamp    a torch held low over the surface, in the slab's space; `uAim` is the spot it shines at, `uReach` how wide, `uGlow` its colour times its strength
 *             uRoom    how much of the other light is left; `uDim` takes away more of it inside the spot, so that its shadows stay deep
 *             uBare    how much of the picture gives way to bare plaster where the torch shines
 */
export function carve(material, uniforms) {
  const wave = `
uniform float uGrow, uWave; uniform vec2 uFrom; uniform vec3 uSize;
float rise(vec2 p) {
  float t = clamp(uGrow * (1. + uWave * 1.1) - uWave * 1.1 * distance(p * uSize.xy, uFrom * uSize.xy) / length(uSize.xy), 0., 1.);
  return mix(t, 1. - exp(-5.2 * t) * cos(5.4 * t) * (1. - t), uWave);
}`
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${wave}\nvarying vec2 vAt; varying vec3 vLocal; varying float vRise, vFront; flat varying mat3 vBasis;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vAt = uv; vFront = normal.z; vRise = rise(uv); transformed.z *= vRise; vLocal = transformed; vBasis = mat3(modelViewMatrix);`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uRelief; uniform vec2 uGrid; uniform vec3 uSize, uSun, uLamp, uGlow; uniform vec2 uAim; uniform float uReach, uRoom, uDim, uBare;
varying vec2 vAt; varying vec3 vLocal; varying float vRise, vFront; flat varying mat3 vBasis; // vFront is 0 on the four sides: they are simply flat
vec2 cell(vec2 p) { return (p * (uGrid - 1.) + .5) / uGrid; } // the samples sit on the edges of the slab, texels do not
/** Follows the light from a spot on the surface over the heights: 1 in the open, 0 behind a ridge. */
float lit(vec3 l, float far, float soft) {
  if (vFront < .5) return 1.;
  if (l.z < .01) return 0.;
  float top = uSize.z * vRise, from = vLocal.z, reach = min(far, (top - from) / l.z);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 1.;
  for (int i = 0; i < 26; i++) {
    float t = reach * pow((float(i) + .35 + jitter * .65) / 26., 1.35) + .004 * uSize.x;
    float over = textureLod(uRelief, cell(vAt + l.xy * t / uSize.xy), 0.).z * top - (from + l.z * t);
    s = min(s, 1. - over / (soft * t + .004 * uSize.x));
  }
  return smoothstep(0., 1., s);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec4 carved = texture2D(uRelief, cell(vAt)); // the slopes, the height and the openness of this spot
  float beam = distance(vLocal.xy, uAim) / uReach; beam = beam < 1. ? pow(1. - beam * beam, 1.6) : 0.;
  float bare = uBare * smoothstep(.04, .62, beam) * vRise * step(.5, vFront), other = uRoom * (1. - uDim * beam);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .845, .81), bare);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, .92, bare);`)
      .replace('#include <normal_fragment_maps>', `
  if (vFront > .5) normal = normalize(vBasis * vec3(carved.xy * vRise, sqrt(max(.0004, 1. - dot(carved.xy, carved.xy)))));`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
        .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= other * lit(uSun, 1e3, .05);')
        .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= other; if (NUM_DIR_LIGHTS + UNROLLED_LOOP_INDEX == 0) directLight.color *= lit(uSun, 1e3, .05);'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (dot(uGlow, vec3(1.)) > .001 && beam > 0.) {
    vec3 l = uLamp - vLocal; float away = length(l); l /= away; IncidentLight lamp;
    lamp.color = uGlow * beam * lit(l, away, .08); lamp.direction = normalize(vBasis * l); lamp.visible = true;
    RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  float open = mix(1., max(.2, carved.w * carved.w), vRise * step(.5, vFront)) * other;
  reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;`)
  }
  material.customProgramCacheKey = () => 'relief'
  return material
}

const inverse = new THREE.Matrix4(), spot = new THREE.Vector3()
/** Points `uSun` at a light, for a slab that stands as `object` does. */
export function sunOver(uniforms, light, object) {
  if (light.isDirectionalLight) spot.setFromMatrixPosition(light.target.matrixWorld); else spot.setFromMatrixPosition(object.matrixWorld)
  uniforms.uSun.value.setFromMatrixPosition(light.matrixWorld).sub(spot).transformDirection(inverse.copy(object.matrixWorld).invert())
}

/** Uniforms for `carve`, all at rest. `size`: [width, height, rise] of the slab. */
export const settings = (texture, { w, h }, size) => ({
  uRelief: { value: texture }, uGrid: { value: new THREE.Vector2(w, h) }, uSize: { value: new THREE.Vector3(...size) },
  uGrow: { value: 0 }, uWave: { value: 0 }, uFrom: { value: new THREE.Vector2(0.5, 0.5) }, uSun: { value: new THREE.Vector3(0, 0, 1) },
  uLamp: { value: new THREE.Vector3() }, uAim: { value: new THREE.Vector2() }, uGlow: { value: new THREE.Color(0, 0, 0) }, uReach: { value: 1 }, uRoom: { value: 1 }, uDim: { value: 0 }, uBare: { value: 0 },
})
