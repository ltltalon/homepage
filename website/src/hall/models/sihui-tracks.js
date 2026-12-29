// Sihui Tracks: a railway station under a deck, and three paths for running, one on each level. Notes, sources and the script it is built with: models/hall/sihui-tracks.
// The project is about layers, so the model comes apart into them, like the drawing it was explained with: the deck goes up with everything on it, the net follows half-way,
// and what is always hidden comes to light, the tracks and the street between the columns. Meanwhile a train leaves and the next one takes its place.
import * as THREE from 'three'
import { spring } from '../../desk/craft.js'
import { board, meshes, pair, shade, trees } from './shelf.js'
import { chart, dye, tufts, twice } from './sihui-tracks-mix.js'
import { createThreads, fittings, railway } from './sihui-tracks-many.js'
import { SHRUBS, STREET, TREES, UP, Y } from './sihui-tracks-plan.js'
import { createRunners } from './sihui-tracks-run.js'
import { createTrain } from './sihui-tracks-train.js'

const GREENS = ['#93a06c', '#84925d', '#a3ad7e', '#7a8753'], LAWN = '#a3a878'

export default async ctx => {
  const { room, calm, turn, bring } = ctx, object = new THREE.Group(), open = { value: 0 }, up = { deck: 0, net: 0 }, train = createTrain(), runners = await turn().then(() => createRunners(calm)), threads = createThreads(room.c), wood = new THREE.Group(), street = new THREE.Group()
  const deck = spring(0.62, 0.8), net = spring(0.74, 0.86), nod = spring(0.95, 0.3) // `nod`: the deck comes off its columns for a moment and lands again

  async function dress(next, fine) {
    const ao = await shade(fine ? 'sihui-tracks' : 'sihui-tracks-far'), one = (name, more) => twice(name, open, { ao, ...more }), mix = one('card', { color: '#ffffff', shaded: true }), at = {}
    for (const o of meshes(next)) { at[o.name] = o; if (o.material.name === 'mix') { dye(o, { accent: room.c, moss: LAWN }); await turn() } }
    next.updateMatrixWorld(true)
    const add = (geometry, to) => { const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ name: 'mix' })); to.add(m) }
    const ground = chart(real(at['still-grey'] ?? at['still-mix']), Y.ground); await turn()
    const bed = chart(real(at['still-mix']), Y.ground + 0.02); await turn()
    add(await railway(ground, bed, fine, turn), next)
    if (fine) add(await fittings(turn), next.getObjectByName('deck'))
    return { also: { mix, grey: one('grey'), bass: one('bass'), moss: one('moss', { color: LAWN }) } }
  }
  const { object: built, part, detail } = await pair('sihui-tracks', ctx, dress)
  /** `y`: what they stand on. Shrubs are trees sunk into the ground up to their crowns. */
  const plant = (list, y, more) => trees(list.map(([x, z, h]) => [x, y, z, h]), { color: GREENS, seed: 5, ...more })
  const all = fine => [plant(TREES, Y.top + 0.12, { fine }), plant(SHRUBS, Y.top + 0.06, { seed: 8, wide: 1.5 })]
  wood.add(tufts(...all())); street.add(tufts(plant(STREET, Y.ground, { seed: 3 })))

  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 18).translate(0, 0.5, 0)); hit.visible = false
  object.add(board(), built, train.object, runners.object, threads.object, wood, street); runners.object.visible = false // nobody can make them out from another room

  let opened = false, greeted = false, due = 0, last = 0
  /** puts everything where the two springs say */
  function place() {
    const d = Math.max(0, deck.x) + nod.x, n = Math.max(0, net.x) + nod.x * 0.45
    const moved = d !== up.deck || n !== up.net
    up.deck = d; up.net = n; open.value = Math.min(1, d / UP.deck)
    part('deck').position.y = wood.position.y = d; part('net').position.y = n
    if (moved) threads.stretch(d, n)
    hit.scale.y = Y.top + d + 2.3
    return moved
  }
  function go(to) {
    opened = to; train.go(to, calm)
    if (calm) { deck.x = deck.to = to ? UP.deck : 0; net.x = net.to = to ? UP.net : 0; deck.v = net.v = 0 } else due = 0.14 // the train starts first
  }
  place()

  return {
    object, hit,
    async detail() {
      const { children: [above, below] } = await detail(async () => {
        for (const o of [runners.object, threads.object]) if (!o.visible) await bring(o)
        return new THREE.Group().add(new THREE.Group().add(...all(true)), plant(STREET, Y.ground, { seed: 3, fine: true }))
      })
      runners.object.visible = true; wood.clear(); street.clear(); place(); wood.add(above); street.add(below)
    },
    tap() { go(!opened); return true },
    update(st) {
      const gone = st.focus < 0.02 || st.t - last > 1; last = st.t // not asked for a second: the camera has cut to another room, and back
      if (gone) {
        if (!greeted && !opened) return false
        greeted = opened = false; due = 0; train.go(false, true); deck.x = deck.to = net.x = net.to = deck.v = net.v = nod.x = nod.v = 0
        train.step(0); place(); runners.step(0, 0, up); return true
      }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm && !opened) nod.v = 6.4 }
      if (due > 0 && (due -= st.dt) <= 0) deck.to = opened ? UP.deck : 0
      const rest = opened ? UP.deck : 0, over = !calm && st.over && !st.held && !opened ? 0.16 : 0
      if (due <= 0) { deck.to = rest + over; net.to = opened ? (deck.x > 0.5 ? UP.net : 0) : (deck.x < UP.deck - 0.5 ? 0 : UP.net) }
      for (const s of [deck, net]) { if (!s.still) s.step(st.dt); else s.x = s.to; if (s.x < 0) { s.x = 0; s.v = Math.abs(s.v) * 0.22 } }
      if (!nod.still) { nod.step(st.dt); if (nod.x < 0) { nod.x = 0; nod.v *= -0.3 } } else nod.x = 0
      const moved = train.step(st.dt) | place()
      runners.step(calm ? 0 : st.dt, st.t, up)
      return !!moved
    },
  }
}

/** The same mesh with its points where they are in the model: files keep them packed. */
function real(mesh) {
  const g = mesh.geometry.clone(), p = g.attributes.position, a = new Float32Array(p.count * 3), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).toArray(a, i * 3)
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return { geometry: g }
}
