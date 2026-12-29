// The community centre: a ring of rooms under one folded roof. A tap takes the roof off in one piece, with the terraces and the hall that stand on it:
// it comes straight up from the heads of the slanted columns, turns back and stays there, its wooden underside towards us, and in front of it lies the plan. Notes, sources and the script it is built with: models/hall/courtyard-community-center.
import * as THREE from 'three'
import { board, folk, meshes, pair, shade, stuff, trees } from './shelf.js'
import { balloon } from './courtyard-community-center-balloon.js'
import { lid } from './courtyard-community-center-lid.js'

const NAME = 'courtyard-community-center'
/** The tones of the two merged meshes, in the order of GROUPS in parts.py. */
const tones = room => ({ mix: ['#efebe2', '#3f4042', '#a8a49b', '#17151a', room.c, '#7f7c76', '#8b9296', '#d9d4ca', '#b1b7ba', '#8a857b', '#c6ccce', '#c9c2b5'], wood: ['#dcbd8f', '#644737', '#c48e58', '#a97a49', '#c7925d', '#bf8a55'] })
const c = new THREE.Color()

function paint(mesh, room) {
  const list = tones(room)[mesh.material.name]?.map(t => c.set(t).toArray()), from = mesh.geometry.attributes._tone; if (!list) return
  const to = new Float32Array(from.count * 3); for (let i = 0; i < from.count; i++) to.set(list[Math.round(from.getX(i) * 16)], i * 3)
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(to, 3))
}

/** Wood whose grain runs the way its boards do: every corner says how far they are turned from the east. */
function grained(more) {
  const base = stuff('bass', more), m = base.clone()
  m.defines = { ...base.defines }
  m.onBeforeCompile = sh => {
    base.onBeforeCompile.call(m, sh)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _along;').replace('vAt = position;', 'float turn = _along * 3.14159; vAt = vec3(position.x * cos(turn) + position.z * sin(turn), position.y, position.z * cos(turn) - position.x * sin(turn));')
  }
  m.customProgramCacheKey = () => base.customProgramCacheKey() + ' grained'
  return m
}

/** From the pixels of the ground floor plan, which parts.py uses too, and metres above its floor. */
const S = 0.53, K = S / 73.47, at = (x, y, z = 0) => [(2190 - x) * K, 1.16 + z * S, (1283 - y) * K]
/** The two big trees: where they stand and how large they are. Trunk and branches are in the file (`trunk` in build.py), and here is what grows on them, from the fork: how far each crown leans, to which side, in degrees from the east over the south, how tall and how wide it is. */
const TREES = [[384, 1284, 0.97], [2943, 1303, 1]], FORK = 2.05
const CROWNS = [[62, 20, 1.72, 1], [58, 95, 1.8, 0.98], [64, 165, 1.68, 1.02], [58, 235, 1.78, 1], [62, 305, 1.8, 1], [30, 60, 2.05, 0.86], [33, 185, 2, 0.88], [28, 300, 2.1, 0.84], [4, 0, 2.2, 0.76]]
function plant(fine) {
  const wood = trees(TREES.flatMap(() => CROWNS.map(() => [0, 0, 0, 1])), { color: ['#93a072', '#87946a', '#9caa7c'], seed: 5, fine }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3()
  wood.children.forEach((mesh, k) => {
    for (let i = 0; i < mesh.count; i++) {
      const n = i * 3 + k, [x, y, size] = TREES[Math.floor(n / CROWNS.length)], [lean, to, h, wide] = CROWNS[n % CROWNS.length], a = to * Math.PI / 180
      q.setFromAxisAngle(side.set(-Math.sin(a), 0, Math.cos(a)), lean * Math.PI / 180).multiply(turn.setFromAxisAngle(up, n * 2.4))
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...at(x, y, FORK * size)), q, new THREE.Vector3(h * size * wide, h * size, h * size * wide)))
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere()
  })
  return wood
}

/** Who is there today: X, Y and height above the floor, which way they look. The first lot stands on the ground, the second on the roof and goes up with it. */
const DOWN = [[760, 470, -0.15, 30], [330, 380, -0.15, 200], [622, 1700, -0.15, 80], [664, 1732, -0.15, 250], [640, 2040, -0.15, 140], [1190, 2010, 0, 20], [2862, 1392, -0.15, 300], [2600, 262, -0.15, 10], [2660, 236, -0.15, 200], [1980, 300, -0.15, 90], [1420, 330, -0.15, 160], [3700, 300, -0.15, 40], [4110, 600, -0.15, 100],
  [4040, 1690, -0.15, 270], [4044, 1764, -0.15, 250], [260, 1720, -0.15, 60], [500, 2330, -0.15, 10], [1640, 1240, 0, 120], [1985, 1325, 0, 30], [2420, 480, 0, 60], [3700, 930, 7.1, 180], [4044, 1600, 7.1, 260], [4070, 1010, 5.08, 220]]
const ABOVE = [[1010, 690, 3.6, 200], [1250, 1240, 3.6, 270], [2560, 800, 3.6, 20], [2830, 520, 3.6, 170], [1500, 1960, 3.6, 0], [2100, 1960, 3.6, 40], [2640, 1760, 3.6, 90]]
const CHILD = [2462, 452, 0, 300], tall = 0.9, SMALL = 0.62 // the child is that much of a grown-up
const PAINT = ['#1a1411', '#3a332e', '#54606e', '#1a1411', '#6b5646']

export default async ctx => {
  const { room, calm, turn } = ctx, object = new THREE.Group()

  async function dress(next, fine) {
    const ao = fine ? await shade(NAME) : null, painted = { ao, color: '#ffffff', shaded: true }
    for (const o of meshes(next)) { paint(o, room); await turn() }
    const clear = stuff('clear', { opacity: 0.3 }).clone(); clear.forceSinglePass = true
    return { also: { mix: stuff('card', painted), wood: grained(painted), moss: stuff('moss', { ao, color: '#8a9a5e' }), clear } }
  }
  const { object: built, part, detail } = await pair(NAME, ctx, dress)
  const wood = new THREE.Group(), hinge = part('lid').position.clone(), move = lid(hinge)
  let red = null, above = null
  wood.add(plant(false))

  /* what the pointer can touch: the site, the taller house on it, and the roof wherever it is */
  const site = new THREE.Mesh(new THREE.BoxGeometry(30, 5, 18).translate(0, 2.5, 0)), house = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.8, 10.2).translate(-11.1, 3.4, -2)), roof = new THREE.Mesh(new THREE.BoxGeometry(27, 1.6, 13.6).translate(0, 0.9, 6.7))
  site.visible = house.visible = roof.visible = false
  object.add(board(), built, wood, site, house, roof)
  function place() { for (const o of [part('lid'), roof, above]) if (o) move.put(o) }
  place()

  /** What cannot be made out from outside the building: people, on the ground and on the roof, and a balloon. */
  function guests() {
    const stand = ([x, y, z, turn]) => [...at(x, y, z), turn], up = folk(ABOVE.map(p => { const [x, y, z, turn] = stand(p); return [x - hinge.x, y - hinge.y, z - hinge.z, turn] }), { h: tall, color: PAINT })
    const down = folk([...DOWN, CHILD].map(stand), { h: tall, color: PAINT }), n = DOWN.length, m = new THREE.Matrix4()
    down.getMatrixAt(n, m); down.setMatrixAt(n, m.scale(new THREE.Vector3().setScalar(SMALL))); down.setColorAt(n, c.set('#6b5646')) // the last one is the child
    return { down, up: new THREE.Group().add(up), red: balloon(at(CHILD[0], CHILD[1]), tall * SMALL) }
  }

  let greeted = false, hello = -1
  return {
    object, hit: [site, house, roof],
    async detail() {
      const { down, up, red: held } = guests(), green = plant(true)
      await detail(() => new THREE.Group().add(green, down, up, held.object))
      wood.clear(); wood.add(green); object.add(down, up, held.object); above = up; red = held; place()
    },
    tap() { hello = -1; if (calm) { move.jump(!move.open); place() } else move.go(!move.open); return true },
    update(st) {
      if (st.focus < 0.02) { greeted = false; hello = -1; red?.jump(); if (move.closed) return false; move.jump(false); place(); return true }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm && !move.open) hello = 0 }
      if (hello >= 0) { hello += st.dt; if (hello > 0.7) hello = -1 }
      if (!calm) move.ajar(hello >= 0 ? 0.42 : st.over && !st.held && st.focus > 0.9 ? 0.12 : 0)
      const moved = move.step(st.dt); if (moved) place()
      red?.step(st, move.open && move.far > 0.55, calm)
      return moved
    },
  }
}
