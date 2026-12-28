// A stage from a project's page, on a screen of the home page. There the scroll plays it; here it plays the best part of that by itself, as soon as its screen has arrived.
import { Vector3 } from 'three'
import { calm, clamp, ease, lerp, span } from '../gl/engine.js'
import { insist } from '../lib/keep.js'

/**
 * `path`: [seconds after its arrival, place in the scroll of its page, 0–1]. The last one is where it stays.
 * `over`: seconds until everything has happened that one has to see without a hitch.
 * `lead`: how far the thing runs ahead of its screen, in screens. One that stands low would otherwise come in long after the edge.
 * `first`: the place that looks like the first picture of its page, if that is not the very beginning.
 * `up`: how much higher it stands than on its page, in screens, on a wide screen: there is a line of words under it from the start.
 * `turn`: how far it is turned while it comes, and when it is gone, in radians.
 * `low`: [height of the giant word in screens, from, to, in seconds], for a word that makes room for what comes in front of it.
 */
export const SHOWS = {
  relief: { load: () => import('../gl/relief.js').then(m => m.buildRelief()), path: [[0.05, 0.06], [1.75, 0.54]], over: 1.8 },
  rushmore: { load: () => import('../gl/rushmore.js').then(m => m.buildRushmore()), path: [[0, 0.515], [1.5, 0.625]], over: 2.2, lead: 0.36, up: 0.04 },
  viewer: { load: () => import('../gl/viewer.js').then(m => m.buildViewer()), path: [[0.1, 0], [1.6, 0.9], [2.4, 0.9], [4, 0]], over: 1.7, turn: [-0.35, 0.25] },
  keycap: { load: () => import('../gl/keycap.js').then(m => m.buildKeycap()), path: [[0.1, 0.52], [1.9, 0.78]], over: 2.3, first: 0.5, low: [0.22, 0.3, 1.2] },
  keychain: { load: () => import('../gl/keychain.js').then(m => m.buildKeychain()), path: [[0, 0], [1, 0], [1.01, 0.6]], over: 1.8 },
  graffiti: { load: () => import('../gl/graffiti.js').then(m => m.buildGraffiti()), path: [[0, 0]], over: 2.2 },
}

/** Where on its way through the page a stage is, `t` seconds after its arrival. */
export function along(path, t) {
  const last = path.at(-1)
  if (t >= last[0]) return last[1]
  const i = Math.max(1, path.findIndex(p => p[0] > t)), [a, b] = [path[i - 1], path[i]]
  return lerp(a[1], b[1], ease(span(t, a[0], b[0])))
}

const UP = new Vector3(0, 1, 0)
/**
 * `now`, for the stage `st.show`; on the project's page there is no such thing:
 *   d       how far its screen is from its place: 1 still below, 0 there, −1 covered
 *   t       seconds since it arrived
 *   fresh   this is the first picture since it was out of sight: whatever swings or runs starts anew
 *   pull    how fast its screen moves, in screens per second
 *   dive    0–1, on the way to the first picture of its page, which opens on top of it
 *   x, y, turn   how much the thing is out of place, in px and radians
 *   under   a project's page lies on top of it
 */
export const staged = (id, now, word) => async ctx => {
  const { load, path, first = 0 } = SHOWS[id], view = await (await insist(load))(ctx), { camera } = view
  let off = null
  return {
    ...view,
    update(st) {
      if (off) { camera.view.offsetX += off[0]; camera.view.offsetY += off[1]; off = null } // some stages set it only when the window changes
      st.p = lerp(along(path, now.t), first, ease(now.dive)); st.enter = 1 - clamp(now.d); st.leave = clamp(-now.d)
      view.update(st)
      if (now.turn) { camera.position.applyAxisAngle(UP, now.turn); camera.rotateOnWorldAxis(UP, now.turn) }
      if (now.x || now.y) { off = [now.x, now.y]; camera.view.offsetX -= now.x; camera.view.offsetY -= now.y }
      camera.updateProjectionMatrix(); camera.updateMatrixWorld()
      now.fresh = false; word()
    },
  }
}
