// The camera's way through the room: from outside, over Talon's shoulder and in through his eyes, and then from one thing on the desk to the next.
// Every place on the way is a function of the scroll position alone, so it plays backwards just as well.
import * as THREE from 'three'
import { clamp, ease, lerp, span } from '../gl/engine.js'
import { UP, V, away, besides, curve, rad, settle, within, zoom } from '../gl/framing.js'
import { LAST, PLACE, STOPS } from './layout.js'
import { CORNERS, RIDGE, RIM, slim } from './room/plan.js'

/** The way in. The eyelids close in the back of his head and open behind his eyes; at `BLINK` it is dark, and that is when things change places. */
export const BLINK = 0.575
export const lids = u => (u < BLINK ? ease(span(u, 0.45, 0.555)) : 1 - ease(span(u, 0.6, 0.8)))
/** Whether we look through his eyes. On the way out that ends as soon as the camera leaves the last thing: neither he nor his chair is in the picture then. */
export const inside = u => u >= BLINK && u < LAST + 0.05

/* ---------- framing ---------- */

/** The parts of the screen the model can have, in px: beside the opening words, standing on the lower edge, or between the big name and the words. `name`: where the name ends, `words`: how much the words take from below. */
function stages({ w, h, portrait }, [name, words]) {
  const between = { x0: w * 0.012, x1: w * 0.988, y0: name * 0.86 + 11, y1: h - words - 6 }
  return portrait ? [between] : [{ x0: Math.max(w * 0.18, 290), x1: w - Math.max(w * 0.1, 40), y0: h * 0.2, y1: h - 12, low: true }, between]
}

const p4 = new THREE.PerspectiveCamera(), v = V()
/** Of two parts of the screen, the one that shows the model larger. */
const whole = (stop, st, card) => stages(st, card).map(box => within(box, stop, st, CORNERS)).reduce((a, b) => (b.d < a.d ? b : a))

/**
 * What Talon sees. The view is wide; an upright screen has to step back to keep the desk in the picture.
 * The words are written on the wall, or on a card with the desk beside it. `side`: how much of the screen that card takes. `foot`: where the words above the desk end.
 */
function seat(stop, st, [side, foot]) {
  const look = V(...stop.look), to = V(...stop.eye).sub(look), wide = (st.w - side) / st.h, far = clamp(1.5 / wide, slim(st.w, st.h) ? 2.7 : 1, 3)
  const el = Math.asin(to.y / to.length()) + (far - 1) * 0.12, fov = wide > 1.7 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(stop.fov / 2)) * 1.7 / wide)) : stop.fov
  const p = { look, pos: away(look, Math.atan2(to.x, to.z), el, to.length() * far), fov, sx: side / 2, sy: 0 }
  if (foot) p.sy = clear(p, st, foot)
  return p
}
const SCREEN = [PLACE.monitor.size[1], PLACE.monitor.at[2]], RELIEF = [PLACE.relief.at[1] + PLACE.relief.size[1] / 2, PLACE.relief.at[2]] // their upper edges: [y, z]
/**
 * How far the picture has to go up or down for the words to have one plain colour behind them, in px. On a slim screen that is the blue above the roof.
 * Everywhere else it is the wall: in a low window the screen on the desk reaches up to the words, on an upright one the relief does, and from far back the roof shows as well, and has to leave the picture.
 */
function clear(p, st, foot) {
  p4.position.copy(p.pos); p4.up.copy(UP); p4.lookAt(p.look); p4.updateMatrixWorld()
  const k = st.h / 2 / Math.tan(rad(p.fov / 2)), at = ([y, z]) => { v.set(0, y, z).applyMatrix4(p4.matrixWorldInverse); return st.h / 2 + v.y * k / v.z }
  if (slim(st.w, st.h)) return foot + 12 - Math.min(...RIDGE.map(at))
  return Math.max(foot + 12 - at(st.portrait ? RELIEF : SCREEN), Math.min(0, 8 - Math.max(...RIM.map(at))))
}

/**
 * Where the camera is at one stop, for the current screen. The thing to look at gets the space beside the card or the space above it, whichever shows it larger.
 * `st.card(id)`: [width, height] of the card with its margins, in px. At the first two stops the numbers are others: `stages`, `seat`.
 */
const poses = new Map()
export function pose(stop, st) {
  const card = st.card?.(stop.id) ?? [0, 0], key = [stop.id, st.w, st.h, ...card].join()
  if (!poses.has(key)) { if (poses.size > 60) poses.clear(); poses.set(key, work(stop, st, card)) }
  return poses.get(key)
}
function work(stop, st, card) {
  if (stop.id === 'intro') return whole(stop, st, card)
  // the whole model, in the middle: on an upright screen it is as wide as that and about nine tenths as high
  const room = (m, y0, y1) => within({ x0: st.w * m, x1: st.w * (1 - m), y0: Math.max(y0, st.h / 2 - st.w * (0.5 - m) * 0.9), y1 }, stop, st, CORNERS)
  if (stop.id === 'out') return room(st.portrait ? 0.04 : 0.12, st.h * 0.14, st.h * 0.86)
  if (stop.id === 'end' && st.w / st.h > 0.6) return room(st.portrait ? 0.04 : 0.08, 66, st.h - 20) // a phone comes closer
  if (stop.eye) return seat(stop, st, card)
  if (st.portrait) stop = { ...stop, ...stop.upright }
  const [by, over] = besides(card, st)
  const free = [{ ...stop, ...stop.beside, ...by }, { ...stop, ...over }].map(b => ({ ...b, k: Math.min((b.x1 - b.x0) / b.w, (b.y1 - b.y0) / b.h) }))
  const b = free[0].k > free[1].k ? free[0] : free[1], look = V(...b.look), t = Math.tan(rad(stop.fov / 2))
  const p = { look, pos: away(look, rad(b.az), rad(b.el), st.h / 2 / t / b.k), fov: b.fov, sx: (b.x0 + b.x1 - st.w) / 2, sy: (b.y0 + b.y1 - st.h) / 2 }
  if (b.behind && !st.portrait) p.sx += dodge(b.behind, p, st)
  return p
}

/** How far the picture has to move sideways, in px, for the logo to have a plain wall behind it. Not at all if that would take too much. */
function dodge([left, right, z], p, st) {
  p4.position.copy(p.pos); p4.up.copy(UP); p4.lookAt(p.look); p4.updateMatrixWorld()
  const k = st.h / 2 / Math.tan(rad(p.fov / 2)), gut = clamp(st.w * 0.022, 18, 40), from = gut - 10, to = gut + 84
  /** Where an upright edge crosses the bar. */
  const at = x => {
    let low = 0, high = 14
    for (let i = 0; i < 12; i++) { const y = (low + high) / 2; v.set(x, y, z).applyMatrix4(p4.matrixWorldInverse); if (st.h / 2 + p.sy + v.y * k / v.z > 28) low = y; else high = y }
    return st.w / 2 + p.sx - v.x * k / v.z
  }
  const l = at(left), r = at(right)
  if (r < from || l > to) return 0
  return r - from < st.w * 0.09 ? from - r : to - l < st.w * 0.14 ? to - l : 0
}

/* ---------- moving ---------- */

const HEAD = V(0, 4.55, 7.7)

/** From outside into his seat. */
function enter(a, b, u, st, out) {
  if (u < BLINK) {
    // the picture grows at an even rate, and the camera swings round until it looks the way he does
    const t = span(u, 0, 0.555), e = ease(t), fov = lerp(a.fov, 54, e), size = Math.exp(lerp(Math.log(a.pos.distanceTo(a.look) * Math.tan(rad(a.fov / 2))), Math.log(1.35), t * 0.5 + e * 0.5))
    const from = v.subVectors(a.pos, a.look), az = lerp(Math.atan2(from.x, from.z), rad(-7), e), el = lerp(Math.asin(from.y / from.length()), rad(7), e)
    out.look.lerpVectors(a.look, HEAD, ease(span(t, 0, 0.8)))
    out.pos.copy(away(out.look, az, el, size / Math.tan(rad(fov / 2)))); out.fov = fov
    const s = (1 - ease(span(t, 0, 0.85))); out.sx = a.sx * s; out.sy = a.sy * s
    return
  }
  // Eyes open: still moving forward, a glance at the hands, then up
  const t = 1 - (1 - span(u, 0.59, 1)) ** 2.2, near = st.portrait ? V(...STOPS[1].eye) : v.copy(b.pos).add(V(0, 0.55, 1.5))
  out.pos.lerpVectors(near, b.pos, t); out.look.set(0, 0.6, 0.6).lerp(b.look, ease(t)); out.fov = lerp(b.fov + 5, b.fov, t); out.sx = b.sx * t; out.sy = b.sy * t
}

const p0 = V(), p1 = V(), back = V()
/**
 * From one thing to the next, the way somebody in a chair does it: the eyes go first, the body leans back and follows.
 * It leans back as far as it takes to have both things in the picture on the way.
 */
function lean(i, f, st, out) {
  const [z, a, b, c] = [i > 1 ? i - 1 : null, i, i + 1, i + 2].map(n => (n !== null && STOPS[n] ? pose(STOPS[n], st) : null)), far = a.look.distanceTo(b.look)
  curve('look', a, b, z, c, clamp(f + 0.16 * Math.sin(Math.PI * f) * (1 - f)), out.look); curve('pos', a, b, z, c, f, out.pos)
  out.fov = lerp(a.fov, b.fov, f) + Math.min(8, far * 0.8) * Math.sin(Math.PI * f) ** 2; out.sx = lerp(a.sx, b.sx, f); out.sy = lerp(a.sy, b.sy, f)
  const half = Math.tan(rad((a.fov + b.fov) / 4 + Math.min(4, far * 0.4))) * Math.min(1, st.aspect), da = a.pos.distanceTo(a.look), db = b.pos.distanceTo(b.look)
  const want = Math.min(far / 2 / half / 0.82, Math.max(da, db) * 1.6 + 2.5), has = p0.addVectors(a.pos, b.pos).multiplyScalar(0.5).distanceTo(p1.addVectors(a.look, b.look).multiplyScalar(0.5))
  back.subVectors(a.pos, a.look).normalize().add(p0.subVectors(b.pos, b.look).normalize()).normalize()
  out.pos.addScaledVector(back, Math.max(0.35 + far * 0.07, want - has) * Math.sin(Math.PI * f) ** 2)
}

const now = { pos: V(), look: V(), fov: 50, sx: 0, sy: 0 }, side = V(), up = V(), dir = V()
/** The last picture of the page: the same room from its other side, in the evening. The page is as dark as the ink of the section, so only the drawing on it is left. */
export const END = { id: 'end', look: [1.2, 1, 3], w: 27, h: 19.5, az: -52, el: 7, fov: 20, upright: { look: [0, -0.4, 2.7], w: 17 } }

/**
 * Camera `f` of the way from stop `i` to the next one. `dive`: how far it leans in while a page opens. `sway`: where the pointer has drawn it, -1…1.
 * `rush`: 1 when it is on its way to somewhere far off. Then it stays back in the chair and only turns, instead of diving at everything it passes.
 * `rise`: 1 while the model is still below the edge of the screen. `end`: the stop for the last picture instead, `enter` how much of it has scrolled in.
 */
export function fly(camera, i, f, st, { dive = 0, sway = null, rush = 0, rise = 0, end = null, enter: come = 1 } = {}) {
  const a = pose(end ?? STOPS[i], st), b = end ? a : pose(STOPS[Math.min(i + 1, STOPS.length - 1)], st), u = i + f
  if (end) { now.pos.lerpVectors(a.look, a.pos, 1 + 0.12 * (1 - come)); now.look.copy(a.look); now.fov = a.fov; now.sx = a.sx; now.sy = a.sy } else if (i === 0) enter(a, b, f, st, now); else if (i === LAST) zoom(a, b, f, now, { turn: 1.5 }); else lean(i, f, st, now)
  if (rush > 0.001 && u > 1) { const s = pose(STOPS[1], st), k = 0.72 * ease(rush) * ease(span(u, 1, 1.5)); now.pos.lerp(s.pos, k); now.fov = lerp(now.fov, s.fov * 0.9, k); now.sx *= 1 - k; now.sy *= 1 - k }
  if (dive) now.pos.lerp(now.look, 0.3 * ease(dive))
  if (sway) {
    dir.subVectors(now.look, now.pos); const d = dir.length(); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir).normalize()
    // outside, the model turns a little under the pointer; inside, the head turns
    const out = u > LAST ? ease(span(u, LAST + 0.5, LAST + 1)) : 1 - ease(span(u, 0.1, 0.5)), sit = ease(span(u, 0.6, 1)) * (1 - ease(span(u, 1, 2)) * 0.62) * (1 - ease(span(u, LAST, LAST + 0.6)))
    now.pos.addScaledVector(side, sway.x * (d * 0.035 * out + 0.32 * sit)).addScaledVector(up, sway.y * (d * 0.022 * out + 0.2 * sit))
    now.look.addScaledVector(side, sway.x * 0.55 * sit).addScaledVector(up, sway.y * 0.34 * sit)
  }
  const far = now.pos.distanceTo(now.look)
  camera.near = clamp((far - 8) * 0.03, 0.08, 2.4); camera.far = Math.max(220, far + 60) // seen from far off, thin layers such as those on the screen would flicker through each other
  settle(camera, now, st, rise * 0.8)
}
