// What every piece in the room shares: colours, plain materials, and the light.
import * as THREE from 'three'
import { calm, clamp, damp, lerp, mirror, ready, scout, shade } from '../gl/engine.js'
import { air, fresh } from '../gl/turns.js'
import { createLeaves } from './room/leaves.js'

/** Colours of the room. The room itself stays pale, so that the projects carry the colour. */
export const PAINT = {
  ink: 0x120806, klein: 0x002fa7, orange: 0xff4a1c, paper: 0xf7f2e8, wall: 0xf6f1e8, floor: 0xead9bf, desk: 0xe8d0ac, edge: 0x8a5a30,
  track: 0xe99cab, yellow: 0xf5b81c, sea: 0x9cc8d8, stone: 0xb9b8a1, green: 0x3b5634, blue: 0x3e5f9a, rust: 0x8f4a34,
}

const made = new Map()
/** A plain material in one of the colours above; the same one is handed out every time. */
export function paint(color, { rough = 0.75, metal = 0, ...more } = {}) {
  const hex = PAINT[color] ?? color, key = JSON.stringify([hex, rough, metal, more])
  if (!made.has(key)) made.set(key, new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...more }))
  return made.get(key)
}

/* ---------- the sun ---------- */

// Ten looks at the shadow map instead of five, for softer edges with less grain. This goes for everything on the page that receives a shadow.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap[\s\S]*?\) \* 0\.2;/,
  'shadow = 0.0; for ( int i = 0; i < 10; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 10, phi ) * radius, shadowCoord.z ) ); shadow *= 0.1;')

// Every program knows the lamps of the evening from the start and passes them over while they are off. Switched with `visible` they would be other programs for every material, and the first evening would begin with a second of waiting.
// By day this is the sun as three writes it. No other scene on the page has lights of this kind. gl/slab.js adds to the words `getSpotLightInfo( … )` and asks for the number of the light: they stand here once, for all of them.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_POINT_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?(?=#if \( NUM_SUN_LIGHTS > 0 \))/, usual => /* glsl */`
#if NUM_SPOT_LIGHTS == 4 && NUM_SPOT_LIGHT_SHADOWS == 2 && NUM_SPOT_LIGHT_MAPS == 1 && NUM_POINT_LIGHTS == 1 && defined( USE_SHADOWMAP ) && defined( RE_Direct )
  SpotLight spotLight;
  #define SPOT( UNROLLED_LOOP_INDEX ) spotLight = spotLights[ UNROLLED_LOOP_INDEX ]; getSpotLightInfo( spotLight, geometryPosition, directLight );
  #define SHADE( n ) directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ n ], spotLightShadows[ n ].shadowMapSize, spotLightShadows[ n ].shadowIntensity, spotLightShadows[ n ].shadowBias, spotLightShadows[ n ].shadowRadius, vSpotLightCoord[ n ] ) : 1.0;
  #define SHINE RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  SPOT( 0 ) // the sun, through the leaves
  vec3 leafAt = vSpotLightCoord[ 0 ].xyz / vSpotLightCoord[ 0 ].w;
  vec4 leaf = texture2D( spotLightMap[ 0 ], leafAt.xy );
  directLight.color = all( lessThan( abs( leafAt * 2. - 1. ), vec3( 1.0 ) ) ) ? directLight.color * leaf.rgb : directLight.color;
  SHADE( 0 ) SHINE
  if ( spotLights[ 1 ].color + spotLights[ 2 ].color + spotLights[ 3 ].color != vec3( 0.0 ) ) {
    SPOT( 1 ) SHADE( 1 ) SHINE // the desk lamp, and the glow around it
    getPointLightInfo( pointLights[ 0 ], geometryPosition, directLight ); SHINE
    SPOT( 2 ) SHINE // the screen
    SPOT( 3 ) SHINE // the door
  }
  #undef SPOT
  #undef SHADE
  #undef SHINE
#else
${usual}
#endif
`)

// The smallest cone of light that holds the whole room.
const RADIUS = 22.1, SUN = new THREE.Vector3(0.9, 2.05, 1).normalize(), AIM = new THREE.Vector3(1.44, 3.02, 1.54), FAR = 95, WIDE = Math.atan(RADIUS / FAR)

/** Where the light that reaches a point of the room comes through the picture of leaves. */
const through = (() => {
  const cam = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(WIDE * 2), 1, 1, 200), v = new THREE.Vector3()
  cam.position.copy(AIM).addScaledVector(SUN, FAR); cam.lookAt(AIM); cam.updateMatrixWorld()
  return p => { v.set(...p).project(cam); return [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5] }
})()
const bough = (a, b, leaves, size, more) => {
  const from = through(a), to = through(b), dx = to[0] - from[0], dy = to[1] - from[1]
  return { from, angle: Math.atan2(dy, dx), length: Math.hypot(dx, dy), leaves, size: size / RADIUS / 2, soft: 0.3, ...more }
}
// Branches, by the places in the room their shadow falls on: the patch of sun from the skylight, the wall over the cabinet, the desk, the floor in front. His face stays clear.
const TREE = [
  bough([6.6, 13.4, -4.2], [-2.8, 9.3, -4.2], 46, 0.46, { curl: 0.4, soft: 0.3 }),
  bough([-13, 2.6, -4.2], [-5.5, -0.6, -4.2], 50, 0.5, { curl: 0.4, soft: 0.34 }),
  bough([-10, 0, -3.5], [-1.4, 0, 1.6], 74, 0.5, { curl: -0.3 }),
  bough([10.5, 0, 4.4], [4.6, 0, -1], 50, 0.48, { curl: 0.35 }),
  bough([-13, -7.4, 7.5], [-4, -7.4, 10], 90, 0.7, { curl: 0.4, soft: 0.42 }),
  bough([15.6, -7.4, 11.5], [8, -7.4, 6], 66, 0.7, { curl: 0.3, soft: 0.42 }),
]

/** What the room mirrors: by day a bright, warm sky, a few windows and the wooden floor from below; at night next to nothing. */
function surroundings(renderer, night) {
  const s = new THREE.Scene(), c = (...rgb) => ({ value: new THREE.Vector3(...rgb) })
  const uniforms = night ? { low: c(0.1, 0.13, 0.24), high: c(0.2, 0.25, 0.42), under: c(0.05, 0.03, 0.04) } : { low: c(0.98, 0.93, 0.88), high: c(1.08, 1.1, 1.14), under: c(0.86, 0.72, 0.58) }
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms,
    vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 low, high, under; varying vec3 v; void main() { vec3 c = mix(low, high, smoothstep(0.0, 0.9, v.y)); gl_FragColor = vec4(mix(c, under, smoothstep(0.04, -0.55, v.y)), 1.0); }',
  })))
  const panel = (w, h, power, x, y, z, tint = [1, 0.97, 0.92]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  if (!night) { panel(6, 4, 4.5, 5, 8, 5); panel(1.6, 7, 3.2, -9, 3, 3); panel(5, 1.2, 2.4, -2, 5, 9); panel(1.2, 6, 3, 8, 2, -6) }
  else { panel(2.4, 7, 4, -3, 4, 9, [0.3, 0.5, 1]); panel(6, 3, 2.2, 4, 9, 4, [0.3, 0.5, 1]); panel(4, 5, 1.3, -9, 2, 3.5, [0.66, 0.76, 1]) } // moonlight along his back and over his hair, and a little on the side the visitor sees
  return mirror(renderer, s, 0.03)
}

/** Between the two skies `a` and `b`: a third one, mixed from both and drawn again at every step. Its levels, from sharp to blurred, are mixed texel by texel, so nothing has to be blurred again. `ask`: only asks for its program, see `scout`. */
function between(renderer, sky) {
  const size = 256, levels = sky.mipmaps.length, target = new THREE.WebGLCubeRenderTarget(size, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false })
  for (let i = 0; i < levels; i++) target.texture.mipmaps.push({ width: size >> i, height: size >> i })
  target.texture.isPMREMTexture = true
  const uniforms = { a: { value: null }, b: { value: null }, mixed: { value: 0 }, tint: { value: new THREE.Color() }, face: { value: 0 }, level: { value: 0 } }, eye = new THREE.Camera()
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec2 v; uniform samplerCube a, b; uniform float mixed, level; uniform vec3 tint; uniform int face;
      void main() {
        vec3 way = face == 0 ? vec3(1.0, -v.y, -v.x) : face == 1 ? vec3(-1.0, -v.y, v.x) : face == 2 ? vec3(v.x, 1.0, v.y) : face == 3 ? vec3(v.x, -1.0, -v.y) : face == 4 ? vec3(v.x, -v.y, 1.0) : vec3(-v.x, -v.y, -1.0);
        gl_FragColor = vec4(mix(textureLod(a, way, level).rgb * tint, textureLod(b, way, level).rgb, mixed), 1.0);
      }`,
  }))
  sheet.frustumCulled = false
  return { ask(programs) { scout(renderer, programs).render(sheet, eye) }, draw(a, b, k, tint) {
    const was = renderer.getRenderTarget()
    uniforms.a.value = a; uniforms.b.value = b; uniforms.mixed.value = k; uniforms.tint.value.setRGB(...tint)
    for (let i = 0; i < levels; i++) {
      uniforms.level.value = i; target.viewport.set(0, 0, size >> i, size >> i)
      for (let f = 0; f < 6; f++) { uniforms.face.value = f; renderer.setRenderTarget(target, f, i); renderer.render(sheet, eye) }
    }
    renderer.setRenderTarget(was)
    return target.texture
  } }
}

/** The light of the room: a sunny afternoon, or the evening. */
export function lights(scene, env, renderer) {
  const noon = renderer && surroundings(renderer)
  let sky = noon?.texture ?? env, moonlit = renderer ? null : env, dusk = null, mix = null // the evening is made when it is first asked for
  const stars = () => (moonlit ??= (dusk ??= surroundings(renderer, true)).make()), blend = (...how) => (mix ??= between(renderer, sky)).draw(sky, stars(), ...how)
  const leaves = createLeaves(TREE), warm = new THREE.Color(0xfff4e4), cold = new THREE.Color(0x9db9f2)
  // The sun is a lamp very far away, because a lamp can shine through a picture (`map`) and a sun cannot. At night it is the moon.
  const day = new THREE.SpotLight(0xffffff, 3, 0, WIDE, 0, 0), from = SUN.clone()
  day.position.copy(AIM).addScaledVector(SUN, FAR); day.target.position.copy(AIM)
  day.map = leaves.texture
  shade(day, 4096, 4096, 5.5); day.shadow.bias = -0.0004; day.shadow.normalBias = 0.03
  day.shadow.camera.near = FAR - 24; day.shadow.camera.far = FAR + 24
  // The desk lamp: what it shines on, and the glow around it.
  const lamp = new THREE.SpotLight(0xffb35c, 0, 34, 1.3, 1, 1.5), glow = new THREE.PointLight(0xffa348, 0, 13, 1.7)
  lamp.position.set(3.95, 4, -2); lamp.target.position.set(1.4, -0.5, 2.4); glow.position.set(3.95, 3.7, -1.5)
  shade(lamp, 1024, 1024, 6); lamp.shadow.bias = -0.002; lamp.shadow.normalBias = 0.05; lamp.shadow.camera.near = 1.5; lamp.shadow.camera.far = 34
  const screen = new THREE.SpotLight(0xa4c8ff, 0, 24, 1.3, 1, 1.3) // shines away from the screen, so it leaves no spot on the glass
  screen.position.set(-1.8, 2.9, -1.5); screen.target.position.set(0, 1.9, 6)
  // At night a little more, weak enough to do without shadows. From the chair it comes through the door behind it; from outside it is what falls from the visitor's own screen on his face, and on nothing behind him.
  const door = new THREE.SpotLight(0xffffff, 0, 0, 0.7, 1, 0), DOOR = [[-9, 6, 18], [2, -1, -1], 0.7, 0], FACE = [[-7, 6.5, 21], [0, 3.6, 7.4], 0.32, 23]
  const shine = ([at, to, angle, reach]) => { door.position.set(...at); door.target.position.set(...to); door.angle = angle; door.distance = reach }
  shine(FACE)
  // shadow maps are drawn again only when something has moved, see `touch`
  for (const l of [day, lamp]) l.shadow.autoUpdate = false
  scene.add(day, day.target, lamp, lamp.target, glow, screen, screen.target, door, door.target)
  let wind = 0, drawn = false, dark = false, blended = false
  /** By day nobody draws the shadows of the desk lamp. */
  const evening = on => { if (on !== dark) { dark = on; if (on) lamp.shadow.needsUpdate = true } }
  /** The sun, or the moon, moves to where the light comes from now. */
  const stand = to => { if (from.equals(to)) return; from.copy(to); day.position.copy(AIM).addScaledVector(from, FAR); day.shadow.needsUpdate = true }
  const spread = angle => { if (Math.abs(lamp.angle - angle) > 0.002) { lamp.angle = angle; if (dark) lamp.shadow.needsUpdate = true } }
  const aim = new THREE.Vector3(), rad = THREE.MathUtils.degToRad
  const kit = {
    day, lamp, glow, screen, door, through,
    /** Something that casts a shadow has moved. */
    touch() { day.shadow.needsUpdate = true; if (dark) lamp.shadow.needsUpdate = true },
    /** Leaves move a little all the time, and more when somebody rushes past. */
    update({ t, dt, gust = 0 }) {
      if (!renderer || (calm && drawn)) return
      wind = damp(wind, clamp(gust), gust > wind ? 5 : 0.9, dt); drawn = true
      leaves.draw(renderer, calm ? 0 : t, wind)
    },
    /** Makes the light of the day. To be waited for before the first picture; until then what shines is black. `turn`: gl/turns.js. */
    async dawn(turn) {
      const { programs } = noon; leaves.draw(scout(renderer, programs), 0, 0)
      await ready(renderer, programs, turn); await air(); const made = noon.make()
      if (scene.environment === sky) scene.environment = made
      sky = made
    },
    /** Makes the light of the evening while nobody is waiting for it, so that the first one sets in without a stop. To be called again until it says true: first the programs have to come, then there are two steps. */
    rehearse() {
      if (!renderer || (moonlit && blended)) return true
      if (!dusk) { dusk = surroundings(renderer, true); (mix ??= between(renderer, sky)).ask(dusk.programs) }
      else if (moonlit) { blend(0.5, [1, 1, 1]); fresh(); blended = true }
      else if (![...dusk.programs].some(p => p.program && !p.isReady())) stars()
      return blended
    },
    /** The last picture of the page: 0, a sunny afternoon, to 1, the evening. */
    set night(n) {
      evening(n > 0); stand(SUN)
      day.intensity = lerp(4.4, 0.42, n); day.color.copy(warm).lerp(cold, n)
      scene.environment = n > 0 ? stars() : sky; scene.environmentIntensity = n > 0 ? lerp(0.7, 0.34, n) : 0.74
      lamp.intensity = lerp(0, 175, n); glow.intensity = lerp(0, 22, n); screen.intensity = lerp(0, 40, n); door.intensity = 0; spread(1.3)
    },
    /** Any moment of the day (hours.js), and what the lamps give at night where the camera is (rig.js). */
    show(now, rig) {
      if (now.p === 0) { kit.night = 0; return }
      evening(now.screen > 0 || now.lamp > 0 || now.p === 1)
      if (now.p === 1) stand(SUN)
      else if (now.moon) stand(aim.copy(SUN).setY(0).normalize().multiplyScalar(Math.cos(rad(now.el))).setY(Math.sin(rad(now.el))))
      else stand(aim.set(Math.sin(rad(now.az)) * Math.cos(rad(now.el)), Math.sin(rad(now.el)), Math.cos(rad(now.az)) * Math.cos(rad(now.el))))
      if (now.moon) { day.intensity = rig.moon * now.light; day.color.copy(cold) } else { day.intensity = now.sun; day.color.setRGB(...now.heat) }
      scene.environment = now.dark === 0 && now.p < 1 ? sky : now.dark === 1 ? stars() : blend(now.dark, now.blush)
      scene.environmentIntensity = lerp(0.74, rig.sky, now.dark)
      shine(rig.outside ? FACE : DOOR); door.color.copy(rig.tone)
      spread(rig.cone); lamp.intensity = rig.lamp * now.lamp; glow.intensity = rig.glow * now.lamp; screen.intensity = rig.screen * now.screen; door.intensity = rig.door * now.dark
    },
  }
  kit.night = 0
  return kit
}
