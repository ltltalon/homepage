// The Academy: five storeys that can be pulled apart, as in the layered drawing of the project. Notes, sources and the script it is built with: models/hall/academy-of-arts-and-design.
// A tap opens it. Then one sees what holds it together: red stairs along the north front, one above the other, from the ground to the fourth floor.
import * as THREE from 'three'
import { board, folk, meshes, pair, shade, stuff, trees } from './shelf.js'
import { gaps, lifting, liftingShadow } from './academy-of-arts-and-design-layers.js'
import { PEOPLE } from './academy-of-arts-and-design-people.js'

const NAME = 'academy-of-arts-and-design', WIDE = 2.6 // how far the storeys part, in units
/** The tones of the two merged meshes, in the order of GROUPS in parts.py. The red is that of the drawing. */
const TONES = { mix: ['#efebe2', '#565552', '#b3afa6', '#17151a', '#d2352c', '#8b8984', '#a7bcc0', '#a4a29a'], wood: ['#dcbd8f', '#6b4c3a'] }
const c = new THREE.Color()

function paint(mesh) {
  const tones = TONES[mesh.material.name]?.map(t => c.set(t).toArray()), from = mesh.geometry.attributes._tone; if (!tones) return
  const to = new Float32Array(from.count * 3); for (let i = 0; i < from.count; i++) to.set(tones[Math.round(from.getX(i) * 8)], i * 3)
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(to, 3))
}

/** Where the trees stand: metres to the east and to the south of the corner where the building begins, as in plan.py, and their height in units. Those along the street are slim. */
const at = (x, y, h, up = 0) => [(y - 42) * 0.3, 1.7 + up, (19.5 - x) * 0.3, h]
const SLIM = [at(-7, 5.4, 3.3), at(-6.7, 12, 3.7), at(-7.1, 18.8, 3.2), at(-6.8, 25.4, 3.5), at(-6.9, 62, 3.4), at(-6.6, 68.6, 3.8), at(-6.5, 75.4, 3.3), at(15, -4.3, 3), at(22.6, -4.5, 3.4), at(30, -4.3, 3.1), at(9, 88.2, 2.9), at(16.4, 88, 3.3), at(23.6, 88.2, 3)]
const TREES = [...SLIM, at(43.6, 34, 3.6, 0.08), at(45, 40, 4.1, 0.08), at(42.4, 41.6, 3, 0.08)]
function plant(fine) {
  const wood = trees(TREES, { color: ['#8f9a72', '#9ba582', '#818c66'], seed: 3, fine })
  wood.children.forEach((m, k) => { const a = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) if (i * 3 + k < SLIM.length) for (const j of [0, 1, 2, 8, 9, 10]) a[i * 16 + j] *= 0.56 })
  return wood
}

export default async ctx => {
  const { calm, turn } = ctx, object = new THREE.Group(), move = gaps(WIDE), shadow = liftingShadow(move.up)
  const lift = (name, more) => lifting(stuff(name, more), move.up)

  async function dress(next, fine) {
    const ao = fine ? await shade(NAME) : null, painted = { ao, color: '#ffffff', shaded: true }
    for (const o of meshes(next)) { paint(o); o.customDepthMaterial = shadow; o.frustumCulled = false; await turn() }
    const clear = lift('clear', { opacity: 0.3 }); clear.forceSinglePass = true
    return { also: { mix: lift('card', painted), wood: lift('bass', painted), moss: lift('moss', { ao, color: '#8a9468' }), clear } }
  }
  const { object: built, detail } = await pair(NAME, ctx, dress)
  const wood = new THREE.Group()
  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 18).translate(0, 0.5, 0)); hit.visible = false
  wood.add(plant(false)); object.add(board(), built, wood, hit)

  /* people go up and down with the floor they stand on */
  let crowd = null
  const people = PEOPLE.map(([layer, x, y, z, turn]) => ({ layer, y, at: [x, y, z, turn] }))
  function stand() {
    hit.scale.y = 8.8 + move.high
    if (!crowd) return
    const a = crowd.instanceMatrix.array; people.forEach((p, i) => { a[i * 16 + 13] = p.y + move.up.value[p.layer] }); crowd.instanceMatrix.needsUpdate = true
  }
  stand()

  let greeted = false, hello = -1
  return {
    object, hit: [hit],
    async detail() {
      const { children: [all, green] } = await detail(() => new THREE.Group().add(folk(people.map(p => p.at), { h: 0.54 }), plant(true)))
      object.add(crowd = all); wood.clear(); wood.add(green); stand()
    },
    tap() { hello = -1; if (calm) { move.jump(!move.open); stand() } else move.go(!move.open); return true },
    update(st) {
      if (st.focus < 0.02) { greeted = false; hello = -1; if (!move.open && !move.high) return false; move.jump(false); stand(); return true }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm && !move.open) hello = 0 }
      if (hello >= 0) { hello += st.dt; if (hello > 0.75) hello = -1 }
      if (!calm) move.ajar(hello >= 0 ? 0.34 : st.over && !st.held && st.focus > 0.9 ? 0.09 : 0)
      const moved = move.step(st.dt); if (moved) stand()
      return moved
    },
  }
}
