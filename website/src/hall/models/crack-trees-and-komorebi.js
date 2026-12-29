// Crack, Trees and Komorebi: a museum under the trees of a campus, sawn open along the section in the drawings. Notes, sources and the script it is built with: models/hall/crack-trees-and-komorebi.
// A click opens the ground along the crack: the lawn comes up in pieces, with the trees on it, and the light falls into the rooms.
import * as THREE from 'three'
import { damp } from '../../gl/engine.js'
import { board, folk, pair, stuff, trees } from './shelf.js'
import { createLight } from './crack-trees-and-komorebi-light.js'
import { createPieces } from './crack-trees-and-komorebi-pieces.js'
import plan from './crack-trees-and-komorebi-plan.json'

const TONES = ['#7f9152', '#6b7e44', '#96a05a', '#5f7340', '#879a57', '#74884a'], TURNED = { 6: '#d0a046', 11: '#b9a04e', 17: '#c9973f', 26: '#c4a24c' } // early autumn: the tree in the well has turned, and a few in the wood

export default async ctx => {
  const { room, calm, renderer, turn, bring } = ctx, object = new THREE.Group(), pieces = createPieces(), light = await createLight(renderer, pieces, turn)
  const { object: built, detail } = await pair('crack-trees-and-komorebi', ctx, async (next, fine) => {
    const also = await light.also(room, fine)
    return { also, take: light.wear(await pieces.wear(next, fine ? null : name => light.tone(name, room), turn)) }
  })

  /* ---------- trees, and the wind in them ---------- */

  const breeze = new Float32Array(plan.trees.length), sway = i => { const w = light.wind[i], p = i * 1.7; return [w * (0.02 + 0.022 * Math.sin(t * 1.5 + p)), w * 0.02 * Math.cos(t * 1.2 + p * 1.3)] }
  let t = 0
  function plant(fine) {
    const all = trees(plan.trees.map(([x, y, z, h]) => [x, y, z, h]), { color: TONES, seed: 5, fine })
    for (const [i, c] of Object.entries(TURNED)) { const mesh = all.children[i % 3]; mesh.setColorAt(Math.floor(i / 3), new THREE.Color(c)); mesh.instanceColor.needsUpdate = true }
    return { all, riding: all.children.map((mesh, k) => pieces.ride(mesh, plan.trees.filter((_, i) => i % 3 === k).map(p => p[4]), j => sway(j * 3 + k))) }
  }
  let wood = plant(false); object.add(wood.all)
  const people = folk(plan.people.map(p => p.slice(0, 4)), { h: 1.75 * plan.M }); pieces.ride(people, plan.people.map(p => p[4]))
  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 8.2, 18).translate(0, 4.1, 0)); hit.visible = false
  const pins = pieces.pins(stuff('metal')), small = [people, pins, light.haze] // cannot be seen from outside: the scene takes a copy of the model as it is now, and shows that there
  small.forEach(o => { o.visible = false }); object.add(board(), built, people, pins, light.haze)

  const ray = new THREE.Raycaster(), back = new THREE.Matrix4(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -plan.ground - 2), on = new THREE.Vector3(), was = new THREE.Vector3()
  /** The hand is a gust of wind: the faster it goes, the more. */
  function stroke(st) {
    ray.setFromCamera(st.pointer, st.camera); ray.ray.applyMatrix4(back.copy(object.matrixWorld).invert())
    if (!ray.ray.intersectPlane(plane, on)) return
    const fast = Math.min(1, on.distanceTo(was) / Math.max(st.dt, 0.008) / 14); was.copy(on)
    plan.trees.forEach(([x, , z], i) => { const d = Math.hypot(x - on.x, z - on.z); breeze[i] = Math.max(breeze[i], fast * 2.4 * Math.exp(-d * d / 14)) })
  }

  let greeted = false
  await light.ready(); light.step(object, true, true, 0)
  return {
    object, hit,
    async detail() {
      let next
      await detail(async () => { for (const o of small) await bring(o); next = plant(true); return next.all })
      small.forEach(o => { o.visible = true }); object.remove(wood.all); wood.riding.forEach(pieces.forget); object.add(next.all); wood = next
      light.step(object, true, false, 0)
    },
    tap() { pieces.go(!pieces.up, calm); if (!calm) breeze.fill(1.6); return true },
    update(st) {
      if (st.focus < 0.02) { if (greeted || pieces.up) { greeted = false; pieces.reset(); breeze.fill(0); light.step(object, true, false, 0); return true } return false }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm && !pieces.up) { pieces.breathe(); breeze.fill(1.4) } }
      if (!calm && st.over && !st.held && st.focus > 0.98) stroke(st)
      const moved = pieces.step(st.dt), blows = !calm && st.seen && st.focus > 0.05
      if (blows) {
        t += st.dt
        for (let i = 0; i < breeze.length; i++) { const p = plan.trees[i][4]; if (p) breeze[i] = Math.max(breeze[i], pieces.landed[p] * 1.8); breeze[i] = damp(breeze[i], 0, 0.9, st.dt); light.wind[i] = damp(light.wind[i], 0.35 + breeze[i], 5, st.dt) }
        for (let i = breeze.length; i < light.wind.length; i++) light.wind[i] = light.wind[1]
        if (!moved) pieces.sway()
      }
      light.step(object, moved, blows, st.dt)
      return moved
    },
  }
}
