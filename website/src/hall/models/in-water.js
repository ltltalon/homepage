// In Water: two tall blocks, and between them a roof of eight waves in front of a flat one of shades, over two pools. Notes, sources and the script it is built with: models/hall/in-water.
// Every column is a piston. A wave runs along them, and the roof, cut into its fields, rides on their heads; it ends up floating over the courtyard, or back in its place.
import * as THREE from 'three'
import { board, folk, meshes, pair, stuff, trees } from './shelf.js'
import { all, join } from './in-water-far.js'
import { createRoof } from './in-water-roof.js'
import { createPools } from './in-water-pools.js'
import { lit } from './in-water-light.js'
import { M, SHADE, X, Y, Z, at, settle } from './in-water-size.js'

const GREYS = ['#cdc8bf', '#bab5ab', '#dcd8cf', '#a9a49b']
// [u, e, height]: a clump at the corner of the square, as in the drawing, and a few in front of the gym
const TREES = [[-13.6, -1.6, 8.6], [-17.4, 1.2, 7.4], [-15.2, 4.4, 9.2], [-28.6, 1.4, 8.8], [-30, 7.2, 7.8], [-26.8, 10.4, 9], [-29.8, 15.8, 8], [-27.4, 21.2, 8.6]]
// [u, e, storey, facing]
const PEOPLE = [
  [4.2, -3.4, 0, 70], [5.4, -3.1, 0, 80], [15.4, -4.2, 0, -90], [27, -3.6, 0, 100], [34.6, -2.6, 0, 180], [35.9, -2.9, 0, 175], [46.6, -4.4, 0, -80], [58.4, -3.2, 0, 90], [66.6, -3.7, 0, -95], [84, -3.9, 0, 100], [85.2, -4.1, 0, 95],
  [33.2, 8, 0, 170], [36.6, 17, 0, 10], [34, 26, 0, 185], [32.4, 38, 0, 60], [37.4, 44, 0, 200], [38.4, 44.6, 0, 20], [4.6, 11, 0, 180], [6.4, 15.6, 0, 0], [-4, 14.6, 0, -90], [-13.2, 13, 0, -80], [-21, 6, 0, 40], [-22.2, 5.4, 0, 60], [-17, 22, 0, -20],
  [3.4, 30, 8.4, 90], [12.8, 33.4, 8.4, 200], [17.8, 46, 8.4, 90], [6.6, 52, 8.4, 0], [77, 12, 8.4, -90], [76.8, 27.4, 8.4, -70], [77.4, 28.6, 8.4, 110], [77, 48, 8.4, -90], [-5, 4.4, 8.4, 0], [-5.6, 16, 8.4, 180], [63, 55, 4.2, -90],
]

/** From outside the building, all that stands still is one piece of card: what it is really made of is in the colours of its corners. */
async function fuse(next, turn) {
  const card = stuff('card').color, parts = []
  next.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.material.name !== 'pool') parts.push(o) })
  for (const { geometry: g, material } of parts) {
    const k = stuff(material.name.split('.')[0]).color.clone(), had = g.attributes.color, a = all(g, [k.r / card.r, k.g / card.g, k.b / card.b])
    if (had) for (let i = 0; i < had.count; i++) a.setXYZ(i, a.getX(i) * had.getX(i), a.getY(i) * had.getY(i), a.getZ(i) * had.getZ(i))
    g.setAttribute('color', a); await turn()
  }
  const one = new THREE.Mesh(await join(parts.map(o => o.geometry), { position: 3, normal: 3, color: 3 }, turn), parts.find(o => o.material.name === 'card').material)
  parts[0].parent.add(one); parts.forEach(o => o.removeFromParent())
}

export default async ctx => {
  const { calm, renderer, turn, bring } = ctx, object = new THREE.Group(), roof = createRoof(), pools = createPools(renderer), lift = new Float32Array(9)
  const { object: built, detail } = await pair('in-water', ctx, async (next, fine) => {
    const cards = fine ? await lit(lift) : {}
    for (const o of meshes(next)) { settle(o); await turn() }
    const ride = roof.wear(next), mirror = pools.wear(next, fine)
    if (!fine) await fuse(next, turn)
    return { take() { ride(); mirror() }, also: { ...cards, pool: pools.water, 'ink.line': stuff('ink'), 'card.line': stuff('card'), 'grey.line': stuff('grey') } }
  })
  const plant = fine => trees(TREES.map(([u, e, h]) => { const p = at(u, e, 0); return [p.x, p.y, p.z, h * M] }), { color: GREYS, seed: 7, fine })
  let wood = plant(false); pools.hang(roof.rods, 'metal', true); await pools.ready(turn)
  const people = folk(PEOPLE.map(([u, e, h, turn]) => { const p = at(u, e, h); return [p.x, p.y, p.z, turn] }), { h: 1.75 * M })
  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 7.4, 18).translate(0, 3.7, 0)); hit.visible = false
  object.add(board(), built, roof.object, wood, people)
  const small = [people, roof.rods] // cannot be seen from outside: the scene takes a copy of the model as it is now, and shows that there
  small.forEach(o => { o.visible = false })

  const ray = new THREE.Raycaster(), back = new THREE.Matrix4(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), on = new THREE.Vector3()
  /** Where the pointer is on the roof, in lines and rows of columns. */
  function under(st) {
    ray.setFromCamera(st.pointer, st.camera); ray.ray.applyMatrix4(back.copy(object.matrixWorld).invert()); plane.constant = -Y(SHADE) - (roof.up ? 2 : 0)
    if (!ray.ray.intersectPlane(plane, on)) return null
    const i = (on.x - X(0)) / (10 * M), j = (Z(0) - on.z) / (10 * M)
    return i > -0.3 && i < 8.3 && j > -0.3 && j < 7 ? { i, j } : null
  }

  let greeted = false
  return {
    object, hit,
    async detail() {
      const next = await detail(async () => { for (const o of small) await bring(o); return plant(true) })
      small.forEach(o => { o.visible = true }); object.remove(wood); object.add(wood = next)
    },
    tap(at, st) { roof.go(!roof.up, calm); return true },
    update(st) {
      if (st.focus < 0.02) { if (greeted || roof.up) { greeted = false; roof.reset(); return true } return false }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm && !roof.up) roof.swell() }
      roof.feel(!calm && st.over && !st.held && st.focus > 0.98 ? under(st) : null, st.dt)
      const moved = roof.step(st.dt)
      if (moved) for (let i = 0; i < 9; i++) { lift[i] = roof.lift(i); pools.stirred[i] = Math.max(pools.stirred[i], roof.rush(i)) }
      pools.step(st, object, moved)
      return moved
    },
  }
}
