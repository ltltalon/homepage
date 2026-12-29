// The room itself: floor, walls, window, roof, desk and chair, and what in it moves when it is touched.
import * as THREE from 'three'
import { SEAT } from './figure.js'
import { inside } from './flight.js'
import { DESK, LAST } from './layout.js'
import { clamp, ease, lerp, span } from '../gl/engine.js'
import { buildChair } from './room/chair.js'
import { createContact } from './room/contact.js'
import { buildFurniture } from './room/furniture.js'
import { createParts } from './room/parts.js'
import { sectionMaterial } from './room/section.js'
import { SURFACES, buildRest, buildShell } from './room/shell.js'
import { card, wood } from './room/surfaces.js'
import { buildComputer, buildDrawers, buildPhones } from './room/under.js'
import { buildSwitch } from './room/walls.js'

/** `turn`: between two steps, so that the page does not stand still for all of it (gl/turns.js). */
export async function buildRoom({ hours, turn }) {
  const contact = createContact(SURFACES), parts = createParts({ contact }); await turn()
  for (const make of [() => card('wall'), () => wood('floor'), () => wood('desk')]) { make().aoMap = contact.texture; await turn() }
  const shell = await buildShell(parts, turn), things = [shell.roof, shell.window]
  buildFurniture(parts); await turn()
  for (const build of [buildDrawers, buildComputer, buildPhones, p => buildSwitch(p, hours)]) { things.push(build(parts)); await turn() }
  const object = new THREE.Group(), chair = buildChair(); await turn()
  chair.standing.position.set(...SEAT); chair.turning.position.set(...SEAT); chair.turning.userData.chair = true
  const rest = buildRest(contact); rest.left.visible = false; await turn()
  object.add(parts.build(), shell.cut, ...things.map(t => t.object), rest.object, chair.standing, chair.turning)
  const hits = things.flatMap(t => t.hits.map(h => { if (!h.parent) object.add(h); h.userData.thing = t; return h }))
  const top = new THREE.Mesh(new THREE.BoxGeometry(DESK.w, DESK.t, DESK.d)); top.position.y = -DESK.t / 2; top.visible = false; top.userData.blind = true; object.add(top); hits.push(top) // nothing under the desk can be reached through it
  return {
    object, chair, contact, rest: rest.object, hits,
    /** A click on one of `hits`: the skylight, the window, the drawers, the computer, the headphones, the light switch. */
    tap(hit, st) { hit.object.userData.thing?.push(st); return true },
    update(st) {
      const seated = inside(st.u) && !st.ending
      st.drawn = st.ending ? 0 : clamp(1 - Math.abs(st.u - 6) * 1.2) // the curtain is drawn while the backpack is looked at: its blue would stand behind the bar
      sectionMaterial().userData.strength.value = lerp(1, 0.6, st.ink) // at night the page is ink as well, and the lines stand alone
      // the wall that was sawn off sinks into what is left of it as the camera leaves the chair, and the room is a model again
      const sunk = seated && st.u < LAST ? 0 : st.ending || st.u < LAST ? 1 : ease(span(st.u, LAST, LAST + 0.4))
      rest.right.visible = sunk < 1; rest.right.position.set(sunk && 0.012, -18.5 * sunk, 0); rest.object.visible = sunk < 1
      let moved = false
      for (const t of things) if (t.update(st)) moved = true
      if (seated === rest.left.visible) return moved
      rest.left.visible = seated; chair.standing.visible = !seated
      return true
    },
  }
}
