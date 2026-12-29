// The keyboard on the desk. F1–F6 are six characters, and each leads to a project. While the camera rests here, the visitor's own keyboard plays it.
import * as THREE from 'three'
import { calm } from '../../gl/engine.js'
import { createBoard } from '../../gl/keys/board.js'
import { ghost, listen } from '../../gl/keys/typing.js'
import { FKEYS } from '../layout.js'

const SCALE = 0.0132 // a little over life size, so that the six can be told apart from the chair
const DOWN = 0.1 // the keyboard stands this much towards the sitter, to leave room for its cable

export default async ({ go, open, turn, bring, later }) => {
  // the coil lies behind the board, where it can be seen from the chair; from there the cable passes the screen on its right and leaves over the back edge of the desk
  const mm = (x, y, z) => [(x + 0.2) / SCALE, y / SCALE, (z - 2.1 - DOWN) / SCALE], flat = (x, z) => [mm(x, 0, z)[0], mm(x, 0, z)[2]]
  const board = await createBoard({ way: { plug: 20, coil: [flat(0.55, 0.55), flat(2.05, 0.32)], tail: [mm(3.12, 0.03, 0.02), mm(3.22, 0.03, -0.6), mm(2.75, 0.03, -1.7), mm(2.62, 0.03, -2.8), mm(2.62, 0.03, -3.72), mm(2.62, -0.2, -3.9), mm(2.62, -1.2, -3.95)] } })
  await board.level('bare', { turn }) // without the six, whose faces are hard to tell from outside the room
  let six = false, fine = false
  const make = async name => bring(await board.level(name, { turn }))
  later(['models/keys/far.glb'], async () => { await make('far'); six = true })
  board.object.scale.setScalar(SCALE); board.object.position.z = DOWN

  const hit = new THREE.Mesh(new THREE.BoxGeometry(board.size.w, 24, board.size.d), new THREE.MeshBasicMaterial())
  hit.position.y = -2; hit.visible = false; board.frame.add(hit)
  const stars = new THREE.Mesh(new THREE.BoxGeometry(6.25 * 19.05, 26, 19), new THREE.MeshBasicMaterial()) // the six stand up from the rest
  stars.position.set(board.stars.reduce((s, k) => s + k.x, 0) / 6, 17, board.stars[0].z); stars.visible = false; board.frame.add(stars)

  const ray = new THREE.Raycaster(), under = st => { ray.setFromCamera(st.pointer, st.camera); return board.pick(ray.ray) }
  let here = false, last = -1e9, leave = 0, hover = null, greeted = false, wave = -1, still = 9, px = 9, py = 9

  /** One of the six is pressed: let it go all the way down and come back up before the camera leaves. */
  function press(k) {
    k.until = performance.now() + 110
    clearTimeout(leave)
    const to = FKEYS[k.code.slice(1) - 1]
    leave = setTimeout(() => { if (here && to === 'keycap') open(to); else go(to) }, calm ? 0 : 240)
  }
  const self = ghost(['hello', 'talon', 'press a key', 'type here']), typing = new Set()
  listen({
    live: () => here && performance.now() - last < 250,
    down(code) {
      self.rest()
      const n = code.match(/^Digit([1-6])$/)?.[1], k = board.byCode.get(n ? 'F' + n : code)
      if (!k) return
      if (n) press(k); else { k.down = true; typing.add(k) }
    },
    up(code) { for (const k of typing) if (!code || k.code === code) { k.down = false; typing.delete(k) } },
  })

  return {
    object: board.object, hit: [hit, stars],
    detail: async () => { await make('near'); fine = true },
    leads: () => (hover?.who ? FKEYS[hover.code.slice(1) - 1] : null), // where the key under the pointer goes, for the label beside it
    tap(_, st) {
      const k = under(st)
      if (k?.who) { press(k); return true }
      return st.focus > 0.88 // a plain key has done its part by going down
    },
    press(_, st) { ray.setFromCamera(st.pointer, st.camera); board.take(ray.ray, st.drag.x); self.rest(); return true },
    release: () => board.drop(),
    update(st) {
      last = performance.now(); here = st.focus > 0.9
      board.show(st.focus > 0.02 && fine ? 'near' : six ? 'far' : 'bare') // also while it is out of the picture: its shadow is still drawn
      if (!st.seen) return false

      /* the pointer */
      const away = Math.abs(st.pointer.x - px) + Math.abs(st.pointer.y - py) > 0.002
      px = st.pointer.x; py = st.pointer.y; still = away ? 0 : still + st.dt
      hover = st.over && !st.drag.on ? under(st) : null
      if (hover && !hover.who && !here) hover = null
      ray.setFromCamera(st.pointer, st.camera)
      if (st.held && here) board.slide(ray.ray, st.drag.x)
      board.aim(!calm && st.pointer.over && !st.ending && still < 4 ? ray.ray : null)

      /* a greeting when the desk comes into view, a few words when nobody types */
      if (!calm) {
        if (!greeted && st.u > 0.94 && st.u < 1.5) { greeted = true; wave = 0 }
        if (wave >= 0) { const i = Math.floor(wave / 0.09); wave += st.dt; const j = Math.floor(wave / 0.09); if (j !== i && j <= 6) board.stars[j - 1].until = performance.now() + 90; if (j > 6) wave = -1 }
        if (here && !typing.size && !board.held) { const c = self.step(st.dt), k = c && board.byCode.get(c); if (k) k.until = performance.now() + 85 }
      }
      const moving = board.step(st.dt, { hover, ease: calm ? 0 : 1 })
      return moving > 0 && st.near
    },
  }
}
