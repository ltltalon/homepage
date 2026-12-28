// The walls: plaster on both sides of a thin joint, a rail to hang pictures from, a skirting with a gap over the floor. White above the rail, a shade warmer below.
import * as THREE from 'three'
import { FLOOR } from '../layout.js'
import { FRAME, ROOM as R, WINDOW, ceiling } from './plan.js'
import { createParts, face, moulding } from './parts.js'
import { TONE, card, matt, satin } from './surfaces.js'

const OUT = R.back - R.wall, RIGHT = R.right + R.wall
export const RAIL = 10.6
/** Upright joints between the sheets of plasterboard, a hair wide: one on either side of the desk's part of the wall. */
const JOINTS = [-3.95, 6.9]
export const SKIRT = [[0, 0.05], [0.13, 0.05], [0.13, 0.6], [0.09, 0.66], [0.05, 0.68], [0.05, 0.72], [0, 0.72]], PICTURE = [[0, 0], [0.09, 0.03], [0.09, 0.09], [0.16, 0.13], [0.16, 0.19], [0, 0.22]]
export const ABOVE = new THREE.Color(1.035, 1.035, 1.035), BELOW = new THREE.Color(1, 0.985, 0.96)
/** The right wall turns its back on the sun: a step darker, or the corner of the room would not show. */
export const shady = c => new THREE.Color(c).multiply(new THREE.Color(0.9, 0.89, 0.885))

const plane = (x0, x1, y0, y1, hole) => {
  const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new THREE.Vector2(...p)))
  if (hole) { const [a, b, c, d] = hole; s.holes.push(new THREE.Path([[a, c], [a, d], [b, d], [b, c]].map(p => new THREE.Vector2(...p)))) }
  const g = new THREE.ShapeGeometry(s), uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 10, uv.getY(i) / 10)
  return g
}

export function raiseWalls(parts, cut) {
  const plaster = card('wall'), paint = matt(), [a, b, c, d] = WINDOW

  /* ---------- the back wall ---------- */
  parts.put(plaster, plane(R.left, R.right, FLOOR, RAIL, WINDOW), { at: [0, 0, R.back], on: 'wall', tint: BELOW })
  parts.put(plaster, plane(R.left, R.right, RAIL, R.top), { at: [0, 0, R.back], on: 'wall', tint: ABOVE })
  for (const x of JOINTS) for (const [y0, y1] of [[FLOOR + 0.72, RAIL], [RAIL + 0.22, R.top]]) parts.put(paint, new THREE.PlaneGeometry(0.016, y1 - y0), { at: [x, (y0 + y1) / 2, R.back + 0.004], tint: 0xb9b0a1 })
  // how thick it is, seen in the opening: plaster up to the frame, and beyond that the blue of the page falls on it
  for (const [z0, z1, tint] of [[R.back, FRAME, 1.03], [FRAME, OUT, new THREE.Color(0.13, 0.22, 0.72)]]) for (const [p, q] of [[[a, c], [b, c]], [[b, c], [b, d]], [[b, d], [a, d]], [[a, d], [a, c]]])
    parts.put(plaster, face([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], p[1] === q[1] ? { across: [1, 0, 0], along: [0, 0, 1] } : { across: [0, 0, 1] }), { tint })

  /* ---------- the right wall, cut low in front ---------- */
  const e = ceiling(R.eave), side = (points, tint) => parts.put(plaster, face(points.map(([z, y]) => [R.right, y, z]), { across: [0, 0, 1] }), { on: 'side', tint })
  side([[R.back, FLOOR], [R.end, FLOOR], [R.end, R.low], [R.back, R.low]], shady(BELOW)); side([[R.back, R.low], [R.eave, R.low], [R.eave, RAIL], [R.back, RAIL]], shady(BELOW)); side([[R.back, RAIL], [R.eave, RAIL], [R.eave, e], [R.back, R.top]], shady(ABOVE))

  /* ---------- skirting and rail ---------- */
  for (const [line, y] of [[SKIRT, FLOOR], [PICTURE, RAIL]]) {
    parts.put(plaster, moulding(line, [R.left, y, R.back], [R.right, y, R.back], [0, 0, 1]), { tint: 1.05, on: 'wall' })
    parts.put(plaster, moulding(line, [R.right, y, R.back], [R.right, y, line === SKIRT ? R.end : R.eave], [-1, 0, 0]), { tint: shady(0xffffff), on: 'side' })
  }

  outlet(parts, [R.right, -5.5, 7.9], -90) // a socket on the low wall

  /* ---------- cut faces ---------- */
  const l = R.left, low = FLOOR - R.plank - R.slab, end = p => [p[2], p[1]], front = p => [p[0], p[1]]
  // the left end: floor, wall and roof in one drawing
  cut.face([[l, low, OUT], [l, low, R.front], [l, FLOOR, R.front], [l, FLOOR, OUT]], 'end', end)
  cut.face([[l, FLOOR, OUT], [l, FLOOR, R.back], [l, R.top, R.back], [l, ceiling(OUT), OUT]], 'end', end)
  cut.face([[l, ceiling(OUT), OUT], [l, e, R.eave], [l, e + R.deck, R.eave], [l, ceiling(OUT) + R.deck, OUT]], 'end', end)
  // the front of the floor and of the roof
  cut.face([[l, low, R.front], [RIGHT, low, R.front], [RIGHT, FLOOR, R.front], [l, FLOOR, R.front]], 'floor', front)
  cut.face([[l, e, R.eave], [RIGHT, e, R.eave], [RIGHT, e + R.deck, R.eave], [l, e + R.deck, R.eave]], 'roof', p => [p[0], p[1] - e])
  // the right wall: down from the roof, along its low part, down again, and flush with the floor
  const r = R.right, o = RIGHT
  cut.face([[r, R.low, R.eave], [o, R.low, R.eave], [o, e, R.eave], [r, e, R.eave]], 'wall', front)
  cut.face([[r, R.low, R.end], [o, R.low, R.end], [o, R.low, R.eave], [r, R.low, R.eave]], 'cap', p => [p[0], p[2] - R.eave])
  cut.face([[r, FLOOR, R.end], [o, FLOOR, R.end], [o, R.low, R.end], [r, R.low, R.end]], 'wall', front)
  cut.face([[r, FLOOR, R.front], [o, FLOOR, R.front], [o, FLOOR, R.end], [r, FLOOR, R.end]], 'cap', p => [p[0], p[2] - R.end])
  // the outer faces, for the sun: without them light would leak in
  const z = OUT
  for (const [x0, x1, y0, y1] of [[l, a, low, R.top + 0.5], [b, o, low, R.top + 0.5], [a, b, low, c], [a, b, d, R.top + 0.5]]) cut.face([[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]])
  cut.face([[o, low, R.front], [o, low, z], [o, FLOOR, z], [o, FLOOR, R.front]]); cut.face([[o, FLOOR, R.end], [o, FLOOR, z], [o, R.low, z], [o, R.low, R.end]])
  cut.face([[o, R.low, R.eave], [o, R.low, z], [o, ceiling(z) + R.deck, z], [o, e + R.deck, R.eave]])
}

/** A switch with two rockers, one of them pressed. `own`: where the right one goes if it has to move; then this returns the place it moves around. */
export function lightSwitch(parts, at, turn = 0, own) {
  const m = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)).setPosition(...at), s = satin(), size = [0.3, 0.62, 0.05], pin = k => [k * 0.158, 0, 0.075]
  parts.box(s, [0.82, 0.82, 0.07], { at: [0, 0, 0.035], r: 0.03, matrix: m, tint: TONE.white })
  for (const k of own ? [-1] : [-1, 1]) parts.box(s, size, { at: pin(k), turn: [k * 4, 0, 0], r: 0.012, matrix: m, tint: 0xf6f3ec })
  own?.box(s, size, { r: 0.012, tint: 0xf6f3ec })
  return pin(1)
}

/** The one by the hooks works: it makes it night, and day again, and it can be seen from the opening. */
export function buildSwitch(parts, hours) {
  const at = new THREE.Vector3(R.right, 3.1, 1.7), turn = -90, object = new THREE.Group(), own = createParts(), rocker = lightSwitch(parts, at, turn, own)
  object.position.copy(at); object.rotation.y = THREE.MathUtils.degToRad(turn)
  const key = own.build(), hit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 0.3)); hit.visible = false // larger than it is, for the pointer
  key.position.set(...rocker); object.add(key, hit)
  let night = null
  return {
    object, hits: [hit],
    push(st) { if (!st.ending) hours.press() },
    update() {
      if (night === hours.night) return false
      night = hours.night; key.rotation.x = THREE.MathUtils.degToRad(night ? -4 : 4)
      return true
    },
  }
}

/** A double socket. `turn`: 0 on the back wall, -90 on the right one. */
export function outlet(parts, at, turn = 0) {
  const m = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)).setPosition(...at), s = satin()
  parts.box(s, [1.5, 0.82, 0.07], { at: [0, 0, 0.035], r: 0.03, matrix: m, tint: TONE.white })
  for (const k of [-1, 1]) {
    parts.rod(s, 0.29, 0.03, { at: [k * 0.36, 0, 0.066], turn: [90, 0, 0], seg: 26, matrix: m, tint: TONE.pale }); parts.rod(s, 0.24, 0.01, { at: [k * 0.36, 0, 0.079], turn: [90, 0, 0], seg: 26, matrix: m, tint: 0xb9b2a4 })
    for (const q of [-1, 1]) parts.rod(s, 0.032, 0.012, { at: [k * 0.36 + q * 0.09, 0, 0.082], turn: [90, 0, 0], seg: 10, matrix: m, tint: TONE.rubber })
  }
}
