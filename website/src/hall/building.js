// The exhibition building: two storeys of rooms, cut open towards the visitor. Daylight from saw-tooth skylights upstairs, spots on tracks downstairs, stairs and a glass lift at the right end.
// What it is made of comes from ./building/: shell.js (walls, floors, ceilings), steel.js (the thin things), section.js (what the saw went through), lift.js, surface.js (how it is drawn).
// Nothing here moves but the lift and the light: the lamps of a room come up when the camera gets there.
import * as THREE from 'three'
import { clamp, damp } from '../gl/engine.js'
import { insist } from '../lib/keep.js'
import { BUILT, LIFT, ROOM, TEETH } from './layout.js'
import { lift as makeLift } from './building/lift.js'
import { section } from './building/section.js'
import { shell } from './building/shell.js'
import { TOP, lenses, steel } from './building/steel.js'
import { surface } from './building/surface.js'

const REST = 0.7 // how bright the lamps of a room are while the camera is elsewhere

const geometry = a => {
  const g = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['tag', 2]]) if (a[name]) g.setAttribute(name, new THREE.BufferAttribute(a[name], size))
  g.setIndex(new THREE.BufferAttribute(a.index, 1))
  return g
}
// As a bitmap it is unpacked beside the page and not on it.
const texture = async name => {
  const url = `${import.meta.env.BASE_URL}models/hall/${name}.webp`, plain = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
  const t = new THREE.Texture(await insist(() => new THREE.ImageBitmapLoader().setOptions(plain).loadAsync(url)).catch(() => insist(() => new THREE.ImageLoader().loadAsync(url))))
  Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, needsUpdate: true })
  return t
}

/** Clear glass, seen by what it mirrors: a row of tall windows somewhere behind the visitor. They slide over the panes when the camera or the lift moves. */
const glass = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: 'varying vec3 vAt, vFace; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * at; }',
  fragmentShader: /* glsl */`
    varying vec3 vAt, vFace;
    void main() {
      vec3 to = normalize(vAt - cameraPosition), back = reflect(to, vFace); float at = fract((abs(vFace.z) > 0.5 ? back.x : back.z) * 7.0 + back.y * 4.2), soft = 0.03;
      float shine = smoothstep(0.0, soft, at) * (1.0 - smoothstep(0.3, 0.3 + soft, at)) + 0.6 * smoothstep(0.38, 0.38 + soft, at) * (1.0 - smoothstep(0.46, 0.46 + soft, at));
      gl_FragColor = vec4(0.93, 0.97, 1.0, 0.05 + 0.17 * shine + 0.4 * pow(1.0 - abs(dot(to, vFace)), 4.0));
      #include <colorspace_fragment>
    }`,
})
/** The glass of the skylights: the sky behind it. */
function panes() {
  const pos = [], idx = [], z = ROOM.d / 2
  TEETH.forEach(({ foot: [x0, y0], head: [x1, y1] }, i) => { pos.push(x0, y0, z, x0, y0, -z, x1, y1, -z, x1, y1, z); idx.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4)) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  return g
}
/** The glass of the lift's shaft: behind the cabin, and over its doors. */
function casing() {
  const [x0, x1, z0, z1] = LIFT.shaft, s = [], quad = (...p) => s.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]), z = z0 + 0.25, x = x0 + 0.25, storey = ROOM.h + BUILT.slab
  for (const [a, b] of [[0, 23.7], [24.2, storey + 23.7], [storey + 24.2, TOP - 0.5]]) quad([x0 + 0.5, a, z], [x1 - 0.5, a, z], [x1 - 0.5, b, z], [x0 + 0.5, b, z])
  for (const [a, b] of [[24.2, ROOM.h], [storey + 24.2, TOP - 0.5]]) quad([x, a, z0 + 0.5], [x, a, z1], [x, b, z1], [x, b, z0 + 0.5])
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); g.computeVertexNormals()
  return g
}

export async function buildBuilding({ renderer }) {
  const made = shell(), object = new THREE.Group()
  const [light, lamps] = await Promise.all(['building-light', 'building-lamps'].map(n => texture(n).catch(err => { console.error('[hall] no light map', err); return null })))
  for (const t of [light, lamps]) if (t) renderer.initTexture(t)
  const look = {
    steel: new THREE.MeshStandardMaterial({ color: 0x1b130f, roughness: 0.42, metalness: 0.35 }),
    irons: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }), // the same, with the colours from steel.js
    cabin: new THREE.MeshStandardMaterial({ color: 0xff4a1c, roughness: 0.45 }), // the colour of the robot, whose lift it is
    glass: glass(),
    floor: new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false }),
    sky: new THREE.MeshBasicMaterial({ color: 0xeef6ff, toneMapped: false, side: THREE.DoubleSide }),
  }
  const walls = new THREE.Mesh(geometry(made), surface(made, { light, lamps })), lift = makeLift(look), add = (g, m) => { const o = new THREE.Mesh(g, m); object.add(o); return o }
  walls.receiveShadow = true
  const irons = add(geometry(steel()), look.irons); irons.receiveShadow = true
  add(geometry(lenses()), look.glow); add(panes(), look.sky); add(casing(), look.glass).renderOrder = 3
  object.add(walls, section(), lift.object)
  lift.move(ROOM.h + BUILT.slab)

  const { lit } = walls.material.uniforms
  lit.value.fill(REST); lit.value[8] = 1
  return {
    object,
    /** The cabin's floor is at this height. Back: whether it has moved. */
    lift: y => lift.move(y),
    update({ u, dt }) {
      for (let n = 0; n < 8; n++) lit.value[n] = damp(lit.value[n], REST + (1 - REST) * clamp(1.4 - Math.abs(u - n - 1) * 1.6), 3.2, dt)
    },
  }
}
