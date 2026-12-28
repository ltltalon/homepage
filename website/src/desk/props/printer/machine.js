// The printer: an open frame of aluminium profiles. The bed runs to and fro, the beam climbs, and the head runs along the beam.
// All measures from the middle of the bed: x to the right, y up from the surface it stands on, and the nozzle points at z = 0.
import * as THREE from 'three'
import { bar, brick, dice, part, peg, plate, put, set, slab, spun } from '../../craft.js'

export const BED = 0.75 // height of the bed's surface
export const SPOOL = [-1.82, 2.66, -0.72], REEL = 0.9 // the middle of the spool, and its radius
export const TUBE = [0, 1.06, -0.02], LOOM = [-0.14, 0.86, -0.24] // where the filament and the cables reach the head, from the tip of the nozzle
const POST = 1.25, BACK = -0.72, BEAM = 0.42 // the posts, and how high above the nozzle the beam lies

const alu = { color: 0xd3d5d4, metal: 0.5, rough: 0.4 }, black = { color: 0x24262a, rough: 0.55 }, rubber = { color: 0x1c1c1e, rough: 0.9 }, steel = { color: 0xc6c9cb, metal: 0.9, rough: 0.28 }
const white = { color: 0xf0ece3, rough: 0.6 }, brass = { color: 0xcfa24e, metal: 0.9, rough: 0.3 }, motor = { color: 0x2b2d31, metal: 0.3, rough: 0.5 }
const grey = { color: 0x73787d, rough: 0.6 } // the head is grey, not black: from one stop it stands right behind the first of the four heads

/** A profile with a groove in every side, along +z from 0. `w`, `h`: 0.2 or 0.4. */
function profile(w, h, long) {
  const X = w / 2, Y = h / 2, line = [], slots = l => (l > 0.3 ? [-0.1, 0.1] : [0])
  const side = (len, map) => { line.push(map(-len / 2, 0)); for (const s of slots(len)) for (const [a, b] of [[-0.028, 0], [-0.042, 0.045], [0.042, 0.045], [0.028, 0]]) line.push(map(s + a, b)) }
  side(h, (t, d) => [X - d, t]); side(w, (t, d) => [-t, Y - d]); side(h, (t, d) => [-X + d, -t]); side(w, (t, d) => [t, -Y + d])
  return new THREE.ExtrudeGeometry(new THREE.Shape(line.map(p => new THREE.Vector2(...p))), { depth: long, bevelEnabled: false })
}
const alongZ = (w, h, long, at) => part(profile(w, h, long), { ...alu, at: [at[0], at[1], at[2] - long / 2] })
const alongX = (w, h, long, at) => part(profile(w, h, long), { ...alu, turn: [0, 90, 0], at: [at[0] - long / 2, at[1], at[2]] })
const alongY = (w, h, long, at) => part(profile(w, h, long), { ...alu, turn: [-90, 0, 0], at })
/** A round thing whose axis points at us, or to the side. */
const facing = (geo, at, o = {}) => part(geo, { turn: [90, 0, 0], ...o, at }), across = (geo, at, o = {}) => part(geo, { turn: [0, 0, 90], ...o, at })
const screw = at => facing(peg(0.032, 0.018, 8, 0.006), at, steel)
/** A stepper motor, its shaft along +y: a dark body between two pale caps. */
const stepper = (at, turn = [0, 0, 0], s = 0.42, body = motor) => set([
  part(brick(s, s * 0.62, s, 0.045), { ...body, at: [0, -s * 0.5, 0] }), part(brick(s, s * 0.2, s, 0.045), { ...alu, at: [0, -s * 0.1, 0] }), part(brick(s, s * 0.18, s, 0.045), { ...alu, at: [0, -s * 0.9, 0] }), part(peg(0.11, 0.02, 14), alu), part(peg(0.026, 0.15, 8), steel),
], { turn, at })

export function frame() {
  const p = []
  for (const s of [-1, 1]) {
    p.push(alongZ(0.2, 0.2, 2.72, [s * POST, 0.22, -0.1])) // the sides of the base
    for (const z of [-1.3, 1.1]) p.push(part(spun([[0, 0], [0.13, 0], [0.13, 0.05], [0.07, 0.12], [0, 0.12]], 16), { ...rubber, at: [s * POST, 0, z] }))
    p.push(alongY(0.2, 0.4, 3.36, [s * POST, 0.32, BACK])) // the posts
    p.push(part(slab([[0, 0], [0.42, 0], [0, 0.42]], 0.05, { bevel: 0.01 }), { ...white, turn: [90, 0, 90], at: [s * (POST + 0.105) + (s > 0 ? 0 : -0.05), 0.32, BACK + 0.2] })) // gussets
    p.push(...[0.4, 0.55].map(y => across(peg(0.03, 0.02, 8), [s * (POST + 0.16), y - 0.02, BACK + 0.27], { ...steel, turn: [0, 0, -s * 90] })))
    p.push(...stepper([s * POST, 0.76, BACK - 0.46]), part(brick(0.46, 0.05, 0.5, 0.012), { ...white, at: [s * POST, 0.785, BACK - 0.42] })) // the motors that lift the beam, their screws, and what holds these on top
    p.push(part(peg(0.07, 0.17, 12), { ...steel, at: [s * POST, 0.86, BACK - 0.46] }), part(peg(0.04, 2.66, 8, 0.01), { color: 0xaeb1b3, metal: 0.8, rough: 0.42, at: [s * POST, 0.98, BACK - 0.46] }), part(brick(0.2, 0.1, 0.5, 0.02), { ...white, at: [s * POST, 3.62, BACK - 0.36] }))
    p.push(part(brick(0.24, 0.24, 0.05, 0.012), { ...white, at: [s * (POST - 0.12), 3.68, BACK + 0.225] }), screw([s * (POST - 0.05), 3.72, BACK + 0.25]), screw([s * (POST - 0.18), 3.76, BACK + 0.25])) // corner plates
  }
  p.push(alongX(0.2, 0.2, 2.3, [0, 0.22, 1.06]), alongX(0.2, 0.2, 2.3, [0, 0.22, -1.26]), alongX(0.2, 0.2, 2.7, [0, 3.78, BACK]))
  p.push(alongZ(0.4, 0.2, 2.12, [0, 0.22, -0.1])) // the rail the bed runs on, with its belt and motor
  p.push(part(brick(0.07, 0.014, 2.7, 0.004), { ...rubber, at: [0, 0.358, -0.23] }), ...[-1.58, 1.1].map(z => across(peg(0.075, 0.12, 14), [0.06, 0.285, z], steel)), ...stepper([0.1, 0.3, -1.58], [0, 0, 90], 0.4))
  // supply on the right, with its slots
  p.push(part(brick(0.3, 1.1, 0.62, 0.02), { color: 0xb9bcbb, metal: 0.5, rough: 0.5, at: [POST + 0.27, 0.95, BACK - 0.05] }), ...[0, 1, 2, 3, 4, 5].map(i => part(brick(0.012, 0.035, 0.4, 0.004), { ...black, at: [POST + 0.42, 1.12 + i * 0.075, BACK - 0.05] })))
  p.push(part(bar([POST + 0.27, 0.45, BACK - 0.36], [POST + 0.27, 0.06, BACK - 0.62], 0.035, 7), rubber))
  // the arm of the spool
  p.push(part(brick(0.07, 0.44, 0.3, 0.015), { ...white, at: [-POST - 0.135, SPOOL[1] + 0.02, BACK] }), across(peg(0.075, 0.76, 14), [-POST - 0.15, SPOOL[1], BACK], white), across(peg(0.13, 0.04, 18), [-POST - 0.88, SPOOL[1], BACK], white))
  // a light under the top rail, and the small screen on the right post
  p.push(part(brick(2.1, 0.03, 0.12, 0.01), { ...white, at: [0, 3.665, BACK + 0.02] }), part(brick(2.04, 0.04, 0.08, 0.012), { lamp: 3, color: 0xfff6ea, rough: 0.4, at: [0, 3.634, BACK + 0.02] }))
  const screen = [part(brick(0.78, 0.5, 0.09, 0.03), white), part(brick(0.52, 0.36, 0.012, 0.004), { color: 0x10131a, rough: 0.2, at: [-0.07, 0, 0.046] }), facing(peg(0.055, 0.05, 16), [0.285, -0.08, 0.04], black), facing(peg(0.026, 0.02, 10), [0.285, 0.1, 0.04], { color: 0xb33a2a }), part(brick(0.16, 0.16, 0.25, 0.02), { ...white, at: [0.05, 0, -0.14] })]
  screen.push(part(brick(0.4, 0.022, 0.004, 0.001), { color: 0x3a4152, at: [-0.07, -0.12, 0.053] })) // under the letter it is working on: how far it has got
  p.push(...set(screen, { turn: [-12, 0, 0], at: SCREEN }))
  return p
}
const SCREEN = [POST - 0.05, 2.62, BACK + 0.42]
const onScreen = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(new THREE.Euler(-12 * Math.PI / 180, 0, 0)).add(new THREE.Vector3(...SCREEN)).toArray(), lit = { lamp: 2, color: 0x9ec2ff }
/** The bar on the screen: scale its x from 0 to 1. It grows from its left end. */
export const meter = () => { const at = onScreen(-0.27, -0.12, 0.056); return { at, geo: part(brick(0.4, 0.026, 0.006, 0.001), { ...lit, turn: [-12, 0, 0], at: [at[0] + 0.2, at[1], at[2]] }) } }
/** A letter on the screen, from its outline. */
export const glyph = shape => part(slab(shape.clone(), 0.02, { bevel: 0, curve: 1 }), { ...lit, scale: [0.3, 0.3, 0.3], turn: [78, 0, 0], at: onScreen(-0.07, 0.035, 0.05) })

/** What runs to and fro. */
export function bed() {
  const p = [
    part(brick(0.62, 0.05, 1.0, 0.015), { ...black, at: [0, 0.475, 0] }), part(slab(plate(1.86, 1.86, 0.06, 2), 0.05, { bevel: 0.01 }), { ...black, at: [0, 0.64, 0] }), // carriage, heater
    ...[-1, 1].flatMap(s => [part(brick(1.7, 0.045, 0.14, 0.012), { ...black, turn: [0, s * 45, 0], at: [0, 0.505, 0] })]),
    part(slab(plate(1.9, 1.9, 0.05, 2), 0.034, { bevel: 0.006 }), { color: 0xc9cdcb, rough: 0.72, metal: 0.1, at: [0, BED - 0.034, 0] }), // the plate one can take off, and its tab
    part(brick(0.5, 0.03, 0.16, 0.012), { color: 0xc9cdcb, rough: 0.72, metal: 0.1, at: [0, BED - 0.018, 0.98] }),
  ]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(peg(0.045, 0.16, 10, 0.008), { ...steel, at: [sx * 0.82, 0.5, sz * 0.82] }), part(spun([[0, 0], [0.1, 0], [0.12, 0.02], [0.12, 0.06], [0.06, 0.085], [0, 0.085]], 12), { ...black, at: [sx * 0.82, 0.41, sz * 0.82] }))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(across(spun([[0, 0], [0.085, 0], [0.095, 0.02], [0.095, 0.05], [0.085, 0.07], [0, 0.07]], 16), [sx * 0.27 + 0.035, 0.38, sz * 0.36], black))
  const line = { color: 0xaab0ae, rough: 0.8 }
  for (let i = 1; i < 9; i++) for (const v of [1, 0]) p.push(put(part(new THREE.PlaneGeometry(v ? 0.012 : 1.8, v ? 1.8 : 0.012), line), { turn: [-90, 0, 0], at: v ? [-0.95 + i * 1.9 / 9, BED + 0.003, 0] : [0, BED + 0.003, -0.95 + i * 1.9 / 9] }))
  return p
}

/** What climbs: the beam with its wheels, motor and belt. The nozzle touches the bed when it is at rest. */
export function gantry() {
  const y = BED + BEAM, z = BACK + 0.31, p = [alongX(0.2, 0.2, 2.94, [0, y, z])]
  for (const s of [-1, 1]) {
    p.push(part(slab(plate(0.52, 0.6, 0.08, 3), 0.04, { bevel: 0.008 }), { ...white, turn: [90, 0, 0], at: [s * (POST + 0.02), y + 0.02, z - 0.14] }))
    for (const [dx, dy] of [[-0.17, 0.2], [0.17, 0.2], [-0.17, -0.2], [0.17, -0.2]]) p.push(facing(spun([[0, 0], [0.06, 0], [0.075, 0.02], [0.075, 0.05], [0.06, 0.07], [0, 0.07]], 14), [s * POST + dx, y + dy, BACK - 0.04], black), screw([s * POST + dx, y + dy + 0.02, z - 0.1]))
    p.push(part(brick(0.12, 0.08, 0.72, 0.015), { ...white, at: [s * (POST + 0.2), y + 0.1, BACK - 0.14] }), part(brick(0.34, 0.07, 0.2, 0.015), { ...white, at: [s * (POST + 0.08), y + 0.1, BACK - 0.46] }), part(peg(0.08, 0.14, 12), { ...brass, at: [s * POST, y + 0.02, BACK - 0.46] }))
  }
  p.push(...stepper([-POST - 0.36, y, z - 0.08], [90, 0, 0], 0.4), facing(peg(0.07, 0.1, 14), [-POST - 0.36, y, z - 0.02], steel), facing(peg(0.075, 0.09, 14), [POST + 0.3, y, z + 0.03], black))
  for (const s of [-1, 1]) p.push(part(brick(POST * 2 + 0.66, 0.012, 0.06, 0.003), { ...rubber, at: [-0.03, y + s * 0.072, z + 0.08] }))
  return p
}

/** The head, its nozzle at 0. */
export function head() {
  const p = [
    part(spun([[0, 0], [0.018, 0], [0.05, 0.05], [0.06, 0.06], [0.06, 0.1], [0, 0.1]], 12), brass), part(brick(0.24, 0.13, 0.2, 0.015), { ...alu, at: [0.02, 0.155, 0] }), across(peg(0.03, 0.27, 8), [0.16, 0.16, 0.05], steel), part(peg(0.035, 0.1, 8), { ...steel, at: [0, 0.2, 0] }),
    ...Array.from({ length: 8 }, (_, i) => part(peg(i % 7 ? 0.125 : 0.135, 0.022, 18, 0.004), { ...alu, at: [0, 0.27 + i * 0.045, 0] })), part(peg(0.07, 0.36, 10), { ...alu, at: [0, 0.26, 0] }),
    part(brick(0.52, 0.72, 0.04, 0.015), { ...grey, at: [0, 0.46, -0.265] }), // the carriage, its wheels above and below the beam
    ...[[-0.17, 0.17], [0.17, 0.17], [0, -0.17]].map(([x, y]) => facing(spun([[0, 0], [0.06, 0], [0.075, 0.02], [0.075, 0.05], [0.06, 0.07], [0, 0.07]], 14), [x, BEAM + y, -0.44], black)),
    part(brick(0.36, 0.06, 0.34, 0.015), { ...white, at: [0, 0.67, -0.08] }), part(brick(0.05, 0.42, 0.3, 0.014), { ...white, at: [-0.185, 0.47, -0.08] }), part(brick(0.05, 0.42, 0.3, 0.014), { ...white, at: [0.185, 0.47, -0.08] }), // a cage around the cooler
    // the frame of the fan in front of it
    part(slab(plate(0.4, 0.4, 0.05, 3), 0.07, { bevel: 0.008 }), { ...grey, turn: [90, 0, 0], at: [0, 0.46, 0.12] }), part(brick(0.3, 0.3, 0.012, 0.004), { color: 0x43474c, rough: 0.8, at: [0, 0.46, 0.192] }), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => screw([a * 0.16, 0.46 + b * 0.16, 0.19])),
    // the blower on the right, and its duct to the nozzle
    across(spun([[0, 0], [0.17, 0], [0.18, 0.012], [0.18, 0.1], [0.17, 0.112], [0, 0.112]], 24), [0.36, 0.5, 0], grey), across(peg(0.09, 0.02, 18), [0.372, 0.5, 0], { color: 0x8d9398, rough: 0.5 }), part(brick(0.11, 0.22, 0.14, 0.02), { ...grey, turn: [0, 0, 0], at: [0.3, 0.3, 0.08] }), put(part(brick(0.1, 0.16, 0.13, 0.015), { ...white }), { turn: [0, 0, 38], at: [0.24, 0.15, 0.08] }),
    // the extruder on top: motor, gears, and the lever that lets go
    ...stepper([0, 0.87, -0.12], [90, 0, 0], 0.36, grey), part(brick(0.36, 0.34, 0.09, 0.03), { ...white, at: [0, 0.87, -0.04] }), part(brick(0.1, 0.32, 0.05, 0.02), { ...grey, turn: [0, 0, -10], at: [0.19, 0.89, 0] }),
    part(peg(0.05, 0.08, 6, 0.008), { ...brass, at: [TUBE[0], 1.01, TUBE[2]] }), part(brick(0.12, 0.06, 0.1, 0.012), { ...black, at: [LOOM[0], LOOM[1] - 0.05, LOOM[2]] }),
  ]
  return p
}
export const FAN = [0, 0.46, 0.2]
/** Its blades, turned around z. */
export function fan() {
  const blade = i => put(put(part(brick(0.105, 0.075, 0.008, 0.003), { color: 0x9aa0a4, rough: 0.6, at: [0.082, 0, 0] }), { turn: [0, 0, 0] }), { turn: [0, 0, i * 360 / 7] })
  return set([...Array.from({ length: 7 }, (_, i) => blade(i)), facing(peg(0.05, 0.02, 14), [0, 0, -0.004], { color: 0x8d9398, rough: 0.5 })], { at: FAN })
}
export const GEAR = [-0.05, 0.87, 0.012]
export function gear() {
  const line = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, r = i % 4 < 2 ? 0.105 : 0.088; return [Math.cos(a) * r, Math.sin(a) * r] }), holes = [0, 1, 2].map(k => Array.from({ length: 8 }, (_, i) => { const a = -i / 8 * Math.PI * 2, b = k * 2.094; return [Math.cos(b) * 0.055 + Math.cos(a) * 0.02, Math.sin(b) * 0.055 + Math.sin(a) * 0.02] }))
  return [part(slab(line, 0.03, { bevel: 0, holes }), { color: 0x6b7176, metal: 0.6, rough: 0.4, turn: [90, 0, 0], at: GEAR })]
}

/** The spool with its filament, turned around x. The sides are cardboard. */
export function spool(color) {
  const card = { color: 0xd2bc98, rough: 0.95 }, ring = (r, n = 40, way = 1) => Array.from({ length: n }, (_, i) => { const a = way * i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] })
  const windows = Array.from({ length: 5 }, (_, k) => { const a = k / 5 * Math.PI * 2 + 0.3, out = []; for (let i = 0; i <= 6; i++) out.push([a - 0.38 + i * 0.76 / 6, 0.76]); for (let i = 6; i >= 0; i--) out.push([a - 0.3 + i * 0.6 / 6, 0.4]); return out.map(([b, r]) => [Math.cos(b) * r, Math.sin(b) * r]).reverse() })
  const side = x => part(slab(ring(REEL, 44), 0.035, { bevel: 0.006, holes: [ring(0.14, 18, -1), ...windows] }), { ...card, turn: [0, 0, -90], at: [x, 0, 0] })
  const wound = []; for (let i = 0; i <= 11; i++) { const y = 0.03 + i * 0.036; wound.push([0.7, y], [0.722, y + 0.018]) }
  const roll = dice(5), loose = Array.from({ length: 3 }, (_, i) => part(new THREE.TorusGeometry(0.735, 0.012, 5, 40), { color, rough: 0.4, turn: [0, 90 + roll(-3, 3), 0], at: [-0.12 + i * 0.11, 0, 0] }))
  return set([side(-0.235), side(0.2), part(spun([[0, 0.02], ...wound, [0, 0.44]], 40), { color, rough: 0.42, turn: [0, 0, 90], at: [0.225, 0, 0] }), part(spun([[0.14, 0], [0.24, 0], [0.24, 0.44], [0.14, 0.44], [0.14, 0]], 24), { ...card, turn: [0, 0, 90], at: [0.22, 0, 0] }), ...loose], { at: SPOOL })
}
