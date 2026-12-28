// The exhibition building, in numbers. Everything is placed from here, so the building and what is shown in it can be made apart and still fit together.
// 1 unit = 10 cm, as in the room. Origin: the ground floor, in the middle of the four rooms, halfway between the back wall and the cut.
// +x is right, +y is up, +z points at the visitor. The building is cut open along z = ROOM.d / 2, and seen straight on.
import { WORKS } from '../content/works.js'
import { createTrack } from '../scroll/steps.js'

/** The inside of every room. */
export const ROOM = { w: 64, h: 42, d: 50 }
/** What is around it: partitions, the floor between the storeys, outer walls, roof, the base, and the bay for the stairs and the lift at the right end. */
export const BUILT = { between: 2.4, slab: 3.6, outer: 4, roof: 4, base: 5, bay: 40 }
/** Partitions stop here and leave a way through along the cut, for the visitors and for the robot. */
export const PASSAGE = { from: 9, h: 26 }
/** Where a model is shown: the middle of the stand's foot, seen from the middle of the room, its height, its size, and how large a model on it can be. */
export const STAND = { at: [9, 0, 2], h: 8, w: 34, d: 22, model: [30, 14, 18] }

const pitch = ROOM.w + BUILT.between, storey = ROOM.h + BUILT.slab
/**
 * The rooms in the order of the visit: along the upper storey from the left, down at the right end, and back along the ground floor.
 * `at`: the middle of its floor. `c`, `i`: the project's two colours. `view`: what is different about the camera in this room, see STOPS.
 */
export const ROOMS = [{ id: 'sandbox', c: '#dcd6c8', i: '#120806' }, ...WORKS.map(({ id, c, i }) => ({ id, c, i }))].map((r, n) => {
  const up = n < 4, col = up ? n : 7 - n
  return { ...r, n, up, col, at: [(col - 1.5) * pitch, up ? storey : 0, 0], view: VIEWS()[r.id] }
})

/** The outside of the building. `bay`: where the stairs and the lift are, from left to right. */
export const OUT = (() => {
  const x = pitch * 2 - BUILT.between / 2, bay = [x + BUILT.between, x + BUILT.between + BUILT.bay]
  return { left: -x - BUILT.outer, right: bay[1] + BUILT.outer, bay, low: -BUILT.base, top: storey + ROOM.h + BUILT.roof, back: -ROOM.d / 2 - BUILT.outer, front: ROOM.d / 2 }
})()

/**
 * The roof over the upper storey is a row of saw-teeth, two to a room, with glass on their steep left side and one taller tooth over the stairs.
 * `a`, `b`: where the ceiling of a tooth begins and ends, `top`: the foot of the glass and its head as [x, y], `low`: where the slope comes down at `b`.
 */
export const TEETH = Array.from({ length: 9 }, (_, k) => {
  const eave = storey + ROOM.h, a = k < 8 ? OUT.left + BUILT.outer + k * pitch / 2 : OUT.bay[0], b = k < 8 ? a + pitch / 2 - BUILT.between : OUT.bay[1], [run, rise] = k < 8 ? [3.6, 19] : [5.6, 28.5]
  return { a, b, foot: [a, eave + 3.4], head: [a + run, eave + 3.4 + rise], low: eave + (k < 8 ? 1.8 : 3) }
})
/** The lift stands at the right end, in front of the stairs. `x`, `z`: the middle of its cabin, `w`, `d`, `h`: the inside of the cabin, `shaft`: [left, right, back, front], `pit`: how far it goes down. One drives in from the left. */
export const LIFT = { x: 166, z: 17.2, w: 13, d: 13.4, h: 22, shaft: [158, 174, 9.4, ROOM.d / 2], pit: 7 }
/** Three flights of stairs, to the right, to the left and to the right again. `from`, `to`: the middle of the first and of the last nosing. `n`: risers in each. The upper floor is open above them, up to `edge`. */
export const STAIRS = { wide: 9.2, n: 9, edge: -4, flights: [[140, 0, -20, 168], [168, 1, -9.8, 140], [140, 2, -20, 168]].map(([x, k, z, to]) => ({ from: [x, k * storey / 3, z], to: [to, (k + 1) * storey / 3, z] })) }

/** How high the building stands out against the sky: the ridges of the roof, and how far the footings go down. */
export const RIDGE = TEETH[0].head[1] + 2.6, FOOT = 9

/** One line per room, so that each can be tuned without touching the others. */
function VIEWS() {
  return {
    sandbox: { look: [2.6, 19.4, 0], w: 54, h: 35.5, el: 26, upright: { el: 15 } },
    'sihui-tracks': { look: [4, 21.4, 0], w: 60, h: 38.6, el: 25, upright: { el: 15 } },
    'meet-me-in-the-middle': { look: [2.6, 19.4, 0], w: 54, h: 35.5, el: 26, upright: { el: 15 } },
    'crack-trees-and-komorebi': { look: [5.6, 17.4, 0], w: 56, h: 37, el: 20, fov: 42 },
    'in-water': { look: [5, 18, 0], w: 60, h: 39, el: 16, fov: 42 },
    'academy-of-arts-and-design': { look: [1, 15.6, 0], w: 66, h: 44.5, az: -16, el: 20, upright: { az: -12, el: 13, w: 44 } }, // the table is turned as well, by TURN in stand.js: together that is the side the project's layered drawing is seen from
    'the-mountains': { look: [2, 16.3, 0], w: 68, h: 45.5, az: -12, el: 19, upright: { az: -10, el: 13 } },
    'courtyard-community-center': { look: [1.8, 15.6, 0], w: 64, h: 42.5, az: -17, el: 17, upright: { look: [5.8, 18.8, 0], az: -7, el: 13, w: 43 } },
  }
}

/**
 * Where the camera stops, in order: the whole building, then room after room.
 * `look`: the point it looks at; in a room, seen from the middle of its floor. `w`, `h`: how much of the room has to fit the screen there, at the distance of the model.
 * `az`, `el`: the side it looks from, in degrees (positive az = from the right, positive el = from above).
 * `len`: distance from the stop before, in screens of scroll. `time`: length of the movement from the stop before, in seconds.
 * `upright`: what is different on an upright screen.
 */
export const STOPS = [
  { id: 'arch', len: 0, time: 2.4, look: [(OUT.left + OUT.right) / 2, 60, 0], az: 0, el: 0, fov: 20 }, // seen straight on from the height of a visitor upstairs, so that all that is plumb stays plumb: flight.js
  ...ROOMS.map((r, k) => ({
    id: 'hall-' + r.id, room: r, len: k === 0 ? 1.4 : k === 4 ? 1.8 : 1, time: k === 0 ? 2.2 : k === 4 ? 2.8 : 1.45, // the fifth is one floor down: by lift
    look: [4, 17, 0], w: 72, h: 46, az: 0, el: 13, fov: 40, ...r.view,
    upright: { look: [STAND.at[0] - 2, 19, 0], w: 42, h: 46, az: 0, el: 9.5, ...r.view.upright }, // from no higher, or the beam at the front would cover the name on the wall
  })),
]
export const TRACK = createTrack(STOPS.map(s => s.len))
