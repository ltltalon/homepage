// The camera's way through the exhibition: from the whole building into the first room, and then from room to room through the partitions, like a camera on rails in front of a stage.
// Every place on the way is a function of the scroll position alone, so it plays backwards just as well.
import { clamp, ease, lerp, span } from '../gl/engine.js'
import { UP, V, away, curve, rad, settle, zoom } from '../gl/framing.js'
import { FOOT, LIFT, OUT, RIDGE, ROOM, STAND, STOPS } from './layout.js'

/* ---------- where it stops ---------- */

/**
 * How the first picture is composed, in px: the giant word on top, the building in front of its feet, and at the bottom the earth it stands in, with the words on it.
 * `top`: where the giant word begins, `words`: how much the lines at the bottom take, `most`: how tall the letters can get.
 * Back: `k`, px to a unit in the plane of the cut, `ground`: where the ground floor is, `drop`: how far the giant word moves down, `tall`: how tall it is.
 */
export function compose({ w, h, portrait }, top, words, most) {
  const wide = portrait ? w / 124 : w * 0.956 / (OUT.right - OUT.left) // on an upright screen it runs out of the picture to the right, where the visit goes
  const k = Math.min(wide, (h - words - top - h * 0.13) / (RIDGE + FOOT + 1)), low = h - words - (FOOT + 1) * k, feet = low - (RIDGE - 1.6) * k // the ridges cover the feet of the letters by a hair
  const spare = Math.max(0, feet - top - most) / 2 // what neither of the two can fill: the word comes down and the building goes up
  return { k, ground: low - spare, drop: spare, tall: Math.min(most, feet - top) }
}

/** The whole building, straight on. */
function whole(stop, st, [k, ground]) {
  const look = V(...stop.look), t = Math.tan(rad(stop.fov / 2))
  if (st.portrait) look.x = OUT.left - 3.4 + st.w / 2 / k
  return { look, pos: V(look.x, look.y, OUT.front + st.h / 2 / t / k), fov: stop.fov, sx: 0, sy: ground - st.h / 2 - look.y * k }
}

/** A room. It fills the screen; the card lies in its lower left corner, and the model stands clear of it. On an upright screen the picture ends above the card. */
function inside(stop, st, [cw, ch]) {
  if (st.portrait) stop = { ...stop, ...stop.upright }
  const top = st.portrait ? 44 : 0, high = st.portrait ? st.h - ch - top : st.h, t = Math.tan(rad(stop.fov / 2))
  const k = Math.min(st.w / stop.w, high / stop.h) // px per unit, at the distance of the model
  const look = V(...stop.room.at).add(V(...stop.look)), p = { look, pos: away(look, rad(stop.az), rad(stop.el), st.h / 2 / t / k), fov: stop.fov, sx: 0, sy: top + high / 2 - st.h / 2, near: 0 }
  if (st.portrait) return p
  // in a narrow window the model moves over, as far as there is room, and what it is taller than the room needs goes to the floor: nothing of the roof comes into the picture that was not meant to be there
  const left = st.w / 2 + (STAND.at[0] - stop.look[0] - STAND.w / 2) * k, right = left + STAND.w * k
  p.sx = clamp(cw + 20 - left, 0, Math.max(0, st.w - 16 - right)); p.sy = (stop.h * k - high) / 2
  if (stop.room.up) duck(p, stop, st)
  // the robot waits behind the card. A wide window has room to show it beside the card; else the picture goes up a little, and it stands above
  const over = cw + 14 - seen(p, stop.room, WAITS[0], st)[0], deep = seen(p, stop.room, WAITS[1], st)[1] - (st.h - ch - 6), spare = (st.w - stop.w * k) / 2
  if (over > 0 && deep > 0) { if (over > spare && deep < st.h * 0.08) p.sy -= deep; else p.sx = Math.max(p.sx, Math.min(over, spare)) }
  return p
}

/** Where the robot waits, way.js: its left corner when it stands as near as it comes, and its front one when it has drawn back as far as it can. From the middle of the floor. */
const WAITS = [[-28.7, 0, -11.4], [-24.7, 0, -13.7]]
/** Where a place in a room is on the screen, in px. */
function seen({ pos, look, fov, sx, sy }, room, at, st) {
  dir.subVectors(look, pos).normalize(); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir)
  const to = V(...at).add(V(...room.at)).sub(pos), k = st.h / 2 / Math.tan(rad(fov / 2)) / to.dot(dir)
  return [st.w / 2 + to.dot(side) * k + sx, st.h / 2 - to.dot(up) * k + sy]
}

/** How far up and down the pointer draws the camera in a room, and how close to the cut the head of a visitor can be: [y, z]. */
const NOD = 1.8, HEAD = [18.5, 23]
/**
 * Upstairs, from high up, the underside of the roof and the end of the beam in it hang into the picture, right in front of the camera. The picture then begins behind them: `near`, how far away that is.
 * It must not cut into anything else, not even into a visitor in the front row. If it would, the camera comes down, degree by degree.
 */
function duck(p, { room, az, el, fov }, st) {
  const d = p.pos.distanceTo(p.look), half = Math.atan(Math.tan(rad(fov / 2)) * (1 + 2 * p.sy / st.h)) // the upper half of the picture
  for (; el > 0; el--) {
    p.pos.copy(away(p.look, rad(az), rad(el), d))
    const { y, z } = p.pos, tilt = Math.atan2(y + NOD - p.look.y, z - p.look.z), deep = (down, along) => down * Math.sin(tilt) + along * Math.cos(tilt)
    const drop = y + NOD - room.at[1] - ROOM.h, far = drop / Math.tan(tilt - half) // the upper edge of the picture meets the underside of the roof this far out
    p.near = tilt <= half || drop <= 0 || z - far > OUT.front ? 0 : deep(drop, far) + 0.4
    if (p.near < deep(y - NOD - room.at[1] - HEAD[0], z - HEAD[1]) - 2) return
  }
}

const poses = new Map()
/** `st.card(id)`: how much room the words of a stop take, in px. */
export function pose(stop, st) {
  const card = st.card?.(stop.id) ?? [0, 0], key = [stop.id, st.w, st.h, ...card].join()
  if (!poses.has(key)) { if (poses.size > 60) poses.clear(); poses.set(key, stop.room ? inside(stop, st, card) : whole(stop, st, card)) }
  return poses.get(key)
}

/* ---------- moving ---------- */

/**
 * From room to room on the same floor. The camera backs out of one, lets the wall between the two cross the picture, and moves into the next.
 * Halfway the picture is always the same, whatever the two rooms are seen from: the way through, the robot on its floor, and the cut under it. Only its height follows the two a little, or the camera would nod between two that are seen from far up.
 * On an upright screen all of that is in the picture anyway, and it only sinks a little.
 */
function along(i, f, st, out) {
  const [z, a, b, c] = [i > 1 && i !== DOWN + 1 ? i - 1 : null, i, i + 1, i + 1 === DOWN ? null : i + 2].map(n => (n !== null && STOPS[n] ? pose(STOPS[n], st) : null)), back = Math.sin(Math.PI * f) ** 2
  curve('look', a, b, z, c, clamp(f + 0.07 * Math.sin(Math.PI * f)), out.look); curve('pos', a, b, z, c, f, out.pos)
  out.fov = lerp(a.fov, b.fov, f); out.sx = lerp(a.sx, b.sx, f); out.sy = lerp(a.sy, b.sy, f)
  if (st.portrait) { out.pos.z += 30 * back; out.pos.y -= 5 * back; out.look.y += 1.5 * back; return }
  const floor = STOPS[i].room.at[1], far = 92, high = clamp((a.pos.y + b.pos.y) / 2 - floor, 26, 36)
  out.pos.z = lerp(out.pos.z, far, back); out.pos.y = lerp(out.pos.y, floor + high, back); out.look.y = lerp(out.look.y, floor + high - (high - 20) * far / (far - OUT.front), back)
}

/** The last stop upstairs. */
export const DOWN = STOPS.findIndex((s, i) => i > 1 && s.room.up !== STOPS[i - 1].room.up) - 1
/** The part of the way during which the lift goes down. */
export const RIDE = [0.34, 0.66]
/** From the upper floor to the lower: over to the right end, down with the lift, and back into the room underneath. */
function downstairs(f, st, out) {
  const a = pose(STOPS[DOWN], st), b = pose(STOPS[DOWN + 1], st), wide = st.portrait ? 34 : 68, d = 25 + wide / 2 / Math.tan(rad(a.fov / 2)) / Math.min(1, st.aspect) // far enough to have the lift and the stairs in the picture
  const over = f < 0.5 ? ease(span(f, 0, RIDE[0] + 0.06)) : 1 - ease(span(f, RIDE[1] - 0.06, 1)), fall = ease(span(f, ...RIDE)), from = f < 0.5 ? a : b, y = STOPS[DOWN].room.at[1] * (1 - fall)
  side.set(LIFT.x - (st.portrait ? 3 : 25), y + 20, 0); up.set(side.x - (st.portrait ? 4 : 8), y + 25, d)
  out.look.lerpVectors(from.look, side, over); out.pos.lerpVectors(from.pos, up, over)
  out.fov = lerp(a.fov, b.fov, f); out.sx = from.sx * (1 - over); out.sy = from.sy * (1 - over)
}

const now = { pos: V(), look: V(), fov: 40, sx: 0, sy: 0 }, side = V(), up = V(), dir = V()
/**
 * Camera `f` of the way from stop `i` to the next one. `dive`: how far it leans in while a page opens. `sway`: where the pointer has drawn it, -1…1.
 * `rush`: 1 when it is on its way to somewhere far off; then it stays outside and passes the rooms at a distance.
 * `come`: how much of the building has scrolled in, `leave`: how much of it has scrolled away.
 */
export function fly(camera, i, f, st, { dive = 0, sway = null, rush = 0, come = 1, leave = 0 } = {}) {
  const a = pose(STOPS[i], st), b = pose(STOPS[Math.min(i + 1, STOPS.length - 1)], st), u = i + f
  let rise = 0
  if (i === 0) zoom(a, b, f, now, { soft: 0.4 }); else if (i === DOWN) downstairs(f, st, now); else along(i, f, st, now) // first over to the room, then into it
  if (rush > 0.001 && u > 0.5) now.pos.z += 90 * ease(rush) * ease(span(u, 0.5, 1.2)) * (1 - ease(span(u, STOPS.length - 1.6, STOPS.length - 1)))
  const lean = 0.26 * ease(dive)
  if (dive) now.pos.lerp(now.look, lean)
  const d = now.pos.distanceTo(now.look), cut = Math.max((a.near ?? 0) * (1 - ease(span(f, 0, 0.16))), (b.near ?? 0) * ease(span(f, 0.84, 1))) - d * lean / (1 - lean) // where the picture begins stays where it is while the camera leans in
  if (come < 1) { // the building comes up first, with the giant word hidden behind it; then it settles, and the word is left standing over its roofs
    const early = 1 - ease(span(come, 0.4, 1)), [k, ground] = st.card('arch')
    now.pos.y += d * 0.07 * early; rise = -early * Math.max(0, (ground - (RIDGE + 11) * k) / st.h)
  }
  if (leave) { // it backs out and sinks, so that what comes up under the last room is the ground it stands on, and then the wall with the drawings
    const out = 0.66 * (1 - (1 - Math.min(1, leave * 2)) ** 2)
    now.pos.z += 58 * out; now.pos.x -= 10 * out; now.look.x -= 8 * out
    if (st.portrait) rise += 0.34 * ease(Math.min(1, leave * 1.6)) // there the ground is in the picture already, and the building only lags behind the page
    else { now.pos.y -= 7 * out; now.look.y -= 13 * out }
  }
  if (sway) {
    dir.subVectors(now.look, now.pos); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir).normalize()
    const out = 1 - ease(span(u, 0.1, 0.8))
    now.pos.addScaledVector(side, sway.x * lerp(3.4, d * 0.05, out)).addScaledVector(up, sway.y * lerp(NOD, d * 0.025, out))
  }
  camera.near = Math.max(clamp(d * 0.05, 0.5, 30), cut) * (1 - leave * 0.9); camera.far = d + 700
  settle(camera, now, st, rise)
}
