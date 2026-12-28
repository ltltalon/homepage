// What every piece in the room shares: colours, plain materials, and the light.
import * as THREE from 'three'
import { calm, clamp, damp, lerp } from '../gl/engine.js'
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
  const s = new THREE.Scene(), c = (r, g, b) => `vec3(${[r, g, b].map(x => x.toFixed(3)).join()})`
  const [low, high, under] = night ? [c(0.1, 0.13, 0.24), c(0.2, 0.25, 0.42), c(0.05, 0.03, 0.04)] : [c(0.98, 0.93, 0.88), c(1.08, 1.1, 1.14), c(0.86, 0.72, 0.58)]
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 v; void main() { vec3 c = mix(${low}, ${high}, smoothstep(0.0, 0.9, v.y)); gl_FragColor = vec4(mix(c, ${under}, smoothstep(0.04, -0.55, v.y)), 1.0); }`,
  })))
  const panel = (w, h, power, x, y, z, tint = [1, 0.97, 0.92]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  if (!night) { panel(6, 4, 4.5, 5, 8, 5); panel(1.6, 7, 3.2, -9, 3, 3); panel(5, 1.2, 2.4, -2, 5, 9); panel(1.2, 6, 3, 8, 2, -6) }
  else { panel(2.4, 7, 4, -3, 4, 9, [0.3, 0.5, 1]); panel(6, 3, 2.2, 4, 9, 4, [0.3, 0.5, 1]); panel(4, 5, 1.3, -9, 2, 3.5, [0.66, 0.76, 1]) } // moonlight along his back and over his hair, and a little on the side the visitor sees
  const gen = new THREE.PMREMGenerator(renderer), map = gen.fromScene(s, 0.03).texture
  gen.dispose()
  return map
}

/** The light of the room. `night` runs from 0, a sunny afternoon, to 1, the evening at the end of the page. */
export function lights(scene, env, renderer) {
  const sky = renderer ? surroundings(renderer) : env, stars = renderer ? surroundings(renderer, true) : env
  const leaves = createLeaves(TREE), warm = new THREE.Color(0xfff4e4), cold = new THREE.Color(0x9db9f2)
  // The sun is a lamp very far away, because a lamp can shine through a picture (`map`) and a sun cannot. At night it is the moon.
  const day = new THREE.SpotLight(0xffffff, 3, 0, WIDE, 0, 0)
  day.position.copy(AIM).addScaledVector(SUN, FAR); day.target.position.copy(AIM)
  day.map = leaves.texture; day.castShadow = true
  day.shadow.mapSize.set(4096, 4096); day.shadow.radius = 5.5; day.shadow.bias = -0.0004; day.shadow.normalBias = 0.03
  day.shadow.camera.near = FAR - 24; day.shadow.camera.far = FAR + 24
  // The desk lamp: what it shines on, and the glow around it.
  const lamp = new THREE.SpotLight(0xffb35c, 0, 34, 1.3, 1, 1.5), glow = new THREE.PointLight(0xffa348, 0, 13, 1.7)
  lamp.position.set(3.95, 4, -2); lamp.target.position.set(1.4, -0.5, 2.4); glow.position.set(3.95, 3.7, -1.5)
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.radius = 6; lamp.shadow.bias = -0.002; lamp.shadow.normalBias = 0.05; lamp.shadow.camera.near = 1.5; lamp.shadow.camera.far = 34
  const screen = new THREE.SpotLight(0xa4c8ff, 0, 24, 1.3, 1, 1.3) // shines away from the screen, so it leaves no spot on the glass
  screen.position.set(-1.8, 2.9, -1.5); screen.target.position.set(0, 1.9, 6)
  // shadow maps are drawn again only when something has moved, see `touch`
  for (const l of [day, lamp]) l.shadow.autoUpdate = false
  scene.add(day, day.target, lamp, lamp.target, glow, screen, screen.target)
  let wind = 0, drawn = false, dark = null
  const lamps = on => { lamp.visible = glow.visible = screen.visible = on; scene.environment = on ? stars : sky }
  const kit = {
    day, lamp, screen, through,
    /** Something that casts a shadow has moved. */
    touch() { day.shadow.needsUpdate = true; if (dark) lamp.shadow.needsUpdate = true },
    /** Leaves move a little all the time, and more when somebody rushes past. */
    update({ t, dt, gust = 0 }) {
      if (!renderer || (calm && drawn)) return
      wind = damp(wind, clamp(gust), gust > wind ? 5 : 0.9, dt); drawn = true
      leaves.draw(renderer, calm ? 0 : t, wind)
    },
    /** With the lamps on or off every material is another program. This has those of `object` made for the other time of day too, before anybody is waiting for them. */
    rehearse(object, camera) { lamps(!dark); renderer.compile(object, camera, scene); lamps(dark) },
    set night(n) {
      const on = n > 0
      if (on !== dark) { dark = on; lamps(on); kit.touch() }
      day.intensity = lerp(4.4, 0.42, n); day.color.copy(warm).lerp(cold, n)
      scene.environmentIntensity = on ? lerp(0.7, 0.34, n) : 0.74
      lamp.intensity = lerp(0, 175, n); glow.intensity = lerp(0, 22, n); screen.intensity = lerp(0, 40, n)
    },
  }
  kit.night = 0
  return kit
}
