// The desk, in numbers. Everything is placed from here, so the pieces can be built apart and still fit together.
// 1 unit = 10 cm. Origin: the middle of the desk top. +x is the sitter's right, +y is up, +z points at the sitter.
import { PROJECTS } from '../projects.js'
import { createTrack } from '../scroll/steps.js'

export const FLOOR = -7.4 // the desk is 74 cm high
export const WALL = -4.2 // the wall the desk stands against
export const DESK = { w: 17, d: 7.6, t: 0.36 }
export const EYE = [0, 4.8, 8.4] // Talon's eyes, where the first-person view starts

/**
 * Where things stand. `at`: the point a thing is placed by, which is the middle of its footprint (on the wall: the middle of its back).
 * `turn`: degrees around y. `size`: the room it may take, [width, height, depth].
 */
export const PLACE = {
  // the projects
  relief: { at: [-5.9, 5.6, WALL], turn: 0, size: [3.2, 6.2, 0.45], wall: true },
  rushmore: { at: [-5.6, 0, -0.5], turn: 14, size: [3.5, 1.9, 1.3] },
  monitor: { at: [0, 0, -2.2], turn: 0, size: [6.2, 4.9, 1.9] },
  keyboard: { at: [-0.2, 0, 2.1], turn: 0, size: [4.8, 0.95, 2.1] },
  mouse: { at: [3.25, 0, 2.2], turn: -6, size: [0.85, 0.46, 1.43] },
  backpack: { at: [6, 0, -0.8], turn: -18, size: [3.3, 4.6, 2] },
  suitcase: { at: [11.6, FLOOR, 0.8], turn: -28, size: [4.2, 9.4, 2.8] },
  // what else is in the room. None of it stands for a building; those have a house of their own (hall/)
  rug: { at: [0, FLOOR, 7.35], turn: 0, size: [14.4, 0.06, 8.5] },
  lamp: { at: [4.6, 0, -3.2], turn: 0, size: [2.6, 5, 2.6] }, //                          its bulb hangs at [3.95, 4, -2]: that is where kit.js has the light
  shelf: { at: [-10.9, 6.2, WALL], turn: 0, size: [4.2, 7.2, 1.8], wall: true },
  printer: { at: [-10.9, FLOOR, -2.1], turn: 0, size: [4.2, 9.9, 3.8] }, //                a 3D printer on a low cabinet
  sketchbook: { at: [-5.4, 0, 2.6], turn: 18, size: [2.7, 0.5, 2] },
  cup: { at: [5.55, 0, 2.7], turn: -20, size: [2.2, 1.7, 1.6] }, //                         something to drink, and pens
  basket: { at: [-9.9, FLOOR, 5.4], turn: 0, size: [2.2, 2.6, 2.2] },
  plant: { at: [13.5, FLOOR, -2.4], turn: 0, size: [4.4, 13.8, 4] },
  hooks: { at: [15.6, 6.3, -1.2], turn: -90, size: [5.7, 5.9, 1.2], wall: true }, //          on the wall to the right
  clock: { at: [10.15, 9.13, WALL], turn: 0, size: [2.1, 2.1, 0.3], wall: true },
}

/**
 * Where the camera stops, in order.
 * `look`, `w`, `h`: the thing to show, as a point and a frame around it. The camera backs off until the frame fits the free part of the screen.
 * `az`, `el`: the side it looks from, in degrees (0, 0 = straight from the sitter's chair; positive az = from the right, positive el = from above).
 * `len`: distance from the stop before, in screens of scroll. `time`: length of the movement from the stop before, in seconds.
 * `upright`: what is different on an upright screen. `beside`: the same for a low window, where the thing stands beside the card and not above it.
 * `behind`: [left, right, z] of something dark in the background that should not end up under the logo.
 * `pass`: the page does not come to rest here, the camera only comes by.
 */
export const STOPS = [
  { id: 'intro', len: 0, time: 1, look: [1.2, 1, 3], w: 36, h: 27, az: -26, el: 14, fov: 22 },
  { id: 'desk', len: 1.6, time: 2.8, eye: [0, 5, 9], look: [0, 2.2, -2.2], fov: 62 },
  { id: 'relief', len: 1, time: 1.35, look: [-5.9, 5.6, WALL + 0.2], w: 3.5, h: 6.6, az: 26, el: -3, fov: 36 },
  { id: 'rushmore', len: 1, time: 1.2, look: [-5.52, 0.68, -0.53], w: 3.35, h: 2.45, az: 50, el: 28, fov: 24, upright: { look: [-5.52, -0.75, -0.53], h: 4.9, el: 36, fov: 14 } }, // from above, or the shelf hangs behind the heads and under the logo
  { id: 'viewer', len: 1, time: 1.35, look: [1.2, 2.94, -2.1], w: 9.4, h: 3.9, az: -10, el: 5, fov: 30, beside: { look: [0.25, 2.94, -2.1], w: 8 }, behind: [-7.6, -4.2, WALL], upright: { look: [0, 2.94, -2.1], w: 6.4, az: 0, fov: 36 } }, // from the left, which keeps the relief away from the logo
  { id: 'keycap', len: 1, time: 1.2, look: [-0.85, 0.35, 2.2], w: 3.8, h: 1.8, az: -10, el: 33, fov: 28, upright: { look: [-1.15, 0.35, 1.95], w: 2.3, h: 2.4, az: -18, el: 46 } },
  { id: 'keychain', len: 1, time: 1.35, look: [5.7, 2.12, 0.2], w: 2.75, h: 2.6, az: -28, el: 3, fov: 32, behind: [-3.2, 3.2, -2.2] },
  { id: 'graffiti', len: 1, time: 1.35, look: [11.65, -4.02, 0.8], w: 5.5, h: 7.3, az: 5, el: 8, fov: 36 },
  { id: 'out', pass: true, len: 1.1, time: 1.6, look: [1.2, 1, 3], az: 0, el: 5, fov: 22 }, // back out of the room, until it is a model on the blue page again, seen straight on like the building that comes next
]
export const TRACK = /* @__PURE__ */ createTrack(STOPS.map(s => s.len))
export const stopOf = id => STOPS.findIndex(s => s.id === id)
/** The last thing in the room. */
export const LAST = STOPS.length - 2

/** Which project page a thing on the desk belongs to. */
export const OPENS = { relief: 'relief', rushmore: 'rushmore', monitor: 'viewer', keyboard: 'keycap', backpack: 'keychain', suitcase: 'graffiti' }
/** F1–F6 on the desk's keyboard. */
export const FKEYS = PROJECTS.map(p => p.id)
