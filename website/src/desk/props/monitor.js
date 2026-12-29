// The monitor: 27 inches, an oval neck and a heavy foot. What it shows is worked out while you look, see src/gl/screen.
import * as THREE from 'three'
import { drum, mesh, plate, put, slab, tube } from '../craft.js'
import { buildScreen } from '../../gl/screen/index.js'
import { lang } from '../../ui/lang.js'
import { paint } from '../kit.js'

const GLASS = [5.98, 3.36], EDGE = 0.075, CHIN = 0.13 // the picture, and the rim around it
const UP = 2.98, LEAN = THREE.MathUtils.degToRad(-5), HINGE = -0.42 // middle of the picture above the desk; it leans back a little; how far behind it the neck stands
const METAL = 0xd9d6cf, SHADE = 0xb9b6af, DARK = 0x14181a

export default async ({ renderer, calm, turn, later }) => {
  const object = new THREE.Group(), head = new THREE.Group()
  head.position.set(0, UP, 0); head.rotation.x = LEAN; object.add(head)
  const small = Math.min(innerWidth, innerHeight * 1.2) < 700
  const screen = await buildScreen({ renderer, w: GLASS[0], h: GLASS[1], calm, lang, small, turn, later }), glass = screen.object
  glass.position.z = 0.012; head.add(glass)

  const shell = paint(0xffffff, { rough: 0.46, metal: 0.35, vertexColors: true }), plastic = paint(0xffffff, { rough: 0.5, vertexColors: true })
  const w = GLASS[0] + EDGE * 2, h = GLASS[1] + EDGE + CHIN, y = (EDGE - CHIN) / 2
  const upright = (g, o) => put(put(g, { turn: [90, 0, 0] }), o) // `slab` makes things that lie down
  head.add(mesh([
    upright(slab(plate(w, h, 0.09, 8), 0.1, { bevel: 0.014, color: DARK }), { at: [0, y, -0.1] }), // the rim, all in one piece with the glass
    put(drum(0.018, 0.012, { color: 0x9fd0b4 }, 0.002, 12), { at: [w / 2 - 0.2, y - h / 2 + CHIN / 2, 0], turn: [90, 0, 0] }),
  ], plastic))
  head.add(mesh([
    upright(slab(plate(w + 0.02, h + 0.02, 0.1, 8), 0.09, { bevel: 0.03, color: METAL }), { at: [0, y, -0.18] }),
    upright(slab(plate(3.4, 1.9, 0.3, 8), 0.16, { bevel: 0.06, color: METAL }), { at: [0, -0.1, -0.33] }),
  ], shell))
  const foot = mesh([
    slab(plate(2.7, 1.75, 0.16, 8), 0.075, { bevel: 0.016, at: [0, 0, HINGE + 0.26], color: METAL }),
    put(drum(0.5, UP - 0.1, {}, 0.02, 44), { at: [0, 0.06, HINGE], scale: [0.62, 1, 0.3], color: METAL }), // the neck, an oval tube
    put(drum(0.5, 0.05, {}, 0.02, 44), { at: [0, 0.07, HINGE], scale: [0.78, 1, 0.46], color: SHADE }), // and the collar it stands in
    tube([[0.12, 1.6, HINGE - 0.2], [0.16, 0.7, HINGE - 0.3], [0.34, 0.12, HINGE - 0.6], [0.6, 0.04, HINGE - 1], [0.85, 0.02, HINGE - 1.3], [0.95, -0.3, HINGE - 1.62]], 0.032, { seg: 40, sides: 8, color: DARK }),
  ], shell)
  object.add(foot)
  const touch = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18)); touch.position.set(0, y, -0.1); touch.visible = false; head.add(touch) // the rim and the back, for the pointer

  const ray = new THREE.Raycaster()
  /** Where the pointer is on the picture, 0–1 from left to right, even when it has left it. */
  const across = st => {
    ray.setFromCamera(st.pointer, st.camera); const hit = ray.intersectObject(glass)[0]
    if (hit) return screen.what(hit.uv)?.picture ?? null
    return st.pointer.x < 0 ? 0 : 1
  }
  let from = null
  const corner = new THREE.Vector3()
  return {
    object, hit: [glass, touch, foot],
    press(hit, st) {
      if (from) { from.more = true; return true } // a second finger while the first one holds the line
      const spot = hit.object === glass && screen.what(hit.uv)
      if (spot?.picture === undefined) return false
      from = { x: st.drag.x, y: st.drag.y, on: false }
      return true
    },
    release() { from = null; screen.let() },
    tap(hit, st) {
      if (from?.more) return true
      if (st.focus < 0.88 || hit.object !== glass) return false
      const spot = screen.what(hit.uv)
      if (spot?.tab === undefined) return false
      screen.choose(spot.tab)
      return true
    },
    update(st) {
      if (!st.seen) return false
      if (st.held && from) { // only a real movement moves the line; a click opens the page
        if (Math.abs(st.drag.x - from.x) + Math.abs(st.drag.y - from.y) > 5) from.on = true
        const x = from.on ? across(st) : null
        if (x !== null) screen.hold(x)
      }
      const d = corner.setFromMatrixPosition(glass.matrixWorld).distanceTo(st.camera.position)
      const px = (GLASS[0] / d / 2 / Math.tan(THREE.MathUtils.degToRad(st.camera.fov / 2))) * st.h * Math.min(devicePixelRatio || 1, 2)
      screen.update({ dt: st.dt, px, night: st.night })
      return false
    },
  }
}
