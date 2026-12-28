// One WebGL renderer shared by every 3D stage on the site.
// Each stage owns a plain 2D canvas inside its section; we render off-screen and copy the frame over.
// That keeps a single GL context, and lets page text sit both behind and in front of an object.
// A stage belongs to the home page or to a project page on top of it (`root`), and follows the scroll of the one it belongs to.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { insist, keeper } from '../lib/keep.js'
import { LOW, is } from '../lib/screen.js'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const MAX_PIXELS = 5.6e6
const CUT = 0.75

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const span = (x, a, b) => clamp((x - a) / (b - a)) // position of x inside [a, b]
export const ease = x => x * x * (3 - 2 * x)
export const easeIO = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))

/* ---------- models ---------- */

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const keep = keeper()
export const model = name => keep(name, () => insist(() => loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)))

/** Centre an object on the origin and scale it so its largest side equals `size`. */
export function fit(object, size, axis) {
  const box = new THREE.Box3().setFromObject(object)
  const dim = box.getSize(new THREE.Vector3())
  const k = size / (axis ? dim[axis] : Math.max(dim.x, dim.y, dim.z))
  const holder = new THREE.Group()
  const mid = box.getCenter(new THREE.Vector3())
  object.position.sub(mid)
  holder.add(object)
  holder.scale.setScalar(k)
  holder.userData.size = dim.multiplyScalar(k)
  return holder
}

export function shadows(object, cast = true, receive = true) {
  object.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive } })
  return object
}

/** Whether the browser compiles shaders on the side. One that cannot (Firefox) stands still for each of them, up to a second. */
const aside = renderer => renderer.extensions.has('KHR_parallel_shader_compile')
/** Makes the programs for everything in `object` ready, as it will be drawn in `scene`. */
export const compile = async (renderer, object, camera, scene) => { if (aside(renderer)) await renderer.compileAsync(object, camera, scene).catch(() => {}); else renderer.compile(object, camera, scene) }

/* ---------- light ---------- */

let studio
/** A photo studio made of soft boxes, baked once into an environment map. */
export function studioEnv(renderer) {
  if (studio) return studio
  const s = new THREE.Scene()
  s.background = new THREE.Color(0.34, 0.34, 0.35)
  const panel = (w, h, power, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
  }
  panel(7, 7, 5.5, 0, 6, 1.5)      // overhead
  panel(2.2, 6, 9, -6, 1.6, 2.4)   // key, left
  panel(1.1, 6, 11, 6, 1, -1.2)    // rim, right
  panel(5, 1.2, 3, 0, 0.5, 7)      // fill, front
  panel(12, 12, 0.12, 0, -5, 0)    // dark floor
  const gen = new THREE.PMREMGenerator(renderer)
  studio = gen.fromScene(s, 0.035).texture
  gen.dispose()
  return studio
}

export function sun(scene, { color = 0xffffff, power = 2.2, pos = [-3, 6, 4], area = 3, map = 2048, radius = 5, bias = -0.0004 } = {}) {
  const l = new THREE.DirectionalLight(color, power)
  l.position.set(...pos)
  l.castShadow = true
  l.shadow.mapSize.set(map, map)
  Object.assign(l.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.1, far: 60 })
  l.shadow.radius = radius
  l.shadow.bias = bias
  l.shadow.normalBias = 0.012
  scene.add(l, l.target)
  return l
}

export function shadowPlane(size, opacity = 0.28, color = 0x000000) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity, color }))
  m.receiveShadow = true
  return m
}

/* ---------- one object on a stage ---------- */

/** Scene + camera for an exhibit. `need` is the space the object wants, in world units; the camera backs off until it fits. */
export function stand(env, { fov = 24, w = 7, h = 10, power = 1 } = {}) {
  const scene = new THREE.Scene()
  scene.environment = env
  scene.environmentIntensity = power
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 300)
  const need = { w, h, el: 0, az: 0, x: 0, y: 0, zoom: 1 }
  const aim = st => {
    camera.aspect = st.aspect
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    // On a phone the copy sits under the object, so the picture gets what is left between the top bar and the copy.
    // Held sideways, the copy stands to its left and right; on a small phone there is not enough room between the two, so it stays above them.
    const [top, room] = st.portrait ? [44, st.floor - 30] : !st.low ? [0, st.h] : st.aspect < 2.3 ? [26, st.h * 0.66] : [st.h * 0.03, st.h * 0.92]
    const d = Math.max(need.h * st.h / room / 2 / t, need.w / 2 / (t * st.aspect)) / need.zoom
    camera.position.set(
      need.x + Math.sin(need.az) * Math.cos(need.el) * d,
      need.y + Math.sin(need.el) * d,
      Math.cos(need.az) * Math.cos(need.el) * d)
    camera.lookAt(need.x, need.y, 0)
    camera.setViewOffset(st.w, st.h, 0, (st.h - room) / 2 - top, st.w, st.h)
    camera.updateProjectionMatrix()
    return d
  }
  return { scene, camera, need, aim }
}

/* ---------- engine ---------- */

export function createEngine() {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch {
    document.documentElement.classList.add('no-gl')
    return null
  }
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setPixelRatio(1)

  const stages = []
  let quality = 1, drew = 0

  let place = 0, moved = 0 // where the page was scrolled to, and when that last changed
  const waits = !aside(renderer)
  let hushed = false // a project page is coming or going: nothing new is made meanwhile (sub/shell.js)
  /** Wait for a good moment to bring something new to the graphics card: where that would stop the page, until it has stood still for a third of a second, but no longer than three. */
  async function lull() {
    const since = performance.now()
    while (hushed || (waits && performance.now() - moved < 330 && performance.now() - since < 3000)) await new Promise(requestAnimationFrame)
  }

  // The graphics card can lose everything it was given: when its driver starts again, or on a phone that needs the memory for something else. Much of it the card had drawn itself, once, and nobody else has it.
  // So the last picture stays, and as soon as there is a card again the page starts afresh, where it was. Not twice within a minute, though.
  let lost = 0
  function afresh() {
    if (document.hidden) return document.addEventListener('visibilitychange', afresh, { once: true })
    try { if (Date.now() - sessionStorage.getItem('afresh') < 60000) return; sessionStorage.setItem('afresh', Date.now()) } catch { return }
    location.reload()
  }
  renderer.domElement.addEventListener('webglcontextlost', () => { lost = performance.now() })
  renderer.domElement.addEventListener('webglcontextrestored', () => { lost = 0; afresh() })

  // With reduced motion nothing moves by itself. While nobody touches the page, four pictures a second are enough to show what has just arrived.
  let touched = 0, since = 0, empty = true // when somebody last did something, seconds since the last picture, and whether a canvas has lost its own, as it does when its size changes
  if (calm) for (const e of ['pointermove', 'pointerdown', 'pointerup', 'touchmove', 'wheel', 'keydown', 'click']) addEventListener(e, () => { touched = performance.now() }, { capture: true, passive: true })
  const sleeps = now => calm && !empty && since < 0.25 && now - moved > 1500 && now - touched > 4000

  // How long frames take, in rounds of 50. `before`: the usual length before the last cut in resolution. `held`: the length no cut could change.
  let round = [], last = 0, before = 0, held = 0
  /** Lowers the resolution when frames take too long. If that changes nothing it goes back up: then it is not the drawing that is slow, the browser holds the page at 30 frames a second, as it does on a low battery. Runs before drawing, because a canvas is empty once its size has changed. */
  function pace() {
    const now = performance.now(), took = now - last
    last = now
    if (!drew || stages.some(s => s.loading)) { round = []; return }
    if (round.push(took) < 50) return
    const usual = round.sort((a, b) => a - b)[25]
    round = []
    if (before && usual > before * 0.85) { quality /= CUT; held = usual; before = 0; measure() }
    else if (usual > Math.max(30, held * 1.3) && quality > 0.6) { before = usual; quality *= CUT; measure() }
    else before = 0
  }

  function add({ section, canvas, build, preload = 1.6, root = null }) {
    const stage = {
      section, canvas, build, preload, root,
      ctx: canvas.getContext('2d'),
      view: null, loading: false, failed: false,
      top: 0, height: 1, w: 1, h: 1,
      state: {
        t: 0, dt: 0, p: 0, enter: 0, leave: 0, w: 1, h: 1, aspect: 1, portrait: false, low: false, floor: 1,
        pointer: { x: 0, y: 0, over: false }, drag: { x: 0, y: 0, vx: 0, vy: 0, on: false },
      },
    }
    bindPointer(stage)
    stages.push(stage)
    return stage
  }

  /** Take a stage off the page again. Models stay in the cache; whatever the stage made itself is its own to `dispose`. */
  function remove(stage) {
    stages.splice(stages.indexOf(stage), 1)
    stage.gone = true
    close(stage)
  }
  function close(stage) {
    stage.view?.dispose?.()
    stage.view?.scene?.traverse(o => { if (o.isLight) o.dispose() }) // three keeps a light's shadow map until it is told
    stage.view = null
  }

  /** What the graphics card holds for a stage. What it has drawn itself is not in the list: nobody could give it that again. */
  function uses({ scene }) {
    const all = new Set(), seen = new Set(), take = x => { if (x?.isTexture && !x.isRenderTargetTexture) all.add(x) }
    scene.traverse(o => {
      if (o.geometry) all.add(o.geometry)
      for (const m of [o.material ?? [], o.customDepthMaterial ?? []].flat()) {
        if (seen.has(m)) continue
        seen.add(m); Object.values(m).forEach(take)
        for (const u of Object.values(renderer.properties.get(m).uniforms ?? m.uniforms ?? {})) take(u?.value)
      }
    })
    return all
  }
  /** A stage that is out of sight gives back its canvas and its shadow maps, 50 to 150 megabytes. It gets them again with its next picture. */
  function sleep(stage) {
    if (!stage.asleep) { stage.asleep = true; stage.canvas.width = stage.canvas.height = 0 }
    stage.view?.scene.traverse(({ shadow }) => { if (shadow?.map) { shadow.map.dispose(); shadow.map = null; shadow.needsUpdate = true } })
  }
  /** Puts a stage to rest that is far away: its picture goes, and everything on the graphics card that no other stage uses. The models stay in memory, and when it comes near again it is built anew. */
  function rest(stage) {
    if (!stage.view) return
    const own = uses(stage.view)
    for (const s of stages) if (s !== stage && s.view) for (const x of uses(s.view)) own.delete(x)
    close(stage)
    for (const x of own) x.dispose()
    stage.section.classList.remove('is-ready'); sleep(stage)
  }

  /** Hands a stage over to the graphics card ahead of its first picture, which would otherwise stop the page: a texture at every step, and in the end a picture nobody sees. */
  function* warm(stage) {
    for (const x of uses(stage.view)) if (x.isTexture) { renderer.initTexture(x); yield }
    stage.view.update(stage.state)
    renderer.render(stage.view.scene, stage.view.camera)
    sleep(stage)
  }

  function bindPointer(stage) {
    const { canvas, state } = stage
    let id = null, lx = 0, ly = 0, moved = 0
    const at = e => {
      const r = canvas.getBoundingClientRect()
      state.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1
      state.pointer.y = -(((e.clientY - r.top) / r.height) * 2 - 1)
    }
    canvas.addEventListener('pointermove', e => {
      at(e); state.pointer.over = e.pointerType === 'mouse'
      if (id !== e.pointerId) return
      const dx = e.clientX - lx, dy = e.clientY - ly
      lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy)
      state.drag.x += dx; state.drag.y += dy; state.drag.vx = dx; state.drag.vy = dy
    })
    canvas.addEventListener('pointerdown', e => {
      if (e.button || !e.isPrimary) return // a second finger does not take the drag over
      at(e); id = e.pointerId; lx = e.clientX; ly = e.clientY; moved = 0; state.drag.on = true
      canvas.setPointerCapture(id); canvas.classList.add('is-held')
      stage.view?.press?.(state)
    })
    const end = e => {
      if (id !== e.pointerId) return
      id = null; state.drag.on = false; canvas.classList.remove('is-held')
      if (e.type === 'pointerup' && moved < 6) { at(e); stage.view?.tap?.(state) }
      stage.view?.release?.(state)
    }
    stage.letGo = () => {
      if (id === null) return
      id = null; state.drag.on = false; canvas.classList.remove('is-held')
      stage.view?.release?.(state)
    }
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener('pointerleave', () => { state.pointer.over = false; stage.view?.leave?.() })
  }

  /** Read the layout again: after a resize, or after stages were added. */
  function measure() {
    empty = true
    for (const s of stages) {
      const r = s.section.getBoundingClientRect()
      s.top = r.top + (s.root ? s.root.scrollTop - s.root.getBoundingClientRect().top : window.scrollY); s.height = r.height
      const c = s.canvas.parentElement.getBoundingClientRect()
      const w = Math.round(c.width), h = Math.round(c.height)
      let dpr = Math.min(devicePixelRatio || 1, 2) * quality
      dpr = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h)))
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr)
      s.px = [pw, ph]
      if (!s.asleep && (s.canvas.width !== pw || s.canvas.height !== ph)) { s.canvas.width = pw; s.canvas.height = ph }
      s.w = w; s.h = h
      Object.assign(s.state, { w, h, aspect: w / h, portrait: w / h < 0.85, low: is(LOW), floor: s.section.querySelector('.cap')?.offsetTop ?? h })
      s.view?.resize?.(s.state)
    }
  }

  async function ensure(stage) {
    if (stage.view || stage.loading || stage.failed || hushed) return
    stage.loading = true
    try {
      const view = await stage.build({ renderer, env: studioEnv(renderer), stage, lull })
      view.resize?.(stage.state)
      view.camera && await compile(renderer, view.scene, view.camera)
      if (stage.gone) { view.dispose?.(); return }
      stage.view = view
      stage.section.classList.add('is-ready')
    } catch (err) {
      stage.failed = true
      stage.section.classList.add('is-failed')
      console.error('[stage]', stage.section.id, err)
    }
    stage.loading = false
  }

  /** Draw what is on screen. `at`: exact scroll position of the home page, and of the project page if one is open; leave one out and its stages rest. */
  function frame(t, dt, at) {
    const vh = window.innerHeight, now = performance.now(), here = at.top ?? at.home
    if (Math.abs(here - place) > 0.5) { place = here; moved = now }
    since += dt
    if (lost || renderer.getContext().isContextLost()) { if (lost && now - lost > 6000) { lost = Infinity; afresh() } return } // no card for six seconds: without one the page comes up as text and pictures
    if (sleeps(now)) { drew = 0; return }
    dt = Math.min(0.1, since); since = 0
    pace(); drew = 0; empty = false
    for (const s of stages) {
      const y = s.at !== undefined ? s.at : s.root ? at.top : at.home // `at`: a project page that is coming or going has a place of its own, null while it waits (sub/leaf.js)
      if (y == null || s.off) continue // `off`: the part of the page it belongs to keeps it out of the picture
      const near = y + vh > s.top - vh * s.preload && y < s.top + s.height + vh * 0.6
      if (near) ensure(s)
      const top = s.top - y, bottom = top + s.height
      if (!s.view || bottom <= 0 || top >= vh) continue
      if (s.asleep) { s.asleep = false; [s.canvas.width, s.canvas.height] = s.px }
      const st = s.state
      st.t = t; st.dt = dt
      st.p = clamp((y - s.top) / Math.max(1, s.height - s.h))
      st.enter = clamp((y + vh - s.top) / vh)
      st.leave = clamp((y + vh - (s.top + s.height)) / vh)
      s.view.update(st)
      if (!st.drag.on) { st.drag.vx *= 0.9; st.drag.vy *= 0.9 }
      const { width, height } = s.canvas
      if (renderer.domElement.width !== width || renderer.domElement.height !== height) renderer.setSize(width, height, false)
      const undo = s.pose?.(s.view, st) // the camera is somewhere else for this one picture, while the thing makes its entrance (sub/entry.js)
      renderer.render(s.view.scene, s.view.camera)
      undo?.()
      s.ctx.globalCompositeOperation = 'copy'
      s.ctx.drawImage(renderer.domElement, 0, 0)
      drew++
    }
  }

  return { renderer, stages, add, remove, sleep, rest, warm, measure, frame, ensure, lull, hush: on => { hushed = on }, letGo: () => stages.forEach(s => s.letGo()) }
}

/* ---------- drag to turn ---------- */

/** Turns drag distance into yaw/pitch with inertia; pitch springs back, yaw stays where you left it. */
export function turntable({ yaw = 0.006, pitch = 0.004, maxPitch = 0.6, home = false } = {}) {
  const s = { yaw: 0, pitch: 0, _x: 0, _y: 0, spin: 0 }
  s.step = st => {
    const dx = st.drag.x - s._x, dy = st.drag.y - s._y
    s._x = st.drag.x; s._y = st.drag.y
    if (st.drag.on) { s.yaw += dx * yaw; s.pitch = clamp(s.pitch + dy * pitch, -maxPitch, maxPitch); s.spin = dx * yaw }
    else {
      s.yaw += s.spin; s.spin *= Math.exp(-3.2 * st.dt)
      s.pitch = damp(s.pitch, 0, 2.2, st.dt)
      if (home) s.yaw = damp(s.yaw, Math.round(s.yaw / (Math.PI * 2)) * Math.PI * 2, 1.4, st.dt)
    }
    return s
  }
  return s
}
