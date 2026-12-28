// What the robot can look like: the shaders behind the four problems. The monitor (robot.js) and the project page (stage.js) both use these.
// They write finished screen colours, so the picture looks the same whatever the light around it does.
import * as THREE from 'three'
import matcap from './matcap.glsl?raw'

const vertex = /* glsl */`
attribute vec3 along;
varying vec3 vNormal, vEye, vAlong;
varying vec2 vUv;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vUv = uv; vEye = -p.xyz; vNormal = normalMatrix * normal; vAlong = normalMatrix * along;
  gl_Position = projectionMatrix * p;
}`
const light = /* glsl */`
varying vec3 vNormal, vEye, vAlong;
varying vec2 vUv;
float key(vec3 n) { return max(dot(n, vec3(-0.46, 0.68, 0.57)), 0.0); }
float fill(vec3 n) { return max(dot(n, vec3(0.84, 0.12, 0.53)), 0.0); }`
/** As the model comes: its colours, plainly lit. */
const coat = light + /* glsl */`
uniform sampler2D map;
void main() {
  vec3 n = normalize(vNormal), c = texture2D(map, vUv).rgb * (0.45 + 0.95 * key(n) + 0.3 * fill(n));
  gl_FragColor = vec4(pow(min(c, 1.0), vec3(0.4545)), 1.0);
}`
/** The normal map, turned into directions with the tangents from the worker. */
const bumps = light + /* glsl */`
uniform sampler2D bump;
void main() {
  vec3 n = normalize(vNormal), t = normalize(vAlong - n * dot(n, vAlong) + 1e-6), m = texture2D(bump, vUv).xyz * 2.0 - 1.0;
#ifdef LARGE
  m.z = abs(m.z); // the map of the aerial points inwards, which only shows when it is large
#endif
  gl_FragColor = vec4(normalize(t * m.x + cross(n, t) * m.y + n * m.z) * 0.5 + 0.5, 1.0);
}`
/** White under studio light: more than white is still only white. */
const glare = light + /* glsl */`
void main() { vec3 n = normalize(vNormal); gl_FragColor = vec4(vec3(min(1.0, 0.86 + 1.4 * key(n) + 1.1 * fill(n))), 1.0); }`

/** The four materials. `map`, `normalMap`: the textures of the model. `ball`: a texture of the ball below. `large`: for the project page. */
export function looks({ map, normalMap }, ball, large = false) {
  const make = (fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({ defines: large ? { LARGE: 1 } : {}, vertexShader: vertex, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), side: THREE.DoubleSide })
  return { coat: make(coat, { map }), bumps: make(bumps, { bump: normalMap }), glare: make(glare), matcap: make(matcap, { ball }) }
}

/** The ball that white models take their shading from. */
export function drawBall(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const g = c.getContext('2d'), r = size / 2, blob = (x, y, rad, stops) => { const a = g.createRadialGradient(x * size, y * size, 0, x * size, y * size, rad * size); stops.forEach(([t, v]) => a.addColorStop(t, v)); g.fillStyle = a; g.fillRect(0, 0, size, size) }
  g.fillStyle = '#587266'; g.fillRect(0, 0, size, size)
  blob(0.36, 0.28, 0.78, [[0, '#ffffff'], [0.26, '#f4f6f1'], [0.55, '#c3d0c7'], [0.8, 'rgba(124, 150, 137, .8)'], [1, 'rgba(88, 114, 102, 0)']])
  blob(0.86, 0.8, 0.36, [[0, 'rgba(255, 214, 178, .6)'], [1, 'rgba(255, 214, 178, 0)']])
  blob(0.5, 0.5, 0.5, [[0, 'rgba(30, 58, 47, 0)'], [0.76, 'rgba(30, 58, 47, 0)'], [1, 'rgba(30, 58, 47, .6)']])
  return c
}

/** Gives a geometry its tangents, as `along`. They really are worked out in a worker, by the program on the screen. Resolves when they are there. */
export function tangents(geometry) {
  const read = (name, n) => { const a = geometry.attributes[name], o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = a.getComponent(i, k); return o }
  geometry.setAttribute('along', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3))
  return new Promise((done, fail) => {
    const w = new Worker(new URL('./tangents.js', import.meta.url), { type: 'module' })
    w.onmessage = e => { geometry.attributes.along.array.set(e.data); geometry.attributes.along.needsUpdate = true; w.terminate(); done() }
    w.onerror = fail
    const job = { p: read('position', 3), uv: read('uv', 2), index: new Uint32Array(geometry.index.array) }
    w.postMessage(job, [job.p.buffer, job.uv.buffer, job.index.buffer])
  }).catch(err => console.error('[screen]', err))
}
