// One WebGL renderer shared by every 3D stage on the site.
// Each stage owns a plain 2D canvas inside its section; we render off-screen and copy the frame over.
// That keeps a single GL context, and lets page text sit both behind and in front of an object.
// A stage belongs to the home page or to a project page on top of it (`root`), and follows the scroll of the one it belongs to.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { keeper, pause, take } from '../lib/keep.js'
import { HANDHELD, LOW, is } from '../lib/screen.js'
import { small } from '../lib/small.js'
import { beat, clear, firsts, free, fresh, thin, turns } from './turns.js'
import './shaders.js'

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
export const model = name => keep(name, () => take(small(`models/${name}.glb`), url => loader.loadAsync(url)))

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
const plate = new THREE.WebGLRenderTarget(1, 1), nobody = new THREE.Camera(), bare = new WeakMap()
/** Asks for the programs of `o` as it is drawn with `material` in the light of `scene`, but into a picture of its own and not onto the page: three writes others for that. */
function ask(renderer, o, material, scene, programs) {
  if (!bare.has(scene)) bare.set(scene, { traverseVisible: f => scene.traverseVisible(f) }) // its lights only: shadows know neither its sky nor its fog
  const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()]
  renderer.setRenderTarget(plate)
  renderer.compile({ traverse: f => f(Object.create(o, { material: { value: material } })), traverseVisible() {} }, nobody, bare.get(scene))
  renderer.setRenderTarget(...was)
  renderer.properties.get(material).programs?.forEach(p => programs.add(p))
}
const BEHIND = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }, veils = new Map()
/** The material three will draw the shadow of `o` with, or one that needs the same program: it only makes its own when it draws the first shadow, and the page stands still for each of them. */
function veil(o, m) {
  const how = { side: m.shadowSide ?? BEHIND[m.side], map: m.map, alphaMap: m.alphaMap, alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest }
  if (o.customDepthMaterial) return Object.assign(o.customDepthMaterial, how)
  const blank = t => t && Object.assign(new THREE.Texture(), { channel: t.channel }), key = [how.side, how.map?.channel, how.alphaMap?.channel, how.alphaTest > 0].join()
  if (!veils.has(key)) veils.set(key, new THREE.MeshDepthMaterial({ ...how, map: blank(how.map) ?? null, alphaMap: blank(how.alphaMap) ?? null }))
  return veils.get(key)
}
/**
 * A renderer that draws nothing and only asks for the programs which that would take, so that they are compiled side by side, and before anybody waits for them. `programs`: where they are collected.
 * They are gone again with the materials that asked for them: whatever was drawn with this one has to stay until it is drawn in earnest.
 */
export function scout(renderer, programs = new Set()) {
  const seen = new Map()
  return Object.create(renderer, {
    setRenderTarget: { value() {} }, clear: { value() {} },
    render: { value(scene) {
      scene.traverse(o => {
        const m = scene.overrideMaterial ?? o.material
        if (m && !seen.get(o)?.has(m)) { seen.set(o, (seen.get(o) ?? new Set()).add(m)); ask(renderer, o, m, scene, programs) }
      })
    } },
  })
}
/**
 * Waits until `programs` are ready. Then it has their names looked up, for three does so only when it draws with one for the first time; and the answer would have to wait for everything that is being drawn.
 * After that nobody needs the text of their shaders any more, which the browser would keep, and the card's own version of it as well: 30 megabytes in the first view.
 */
export async function ready(renderer, programs, turn = null) {
  const gl = renderer.getContext()
  if (aside(renderer)) for (;;) { if (!free()) await clear(); if (![...programs].some(p => p.program && !p.isReady())) break; await pause(10) }
  for (const p of programs) if (p.program) { p.getUniforms(); for (const s of gl.getAttachedShaders(p.program) ?? []) gl.detachShader(p.program, s); if (turn) await turn() }
}
const done = new WeakMap()
/**
 * Makes the programs for everything in `object` ready, as it will be drawn in `scene`, and those for its shadows. `turn` (gl/turns.js): lets others go first between two meshes; without it all of them are asked for at once.
 * `scene.userData.plain`: a material that everything in there is drawn with as well.
 */
export async function compile(renderer, object, camera, scene = object, turn = null) {
  const list = [], programs = new Set(), { plain } = scene.userData, onto = renderer.getRenderTarget() ? 'picture' : 'page'; let shade = false
  scene.traverseVisible(o => { shade ||= o.isLight && o.castShadow })
  object.traverse(o => { if (o.material) list.push(o) })
  for (const o of list) {
    const was = done.get(o); if (was?.scene === scene && was.material === o.material && was.onto === onto) continue // a room brings its things over one by one, and then comes as a whole
    done.set(o, { scene, material: o.material, onto })
    for (const m of renderer.compile(o, camera, scene)) renderer.properties.get(m).programs?.forEach(p => programs.add(p))
    if (shade && (o.castShadow || o.customDepthMaterial)) for (const m of [o.material].flat()) ask(renderer, o, veil(o, m), scene, programs) // whatever has a material for its shadow will throw one, if not yet
    if (plain) ask(renderer, o, plain, scene, programs)
    if (turn) await turn()
    await thin(renderer)
  }
  await ready(renderer, programs, turn)
}

/** What the graphics card holds for `root` and everything in it: shapes and pictures. What it has drawn itself is not in the list: nobody could give it that again. */
export function held(renderer, root) {
  const all = new Set(), seen = new Set(), take = x => { if (x?.isTexture && !x.isRenderTargetTexture) all.add(x) }
  root.traverse(o => {
    if (o.geometry) all.add(o.geometry)
    for (const m of [o.material ?? [], o.customDepthMaterial ?? []].flat()) {
      if (seen.has(m)) continue
      seen.add(m); Object.values(m).forEach(take)
      for (const u of Object.values(renderer.properties.get(m).uniforms ?? m.uniforms ?? {})) take(u?.value)
    }
  })
  return all
}

/* ---------- light ---------- */

/**
 * What shiny things mirror, taken from `scene`. `texture` stands in for it from the start: three has to know its size when it writes the programs of whatever mirrors it. `make()` gives the real one.
 * Its programs are asked for at once, see `scout`: wait for `ready(renderer, programs)`, or `make` has to.
 */
export function mirror(renderer, scene, blur) {
  const programs = new Set(), first = new THREE.PMREMGenerator(scout(renderer, programs)), { texture } = first.fromScene(scene, blur)
  return { texture, programs, make() { const gen = new THREE.PMREMGenerator(renderer), map = gen.fromScene(scene, blur).texture; gen.dispose(); first.dispose(); fresh(); return map } }
}

let studio = null
/** A photo studio made of soft boxes, baked once into an environment map. */
const studioEnv = renderer => (studio ??= (async () => {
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
  const { programs, make } = mirror(renderer, s, 0.035)
  await ready(renderer, programs)
  return make()
})())

/**
 * Gives a light its shadow map, `w` × `h` points, or half as many each way on a phone, where nobody can tell. `radius`: how soft an edge is, in points of the whole one.
 * With every map three makes a colour picture of the same size, four bytes a point, and nobody ever looks at it. Right before it looks for the map it asks for `getFrameExtents`; so it finds one there whose picture has a single byte.
 */
export function shade(light, w, h = w, radius = 1) {
  const { shadow } = light, k = HANDHELD ? 0.5 : 1, extents = shadow.getFrameExtents()
  light.castShadow = true; shadow.mapSize.set(w * k, h * k); shadow.radius = radius * k
  shadow.getFrameExtents = () => {
    if (!shadow.map) {
      const { x, y } = shadow.mapSize, depthTexture = Object.assign(new THREE.DepthTexture(x, y, THREE.UnsignedIntType), { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
      shadow.map = new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat, depthTexture })
      shadow.camera.updateProjectionMatrix()
    }
    return extents
  }
}
/** Gives back the shadow maps of all the lights in `scene`. They are made again for its next picture. */
export const unshade = scene => scene.traverse(({ shadow }) => { if (shadow?.map) { shadow.map.dispose(); shadow.map = null; shadow.needsUpdate = true } })

/** For a light whose shadows are only drawn when something has moved. Call it at every picture with all the numbers that say where things are; `fine` is the smallest change that counts. */
export function watch({ shadow }, fine = 1e-4) {
  const was = []
  shadow.autoUpdate = false
  return (...now) => {
    if (now.every((v, i) => Math.abs(v - was[i]) < fine)) return
    now.forEach((v, i) => { was[i] = v }); shadow.needsUpdate = true
  }
}

export function sun(scene, { color = 0xffffff, power = 2.2, pos = [-3, 6, 4], area = 3, map = 2048, radius = 5, bias = -0.0004 } = {}) {
  const l = new THREE.DirectionalLight(color, power)
  l.position.set(...pos)
  shade(l, map, map, radius)
  Object.assign(l.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.1, far: 60 })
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
  renderer.debug.checkShaderErrors = import.meta.env.DEV // to ask for them the page has to wait for the graphics card, at every new program
  renderer.setPixelRatio(1)

  const stages = []
  let quality = 1, drew = 0

  let place = 0, moved = 0 // where the page was scrolled to, and when that last changed
  const waits = !aside(renderer)
  let hushed = false // a project page is coming or going: nothing new is made meanwhile (sub/shell.js)
  /** Whether the visitor has set something in motion: the page is being scrolled, or a project page comes or goes. */
  const moving = () => hushed || performance.now() - moved < 150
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

  // How long frames take, in rounds of 50. `before`: the usual length before the last cut in resolution. `stuck`: the length no cut could change.
  let round = [], last = 0, before = 0, stuck = 0
  /** Lowers the resolution when frames take too long. If that changes nothing it goes back up: then it is not the drawing that is slow, the browser holds the page at 30 frames a second, as it does on a low battery. Runs before drawing, because a canvas is empty once its size has changed. */
  function pace() {
    const now = performance.now(), took = now - last
    last = now
    if (!drew || stages.some(s => s.loading)) { round = []; return }
    if (round.push(took) < 50) return
    const usual = round.sort((a, b) => a - b)[25]
    round = []
    if (before && usual > before * 0.85) { quality /= CUT; stuck = usual; before = 0; measure() }
    else if (usual > Math.max(30, stuck * 1.3) && quality > 0.6) { before = usual; quality *= CUT; measure() }
    else before = 0
  }

  /** `lit`: it brings its own light. The others stand in the studio, and get what that looks like as `env`. */
  function add({ section, canvas, build, preload = 1.6, root = null, lit = false }) {
    const stage = {
      section, canvas, build, preload, root, lit,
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

  const uses = view => held(renderer, view.scene)
  /** Gives back the shadow maps of `scene` if no stage that shows it is awake: the room is shown on two of them. `stage`: one that is still building it. */
  const dim = (scene, stage) => { if (stages.every(s => s.asleep || (s !== stage && s.view?.scene !== scene))) unshade(scene) }
  /** A stage that is out of sight gives back its canvas and its shadow maps, 50 to 150 megabytes. It gets them again with its next picture. */
  function sleep(stage) {
    if (!stage.asleep) { stage.asleep = true; stage.canvas.width = stage.canvas.height = 0 }
    if (stage.view) dim(stage.view.scene)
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

  /** Hands a stage over to the graphics card ahead of its first picture, which would otherwise stop the page: a texture or a program at every step, and in the end a picture nobody sees. Before each step the card should be `free` (gl/turns.js). */
  function* warm(stage) {
    const { view } = stage
    for (const x of uses(view)) if (x.isTexture) { renderer.initTexture(x); yield }
    view.update(stage.state)
    yield* firsts(renderer, view.scene, view.scene)
    renderer.render(view.scene, view.camera)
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
      if (e.button || !e.isPrimary || stage.reveal) return // a second finger does not take the drag over, and in the opening a touch only means: go on (opening/)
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
      const view = await stage.build({ renderer, env: stage.lit ? null : await studioEnv(renderer), stage, moving, lull, dim: scene => dim(scene, stage) })
      view.resize?.(stage.state)
      view.camera && !view.brought && await compile(renderer, view.scene, view.camera, view.scene, turns()) // `brought`: all of its first picture is on the card already, and whatever comes later sees to that itself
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
    beat()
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
      if (!s.view || bottom < 1 || top > vh - 1) { // sections do not end on whole pixels: less than one of them is no picture
        if (s.view && !s.asleep && !s.view.busy && now - moved > 3000) sleep(s) // the visitor stays where they are
        continue
      }
      if (s.rests) continue // for a moment something else has the card to itself (opening/)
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
      if (s.reveal) s.reveal(s.ctx, renderer.domElement) // it comes to light bit by bit (opening/)
      else { s.ctx.globalCompositeOperation = 'copy'; s.ctx.drawImage(renderer.domElement, 0, 0) }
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
