// A leather keychain in three links that can move: cord, ring and tag. The leather is one model; the dogs are put onto it.
import * as THREE from 'three'
import { model } from '../engine.js'

const c = (r, g, b) => new THREE.Color(r, g, b)
/** The four leathers it is made in. `main` also colours the edge and the cord. */
export const LEATHERS = [
  { id: 'ivory', main: c(1, 0.955, 0.86), lining: c(1, 0.93, 0.8), thread: c(1, 0.94, 0.82) },
  { id: 'black', main: c(0.0222, 0.0212, 0.0232), lining: c(0.0222, 0.0212, 0.0232), thread: c(0.0222, 0.0212, 0.0232) },
  { id: 'orange', main: c(0.88, 0.162, 0.08), lining: c(0.847, 0.141, 0.048), thread: c(0.847, 0.141, 0.048) },
  { id: 'yellow', main: c(0.982, 0.604, 0.038), lining: c(1, 0.815, 0.323), thread: c(1, 0.807, 0.242) },
]
const PART = { leather: 'main', edge: 'main', cord: 'main', lining: 'lining', thread: 'thread' }

export const warmCharm = pets => Promise.all(['leather', ...pets].map(n => model('keychain-' + n)))

/** `pets`: the dogs it can wear; the first one is on. `leather`: an id from above; without one it keeps the colours of the original, which is ivory. */
export async function createCharm(pets, leather) {
  const [skin, ...dogs] = await warmCharm(pets)
  const object = skin.scene.clone(true), links = ['cord', 'ring', 'tag'].map(n => object.getObjectByName(n)), slots = { main: [], lining: [], thread: [] }, own = new Map()
  object.traverse(o => {
    if (!o.isMesh || !PART[o.material.name]) return
    if (!own.has(o.material)) { const m = o.material.clone(); own.set(o.material, m); slots[PART[m.name]].push(m) }
    o.material = own.get(o.material)
  })
  const worn = dogs.map((d, i) => { const dog = d.scene.clone(true); dog.visible = i === 0; links[2].add(dog); return dog })
  const paint = (id, k = 1) => { const to = LEATHERS.find(l => l.id === id); for (const s in slots) for (const m of slots[s]) m.color.lerp(to[s], k) }
  if (leather) paint(leather)
  return {
    object, links, paint,
    wear(i) { worn.forEach((d, j) => { d.visible = i === j }) },
    /** Puts the links where a chain from chain.js has them. */
    follow(chain) { chain.forEach((B, i) => { links[i].position.copy(B.at); links[i].quaternion.copy(B.q) }) },
    dispose() { for (const m of own.values()) m.dispose() },
  }
}
