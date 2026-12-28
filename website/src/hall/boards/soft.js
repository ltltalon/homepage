// The soft dark on the floor where something stands: the robot, the visitors. A sharp shadow alone would leave them floating.
// It multiplies what is under it, so it is as dark on a pink floor as on a white one. One mesh for as many places as one likes.
import * as THREE from 'three'

const vertexShader = /* glsl */`
  attribute vec2 size; attribute vec2 look; varying vec2 vAt, vSize, vLook;
  void main() { vAt = uv; vSize = size; vLook = look; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const fragmentShader = /* glsl */`
  varying vec2 vAt, vSize, vLook;
  void main() {
    vec2 q = abs(vAt) - vSize + min(vSize.x, vSize.y); float far = length(max(q, 0.0)) - min(vSize.x, vSize.y); // from the edge of a shape with round ends
    float dark = vLook.x * (far < 0.0 ? 1.0 : exp(-far / vLook.y * (1.0 + far / vLook.y)));
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(mix(vec3(1.0), vec3(0.075, 0.05, 0.045), dark) + grain / 170.0, 1.0);
  }`

/** Back: `mesh`, and `put(n, { x, y, z, w, d, turn, dark, soft })`: the place of number n, `w` and `d` its size, `dark` 0–1, `soft` how far it reaches beyond. */
export function softDark(count) {
  const g = new THREE.BufferGeometry(), list = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(count * 4 * size), size); g.setAttribute(name, a); return a }
  const at = list('position', 3), uv = list('uv', 2), sizes = list('size', 2), look = list('look', 2)
  g.setIndex(Array.from({ length: count }, (_, n) => [0, 1, 2, 0, 2, 3].map(k => n * 4 + k)).flat())
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }))
  mesh.renderOrder = -1; mesh.frustumCulled = false; mesh.raycast = () => {}
  return {
    mesh,
    put(n, { x, y, z, w, d, turn = 0, dark = 0.6, soft = 1 }) {
      const c = Math.cos(turn), s = Math.sin(turn), a = w / 2 + soft * 2.4, b = d / 2 + soft * 2.4;
      [[-a, -b], [-a, b], [a, b], [a, -b]].forEach(([u, v], k) => {
        const i = n * 4 + k
        at.setXYZ(i, x + u * c + v * s, y + 0.035, z - u * s + v * c); uv.setXY(i, u, v); sizes.setXY(i, w / 2, d / 2); look.setXY(i, dark, soft)
      })
      for (const l of [at, uv, sizes, look]) l.needsUpdate = true
    },
  }
}
