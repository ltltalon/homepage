// His eyelids, seen from the inside: two curved edges that meet in the dark.
import * as THREE from 'three'
import { PAINT } from '../kit.js'

export function createEyelids() {
  const material = new THREE.ShaderMaterial({
    uniforms: { shut: { value: 0 }, wide: { value: 1 }, ink: { value: new THREE.Color(PAINT.ink) } }, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float shut, wide; uniform vec3 ink; varying vec2 at;
      void main() {
        float open = 1.0 - shut, x2 = at.x * at.x * min(1.0, wide);
        float upper = -0.16 + 1.72 * open - 0.56 * x2, lower = -0.16 - 1.3 * open + 0.46 * x2;
        float d = min(upper - at.y, at.y - lower), w = fwidth(at.y) * 1.5;
        float a = 1.0 - smoothstep(-w, w, d);
        if (a <= 0.0) discard;
        gl_FragColor = vec4(ink, a);
        #include <colorspace_fragment>
      }`,
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 999; mesh.visible = false; mesh.raycast = () => {}
  return { object: mesh, set(shut, aspect) { mesh.visible = shut > 0.001; material.uniforms.shut.value = shut; material.uniforms.wide.value = aspect } }
}
