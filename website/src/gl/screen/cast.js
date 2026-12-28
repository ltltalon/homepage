// The robot on the project page, in every state the four problems call for, before and now. It is drawn straight into the window:
// up to four times per frame, each time only on its own side of the line and only above or below the strip that is passing.
import * as THREE from 'three'
import { calm, clamp, compile, ease, fit, model, shadowPlane, shadows, span, sun } from '../engine.js'
import { open } from './frame.js'
import { drawBall, looks, tangents } from './looks.js'
import { sample } from './mips.js'
import { ASK, BEAT, CAP, FRAMES, FROZEN, HITCH } from './robot.js'
import { shrink } from './strip.js'

const TALL = 7.2 // the robot, in units of the scene
const HOME = -0.5 // which way it faces in the film
const FACES = { tangents: [-0.12, 0.55], mips: [0.12, 0.32], frame: [HOME, 0], matcap: [-0.12, 0.55] } // and otherwise, and how far it turns to and fro
const SMALL = 108, SHARP = 9.8 // from far away it is this many pixels tall; the copy of its texture it then asks for is SHARP - log2(pixels), measured
const NEVER = 1000 // no limit on the smaller copies of a texture
/** Where a viewer may stand: round the robot, up, how near, and how far that moves the robot sideways (in halves of the window) and down (in heights). */
const SAVED = [0, 0.1, 1, 0, 0]
const WRONG = [[-1.35, -0.06, 0.46, -0.68, 0.1], [0.55, 0.5, 1.3, -0.46, 0.46], [-2.6, 0.25, 0.72, -0.34, 0.14]]

const FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
/** Runs `draw` with the renderer's own settings put back afterwards. */
function keeping(renderer, draw) {
  const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear
  const out = draw(); renderer.setRenderTarget(null); renderer.setClearColor(color, alpha); renderer.autoClear = auto
  return out
}
/** The robot's texture the way most files have it: its parts, and white between them. With all of its smaller copies. */
function sheet(renderer, geometry, map, size = 2048) {
  const to = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), off = { value: new THREE.Vector2() }
  const flat = new THREE.ShaderMaterial({
    depthTest: false, side: THREE.DoubleSide, uniforms: { map: { value: map }, off },
    vertexShader: 'uniform vec2 off; varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4((uv + off) * 2.0 - 1.0, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0); }',
  }), scene = new THREE.Scene(), all = new THREE.Mesh(geometry, flat); all.frustumCulled = false; scene.add(all)
  keeping(renderer, () => {
    renderer.setRenderTarget(to); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.autoClear = false
    // every part first a little larger, so that the copies that may be used stay clean
    for (const r of [2.4, 1.2, 0]) for (let i = 0; i < (r ? 8 : 1); i++) { off.value.set(Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)).multiplyScalar(r / size); renderer.render(scene, new THREE.Camera()) }
  })
  flat.dispose(); return to
}

export async function buildCast({ renderer, env, canvas }) {
  const gl = renderer.getContext(), most = Math.min(16, renderer.capabilities.getMaxAnisotropy()), none = new THREE.Camera(), quad = new THREE.PlaneGeometry(2, 2)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100); scene.environment = env; scene.environmentIntensity = 0.9
  const light = sun(scene, { power: 2.6, pos: [-3.5, 11, 6], area: 8, radius: 4 }); light.shadow.autoUpdate = false
  const o = fit((await model('robot')).scene.clone(true), TALL, 'y'), robot = new THREE.Group(); shadows(o); robot.add(o); scene.add(robot)
  let body; o.traverse(m => { if (m.isMesh) body = m })
  const { geometry, material: coat } = body, ready = geometry.attributes.along ? null : tangents(geometry) // the model is shared with the first stage and keeps its tangents
  const floor = shadowPlane(60, 0.3, 0x05211a); floor.rotation.x = -Math.PI / 2; floor.position.y = -TALL / 2; scene.add(floor)

  const ball = new THREE.CanvasTexture(drawBall(512)), look = looks(coat, ball, true), atlas = sheet(renderer, geometry, coat.map)
  look.coat.dispose(); look.coat = coat
  look.parts = coat.clone(); look.parts.map = atlas.texture
  look.trace = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color().setHex(0x23503f, THREE.LinearSRGBColorSpace) } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }', side: THREE.DoubleSide })

  /* The other side of the line is hidden by a curtain right in front of the camera. It leaves no colour, only depth. */
  const STEPS = 24, hem = new THREE.BufferGeometry(), at = [], index = []
  for (let i = 0; i <= STEPS; i++) { at.push(0, i / STEPS, 0, 1, i / STEPS, 0); if (i < STEPS) { const a = i * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2) } }
  hem.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); hem.setIndex(index)
  const rod = { value: new THREE.Vector4() }, size = { value: new THREE.Vector2(1, 1) }, side = { value: 0 }
  const cloth = new THREE.ShaderMaterial({
    colorWrite: false, side: THREE.DoubleSide, uniforms: { rod, size, side }, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
    vertexShader: /* glsl */`
uniform vec4 rod; // the line: x of the grip, how far the ends are off, height of the grip, lower end
uniform vec2 size;
uniform float side;
void main() {
  float y = position.y * size.y, t = (y - rod.z) / (y < rod.z ? rod.z : rod.w - rod.z);
  float x = position.x < 0.5 ? rod.x + rod.y * t * t : side * size.x;
  gl_Position = vec4(x / size.x * 2.0 - 1.0, 1.0 - y / size.y * 2.0, -1.0, 1.0);
}`,
  })
  const curtain = () => { const m = new THREE.Mesh(hem, cloth); m.renderOrder = -100; m.frustumCulled = false; return m }, veil = curtain(); veil.visible = false; scene.add(veil)

  /* From far away: the robot is drawn into a corner of the window, very small, and that corner is enlarged. One for each side. */
  const lens = [0, 1].map(() => {
    const t = new THREE.FramebufferTexture(8, 8), part = { value: new THREE.Vector2(1, 1) }, s = new THREE.Scene(); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false
    const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ blending: THREE.NoBlending, uniforms: { t: { value: t }, part }, vertexShader: FLAT, fragmentShader: 'uniform sampler2D t; uniform vec2 part; varying vec2 vUv; void main() { gl_FragColor = texture2D(t, vUv * part); if (gl_FragColor.a == 0.0) discard; }' }))
    m.frustumCulled = false; s.add(curtain(), m); return { t, part, scene: s, material: m.material }
  }), corner = new THREE.Vector2()

  await ready
  for (const m of [look.coat, look.parts, look.bumps, look.glare, look.matcap]) { body.material = m; await compile(renderer, scene, camera) }

  let win = { w: 1, h: 1, mid: 0, tall: 1 }, k = 1, turn = HOME, spin = 0, held = HOME, posed = NaN, round = -1, arrived = null, seen = SAVED
  function view([az, el, near, x, y], { w, h, mid, tall } = win) {
    const d = (TALL * h) / tall / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / near
    camera.aspect = w / h; camera.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); camera.lookAt(0, 0, 0)
    camera.setViewOffset(w, h, (-x * w) / 2, h / 2 - mid - y * tall, w, h); camera.updateProjectionMatrix()
  }
  function shoot() { if (robot.rotation.y !== posed) { posed = robot.rotation.y; light.shadow.needsUpdate = true } renderer.render(scene, camera) }
  function limit(last, aniso) { renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(atlas.texture).__webglTexture); sample(gl, last, aniso) } // three keeps track of what is bound

  const faces = id => (calm ? FACES[id][0] : turn)
  const theatre = { hidden: true, look: v => { seen = v }, draw() {} } // the new side of the opening goes through frame.js
  /** Puts the robot into the state a problem has on one side of the line. Returns false if there is nothing to see there yet. */
  const pose = {
    tangents(was, clock) {
      const done = clock - ASK, wait = was ? FROZEN : HITCH
      body.material = done >= wait ? look.bumps : look.coat
      robot.rotation.y = !calm && done > 0 && done < wait ? held : faces('tangents') // the page does nothing at all until it has finished
      view(SAVED)
    },
    mips(was) { body.material = look.parts; robot.rotation.y = faces('mips'); limit(was ? NEVER : CAP, was ? 1 : most); view(SAVED) },
    frame(was, clock) {
      const beat = Math.floor(clock / BEAT), step = beat % FRAMES
      body.material = look.coat; robot.rotation.y = faces('frame')
      if (was) { view(step < 3 ? WRONG[step] : SAVED); return }
      if (Math.floor(beat / FRAMES) !== round) { round = Math.floor(beat / FRAMES); open(theatre, new Promise(done => { arrived = done })) }
      if (step >= 3) arrived?.(SAVED)
      view(seen); return calm || !theatre.hidden
    },
    matcap(was) { body.material = was ? look.glare : look.matcap; robot.rotation.y = faces('matcap'); view(SAVED) },
  }
  /** How tall the robot is in the small picture, in pixels, and which copy of its texture that calls for. Out, a while there, and back in. */
  function away(clock) {
    const c = clock % 11, z = calm ? 1 : ease(span(c, 0.9, 3.4)) * (1 - ease(span(c, 9.4, 10.8))), full = win.tall * k, n = full * (SMALL / full) ** z
    return { n, level: Math.max(0, SHARP - Math.log2(n)) }
  }
  function shootSmall({ t, part }, { id, clock }, was) {
    const h = Math.round((away(clock).n * win.h) / win.tall), w = Math.round((h * win.w) / win.h), lw = canvas.width >> 1, lh = canvas.height >> 1
    if (h > lh) return false
    if (t.image.width !== lw || t.image.height !== lh) { t.dispose(); t.image = { width: lw, height: lh }; t.needsUpdate = true }
    pose[id](was, clock); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.clear(); shoot()
    renderer.setScissor(0, 0, lw, lh); renderer.copyFramebufferToTexture(t, corner); renderer.clear(); renderer.setViewport(0, 0, canvas.width, canvas.height)
    part.value.set(w / lw, h / lh); return true
  }
  /** Everything below happens in the window itself, between these two. */
  let auto = true
  function begin() { const { width: w, height: h } = canvas; if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false); auto = renderer.autoClear; renderer.autoClear = false; renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true) }
  function end() { renderer.setScissorTest(false); renderer.autoClear = auto }
  /** A picture of the robot from one place, on a canvas of its own. */
  function still(v, w, h, material, draw) {
    renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.clear(); body.material = material; robot.rotation.y = HOME; draw(v); shoot()
    renderer.setViewport(0, 0, canvas.width, canvas.height)
  }

  const cast = {
    ball: ball.image, copies: null, film: [],
    level: clock => away(clock).level,
    /** `window`: { w, h } and where the robot stands in it, { mid, tall }. `cell`: size of a picture on the film, in pixels of the canvas. */
    resize(window, cell) {
      win = window; k = canvas.width / win.w; size.value.set(win.w, win.h)
      const [w, h] = cell.map(Math.round); begin()
      cast.film = [...WRONG, SAVED, SAVED].map((v, i) => {
        const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h
        still(v, w, h, look.coat, v => view(v, { w, h, mid: h / 2, tall: h * 0.86 }))
        g.fillStyle = i < 4 ? '#17392c' : '#9fd0b4'; g.fillRect(0, 0, w, h); g.drawImage(renderer.domElement, 0, canvas.height - h, w, h, 0, 0, w, h); return c
      })
      cast.copies ??= copies(); end()
    },
    /** The outline of the robot as one of the wrong views has it, added to a canvas as large as the window. */
    trace(g, i) {
      begin(); floor.visible = false; still(WRONG[i], canvas.width, canvas.height, look.trace, v => view(v)); floor.visible = true
      g.drawImage(renderer.domElement, 0, 0); end()
    },
    /** The moment the normal view is switched on. */
    hold() { held = turn },
    /** It turns a little to and fro, the way that suits the problem `id`. */
    step(dt, t, id) { const [mid, swing] = FACES[id], to = mid + swing * Math.sin(t * 0.7); spin += ((to - turn) * 9 - spin * 6) * dt; turn += spin * dt },
    /** `areas`: [{ id, clock }, top, bottom], in pixels of the window. `line`: see line.js. */
    paint(areas, line, low) {
      begin(); rod.value.set(line.x, line.bend, line.grip, low)
      const w = canvas.width, ends = [line.x, line.x + line.bend].map(x => x * k), left = clamp(Math.floor(Math.min(...ends)), 0, w), right = clamp(Math.ceil(Math.max(...ends)), 0, w)
      const list = areas.flatMap(([s, y0, y1]) => [[s, true, 0, right, y0, y1], [s, false, left, w, y0, y1]]).map(([s, was, x0, x1, y0, y1]) => [s, was, x0, canvas.height - Math.round(y1 * k), x1 - x0, Math.round(y1 * k) - Math.round(y0 * k)]).filter(a => a[4] > 0 && a[5] > 0)
      const far = list.map(([s, was]) => s.id === 'mips' && shootSmall(lens[was ? 0 : 1], s, was)) // these first, as they need the corner
      list.forEach(([s, was, ...box], i) => {
        if (!far[i] && pose[s.id](was, s.clock) === false) return
        renderer.setScissor(...box); renderer.clearDepth(); side.value = was ? 1 : 0; veil.visible = true
        if (far[i]) renderer.render(lens[was ? 0 : 1].scene, none); else shoot()
        veil.visible = false
      })
      end()
    },
    dispose() { for (const x of [light, atlas, ball, look.parts, look.trace, look.bumps, look.glare, look.matcap, floor.material, floor.geometry, quad, hem, cloth, ...lens.flatMap(l => [l.t, l.material])]) x.dispose() },
  }
  /** The texture and its smaller copies, as pictures for the strip. */
  function copies() {
    const n = Math.min(512, canvas.width, canvas.height), c = document.createElement('canvas'); c.width = c.height = n
    const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ depthTest: false, uniforms: { map: { value: atlas.texture } }, vertexShader: FLAT, fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(pow(texture2D(map, vec2(vUv.x, 1.0 - vUv.y)).rgb, vec3(0.4545)), 1.0); }' })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m)
    renderer.setViewport(0, 0, n, n); renderer.setScissor(0, 0, n, n); renderer.render(s, none); c.getContext('2d').drawImage(renderer.domElement, 0, canvas.height - n, n, n, 0, 0, n, n)
    renderer.setViewport(0, 0, canvas.width, canvas.height); m.material.dispose(); return shrink(c)
  }
  return cast
}
