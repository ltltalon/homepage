// What is painted on the walls: the numbers, the plan in room 0, the crack in room 3. Triangles in two pots.
// `dark`: what is there already, times a colour, so the paint keeps the light and the shadows of the wall. `light`: chalk laid over it, for the dark rooms.
import * as THREE from 'three'

const vertexShader = 'attribute vec4 tone; varying vec4 vTone; void main() { vTone = tone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const pot = (more, order) => {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader, fragmentShader: 'varying vec4 vTone; void main() { gl_FragColor = vTone; }', transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...more }))
  m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {}
  return m
}
export function paintPots() {
  const dark = pot({ blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, -3), light = pot({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, -2.5)
  return {
    meshes: [dark, light],
    /** `coats`: [{ at: corners of triangles, tone: [r, g, b] to multiply with, or [r, g, b, a] to lay over }]. */
    set(coats) {
      for (const [m, thin] of [[dark, 3], [light, 4]]) {
        const list = coats.filter(c => c.tone.length === thin), n = list.reduce((s, c) => s + c.at.length / 3, 0), at = new Float32Array(n * 3), tone = new Float32Array(n * 4); let k = 0
        for (const c of list) { const own = [...c.tone, 1]; at.set(c.at, k * 3); for (let i = 0; i < c.at.length / 3; i++, k++) for (let j = 0; j < 4; j++) tone[k * 4 + j] = own[j] }
        m.geometry.dispose(); m.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)).setAttribute('tone', new THREE.BufferAttribute(tone, 4)); m.visible = n > 0
      }
    },
  }
}
