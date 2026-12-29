// Delivery robot sandbox: the neighbourhood as a model in white card, and the robots that bring dinner from its four gates.
// Notes, sources and the script it is built with: models/hall/sandbox.
import * as THREE from 'three'
import { board, meshes, pair, shade, stuff, trees } from './shelf.js'
import { dye, tufts } from './sihui-tracks-mix.js'
import { createFleet } from './sandbox-fleet.js'
import { houses } from './sandbox-houses.js'
import { PARK, TREES, Y } from './sandbox-plan.js'
import { ORANGE } from './sandbox-robot.js'

/** the city stays darker than the neighbourhood, and the roads darker than the pavement, so that the robots can be seen on them */
const CITY = { accent: ORANGE, block: '#b4b0a7', paving: '#8f897f', grey: '#a7a39a', grey2: '#a39d93', rail: '#d6d1c6' }
const LAWN = '#9ba272', GREENS = ['#7f8f58', '#8c9a63', '#74844f', '#98a470'], STREET = ['#8d957c', '#98a088']

/** White card with a line scored into it at every storey. Where the lines are too close for the screen they become an even tone, so nothing flickers. White walls so near each other pass light on, so the gaps between them never get black. `foot`: the ground, as the mesh counts it. */
function scored(ao, foot) {
  const m = stuff('card', { ao, aoMapIntensity: 0.68 }), before = m.onBeforeCompile, key = m.customProgramCacheKey()
  if (m.userData.scored) return m
  m.userData.scored = true
  m.onBeforeCompile = (sh, renderer) => {
    before.call(m, sh, renderer)
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `{
      float h = (vAt.y - (${foot.toFixed(4)})) / ${Y.storey.toFixed(4)}, w = max(fwidth(h), 1e-4), line = clamp((0.075 + w * 0.5 - abs(fract(h + 0.5) - 0.5)) / w, 0.0, 1.0);
      if (abs(vFace.y) < 0.5 && h > 0.5) diffuseColor.rgb *= 1.0 - 0.42 * mix(line, 0.15, smoothstep(0.35, 0.8, w));
    }
    #include <roughnessmap_fragment>`)
  }
  m.customProgramCacheKey = () => key + ' scored ' + foot.toFixed(4)
  return m
}

export default async ctx => {
  const { room, calm, turn, bring } = ctx, object = new THREE.Group(), fleet = await createFleet(calm, turn), wood = new THREE.Group()
  async function dress(next, fine) {
    const ao = await shade(fine ? 'sandbox' : 'sandbox-far')
    for (const o of meshes(next)) if (o.material.name === 'mix') { dye(o, { ...CITY, moss: LAWN }); await turn() }
    if (fine) next.add(new THREE.Mesh(await houses(turn), new THREE.MeshBasicMaterial({ name: 'mix' })))
    return { also: { mix: stuff('card', { ao, color: '#ffffff', shaded: true }), tower: scored(ao, Y.ground - next.getObjectByName('still-tower').position.y), moss: stuff('moss', { ao, color: LAWN }) } }
  }
  const { object: built, detail } = await pair('sandbox', ctx, dress)
  const plant = (list, more) => trees(list.map(([x, z, h]) => [x, Y.lawn, z, h]), { color: GREENS, seed: 3, wide: 1.1, ...more }), all = () => [plant(TREES.slice(0, PARK)), plant(TREES.slice(PARK), { color: STREET, seed: 9 })]
  wood.add(tufts(...all()))
  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 4.4, 18).translate(0, 2.2, 0)); hit.visible = false
  object.add(board(), built, wood, fleet.object)

  let greeted = false, last = 0
  return {
    object, hit,
    async detail() {
      const next = await detail(async () => { for (const o of fleet.object.children) if (!o.visible) await bring(o); return new THREE.Group().add(...all()) })
      fleet.show(); wood.clear(); wood.add(next)
    },
    tap() { fleet.call(!fleet.dinner); return true },
    update(st) {
      const gone = st.focus < 0.02 || st.t - last > 1; last = st.t // not asked for a second: the camera has cut to another room, and back
      if (gone) { if (!greeted) return false; greeted = false; fleet.reset(); return true }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm) fleet.hello() }
      return fleet.step(st.dt)
    },
  }
}
