// The picture on the monitor: one robot, drawn twice. Left of the line as it used to be, right of it as it is now.
import * as THREE from 'three'
import { compile, ease, model, span } from '../engine.js'
import { fresh } from '../turns.js'
import { open } from './frame.js'
import { drawBall, looks, tangents } from './looks.js'
import { sample } from './mips.js'

const DARK = 0x17392c, MINT = 0x9fd0b4
export const ASK = 1.5, FROZEN = 20, HITCH = 0.05 // when the normal view is switched on, and how long each version needs for it
export const BEAT = 0.42, FRAMES = 9 // the opening, slowed down: seconds per frame, and frames until it starts over
const NEAR = 590, FAR = 64 // zooming out: from this many rows of pixels down to this many
const SHARP = 9.1 // measured: the smaller copy of its texture the robot asks for is this minus log2(rows)
export const CAP = 1 // the last copy that may be used now
const NEVER = 1000 // no limit on the smaller copies of a texture

const blot = /* glsl */`varying vec2 vUv; void main() { float d = 1.0 - min(1.0, length(vUv - 0.5) * 2.0); gl_FragColor = vec4(0.02, 0.09, 0.07, d * d * 0.55); }`
const flat = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const cover = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }'

/** How far the picture has zoomed out: rows of pixels, and which copy of the texture that calls for. Out, a while there, and back in. */
export function zoomed(clock, still) {
  const c = clock % 11, z = still ? 1 : ease(span(c, 0.9, 3.4)) * (1 - ease(span(c, 9.4, 10.8))), rows = Math.round(NEAR * (FAR / NEAR) ** z)
  return { rows, level: Math.max(0, SHARP - Math.log2(rows)) }
}

export async function buildRobot(renderer) {
  const gltf = await model('robot-screen'); let source; gltf.scene.traverse(o => { if (o.isMesh) source = o })
  const { map, normalMap } = source.material, gl = renderer.getContext(), geometry = source.geometry.clone()
  const ball = new THREE.CanvasTexture(drawBall()), look = looks({ map, normalMap }, ball), ready = tangents(geometry)

  geometry.computeBoundingBox()
  const box = geometry.boundingBox, size = box.getSize(new THREE.Vector3()), middle = box.getCenter(new THREE.Vector3()), k = 2 / size.y
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100), split = { value: 0.5 }

  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: cover, uniforms: { split, a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
    fragmentShader: 'varying vec2 vUv; uniform float split; uniform vec3 a, b; void main() { gl_FragColor = vec4(vUv.x < split ? a : b, 1.0); }',
  }))
  back.renderOrder = -1; back.frustumCulled = false; scene.add(back)
  const plain = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) // the numbers as they are, without conversion
  const shade = new THREE.ShaderMaterial({ vertexShader: flat, fragmentShader: blot, transparent: true, depthWrite: false })

  /* each half draws only on its own side of the line */
  const area = new THREE.Vector4(); let target = null
  const only = (o, left) => {
    o.onBeforeRender = () => { if (!target.halves) return; const { width: w, height: h } = target, x = Math.round(split.value * w); renderer.state.setScissorTest(true); renderer.state.scissor(area.set(left ? 0 : x, 0, left ? x : w - x, h)) }
    o.onAfterRender = () => { if (target.halves) renderer.state.setScissorTest(false) }
    o.frustumCulled = false; return o
  }
  const half = left => {
    const view = new THREE.Group(), turn = new THREE.Group(), body = only(new THREE.Mesh(geometry, look.coat), left), dark = only(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2), shade), left)
    body.scale.setScalar(k); body.position.copy(middle).multiplyScalar(-k); turn.add(body); dark.rotation.x = -Math.PI / 2; dark.position.y = -1.0
    view.add(turn, dark); view.matrixAutoUpdate = false; scene.add(view)
    return { view, turn, body, dark }
  }
  const L = half(true), R = half(false)
  /* few pixels, and their enlargement */
  const few = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(NEAR * 1.6), NEAR, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter })), part = { value: new THREE.Vector2(1, 1) }
  const loupe = few.map((t, i) => {
    const fragmentShader = 'varying vec2 vUv; uniform sampler2D t; uniform vec2 part; void main() { gl_FragColor = texture2D(t, vUv * part); }'
    const m = only(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: cover, uniforms: { t: { value: t.texture }, part }, fragmentShader })), !i)
    m.visible = false; scene.add(m); return m
  })

  const m4 = new THREE.Matrix4(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), old = new THREE.Color()
  /** A view of the robot: how far the viewer has gone round it, up, closer, and past it. Moves the robot instead of the camera, since both halves share one. */
  const views = {
    saved: [0, 0.16, 1, 0, 0], wrong: [[1.35, -0.1, 0.42, -0.95, 0.35], [-0.6, 0.8, 1.9, -0.7, -0.55], [2.6, 0.25, 0.85, -0.6, 0.05]],
  }
  const see = (h, [az, el, near, x, y]) => { h.view.matrix.compose(v3.set(x, y, 0), q4.setFromEuler(e3.set(el, az, 0)), one.setScalar(near)); h.view.matrixWorldNeedsUpdate = true }
  function render(to, halves) {
    target = to; target.halves = halves
    const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; renderer.getClearColor(old)
    renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(to); renderer.render(scene, camera)
    renderer.setRenderTarget(was); renderer.setClearColor(old, alpha); renderer.shadowMap.autoUpdate = auto
  }
  function sampler(capped) {
    renderer.initTexture(map); const handle = renderer.properties.get(map).__webglTexture
    renderer.state.bindTexture(gl.TEXTURE_2D, handle) // three keeps track of what is bound
    if (capped) sample(gl, CAP, Math.min(16, renderer.capabilities.getMaxAnisotropy())); else sample(gl, NEVER, 1)
  }
  sampler(true)

  /* the opening: the right half goes through frame.js */
  let round = -1, arrived = null
  const stage = { hidden: true, look: v => see(R, v), draw() {} }

  const out = new THREE.WebGLRenderTarget(8, 8, { samples: 4 })
  return {
    texture: out.texture, ball, map,
    ready,
    /** Brings the four looks and the pictures over to the graphics card, one at a time. */
    async warm(turn) {
      for (const m of Object.values(look)) {
        const was = renderer.getRenderTarget(); L.body.material = m
        renderer.setRenderTarget(out); const made = compile(renderer, scene, camera, scene); renderer.setRenderTarget(was) // for where it is going to be drawn
        await made; await turn()
      }
      for (const t of [map, normalMap, ball]) { renderer.initTexture(t); await turn() }
      sampler(true)
    },
    /** `id`: which problem. `clock`: seconds since it came up. `turn`: how far the robot has turned. `at`: where the line is, 0–1. `low`: leaves room above the robot. */
    draw({ id, clock, turn, at, w, h, still, low = false }) {
      if (out.width !== w || out.height !== h) out.setSize(w, h)
      split.value = at; camera.aspect = w / h; camera.position.set(0, low ? 0.13 : 0, low ? 6.6 : 5.8); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
      back.material.uniforms.a.value.copy(plain(DARK)); back.material.uniforms.b.value.copy(plain(MINT))
      see(L, views.saved); see(R, views.saved)
      for (const o of [L, R]) { o.turn.rotation.y = turn; o.body.visible = o.dark.visible = true; o.body.material = look.coat }
      loupe.forEach(m => { m.visible = false })
      if (id === 'tangents') {
        const done = clock - ASK
        if (done > 0) { R.body.material = look.bumps; if (done < HITCH) R.turn.rotation.y = turn - done * 0.5 }
        if (done > 0 && done < FROZEN && !still) L.turn.rotation.y = turn - done * 0.5 // the page does nothing at all until it has finished
        else if (done >= FROZEN) L.body.material = look.bumps
      } else if (id === 'mips') {
        const { rows } = zoomed(clock, still), wide = Math.round((w / h) * rows)
        part.value.set(wide / few[0].width, rows / few[0].height)
        for (const [i, t] of few.entries()) {
          const mine = i ? R : L, other = i ? L : R
          other.body.visible = other.dark.visible = false; mine.body.visible = mine.dark.visible = true
          split.value = i ? 0 : 1; t.viewport.set(0, 0, wide, rows); sampler(!!i); render(t, false)
        }
        split.value = at; L.body.visible = L.dark.visible = R.body.visible = R.dark.visible = false
        loupe.forEach(m => { m.visible = true })
      } else if (id === 'frame') {
        for (const o of [L, R]) o.turn.rotation.y = -0.5
        const beat = Math.floor(clock / BEAT), step = beat % FRAMES
        if (Math.floor(beat / FRAMES) !== round) { round = Math.floor(beat / FRAMES); open(stage, new Promise(done => { arrived = done })) }
        if (step >= 3) arrived?.(views.saved)
        see(L, still ? views.wrong[0] : step < 3 ? views.wrong[step] : views.saved)
        R.body.visible = R.dark.visible = !stage.hidden || !!still
      } else if (id === 'matcap') { L.body.material = look.glare; R.body.material = look.matcap }
      render(out, true)
    },
    /** Small pictures of the opening, for the film strip: three wrong views and the right one. All are drawn before the first is fetched, for whoever asks at once has to wait until the card is through. */
    async film(w, h, turn) {
      camera.aspect = w / h; camera.position.set(0, 0, 6.6); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
      R.body.visible = R.dark.visible = false; L.body.visible = L.dark.visible = true; L.body.material = look.coat; L.turn.rotation.y = -0.5; loupe.forEach(m => { m.visible = false }); split.value = 1
      const drawn = [...views.wrong, views.saved, views.saved].map((v, i) => { const t = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); back.material.uniforms.a.value.copy(plain(i < 4 ? DARK : MINT)); see(L, v); render(t, false); return t }), px = new Uint8Array(w * h * 4), list = []
      fresh(); await turn()
      for (const t of drawn) {
        renderer.readRenderTargetPixels(t, 0, 0, w, h, px); t.dispose()
        const c = document.createElement('canvas'); c.width = w; c.height = h
        const g = c.getContext('2d'), d = g.createImageData(w, h); for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
        g.putImageData(d, 0, 0); list.push(c); await turn()
      }
      return list
    },
  }
}
