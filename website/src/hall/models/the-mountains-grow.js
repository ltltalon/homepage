// The Mountains: how they grow. The steps of the diagram, one after the other: a closed ring is pulled up out of its plan, it opens at both ends, every unit turns by 45 degrees, the mountains rise, and at last the plants come out.
// A unit is told by four numbers what to do: how far it is lifted, how far it has turned, how much of its planting is out, and how open its windows are. They go to the graphics card in a small picture, one column per unit.
import * as THREE from 'three'
import { clamp, ease, lerp, span } from '../../gl/engine.js'

export const LONG = 2.4 // seconds
const over = (x, much = 1.4) => { const v = clamp(x) - 1; return 1 + (much + 1) * v * v * v + much * v * v } // past the end, and back

/** The numbers of all units, and the picture they travel in. `units`: every one has { h, about, along, turns }, `flat`: how high the ring is. The first column is for what never moves. */
export function crowd(units, flat) {
  const wide = units.length + 1, data = new Float32Array(wide * 2 * 4), map = new THREE.DataTexture(data, wide, 2, THREE.RGBAFormat, THREE.FloatType)
  data.set([0, 1, 1, 1]); map.needsUpdate = true
  for (const u of units) data.set([...u.about, ...u.along], (wide + u.n) * 4)
  return {
    map, data,
    /** Everything as it is `t` seconds into the story. `more(u)`: what is added to the height of a unit, for now. Returns whether anything has moved. */
    set(t, more) {
      const up = flat * ease(span(t, 0, 0.5)) + 0.03, gone = ease(span(t, 0.42, 0.78)); let moved = 0
      for (const u of units) {
        const k = u.n * 4, was = data[k] + data[k + 1] + data[k + 2] + data[k + 3]
        if (u.filler) { data[k] = lerp(up, -0.4, gone) - u.h; data[k + 1] = data[k + 3] = 1 } else {
          const turn = ease(span(t, 0.62 + u.turnAt, 1.12 + u.turnAt)), rise = over(span(t, 1.08 + u.riseAt, 1.63 + u.riseAt), 1.1), out = span(t, 1.64 + u.leafAt, 2 + u.leafAt)
          data[k] = (up - u.h) * (1 - rise) + (more ? more(u) : 0); data[k + 1] = u.turns ? turn : 1; data[k + 2] = out; data[k + 3] = ease(span(t, 0.88 + u.turnAt, 1.28 + u.turnAt))
        }
        moved += Math.abs(data[k] + data[k + 1] + data[k + 2] + data[k + 3] - was)
      }
      if (moved > 1e-4) map.needsUpdate = true
      return moved > 1e-4
    },
  }
}

const HEAD = /* glsl */`
  attribute vec2 mark; uniform highp sampler2D uMove; varying float vUp;
  vec4 goes() { return texelFetch(uMove, ivec2(int(mark.x + 0.5), 0), 0); }
  vec4 home() { return texelFetch(uMove, ivec2(int(mark.x + 0.5), 1), 0); }
  // Before it turns, a unit is a brick that lies along its block: turned back by 45 degrees, twice as long as it is wide, and just as large.
  vec2 swing(vec2 p, float k, vec2 d) {
    float a = (k - 1.0) * 0.785398; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    return d * dot(p, d) * mix(1.414214, 1.0, k) + vec2(-d.y, d.x) * dot(p, vec2(-d.y, d.x)) * mix(0.707107, 1.0, k);
  }`
const ROOT = /* glsl */`
  attribute vec3 root;
  float out1(float x) { float v = clamp(x, 0.0, 1.0) - 1.0; return 1.0 + 2.7 * v * v * v + 1.7 * v * v; }`
const MOVE = /* glsl */`
  { vec4 g = goes(), h = home();
    #ifdef PLANTED
    if (mark.x > 0.5) transformed = root + (transformed - root) * out1(g.z * 1.6 - mark.y * 0.0006);
    #endif
    #ifndef PLANTED
    if (mark.x > 0.5 && mark.y == 3.0) transformed.y += 0.05 * (1.0 - g.w); // a roof lies level with its rim until the unit comes out of the block
    if (mark.y == 4.0) transformed.y -= 0.2 * (1.0 - g.w); // and the glass stays inside
    #endif
    if (mark.x > 0.5) { transformed.xz = h.xy + swing(transformed.xz - h.xy, g.y, h.zw); transformed.y += g.x; }
    vUp = mark.x > 0.5 ? transformed.y : 1.0; }`

/** A material from the shelf whose corners go with their units. `planted`: they also come up out of the ground. `share`: the uniforms all of them have in common. */
export function moving(base, share, { planted = false } = {}) {
  const m = base.clone(), dress = base.onBeforeCompile, drawn = 'PATTERN' in (base.defines ?? {})
  m.defines = { ...base.defines, ...(planted && { PLANTED: '' }) }
  m.onBeforeCompile = sh => {
    dress(sh); Object.assign(sh.uniforms, share)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}${planted ? ROOT : ''}\nuniform float uGrown; varying vec3 vSort;`)
      .replace('#include <color_vertex>', /* glsl */`#include <color_vertex>
      { vec4 g = goes(); vSort = vec3(mark.x < 0.5 ? 1.0 : 0.0, mark.y, 0.0);
        #ifndef PLANTED
        vColor.rgb = mix(vec3(1.0), vColor.rgb, mark.x > 0.5 ? g.w : 1.0); if (mark.y > 1.5) vSort.y = 0.0;
        #endif
        if (mark.x > 0.5) vColor.rgb *= mix(1.0, vColor.a, uGrown); vColor.a = 1.0; }`)
      .replace('#include <beginnormal_vertex>', /* glsl */`#include <beginnormal_vertex>
      if (mark.x > 0.5) { float a = (goes().y - 1.0) * 0.785398; objectNormal.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * objectNormal.xz; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vSort; uniform sampler2D uGround, uLeaf;')
      .replace('#include <color_fragment>', /* glsl */`if (vUp < -0.004) discard; // the board is open underneath
      #include <color_fragment>
      ${drawn ? 'if (vSort.x > 0.5) diffuseColor.rgb *= texture2D(uGround, vAt.xz / vec2(30.0, 18.0) + 0.5).r;' : ''}
      #ifdef PLANTED
      { vec3 n = abs(vFace); vec2 p = n.y > n.x && n.y > n.z ? vAt.xz : n.x > n.z ? vAt.zy : vAt.xy; float leaf = texture2D(uLeaf, p * 0.9).r;
        if (vSort.y > 0.5 && vSort.y < 999.5 && dot(normalize(vNormal), normalize(vViewPosition)) < 0.7 - leaf * 0.95) discard; // shrubs and ivy fray where they turn away
        diffuseColor.rgb *= mix(0.42, 1.5, leaf); }
      #endif`)
    if (!planted) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vSort.y > 0.5) roughnessFactor = 0.28;')
  }
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()} mountains ${planted} ${drawn}`
  return m
}
/** The same for the shadow. */
export function movingShadow(share, { planted = false } = {}) {
  const m = new THREE.MeshDepthMaterial()
  if (planted) m.defines = { PLANTED: '' }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, share)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}${planted ? ROOT : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <map_fragment>', 'if (vUp < -0.004) discard;\n#include <map_fragment>')
  }
  m.customProgramCacheKey = () => `mountains shadow ${planted}`
  return m
}

/** Small leaves over dark gaps, as a picture that can be laid side by side. */
export function leaves(size = 128) {
  const data = new Uint8Array(size * size).fill(46); let seed = 5
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 620; n++) {
    const x = r() * size, y = r() * size, a = 1.8 + r() * 2.4, b = a * (0.55 + r() * 0.4), turn = r() * 3.14, light = 105 + r() * 150, c = Math.cos(turn), s = Math.sin(turn)
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const u = (i * c + j * s) / a, v = (j * c - i * s) / b, d = u * u + v * v; if (d > 1) continue
      data[(((y + j) | 0) + size) % size * size + (((x + i) | 0) + size) % size] = light * (1 - 0.35 * d)
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  return t
}
export const picture = ({ data, w, h }) => { const t = new THREE.DataTexture(data, w, h, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t }
