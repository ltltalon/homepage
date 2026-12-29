// The Mountains: two rows of housing round a court, made of 354 units that stand at 45 degrees to their block and climb up to three peaks. Notes and sources: models/hall/the-mountains.
// It has no file to load. The units are a table read off the drawings; walls, windows and planting are cut from it here, once coarsely and once finely.
// A tap sends the mountains back into the flat courtyard they come from, and they grow again, step by step as in the diagram.
import * as THREE from 'three'
import { spring } from '../../desk/craft.js'
import { clamp, span } from '../../gl/engine.js'
import { BOARD, board, folk, stuff, trees } from './shelf.js'
import { at, dice, survey } from './the-mountains-plan.js'
import { greens } from './the-mountains-green.js'
import { LONG, crowd, leaves, moving, movingShadow, picture } from './the-mountains-grow.js'
import { house } from './the-mountains-house.js'
import { UP, shadeOfGround, site } from './the-mountains-site.js'

const FLAT = 2.68 // how high the ring is before it grows: as high as the second step of the terraces
/** What closes the ring in the north and in the south, before it opens. */
const ENDS = [[[-0.5, 0], [18.9, 1.2], [20.3, 2.6], [15.3, 7.6], [13.9, 6.2], [6.5, 6.5]], [[-0.5, 48], [6.5, 41], [13.9, 41.5], [15.3, 42.9], [10.3, 48], [8.9, 46.6]]]
const PAINT = ['#1a1411', '#1a1411', '#3b5634', '#7a5a3c']

export default async ({ calm, turn, bring }) => {
  const plan = await survey(turn), { list } = plan, r = dice(29), object = new THREE.Group(), model = new THREE.Group()
  const ends = ENDS.map((poly, i) => ({ n: list.length + 1 + i, poly: poly.map(p => at(...p)), h: FLAT, about: [0, 0], along: [1, 0], filler: true })), all = [...list, ...ends]
  const going = crowd(all, FLAT), share = { uMove: { value: going.map }, uGrown: { value: 1 }, uGround: { value: picture(await shadeOfGround(plan, turn)) }, uLeaf: { value: leaves() } }
  const card = moving(stuff('card', { shaded: true }), share), moss = moving(stuff('moss', { color: '#ffffff', shaded: true }), share, { planted: true }), clear = moving(stuff('clear', { shaded: true, opacity: 0.3 }), share), shades = [movingShadow(share), movingShadow(share, { planted: true })]

  /** The whole model once: `fine` or as it looks from afar. */
  async function build(fine) {
    const { mesh: walls, glass, rails } = await house(plan, FLAT, fine, turn), { mesh: leaf } = await greens(plan, rails, fine, turn), ground = site(plan, walls, leaf), group = new THREE.Group(), parts = []
    for (const e of ends) walls.plate(e.poly, -0.6, FLAT, [1, 1, 1], 1, e.n)
    for (const [sheet, material, shade] of [[walls, card, shades[0]], [leaf, moss, shades[1]], ...(fine ? [[glass, clear]] : [])]) {
      const m = new THREE.Mesh(await sheet.geometry(turn), material); if (shade) { m.customDepthMaterial = shade; m.castShadow = m.receiveShadow = true } m.frustumCulled = false; group.add(m); parts.push(m)
    }
    const wood = trees(ground.trees, { color: ['#728b50', '#617b45', '#7f9658', '#566f3e'], seed: 6 })
    group.add(wood); if (fine) group.add(folk(ground.people, { h: 0.27, color: PAINT }))
    wood.children.forEach(m => { m.userData.full = m.instanceMatrix.array.slice() })
    return { group, parts, wood }
  }
  let now = await build(false)
  const shell = new THREE.Mesh(now.parts[0].geometry, new THREE.MeshBasicMaterial()), base = board()
  shell.visible = false
  model.position.y = BOARD + UP; model.add(now.group, shell); object.add(base, model)

  /* ---------- the story ---------- */

  let t = LONG, way = 0, hello = -1, greeted = false, last = -1
  const begin = (x, z) => { // the turning runs round the court from here, clockwise
    const angle = (px, pz) => Math.atan2(pz, px * 0.55), from = angle(x, z)
    for (const u of list) { u.turnAt = 0.42 * (((angle(u.x, u.z) - from) / 6.2832 + 2) % 1); u.riseAt = 0.42 * u.h / 8.4 + r(0, 0.09); u.leafAt = 0.26 * u.h / 8.4 + r(0, 0.1) }
  }
  begin(-13, 4)
  const lifts = list.map(() => spring(3.4, 0.62)), up = new Float32Array(all.length + 1)
  function plant(k) { // the trees on the ground come out with the rest
    now.wood.children.forEach((m, s) => {
      const { full } = m.userData, a = m.instanceMatrix.array
      for (let i = 0; i < m.count; i++) { const x = span(k, 1.85 + ((i * 7 + s * 3) % 11) * 0.03, 2.2 + ((i * 7 + s * 3) % 11) * 0.03) - 1, g = Math.max(0.001, 1 + 2.7 * x * x * x + 1.7 * x * x); for (let j = 0; j < 12; j++) a[i * 16 + j] = full[i * 16 + j] * g }
      m.instanceMatrix.needsUpdate = true
    })
  }
  function show() { const moved = going.set(t, u => up[u.n]); if (t !== last) { plant(t); share.uGrown.value = span(t, 1.2, 2.2); last = t } return moved }
  show()

  /* ---------- what one does with it ---------- */

  const ray = new THREE.Raycaster(), p = new THREE.Vector3()
  function under(st) { ray.setFromCamera(st.pointer, st.camera); const hit = ray.intersectObject(shell, false)[0]; return hit ? model.worldToLocal(p.copy(hit.point)) : null }

  return {
    object, hit: [shell, base],
    async detail() { const next = await build(true); await bring(next.group); model.remove(now.group); model.add(next.group); now = next; last = -1; show() },
    tap(hit, st) {
      if (calm) { t = t === LONG ? 0.42 : LONG; way = 0; show(); return true }
      const q = model.worldToLocal(p.copy(hit.point))
      if (t === LONG) begin(q.x, q.z)
      hello = -1; way = way < 0 ? 1 : t === LONG ? -1 : way > 0 ? -1 : 1
      return true
    },
    update(st) {
      if (st.focus < 0.02) { greeted = false; hello = -1; if (t === LONG && !way) return false; t = LONG; way = 0; up.fill(0); show(); return true }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm && t === LONG) hello = 0 }
      if (way < 0) { t = Math.max(0, t - st.dt * LONG / 0.55 * (0.5 + 1.2 * (1 - t / LONG))); if (t === 0) way = 1 } else if (way > 0) { t = Math.min(LONG, t + st.dt); if (t === LONG) way = 0 }
      /* a wave when one arrives, and the units under the pointer come up like keys */
      if (hello >= 0) { hello += st.dt; if (hello > 2) hello = -1 }
      const spot = !calm && st.over && !st.held && st.focus > 0.9 && t === LONG ? under(st) : null
      for (const u of list) {
        let to = spot ? 0.2 * Math.exp(-((u.x - spot.x) ** 2 + (u.z - spot.z) ** 2) / 0.7) : 0
        if (hello >= 0) { const w = clamp((hello - (u.x + 13.5) * 0.04) / 0.5); to += 0.4 * Math.sin(w * Math.PI) ** 2 }
        if (to < 0.004) to = 0
        const s = lifts[u.n - 1]; s.to = to; if (!s.still) up[u.n] = s.step(st.dt); else up[u.n] = to
      }
      return show()
    },
  }
}
