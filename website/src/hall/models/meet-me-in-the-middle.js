// Meet Me in the Middle: a long park between two streets, with a centre at each end and two paths, yellow for walking and blue for cycling, that cross in its middle.
// Notes, sources and the script it is built with: models/hall/meet-me-in-the-middle.
// The name is what it does: one sets out from either end, flags go up along the way, they meet where the paths cross, and go home again.
import * as THREE from 'three'
import { spring } from '../../desk/craft.js'
import { board, meshes, pair, shade, stuff, trees } from './shelf.js'
import { dye, tufts } from './sihui-tracks-mix.js'
import { roofs, windows } from './meet-me-in-the-middle-glass.js'
import { PARK, TREES, Y } from './meet-me-in-the-middle-plan.js'
import { createTwo } from './meet-me-in-the-middle-two.js'

/** the city stays darker than the park; the timber is lighter and the flats are browner than usual */
const CITY = { block: '#aeaaa1', paving: '#938d83', grey2: '#a09c93', rail: '#d9d4ca', bass: '#ecd6ae', plank: '#c39b78' }
const LAWN = '#a3a878', BLUE = '#3d9cc4', GREENS = ['#7f8f58', '#8c9a63', '#74844f', '#98a470'], STREET = ['#8d957c', '#98a088']

export default async ctx => {
  const { room, calm, turn, bring } = ctx, object = new THREE.Group(), two = createTwo([room.c, BLUE], calm), fold = spring(0.95, 0.28), wood = new THREE.Group()

  async function dress(next, fine) {
    const ao = await shade(fine ? 'meet-me-in-the-middle' : 'meet-me-in-the-middle-far'), one = (name, more) => stuff(name, { ao, ...more }), mix = one('card', { color: '#ffffff', shaded: true })
    for (const o of meshes(next)) if (o.material.name === 'mix') { dye(o, { ...CITY, accent: room.c, moss: LAWN, blue: BLUE }); await turn() }
    const add = (geometry, name, to) => { const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ name })); to.add(m) }, roof = new THREE.Group(), { glass, frame } = await roofs(fine, turn)
    roof.name = 'roof'; next.add(roof); add(glass, 'glass', roof); add(frame, 'mix', roof); if (fine) add(await windows(turn), 'mix', next)
    return { also: { mix, glass: stuff('clear', { color: '#ffffff', shaded: true, opacity: 0.72, roughness: 0.3 }), grey: one('grey', { color: '#a7a39a' }), moss: one('moss', { color: LAWN }) } }
  }
  const { object: built, part, detail } = await pair('meet-me-in-the-middle', ctx, dress)
  const plant = (list, more) => trees(list.map(([x, z, h]) => [x, Y.ground, z, h]), { color: GREENS, seed: 5, wide: 1.15, ...more }), all = () => [plant(TREES.slice(0, PARK)), plant(TREES.slice(PARK), { color: STREET, seed: 9 })]
  wood.add(tufts(...all()))
  const hit = new THREE.Mesh(new THREE.BoxGeometry(30, 2.6, 18).translate(0, 1.3, 0)); hit.visible = false
  object.add(board(), built, wood, two.object)

  let greeted = false, last = 0
  const lift = () => { if (fold.x < 0) { fold.x = 0; fold.v *= -0.3 } part('roof').position.y = fold.x } // the glass comes off the floors, and lands again
  return {
    object, hit,
    async detail() {
      const next = await detail(async () => { for (const o of two.object.children) if (!o.visible) await bring(o); return new THREE.Group().add(...all()) })
      two.show(); wood.clear(); lift(); wood.add(next)
    },
    tap() { two.go(!two.out, calm); return true },
    update(st) {
      const gone = st.focus < 0.02 || st.t - last > 1; last = st.t // not asked for a second: the camera has cut to another room, and back
      if (gone) { if (!greeted) return false; greeted = false; fold.x = fold.v = 0; lift(); two.go(false, true); return true }
      if (!greeted && st.focus > 0.985) { greeted = true; if (!calm) { fold.v = 4.2; two.hello() } }
      const folding = !fold.still; if (folding) { fold.step(st.dt); lift() }
      return two.step(st.dt, st.over && !st.held) || folding
    },
  }
}
