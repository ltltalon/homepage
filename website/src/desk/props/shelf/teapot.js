// The teapot everybody who renders things has rendered once. A touch turns it half round, always with the spout along the front, and a line runs across it that changes what it is made of:
// ceramic, the lines of its patches, its normals, clay, metal, and ceramic again.
import * as THREE from 'three'
import { TeapotGeometry } from 'three/addons/geometries/TeapotGeometry.js'
import { clamp, ease } from '../../../gl/engine.js'
import { puppet, spring } from '../../craft.js'

/** How it looks: colour, metalness, roughness. The second and the third are not lit. */
const LOOKS = [[0xf4f1ea, 0, 0.16], [0x0a37b4, 0, 1], [0xffffff, 0, 1], [0xc6a18a, 0, 0.94], [0xcfd3d6, 1, 0.13]]
const HIGH = 0.98, LINES = 4 // its height; lines per patch, of which there are 32

function glaze() {
  const tones = LOOKS.map(([hex]) => new THREE.Color(hex)), made = LOOKS.map(([, metal, rough]) => new THREE.Vector2(metal, rough))
  const u = { uTone: { value: tones }, uMade: { value: made }, uFrom: { value: 0 }, uTo: { value: 0 }, uEdge: { value: -9 }, uAcross: { value: new THREE.Vector3(1, 0, 0) }, uMid: { value: new THREE.Vector3() }, uDim: { value: 1 } }
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, alphaToCoverage: true })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; varying vec2 vPatch;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 room = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
      room = batchingMatrix * room;
      #endif
      vRoom = (modelMatrix * room).xyz; vPatch = uv;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; varying vec2 vPatch; uniform vec3 uTone[5], uAcross, uMid; uniform vec2 uMade[5]; uniform int uFrom, uTo; uniform float uEdge, uDim;')
      .replace('#include <color_fragment>', `
        float side = dot(vRoom - uMid, uAcross) - uEdge, thin = fwidth(side); int look = side < 0.0 ? uTo : uFrom;
        vec2 cell = vPatch * ${LINES}.0, off = abs(fract(cell - 0.5) - 0.5) / max(fwidth(cell), 1e-5);
        diffuseColor.rgb = uTone[look] * (look == 0 || look > 2 ? vColor.rgb : vec3(1.0));
        if (look == 1) diffuseColor.a = 1.0 - smoothstep(0.7, 1.6, min(off.x, off.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = uMade[look].y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uMade[look].x;')
      .replace('#include <opaque_fragment>', `
        if (look == 1) outgoingLight = uTone[1] * uDim; else if (look == 2) outgoingLight = (normal * 0.5 + 0.5) * uDim;
        if (abs(uEdge) < 5.0 && abs(side) < min(thin * 1.2, 0.03)) { outgoingLight = vec3(1.0) * uDim; diffuseColor.a = 1.0; }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'teapot'
  return { m, u }
}

/** `at`: where it stands, `turn`: which way the spout points, in radians. Its parts have to be shaded together with the rest: `parts`. */
export function teapot(at, turn) {
  const geo = (lid, body) => { const g = new TeapotGeometry(HIGH / 2, 9, false, lid, body); g.translate(0, HIGH / 2, 0); g.rotateY(turn); g.translate(...at); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g }
  const body = geo(false, true), lid = geo(true, false), parts = [body, lid], { m, u } = glaze()
  let doll = null, look = 0, wipe = 1, moving = false
  const yaw = spring(0.95, 0.6), hop = spring(5.2, 0.28), rattle = spring(7, 0.2), mid = new THREE.Vector3(at[0], at[1] + HIGH / 2, at[2])
  return {
    parts,
    build() { doll = puppet({ body: { geo: body, at }, lid: { geo: lid, at: [at[0], at[1] + HIGH * 0.74, at[2]], under: 'body' } }, m); return doll.mesh },
    /** `st.camera` tells which way is across. */
    tap(st, calm) {
      u.uFrom.value = look; look = (look + 1) % LOOKS.length; u.uTo.value = look; wipe = calm ? 1 : 0
      doll.mesh.localToWorld(u.uMid.value.copy(mid)); u.uAcross.value.setFromMatrixColumn(st.camera.matrixWorld, 0).setY(0).normalize()
      yaw.to = yaw.to ? 0 : -Math.PI; if (calm) { yaw.x = yaw.to; yaw.v = 0 } else { hop.v += 1.5; rattle.v += 2.4 }
      moving = true
    },
    update(dt, night) {
      u.uDim.value = 1 - night * 0.86
      if (!moving) return false
      wipe = clamp(wipe + dt / 0.72); u.uEdge.value = wipe === 1 ? 9 : -1.5 + 3 * ease(wipe)
      const b = doll.node('body'), l = doll.node('lid'), home = b.userData.home, up = l.userData.home
      yaw.step(dt); hop.step(dt); rattle.step(dt)
      b.rotation.y = yaw.x; b.position.y = home.y + Math.max(0, hop.x); b.rotation.z = Math.max(0, hop.x) * 0.5
      l.position.y = up.y + Math.abs(rattle.x) * 0.55; l.rotation.set(rattle.x * 0.32, rattle.x * 0.8, 0)
      doll.follow(); moving = wipe < 1 || !(yaw.still && hop.still && rattle.still)
      return true
    },
  }
}
