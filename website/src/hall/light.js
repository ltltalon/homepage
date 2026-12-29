// The light in the exhibition, for everything in it that can move: models, stands, boards, the robot, the visitors. The building itself is painted with light that was worked out beforehand (building.js).
// Two things make it. A grid of probes knows how much light arrives at every place from every side, so that whatever stands in the pink room turns a little pink.
// And every storey has one lamp, at the upper left and 30 degrees off the plumb line, as over any showcase in a museum: that gives the shadows. Upstairs it is the skylights, downstairs the spots.
// White card on a stand should come out with its top the brightest, just short of white, its front at about 85 % of that and its sides at about 70 %, in every room, the black one included.
import * as THREE from 'three'
import { clamp, damp, ease, lerp, mirror, ready, shade, span } from '../gl/engine.js'
import { HANDHELD, LOW, PHONE, is } from '../lib/screen.js'
import { BUILT, OUT, ROOM, ROOMS } from './layout.js'
import { probes } from './building/probes.js'

/** What shiny things mirror: a hall with rows of lights along its ceiling. Kept dim, because it also adds to the light on everything else. */
function surroundings(renderer) {
  const s = new THREE.Scene(), glow = (power, more) => new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 0.97), toneMapped: false, ...more })
  const face = (w, h, power, at, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(power, { side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(...look); s.add(m) }
  const box = new THREE.Mesh(new THREE.BoxGeometry(60, 26, 44), [0.3, 0.3, 0.42, 0.5, 0.42, 0.26].map(p => glow(p, { side: THREE.BackSide })))
  box.position.y = 4; s.add(box)
  for (const z of [-12, -4, 4, 12]) face(46, 1.6, 9, [0, 16.5, z], [0, 0, z]) // the rows of lights
  face(12, 9, 2.6, [-14, 6, 21.5], [-14, 6, 0]); face(7, 9, 1.6, [15, 6, 21.5], [15, 6, 0]) // where the visitors come in
  return mirror(renderer, s, 0.02)
}

/**
 * The lamp of one storey, whose floor is at `floor`. Its rays are parallel, and its shadow map lies along the building and is as deep as a room.
 * Depth in that map is not the distance from the lamp but the height above the floor, from the ceiling down. So nothing upstairs can throw a shadow through the floor.
 */
function lamp(floor, color, from, small) {
  const light = new THREE.DirectionalLight(color, 1), { shadow } = light, eye = shadow.camera
  const way = new THREE.Vector3(...from).normalize(), up = new THREE.Vector3().crossVectors(way, new THREE.Vector3(1, 0, 0)).normalize(), right = new THREE.Vector3().crossVectors(up, way)
  shade(light, small ? 2048 : 4096, small ? 1024 : 2048); shadow.autoUpdate = false; shadow.normalBias = 0.07; shadow.bias = -0.0005; eye.up.copy(up)
  const corner = [0, ROOM.h].flatMap(y => [-ROOM.d / 2 - 1, ROOM.d / 2 + 1].map(z => (floor + y) * up.y + z * up.z)), low = Math.min(...corner), high = Math.max(...corner), tall = (high - low) / 2
  const top = floor + ROOM.h + BUILT.slab / 2, deep = ROOM.h + BUILT.slab
  eye.updateProjectionMatrix = function () {
    THREE.OrthographicCamera.prototype.updateProjectionMatrix.call(this)
    const p = this.projectionMatrix.elements, w = this.matrixWorld.elements
    for (let i = 0; i < 3; i++) p[i * 4 + 2] = -2 * w[i * 4 + 1] / deep
    p[14] = 2 * (top - w[13]) / deep - 1
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
  }
  let last = ''
  return {
    light,
    /** Shadows from `x` - `half` to `x` + `half`. The map moves by whole pixels of its own, or every edge would crawl. */
    cover(x, half) {
      const px = half * 2 / shadow.mapSize.x, at = Math.round(x * right.x / px) * px, now = at.toFixed(3) + ' ' + half.toFixed(2)
      if (now === last) return
      last = now
      light.target.position.copy(right).multiplyScalar(at).addScaledVector(up, (low + high) / 2); light.position.copy(light.target.position).addScaledVector(way, 200)
      Object.assign(eye, { left: -half, right: half, top: tall, bottom: -tall, near: 1, far: 400 })
      eye.position.copy(light.position); eye.lookAt(light.target.position); eye.updateMatrixWorld(); eye.updateProjectionMatrix()
      shadow.radius = 0.16 / px // as soft as this in a room, whatever the size of a pixel
      shadow.needsUpdate = true
    },
  }
}

/** `turn`: see gl/turns.js. */
export async function lights(scene, renderer, turn) {
  const around = surroundings(renderer); scene.environment = around.texture; scene.environmentIntensity = 0.16; await turn()
  const small = !HANDHELD && (is(PHONE) || is(LOW)), grid = await probes(turn) // a small window; on a phone the maps are half as large anyway
  const sky = lamp(ROOM.h + BUILT.slab, 0xfffaf2, [-0.36, 0.84, 0.44], small), spots = lamp(0, 0xfff1de, [-0.3, 0.84, 0.46], small)
  scene.add(grid, ...[sky, spots].flatMap(l => [l.light, l.light.target]))
  let room = ROOMS[0], lit = 0
  const kit = {
    grid,
    /** Something that casts a shadow has moved. */
    touch() { for (const l of [sky, spots]) if (l.light.intensity > 0) l.light.shadow.needsUpdate = true },
    /** The room the camera is in, or on its way to. */
    at(r) { room = r },
    /** The camera takes the light along: from outside both storeys share it, so that both have shadows; inside, it all belongs to the one the camera is on. It comes up a little in the room the camera has arrived in. */
    update({ u = 0, dt = 0 }) {
      const n = clamp(u - 1, 0, ROOMS.length - 1), i = Math.floor(n), a = ROOMS[i], b = ROOMS[Math.min(i + 1, ROOMS.length - 1)], f = n - i, near = ease(span(u, 0.3, 0.9))
      const here = u > 0.5 ? 1 - Math.min(1, Math.abs(u - room.n - 1) * 1.6) : 0, up = lerp(0.5, a.up === b.up ? +a.up : 1 - ease(span(f, 0.2, 0.8)), near)
      lit = dt ? damp(lit, here, 3, dt) : here
      const x = lerp((OUT.left + OUT.right) / 2, lerp(a.at[0], b.at[0], ease(f)), near), half = lerp(176, 70, near), power = lerp(2.2, 2.4, lit)
      sky.cover(x, half); spots.cover(x, half)
      sky.light.intensity = power * up; spots.light.intensity = power * (1 - up)
    },
  }
  kit.update({})
  await ready(renderer, around.programs, turn); scene.environment = around.make(); await turn()
  return kit
}
