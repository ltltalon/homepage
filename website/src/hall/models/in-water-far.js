// What a model costs while one looks at the building from outside. Eight of them stand there at once, so each has to make do with a handful of draw calls. Used by In Water and by Crack.
import * as THREE from 'three'

/** One shape out of many, read corner by corner, because files keep theirs packed, each in its own way. `wants`: { name of an attribute: how many numbers it has }, `turn`: see gl/turns.js. */
export async function join(list, wants, turn) {
  const all = new THREE.BufferGeometry(), count = list.reduce((n, g) => n + g.attributes.position.count, 0), index = []
  for (const [name, size] of Object.entries(wants)) {
    const a = new Float32Array(count * size); let at = 0
    for (const { attributes: { [name]: from } } of list) for (let i = 0; i < from.count; i++) for (let k = 0; k < size; k++) a[at++] = from.getComponent(i, k)
    all.setAttribute(name, new THREE.BufferAttribute(a, size)); await turn()
  }
  let base = 0
  for (const { index: from, attributes } of list) { for (let i = 0; i < from.count; i++) index.push(from.getX(i) + base); base += attributes.position.count }
  all.setIndex(index); all.computeBoundingBox(); all.computeBoundingSphere()
  return all
}

/** The same three numbers in every corner. */
export const all = (geometry, [x, y, z]) => new THREE.BufferAttribute(Float32Array.from({ length: geometry.attributes.position.count * 3 }, (_, i) => [x, y, z][i % 3]), 3)
