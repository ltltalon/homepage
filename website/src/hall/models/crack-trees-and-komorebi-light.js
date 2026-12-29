// Komorebi: the light that comes down through leaves. It is the subject of this project, so the model has a sun of its own instead of the shadow every other model gets from the lamp.
// Seen from where the lamp shines, the model is drawn into a picture of how far the light gets (only when something has moved), and the leaves into a second one (as long as there is wind).
// Both are in the coordinates of the model: so they are right from outside the building too, before anybody has come near.
// A gap between leaves throws no picture of itself but one of the sun, a round spot: so the second picture is blurred with a disc. The lawn, the crack and the rooms below look both up, and that is all.
// How light the rooms are otherwise comes from build.py, in one picture: red with the ground raised, green with it closed, blue what the lamps in the rooms give.
import * as THREE from 'three'
import plan from './crack-trees-and-komorebi-plan.json'
import { compile } from '../../gl/engine.js'
import { LOW, PHONE, is } from '../../lib/screen.js'
import { shade, stuff } from './shelf.js'

const WIDE = 38, MID = new THREE.Vector3(0, 5, 0), LAMP = new THREE.Vector3(-0.36, 0.84, 0.44) // what the two pictures cover, around the middle of the model; where the lamp upstairs is, until it has been found
const { ground: G, front: FRONT, M } = plan
const LEAVES = 340, TUFTS = 26, TREES = plan.trees.length + 3
const GONE = [[-9.3, G, 11.3, 4.7], [-6.3, G, 12.7, 4.4], [-12.4, G, 12.9, 4.5]] // trees that went with the half that was sawn off: they are not there, but their leaves still play in the light that comes in from it
const BOX = [30, 18] // the picture of what is above: over the whole board
const FLOOR = '#7a5b48' // a lighter walnut, or nothing could be seen on the floor of the hall
const LAMPS = 1.55, DARK = 3.2 // how bright the lamps in the rooms are, and how far the eye gets used to the dark of the closed hall, which lies east of the lobby
const half = new THREE.Vector3(0.5, 0.5, 0.5)
const f = x => x.toFixed(4)

/** The windows between the pits that were sawn off: they still throw their light. Each one is a few edges, and the middle of it lies on the same side of all. */
const LOST = plan.lost.map(ring => {
  const area = ring.reduce((s, [x, z], i) => { const [u, w] = ring[(i + 1) % ring.length]; return s + x * w - u * z }, 0), way = area > 0 ? ring : [...ring].reverse(), p = ([x, z]) => `vec2(${f(x)}, ${f(z)})`
  return `s = max(s, smoothstep(-.07, .07, ${way.reduce((s, a, i) => { const e = `window(q, ${p(a)}, ${p(way[(i + 1) % way.length])})`; return s ? `min(${s}, ${e})` : e }, '')}));`
}).join('\n    ')

/** For every shader that wants to know how much sun arrives at a point. `at`: where it is in the model now, `out`: the way the face looks. */
const LOOK = many => `
  #define LOOKS ${many}
  uniform highp sampler2DShadow uSolid; uniform sampler2D uLeaves; uniform mat4 uSun; uniform vec3 uWay;
  float window(vec2 q, vec2 a, vec2 b) { vec2 d = b - a; return (d.x * (q.y - a.y) - d.y * (q.x - a.x)) / length(d); }
  float roofed(vec3 p, vec3 at, float up) { // p: where it is with everything closed. The building went on where the saw cut it. With the ground closed, light comes in from that side only by the windows that were there
    if (uWay.z < .02 || p.y > ${f(G - 0.1)}) return 1.;
    vec2 q = p.xz + uWay.xz / uWay.y * (${f(G)} - p.y); float s = 0.;
    ${LOST}
    vec3 sky = (uSun * vec4(at, 1.)).xyz; s *= textureLod(uLeaves, sky.xy, 0.).a;
    return max(max(smoothstep(0., -.2, q.y - ${f(FRONT)}), s), smoothstep(.12, .7, up));
  }
  float past(vec3 at, vec3 out_, float soft) { // so many looks, spread over a disc: the edge of a shadow is the softer the further it falls
    vec3 q = (uSun * vec4(at + out_ * .03, 1.)).xyz; q.z -= .0005; float s = 0.;
    for (int i = 0; i < LOOKS; i++) { float r = sqrt((float(i) + .5) / float(LOOKS)) * soft / ${f(WIDE)}, a = float(i) * 2.39996; s += texture(uSolid, vec3(q.xy + vec2(cos(a), sin(a)) * r, q.z)); }
    return s / float(LOOKS);
  }
  float through(vec3 at, float far, float lod) { // far: how far below the crowns, 0…1
    vec3 q = (uSun * vec4(at, 1.)).xyz; vec4 l = textureLod(uLeaves, q.xy, lod);
    return mix(1., mix(l.r, l.g, far), smoothstep(l.b - .004, l.b + .016, q.z));
  }`

/** `turn`: see gl/turns.js. */
export async function createLight(renderer, pieces, turn) {
  const small = is(PHONE) || is(LOW), sharp = small ? 1024 : 2048, fine = small ? 768 : 1024
  const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, WIDE / 2, -WIDE / 2, 10, 70), way = new THREE.Vector3()

  /* ---------- how far the light gets ---------- */

  const solid = new THREE.WebGLRenderTarget(sharp, sharp), depth = solid.depthTexture = new THREE.DepthTexture(sharp, sharp, THREE.UnsignedIntType)
  Object.assign(depth, { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  const stage = new THREE.Scene(), only = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); let twins = []

  /* ---------- the leaves ---------- */

  const mask = new THREE.WebGLRenderTarget(fine, fine, { depthBuffer: false }), dapple = new THREE.WebGLRenderTarget(fine, fine, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const foot = Array.from({ length: TREES }, () => new THREE.Vector4()), wind = new Float32Array(TREES), clock = { value: 0 }
  const crowns = await leaves(foot, wind, clock, turn), wood = new THREE.Scene(); wood.add(crowns)
  const sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uMask: { value: mask.texture } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMask;
      void main() { // the disc of the sun, once as it arrives on the lawn, once as on the floor of the hall
        vec2 near = vec2(0.), far = vec2(0.); float gone = 0.;
        for (int i = 0; i < 20; i++) { float r = sqrt((float(i) + .5) / 20.) / ${f(WIDE)}, a = float(i) * 2.39996; vec2 d = vec2(cos(a), sin(a)) * r; near += texture2D(uMask, vUv + d * .085).rg; vec3 c = texture2D(uMask, vUv + d * .13).rgb; far += c.rg; gone += c.b; }
        vec2 all = near + far; gl_FragColor = vec4(1. - near.r / 20., 1. - far.r / 20., all.r > .01 ? all.g / all.r : 1., 1. - gone / 20.);
      }`,
  })), flat = new THREE.Camera()
  sheet.frustumCulled = false

  /* ---------- what is above a point: how far the ground has come up there, 0…1 ---------- */

  const W = 60, H = 36, over = new THREE.DataTexture(new Uint8Array(W * H), W, H, THREE.RedFormat), share = await shares(W, H, turn)
  over.minFilter = over.magFilter = THREE.LinearFilter; over.unpackAlignment = 1; over.needsUpdate = true

  /* ---------- materials ---------- */

  const uniforms = { uSolid: { value: depth }, uLeaves: { value: dapple.texture }, uSun: { value: new THREE.Matrix4() }, uWay: { value: new THREE.Vector3() }, uOver: { value: over } }
  let ao = null // comes with the finer version
  /** `from`: where the light that was worked out is: in the 'picture', in the 'corners', or nowhere. 'tones': in the corners, and so are the colours of what it is made of. */
  function lit(name, from, more = {}) {
    const m = stuff(name, { ao: from === 'picture' ? ao : null, shaded: from === 'corners' || from === 'tones', name: `crack ${name} ${from}`, ...more }), before = m.onBeforeCompile, key = m.customProgramCacheKey(), light = { picture: 'texture2D(aoMap, vAoMapUv).rgb', corners: 'vColor.rgb', tones: 'vColor.rgb', none: 'vec3(1., 1., 0.)' }[from]
    if (m.userData.lit) return m
    m.userData.lit = true
    m.onBeforeCompile = sh => {
      before(sh); Object.assign(sh.uniforms, uniforms)
      sh.vertexShader = sh.vertexShader.replace('varying vec3 vAt, vFace;', 'varying vec3 vAt, vFace, vHere, vOut;').replace('#include <project_vertex>', `#include <project_vertex>\nvHere = transformed; vOut = objectNormal;${from === 'tones' ? ' vTone = aTone;' : ''}`)
      if (from === 'tones') sh.vertexShader = 'attribute vec3 aTone; varying vec3 vTone;\n' + sh.vertexShader
      sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vAt, vFace;', 'varying vec3 vAt, vFace, vHere, vOut;')
        .replace('uniform float uScale;', `uniform float uScale; uniform sampler2D uOver;${from === 'tones' ? ' varying vec3 vTone;' : ''}${LOOK(10)}
          float sunlit(float up) { float low = clamp((${f(G)} - vAt.y) / 2.4, 0., 1.); return past(vHere, normalize(vOut), mix(.05, .1, low)) * through(vHere, low, 0.) * (vAt.z < ${f(FRONT - 0.01)} ? roofed(vAt, vHere, up) : 1.); }`)
        .replace('#include <color_fragment>', `vec3 light = ${light}; float up = texture2D(uOver, vec2(vAt.x / ${f(BOX[0])}, vAt.z / ${f(BOX[1])}) + .5).r, dim = ${f(DARK)} * smoothstep(.3, -.3, vAt.x) * smoothstep(0., .3, ${f(G)} - vAt.y), open = mix(light.g * (1. + dim) / (1. + dim * light.g), light.r, up);
          ${{ corners: '', tones: 'diffuseColor.rgb = vTone;' }[from] ?? '#include <color_fragment>'}`)
        .replace('pow(texture2D(aoMap, vAoMapUv).r, 0.55)', 'pow(open, .2)')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * light.b * ${f(LAMPS)} * vec3(1., .8, .56);`)
        .replace('#include <lights_fragment_begin>', 'float sunny = sunlit(up);\n' + THREE.ShaderChunk.lights_fragment_begin.replace(/\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;/, 'sunny;'))
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;')
      if (name === 'soil') sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { // ground bark, pressed into sheets
          vec2 q = (abs(vFace.x) > .5 ? vAt.zy : abs(vFace.y) > .5 ? vAt.xz : vAt.xy) * vec2(13., 19.), i = floor(q), g = fract(q); float d = 9., tone = 0.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)), h = fract(sin(vec2(dot(i + c, vec2(127.1, 311.7)), dot(i + c, vec2(269.5, 183.3)))) * 43758.5453), v = c + h - g; float l = dot(v, v); if (l < d) { d = l; tone = h.x; } }
          float y = vAt.y + .04 * sin(vAt.x * .7 + vAt.z), bed = floor(y / .62), k = fract(sin(bed * 12.9898) * 43758.5453), edge = abs(fract(y / .62) - .5) * .62, w = max(fwidth(y), 1e-4);
          diffuseColor.rgb *= mix(1., mix(.74, 1.14, tone * tone) * (1.06 - .22 * d), 1. / (1. + 3. * fwidth(q.y))) * mix(.9, 1.04, k) * (1. - .24 * clamp((.01 - (.31 - edge)) / w + .5, 0., 1.)) * mix(.6, 1., smoothstep(.9, 1.4, vAt.y));
        }`)
    }
    m.customProgramCacheKey = () => `${key} crack ${from}${name === 'soil' ? ' soil' : ''}`
    return m
  }

  /* ---------- light one can see in the air of the hall ---------- */

  const haze = beams(uniforms)

  const back = new THREE.Matrix4(); let lamps = [], fresh = false
  const draw = (scene, camera, to) => { const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(to); renderer.render(scene, camera); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear }

  return {
    haze: haze.object, wind,
    async also(room, fine) {
      if (!fine) return { far: lit('card', 'tones') }
      ao = await shade('crack-trees-and-komorebi')
      return { card: lit('card', 'picture'), grey: lit('grey', 'picture'), walnut: lit('walnut', 'picture', { color: FLOOR }), accent: lit('accent', 'picture', { color: room.c }), moss: lit('moss', 'picture'), soil: lit('soil', 'none'), 'card.line': lit('card', 'corners') }
    },
    /** What a material looks like from far away, where its pattern and the finer light cannot be told apart from its colour. */
    tone: (name, room) => (name === 'walnut' ? new THREE.Color(FLOOR) : name === 'accent' ? new THREE.Color(room.c) : stuff(name).color.clone()).multiplyScalar({ moss: 0.66, soil: 0.86, accent: 0.72 }[name] ?? 1),
    /** `meshes`: what stands in the way of the light. Back: what to call when it takes over. */
    wear(meshes) {
      const next = meshes.filter(o => !o.material.name.startsWith('clear')).map(o => { const s = new THREE.SkinnedMesh(o.geometry, only); s.bindMode = THREE.DetachedBindMode; s.bind(pieces.skeleton, new THREE.Matrix4()); s.boundingSphere = o.boundingSphere; s.frustumCulled = false; return s })
      return () => { stage.remove(...twins); stage.add(...next); twins = next; fresh = false }
    },
    /** The programs for the two pictures, before they are drawn for the first time. */
    async ready() {
      const was = renderer.getRenderTarget(); renderer.setRenderTarget(solid) // a program depends on where it draws
      const all = [[stage, eye], [wood, eye], [sheet, flat]].map(([scene, camera]) => compile(renderer, scene, camera))
      renderer.setRenderTarget(was); await Promise.all(all)
    },
    /** `moved`: a piece of the ground has. `blows`: there is wind. */
    step(object, moved, blows, dt) {
      object.updateWorldMatrix(true, false)
      if (!lamps.length && object.parent) { let top = object; while (top.parent) top = top.parent; top.traverse(o => { if (o.isDirectionalLight) lamps.push(o) }) }
      const lamp = lamps.reduce((a, b) => (a && a.intensity >= b.intensity ? a : b), null) // every storey has one, and the one that shines is that of the storey the camera is on
      if (lamp) way.copy(lamp.position).sub(lamp.target.position).transformDirection(back.copy(object.matrixWorld).invert()); else way.copy(LAMP).normalize()
      const turned = way.distanceToSquared(uniforms.uWay.value) > 1e-9
      if (moved || turned || !fresh) {
        uniforms.uWay.value.copy(way); eye.position.copy(MID).addScaledVector(way, 40); eye.lookAt(MID); eye.updateMatrixWorld()
        uniforms.uSun.value.makeTranslation(0.5, 0.5, 0.5).scale(half).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
        const a = over.image.data
        for (let k = 0; k < W * H; k++) { let s = 0; for (let i = 0; i < pieces.lift.length - 1; i++) s += share[i][k] * pieces.lift[i + 1]; a[k] = Math.max(0, Math.min(255, s * 255)) }
        over.needsUpdate = true
        draw(stage, eye, solid)
        ;[...plan.trees, ...GONE.map(g => [...g, 0])].forEach(([x, y, z, h, i], k) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(pieces.at[i]); foot[k].set(p.x, p.y, p.z, h) })
      }
      if (blows) clock.value += dt
      if (blows || moved || turned || !fresh) { draw(wood, eye, mask); draw(sheet, flat, dapple) }
      fresh = true; haze.step(pieces, object.matrixWorld)
    },
  }
}

/** What the leaves of all the trees keep out: they are little squares that look at the sun, gathered in tufts. */
async function leaves(foot, wind, clock, turn) {
  let seed = 11; const r = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647) }, bell = () => (r(-1) + r(-1) + r(-1)) / 1.7
  const g = new THREE.InstancedBufferGeometry(), at = [], how = []; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  for (let k = 0; k < TREES; k++) {
    // tufts are spread evenly, as on a real tree, where every leaf looks for a place in the sun; a few leaves hang further out
    const tufts = Array.from({ length: TUFTS }, (_, i) => { const y = 1 - (i + 0.5) * 1.75 / TUFTS, a = i * 2.39996 + k, s = Math.sqrt(1 - y * y) * r(0.55, 1.05); return [Math.cos(a) * s, y * 0.75, Math.sin(a) * s, r(0, 6.283)] })
    for (let i = 0; i < LEAVES; i++) { const [x, y, z, p] = tufts[i % TUFTS], wide = i % 9 ? 0.075 : 0.13; at.push(x * 0.31 + bell() * wide, 0.64 + y * 0.27 + bell() * 0.07, z * 0.31 + bell() * wide, k); how.push(p, r(0, 6.283), r(0.014, 0.025), r(0.55, 1)) }
    await turn()
  }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(how), 4)); g.instanceCount = at.length / 4
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFoot: { value: foot }, uWind: { value: wind }, uT: clock },
    vertexShader: `attribute vec4 aAt, aHow; uniform vec4 uFoot[${TREES}]; uniform float uWind[${TREES}]; uniform float uT; varying float vFar, vGone;
      void main() {
        int k = int(aAt.w + .5); vec4 t = uFoot[k]; float w = uWind[k], p = aHow.x, q = aHow.y;
        vec3 at = t.xyz + aAt.xyz * t.w; // a branch swings slowly, a leaf on it trembles
        at += t.w * w * (.05 * vec3(sin(uT * 1.7 + p) + .5 * sin(uT * 2.9 + p * 2.), .3 * sin(uT * 2.1 + p * 3.), cos(uT * 1.4 + p * 1.7)) + .014 * vec3(sin(uT * 7.3 + q), 0., cos(uT * 6.1 + q * 3.)));
        vec4 v = viewMatrix * vec4(at, 1.); float a = q + .5 * w * sin(uT * 5. + q * 2.), c = cos(a), s = sin(a); vec2 e = position.xy * vec2(1., aHow.w) * aHow.z * t.w;
        v.xy += vec2(c * e.x - s * e.y, s * e.x + c * e.y); gl_Position = projectionMatrix * v; vFar = gl_Position.z * .5 + .5; vGone = float(k >= ${TREES - GONE.length});
      }`,
    fragmentShader: 'varying float vFar, vGone; void main() { gl_FragColor = vGone > .5 ? vec4(0., 0., 1., 1.) : vec4(1., vFar, 0., 1.); }',
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true,
  }))
  mesh.frustumCulled = false
  return mesh
}

/** For every piece, how much it is what lies above a point: 1 in the middle, less at its edges, where the next one begins. */
async function shares(W, H, turn) {
  const inside = (ring, x, z) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) odd = !odd } return odd }
  const all = []
  for (const p of plan.pieces) {
    let a = Float32Array.from({ length: W * H }, (_, k) => { const x = ((k % W + 0.5) / W - 0.5) * BOX[0], z = (((k / W | 0) + 0.5) / H - 0.5) * BOX[1]; return inside(p.ring, x, Math.min(z, FRONT - 0.05)) ? 1 : 0 })
    for (let n = 0; n < 2; n++) for (const step of [1, W]) { const b = a; a = b.map((v, k) => (v * 2 + (b[k - step] ?? v) + (b[k + step] ?? v)) / 4) }
    all.push(a); await turn()
  }
  return all
}

/** Sheets of haze, one behind the other, that light up where the sun goes through them. */
function beams(uniforms) {
  const n = 20, z0 = FRONT - 0.15, z1 = -0.3, x0 = -14.42, x1 = 14.2, y0 = G - 8 * M, y1 = G + 3, at = [], idx = []
  for (let i = 0; i < n; i++) { const z = z1 + (z0 - z1) * (i + 0.5) / n, k = i * 4; at.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); idx.push(k, k + 1, k + 2, k, k + 2, k + 3) }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(idx)
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { ...uniforms, uUp: { value: 0 }, uSide: { value: 1 }, uMuch: { value: 0.04 } },
    vertexShader: 'varying vec3 vAt, vHere; void main() { vAt = vHere = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vAt, vHere; uniform float uUp, uSide, uMuch; uniform sampler2D uOver;${LOOK(4)}
      void main() {
        float top = ${f(G - 0.1)} + uUp * 1.6 * texture2D(uOver, vec2(vAt.x / ${f(BOX[0])}, vAt.z / ${f(BOX[1])}) + .5).r, a = smoothstep(top, top - .6, vAt.y) * uSide; if (a <= 0.) discard;
        a *= smoothstep(${f(x0)}, ${f(x0 + 0.5)}, vAt.x);
        float up = texture2D(uOver, vec2(vAt.x / ${f(BOX[0])}, vAt.z / ${f(BOX[1])}) + .5).r, l = past(vHere, vec3(0.), .1) * through(vHere, 1., 1.) * roofed(vAt, vHere, up);
        gl_FragColor = vec4(vec3(1., .86, .62) * l * a * uMuch, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const object = new THREE.Mesh(g, m), x = new THREE.Vector3(); object.renderOrder = 3; object.frustumCulled = false; object.castShadow = false
  return { object, step(pieces, at) { let up = 0; for (const k of pieces.lift) up = Math.max(up, k); m.uniforms.uUp.value = up; m.uniforms.uMuch.value = 0.034 / (1 + 15 * up); // with the ground up, light is everywhere and needs no haze to be seen
    m.uniforms.uSide.value = THREE.MathUtils.smoothstep(x.set(0, 0, 1).transformDirection(at).z, 0.25, 0.8) } }
}
