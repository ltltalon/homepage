// The two pools of In Water: black and nearly still, with the building upside down in them.
// The building is drawn a second time, hanging below the water, by the same camera but in plain light, into a picture as wide as the screen; the water looks things up in that picture, a little beside where they are.
// The picture is drawn anew only when the camera, the stand or the roof has moved. The waves go on without it.
import * as THREE from 'three'
import { compile, damp } from '../../gl/engine.js'
import { M, WATER, X, Y } from './in-water-size.js'

const SHARE = 0.8, NIGHT = 0x060505 // of the size of the screen; what lies behind everything
const TONE = { card: 0.9, grey: 0.34, ink: 0.012, metal: 0.3 }

const sun = { value: new THREE.Vector3() }
const under = tone => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { uTone: { value: tone }, uSun: sun },
  vertexShader: `varying vec3 vN; varying float vH;
    void main() { vec4 p = vec4(position, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vN = n; vH = p.y; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
  fragmentShader: `varying vec3 vN; varying float vH; uniform float uTone; uniform vec3 uSun;
    void main() { // what is higher up is lost in the dark sooner, so the foot of a column is the clearest part of it
      vec3 n = normalize(vN); float light = .26 + .16 * n.y + .95 * max(dot(n, uSun), 0.); light *= mix(1., .38, smoothstep(${Y(0).toFixed(2)}, ${Y(15).toFixed(2)}, vH));
      gl_FragColor = vec4(uTone * light * vec3(1., .965, .91), 1.); }`,
})

/** The camera goes on settling long after it seems to stand still. */
const same = (a, b) => a.elements.every((x, i) => Math.abs(x - b.elements[i]) < 4e-4)

export function createPools(renderer) {
  const picture = new THREE.WebGLRenderTarget(16, 16, { samples: 4, type: THREE.HalfFloatType }), scene = new THREE.Scene(), place = new THREE.Group(), flip = new THREE.Group()
  scene.background = new THREE.Color(NIGHT); scene.matrixWorldAutoUpdate = false; scene.add(place); place.add(flip); place.matrixAutoUpdate = false
  flip.scale.y = -1; flip.position.y = 2 * Y(WATER)
  const looks = Object.fromEntries(Object.entries(TONE).map(([k, t]) => [k, under(t)])), look = o => looks[o.material.name.split('.')[0]]
  const stirred = new Float32Array(9)
  const water = new THREE.ShaderMaterial({
    uniforms: { uUnder: { value: picture.texture }, uT: { value: 0 }, uStir: { value: stirred }, uSee: { value: new THREE.Matrix4() } },
    vertexShader: `varying vec3 vP, vAt; void main() { vAt = position; vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `varying vec3 vP, vAt; uniform sampler2D uUnder; uniform float uT, uStir[9]; uniform mat4 uSee;
      vec2 wave(vec2 p, vec2 d, float k, float w) { return d * cos(dot(p, d) * k + uT * w); }
      void main() {
        float line = clamp((vAt.x - ${X(0).toFixed(3)}) / ${(10 * M).toFixed(3)}, 0., 7.999); int i = int(line); float stir = mix(uStir[i], uStir[i + 1], fract(line));
        vec2 p = vAt.xz, q = p + .3 * vec2(sin(p.y * 1.9 + uT * .23), sin(p.x * 1.6 - uT * .19)); // bent once more, so that no wave runs straight
        vec2 s = wave(q, vec2(.92, .39), 2.3, .5) * .5 + wave(q, vec2(-.42, .91), 3.7, .62) * .36 + wave(q, vec2(.64, -.77), 6.3, .9) * .2;
        vec2 quick = wave(q, vec2(.98, .17), 7.4, 3.6) * .6 + wave(q, vec2(.8, -.6), 11.3, 4.7) * .4;
        s = s * .022 + (s * .05 + quick * .045) * stir;
        vec3 see = normalize(vP - cameraPosition), n = normalize(vec3(s.x, 1., s.y)), to = reflect(see, n); to.y = -to.y; // the mirrored building hangs below: so the way there goes down
        vec4 c = uSee * vec4(vP + to * 2.4, 1.);
        float f = .1 + .9 * pow(1. - max(dot(-see, n), 0.), 2.6);
        gl_FragColor = vec4(vec3(.0022, .0024, .0026) + texture2D(uUnder, c.xy / c.w * .5 + .5).rgb * f, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  let w = 0, h = 0, fresh = false
  const seen = new THREE.Matrix4(), stood = new THREE.Matrix4(), from = new THREE.Vector3(-0.42, 0.62, 0.66).normalize(), back = new THREE.Matrix4()

  return {
    water, stirred,
    /** `next`: the building as it comes from its file. The plain version is good enough for the water; of the finer one it takes the roof. Back: what to call when it takes over. */
    wear(next, fine) {
      const still = [], many = []
      next.traverse(o => { if (!o.isMesh || !look(o)) return; if (o.isInstancedMesh) many.push(o); else if (!fine) still.push(new THREE.Mesh(o.geometry, look(o))) })
      return () => {
        for (const o of flip.children.filter(o => o.isInstancedMesh && !o.userData.keep)) flip.remove(o)
        for (const o of still) flip.add(o)
        for (const o of many) this.hang(o, 'card')
        fresh = false
      }
    },
    /** Something made of many equal parts: it moves when they do. */
    hang(o, as, keep = false) {
      const twin = new THREE.InstancedMesh(o.geometry, looks[as], 0); twin.count = o.count; twin.instanceMatrix = o.instanceMatrix; twin.frustumCulled = false; twin.userData.keep = keep; flip.add(twin)
    },
    /** Takes the mirrored building over to the graphics card, one part after the other. `turn`: see gl/turns.js. */
    async ready(turn) {
      const eye = new THREE.PerspectiveCamera(), all = [...flip.children], draw = f => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(picture); const back = f(); renderer.setRenderTarget(was); return back }
      await draw(() => compile(renderer, scene, eye)) // a program depends on where it draws
      for (const o of all) { all.forEach(x => { x.visible = x === o; x.frustumCulled = false }); draw(() => renderer.render(scene, eye)); await turn() }
      for (const o of all) { o.visible = true; o.frustumCulled = !o.isInstancedMesh }
    },
    step(st, object, moved) {
      let much = 0
      for (let i = 0; i < 9; i++) much = Math.max(much, stirred[i] = damp(stirred[i], 0, 0.8, st.dt))
      water.uniforms.uT.value = (water.uniforms.uT.value + st.dt * (1 + 0.6 * much)) % 5000
      const k = SHARE * Math.min(devicePixelRatio, 2) / Math.max(1, devicePixelRatio * st.w * st.h / 2.2e6), W = Math.max(16, Math.round(st.w * k)), H = Math.max(16, Math.round(st.h * k))
      if (W !== w || H !== h) { picture.setSize(w = W, h = H); fresh = false }
      object.updateWorldMatrix(true, false)
      if (fresh && !moved && same(seen, st.camera.matrixWorldInverse) && same(stood, object.matrixWorld)) return
      seen.copy(st.camera.matrixWorldInverse); stood.copy(object.matrixWorld); fresh = true
      water.uniforms.uSee.value.multiplyMatrices(st.camera.projectionMatrix, st.camera.matrixWorldInverse)
      place.matrix.copy(object.matrixWorld); sun.value.copy(from).transformDirection(back.copy(object.matrixWorld).invert())
      place.matrixWorldNeedsUpdate = true; scene.updateMatrixWorld(true)
      const was = renderer.getRenderTarget()
      renderer.setRenderTarget(picture); renderer.render(scene, st.camera); renderer.setRenderTarget(was)
    },
  }
}
