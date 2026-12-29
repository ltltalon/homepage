// The shell of the room: floor, walls, window, roof, and the faces the saw left. Its numbers are in plan.js.
import * as THREE from 'three'
import { DESK, FLOOR } from '../layout.js'
import { layFloor } from './boards.js'
import { ROOM as R, ceiling } from './plan.js'
import { createParts, face, moulding, plate, rounded } from './parts.js'
import { buildRoof } from './roof.js'
import { createCut } from './section.js'
import { TONE, card, metal, satin } from './surfaces.js'
import { ABOVE, BELOW, PICTURE, RAIL, SKIRT, lightSwitch, raiseWalls, shady } from './walls.js'
import { buildWindow } from './window.js'

/** The large faces that gather contact shadows: a corner, two edges, pixels per unit. */
export const SURFACES = {
  floor: { at: [R.left, FLOOR, R.front], u: [R.right - R.left, 0, 0], v: [0, 0, R.back - R.front], px: 14 },
  wall: { at: [R.left, FLOOR, R.back], u: [R.right - R.left, 0, 0], v: [0, R.top - FLOOR, 0], px: 14 },
  side: { at: [R.right, FLOOR, R.back], u: [0, 0, R.front - R.back], v: [0, R.top - FLOOR, 0], px: 9 },
  under: { at: [R.left, R.top, R.back], u: [R.right - R.left, 0, 0], v: [0, ceiling(R.eave) - R.top, R.eave - R.back], px: 9 },
  desk: { at: [-DESK.w / 2, 0, DESK.d / 2], u: [DESK.w, 0, 0], v: [0, 0, -DESK.d], px: 30 },
}

/** Gives back what can move, `roof` and `window`, each with an `object`, its `hits`, `push` and `update`; and `cut`, the faces the saw left. */
export async function buildShell(parts, turn) {
  const cut = createCut()
  layFloor(parts, R.left, R.right, { right: true }); await turn()
  raiseWalls(parts, cut); await turn()
  const roof = buildRoof(parts, cut); await turn()
  const window = buildWindow(parts); await turn()
  return { roof, window, cut: cut.build() }
}

/** From inside, the room goes on where the saw went through it from outside: to the `left` up to a wall with the door, and the `right` wall is as high as the roof. Only there while the visitor sits in the chair. */
export function buildRest(contact) {
  const parts = createParts({ contact }), open = createParts({ contact }), wall = card('wall'), paint = satin(), { left: l, right: r, back: b, front: f, top: t } = R, far = l - 14
  layFloor(parts, far, l, { low: 0.004, seed: 29 })
  const over = b + 0.006, to = l + 0.12 // a hair in front and a little too long, to cover the ink of the cut
  for (const [y0, y1, tint] of [[FLOOR, RAIL, BELOW], [RAIL, t, ABOVE]]) {
    parts.put(wall, face([[far, y0, over], [to, y0, over], [to, y1, over], [far, y1, over]]), { on: 'wall', tint })
    parts.put(wall, face([[far, y0, f], [far, y0, b], [far, y1, b], [far, y1, f]], { across: [0, 0, 1] }), { tint })
  }
  for (const [line, y] of [[SKIRT, FLOOR], [PICTURE, RAIL]]) {
    parts.put(wall, moulding(line, [far, y, b + 0.004], [to, y, b + 0.004], [0, 0, 1]), { tint: 1.05, on: 'wall' })
    for (const [z0, z1] of [[b, -2.9], [6.1, f]]) parts.put(wall, moulding(line, [far, y, z1], [far, y, z0], [1, 0, 0]), { tint: 1.05 })
  }
  // the door: a frame, a leaf with two panels, a handle; and the switch next to it
  const door = { z0: -2.2, z1: 5.4, h: 19.6 }, mid = (door.z0 + door.z1) / 2, w = door.z1 - door.z0, y0 = FLOOR
  for (const z of [door.z0 - 0.35, door.z1 + 0.35]) parts.box(paint, [0.24, door.h + 0.7, 0.7], { at: [far + 0.12, y0 + door.h / 2 + 0.35, z], r: 0.03, tint: 0xf1ede5 })
  parts.box(paint, [0.24, 0.7, w], { at: [far + 0.12, y0 + door.h + 0.35, mid], r: 0.03, tint: 0xf1ede5 }); parts.box(paint, [0.1, door.h - 0.1, w - 0.06], { at: [far + 0.05, y0 + door.h / 2, mid], tint: 0xe6e1d7 })
  for (const [low, h] of [[1.2, 6.4], [8.6, 9.8]]) parts.put(paint, plate(rounded(w - 2, h, 0.05, 1), 0.06, 0.03), { at: [far + 0.1, y0 + low + h / 2, mid], turn: [0, 90, 0], tint: 0xeae5dc })
  parts.rod(metal(), 0.24, 0.06, { at: [far + 0.13, y0 + 10.4, door.z1 - 0.62], turn: [0, 0, 90], seg: 24, tint: TONE.zinc }); parts.pipe(metal(), [[far + 0.12, y0 + 10.4, door.z1 - 0.62], [far + 0.55, y0 + 10.4, door.z1 - 0.62], [far + 0.62, y0 + 10.4, door.z1 - 0.8], [far + 0.62, y0 + 10.4, door.z1 - 1.85]], 0.09, { tint: TONE.zinc })
  lightSwitch(parts, [far, y0 + 10.5, -3.5], 90)
  // the right wall, whole. The sun still comes in there: `open` casts no shadow
  const side = (points, tint) => open.put(wall, face(points.map(([z, y]) => [r, y, z]), { across: [0, 0, 1] }), { on: 'side', tint })
  side([[R.end, FLOOR], [f, FLOOR], [f, R.low], [R.end, R.low]], shady(BELOW)); side([[R.eave, R.low], [f, R.low], [f, RAIL], [R.eave, RAIL]], shady(BELOW)); side([[R.eave, RAIL], [f, RAIL], [f, ceiling(f)], [R.eave, ceiling(R.eave)]], shady(ABOVE))
  open.put(wall, moulding(SKIRT, [r, FLOOR, R.end], [r, FLOOR, f], [-1, 0, 0]), { on: 'side', tint: shady(0xffffff) }); open.put(wall, moulding(PICTURE, [r, RAIL, R.eave], [r, RAIL, f], [-1, 0, 0]), { on: 'side', tint: shady(0xffffff) })
  // and it is roofed over, though nobody sees that: the sun only gets in through the open part
  const shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })
  parts.box(shade, [l + 1.6 - far + 14, 0.1, f + 16], { at: [(l + 1.6 + far - 14) / 2, t + 0.1, (f + 16) / 2 + b] })
  const object = new THREE.Group(), left = parts.build(), right = open.build({ cast: false }); object.add(left, right)
  return { object, left, right }
}
