// Where a camera has to stand for something to fill its part of the screen, and how it gets from one such place to the next.
// Shared by the room (desk/flight.js) and the exhibition building (hall/flight.js).
// A place is { pos, look, fov, sx, sy }: `sx`, `sy` shift the picture on the screen, in px.
import * as THREE from 'three'
import { ease, lerp } from './engine.js'

export const rad = THREE.MathUtils.degToRad
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const UP = V(0, 1, 0)

/** The point `d` away from `look`, to the side by `az` and up by `el`. */
export const away = (look, az, el, d) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(look)

const p4 = new THREE.PerspectiveCamera(), v = V()
/** Step back until all the `corners` fit `box`, a part of the screen in px, and shift the picture so that they sit there: standing on its lower edge if it is `low`, else hanging from its upper one. */
export function within(box, stop, st, corners) {
  const look = V(...stop.look), az = rad(stop.az), el = rad(stop.el), t = Math.tan(rad(stop.fov / 2))
  let d = stop.from ?? 90, x0, x1, y0, y1
  for (let n = 0; n < 4; n++) {
    p4.position.copy(away(look, az, el, d)); p4.lookAt(look); p4.updateMatrixWorld(); x0 = y0 = 1e9; x1 = y1 = -1e9
    for (const c of corners) {
      v.copy(c).applyMatrix4(p4.matrixWorldInverse); const k = st.h / 2 / t / -v.z, x = v.x * k, y = -v.y * k
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    if (n < 3) d *= Math.max((x1 - x0) / (box.x1 - box.x0), (y1 - y0) / (box.y1 - box.y0))
  }
  return { d, look, pos: away(look, az, el, d), fov: stop.fov, sx: (box.x0 + box.x1 - st.w) / 2 - (x0 + x1) / 2, sy: (box.low ? box.y1 - y1 : box.y0 - y0) - st.h / 2 }
}

/** The parts of the screen a thing can have: beside a card that stands at the lower left, or above it. `card`: its width and height with the margins, in px. */
export const besides = ([cw, ch], st, top = 62) => [{ x0: cw + 24, x1: st.w - 34, y0: top, y1: st.h - 30 }, { x0: 20, x1: st.w - 20, y0: top, y1: st.h - ch - 14 }]

const ta = V(), tb = V()
/** A curve from `a` to `b` that leaves and arrives in the direction of the places around them, so that passing one at speed has no corner in it. `o`: 'pos' or 'look'. */
export function curve(o, a, b, before, after, f, out) {
  ta.subVectors(b[o], before ? before[o] : a[o]).multiplyScalar(0.3); tb.subVectors(after ? after[o] : b[o], a[o]).multiplyScalar(0.3)
  const f2 = f * f, f3 = f2 * f
  return out.copy(a[o]).multiplyScalar(2 * f3 - 3 * f2 + 1).addScaledVector(ta, f3 - 2 * f2 + f).addScaledVector(b[o], 3 * f2 - 2 * f3).addScaledVector(tb, f3 - f2)
}

const side = V(), from = V()
/** From far to near, or back: the picture grows at an even rate, or the last metres would be over in a flash. `soft`: how gently it starts and stops, `turn`: how early the camera has turned to where it goes. */
export function zoom(a, b, f, out, { soft = 0.65, turn = 2.4 } = {}) {
  const e = ease(f), size = p => Math.log(p.pos.distanceTo(p.look) * Math.tan(rad(p.fov / 2)))
  out.fov = lerp(a.fov, b.fov, e)
  out.look.lerpVectors(a.look, b.look, 1 - (1 - e) ** turn)
  from.subVectors(a.pos, a.look).normalize().lerp(side.subVectors(b.pos, b.look).normalize(), e).normalize()
  out.pos.copy(out.look).addScaledVector(from, Math.exp(lerp(size(a), size(b), lerp(f, e, soft))) / Math.tan(rad(out.fov / 2)))
  out.sx = lerp(a.sx, b.sx, e); out.sy = lerp(a.sy, b.sy, e)
}

/** Puts the camera there. `rise`: how much further down the picture sits, in screens. */
export function settle(camera, now, st, rise = 0) {
  camera.fov = now.fov; camera.aspect = st.aspect
  camera.position.copy(now.pos); camera.up.copy(UP); camera.lookAt(now.look)
  camera.setViewOffset(st.w, st.h, -now.sx, -now.sy - rise * st.h, st.w, st.h)
  camera.updateMatrixWorld()
}
