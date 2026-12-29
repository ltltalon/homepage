// Talon at the desk: where he sits, and what he does while the visitor comes in. From outside there is a figure; from inside only his hands.
import * as THREE from 'three'
import { calm, damp, ease, span } from '../gl/engine.js'
import { later } from '../lib/keep.js'
import { createHands } from './figure/hands.js'
import { loadFigure } from './figure/model.js'
import { createMotion } from './figure/motion.js'
import { END, inside } from './flight.js'
import { STOPS } from './layout.js'

/** The middle of the seat, and the origin of the figure. */
export const SEAT = [0, -2.8, 7.4]

/** `file`: the promise of himself. `chair`: the part of the chair that turns with him. `carry(object, parent)`: brings something over to the graphics card. He comes in when he is loaded; the room does not wait. */
export function buildFigure({ file, chair, carry }) {
  const object = new THREE.Group(); object.position.set(...SEAT)
  // something simple for the pointer to touch
  const touch = new THREE.Group(), ball = (r, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8)); m.position.set(0, y, z); m.visible = false; touch.add(m); return m }
  const head = ball(2.5, 6.9, 0), hits = [head, ball(2.1, 2.4, -0.2)]
  touch.position.copy(object.position)
  const seen = [0, 0, 0], center = new THREE.Vector3()
  let motion = null, hands = null, asked = false, reacted = false, dusk = null, born = 0, away = 0, wave = 0, greeted = false, late = false, held = false

  const seat = async f => {
    await carry(f.object, object)
    motion = createMotion(f.object, f.joints, f.meshes, f.express); dusk = f.dusk; born = -1; late = true
  }
  const ready = file.then(seat).catch(err => { console.error('[figure]', err); later(loadFigure).then(f => f && seat(f)) })
  /** His hands. Seen from outside there is only himself, so they come after him. */
  async function reach(outside) {
    asked = true; if (outside) await ready
    const h = await createHands().catch(err => { console.error('[hands]', err); return later(createHands) })
    if (h) { h.object.position.set(...SEAT); await carry(h.object, object.parent); hands = h }
  }

  return {
    object, touch, hits, ready,
    get moving() { return late },
    /** While the opening is on, he sits as he is drawn there: turned to the visitor, his hands on his knees. Then he says hello. */
    hold(on) { held = on; if (!on) { greeted = false; if (motion) born = 0 } },
    /** A touch spins the chair at the opening, or makes him wave at the end. */
    poke(st) {
      if (calm) { reacted = !reacted; return }
      if (st.ending) wave = st.t + 4.6
      motion?.poke(st.t, !st.ending)
    },
    update(st) {
      const outside = !inside(st.u) || !!st.ending, view = st.ending ? 2 : +outside
      let moved = object.visible !== outside
      object.visible = chair.visible = outside
      if (view && st.t - seen[view] > 0.3) motion?.settle() // he has gone on working while the visitor was somewhere else
      seen[view] = st.t
      if (motion && born < 0) born = st.t
      if (motion && outside) {
        const end = st.ending, still = calm || (held && !end), age = held ? 9 : st.t - born, here = calm || age > 0.75, hello = end ? +(st.t < wave) : +(st.u < 0.09 && here)
        if (hello && !greeted) motion.greet(st.t + 0.35)
        greeted = !!hello
        away = still ? hello : damp(away, end ? hello : 1 - ease(span(st.u, 0.03, 0.3)), 30, st.dt)
        // he lands in the chair, and the chair gives
        const h = still ? 0 : Math.max(0, 3.4 - 48 * age * age); object.position.y = SEAT[1] + h; object.scale.setScalar(calm ? 1 : ease(span(age, 0, 0.12)) * 0.4 + 0.6)
        if (late && h === 0) { late = false; if (!still) motion.land(); moved = true }
        dusk?.(st.night)
        // `face` is where the camera stands, seen from the chair; with reduced motion he holds still
        moved = motion.update({
          t: calm ? 0 : st.t, dt: calm ? 0.1 : st.dt,
          side: (end ? 1.45 : here ? 1.85 : 0) * away,
          face: Math.PI + THREE.MathUtils.degToRad(end ? END.az : STOPS[0].az),
          up: 0.145, gaze: st.sway, hello, night: end, quiet: still, react: reacted,
        }) || h > 0 || moved
        head.position.copy(motion.rig.rest.head.node.getWorldPosition(center)).sub(touch.position)
        head.position.y += 1.98
        chair.rotation.y = motion.turn; chair.position.y = SEAT[1] + motion.sink
      }
      // on a squarer screen the camera stands so far back that the arms would end in mid-air
      const wide = st.aspect > 1.3
      if (wide && !asked && !held) reach(outside)
      if (hands) moved = hands.update(st, !outside && wide) || moved
      return moved
    },
  }
}
