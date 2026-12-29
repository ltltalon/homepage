// The robot's way through the exhibition. Like the camera's (flight.js) it is a function of the scroll position alone, so the robot drives backwards when the page is scrolled back.
// In every room it has a place at the back on the left, above the card. From there it drives out to the front, along the cut and through the opening in the partition, and swings round in its place in the next room.
// Between the storeys it takes the lift, and turns round in it on the way down. After the last room it leaves the building on the left, and comes into the index from the right: arch/guide.js.
// Talon rides on it from room to room (host.js). In the last room he stays behind.
import * as THREE from 'three'
import { calm, clamp, ease, lerp, span } from '../gl/engine.js'
import { onScreen, standAt } from './boards/eye.js'
import { softDark } from './boards/soft.js'
import { startWalls, updateWalls } from './boards.js'
import { RIDE } from './flight.js'
import { BUILT, LIFT, OUT, ROOM, ROOMS, STOPS } from './layout.js'
import buildRobot from './robot.js'

/** The robot as it is drawn in robot.js is 30 cm high; here it is a real one, knee-high. */
export const SIZE = 2.6
/** Where it drives along the cut: clear of the stands, and of whatever turns on them. */
export const LANE = 19.4
/**
 * Where it waits in a room, from the middle of the floor. On a wide screen at the back on the left; how far back depends on the card, which must not cover it.
 * An upright screen does not show that corner. There it waits in front of the stand, below the left end of the table, and drives past all the stands in one straight line.
 */
export const PLACE = { wide: [-24.2, -15.5], upright: [-5.6, LANE] }
/** Where it is just now, for those who have to step aside. `turn`: which way it faces, in radians; `speed`: units per second. */
export const here = { at: new THREE.Vector3(0, -99, 0), turn: 0, speed: 0 }

const DEG = Math.PI / 180, HALF = ROOM.w / 2, LAST = ROOMS.findLastIndex(r => r.up) + 1 // the last stop upstairs
/** The short way round from one direction to another. */
const round = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/* ---------- roads ---------- */

/** A road through `knots`: [x, z, which way it runs there in degrees (0 towards the visitor, 90 to the right), how far that direction reaches]. Curves in between. */
function road(knots) {
  const N = 28, xs = [], zs = [], long = [0], turn = [], now = { x: 0, z: 0, turn: 0 }
  knots.slice(1).forEach(([bx, bz, bt, kb], i) => {
    const [ax, az, at, ka] = knots[i], px = ax + Math.sin(at * DEG) * ka, pz = az + Math.cos(at * DEG) * ka, qx = bx - Math.sin(bt * DEG) * kb, qz = bz - Math.cos(bt * DEG) * kb
    for (let j = i ? 1 : 0; j <= N; j++) {
      const t = j / N, s = 1 - t, b = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t], d = [s * s, 2 * s * t, t * t]
      xs.push(b[0] * ax + b[1] * px + b[2] * qx + b[3] * bx); zs.push(b[0] * az + b[1] * pz + b[2] * qz + b[3] * bz)
      const a = Math.atan2(d[0] * (px - ax) + d[1] * (qx - px) + d[2] * (bx - qx), d[0] * (pz - az) + d[1] * (qz - pz) + d[2] * (bz - qz)), was = turn.at(-1) ?? a
      turn.push(was + round(was, a))
      const n = xs.length - 1; if (n) long.push(long[n - 1] + Math.hypot(xs[n] - xs[n - 1], zs[n] - zs[n - 1]))
    }
  })
  return {
    long: long.at(-1), from: turn[0], to: turn.at(-1),
    /** The place `s` units along: { x, z, turn }. */
    at(s) {
      let a = 0, b = long.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (long[m] > s) b = m; else a = m }
      const f = clamp((s - long[a]) / (long[b] - long[a]))
      now.x = lerp(xs[a], xs[b], f); now.z = lerp(zs[a], zs[b], f); now.turn = lerp(turn[a], turn[b], f)
      return now
    },
  }
}
/** How far along, for `f` between the first and the last of `marks`, [f, s] each. It starts and stops gently, and never turns back. */
function pace(marks) {
  const n = marks.length, d = marks.slice(1).map(([f, s], i) => (s - marks[i][1]) / (f - marks[i][0])), m = marks.map((_, i) => (i && i < n - 1 ? 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) : 0))
  return f => {
    if (f <= marks[0][0]) return marks[0][1]
    if (f >= marks[n - 1][0]) return marks[n - 1][1]
    let i = 0; while (f > marks[i + 1][0]) i++
    const [a, p] = marks[i], [b, q] = marks[i + 1], h = b - a, t = (f - a) / h, t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * q + (t3 - t2) * h * m[i + 1]
  }
}

/** From one value of f to another at an even speed, once it has got going. */
const run = (a, b) => [[0, 0], [0.11, 0.035], [0.22, 0.141], [0.5, 0.5], [0.78, 0.859], [0.89, 0.965], [1, 1]].map(([f, s]) => [lerp(a, b, f), s])

/* ---------- the whole way ---------- */

const gate = (r, side) => r.at[0] + side * (HALF + BUILT.between / 2) // the middle of the opening to the next room
/** Out of its place, and up to the opening. `side`: 1 to the right, -1 to the left. */
const out = (r, s, side, upright) => (upright ? [[s.x, LANE, side * 90, 8], [gate(r, side), LANE, side * 90, 8]]
  : [[s.x, s.z, s.deg, 17], ...(side > 0 ? [[r.at[0] - 1, LANE, 90, 20], [gate(r, 1), LANE, 90, 10]] : [[gate(r, -1), LANE, -90, 17]])])
/** From the opening to its place, coming from the left (`side` 1) or from the right. The last bit is a hook: it drives past and comes round. */
const into = (r, s, side, upright) => (upright ? [[gate(r, -side), LANE, side * 90, 8], [s.x, LANE, side * 90, 8]]
  : [...(side > 0 ? [[gate(r, -1), LANE, 90, 13]] : [[gate(r, 1), LANE, -90, 12], [r.at[0] - 3, LANE, -90, 16]]), [s.x - 1.2, s.z + 10, side > 0 ? 180 : -174, 12], [s.x, s.z, side > 0 ? 118 : -242, 3]])

/**
 * One leg after the other. In each it `drives` along roads and `turns` on the spot; `marks`, `a` and `b` say when, between 0 and 1. `fall`: when the lift goes down.
 * `rest`: when it has given up its place at the beginning, and when it has taken it at the end.
 */
function plan(spots, upright) {
  const legs = []
  let turn = 0, dist = 0
  const leg = (floor, drives, turns, rest, fall = null) => {
    legs.push({ drives, turns, rest, fall, turn, dist, y: floor })
    for (const d of drives) { d.s = pace(d.marks.map(([f, k]) => [f, k * d.road.long])); dist += d.road.long; turn += d.road.to - d.road.from }
    for (const t of turns) turn += t.by
  }

  // Outside it already stands in room 0, near the cut, on its way in. On an upright screen half turned to the visitor.
  const first = spots[0], [x0, y0] = ROOMS[0].at, early = upright ? -26 * DEG : 0
  const home = road(upright ? [[x0 - 17, LANE, 90, 4], [first.x, LANE, 90, 4]] : [[x0 - 23, LANE - 1.6, 64, 7], [first.x - 1.2, first.z + 10, 180, 14], [first.x, first.z, 118, 3]])
  turn = home.from + early
  leg(y0, [{ road: home, marks: [[0.5, 0], [0.86, 1]] }], [...(upright ? [{ a: 0.42, b: 0.56, by: -early }] : []), { a: 0.79, b: 0.97, by: round(home.to, first.turn) }], [null, [0.93, 0.985]])

  for (let n = 0; n < ROOMS.length - 1; n++) {
    const r = ROOMS[n], q = ROOMS[n + 1], a = spots[n], b = spots[n + 1], side = r.up ? 1 : -1, spin = (from, to) => (upright ? [{ a: from, b: to, by: round(a.turn, side * 90 * DEG) }] : [])
    if (q.up !== r.up) {
      const down = road([...out(r, a, 1, upright), [LIFT.x - 8, LIFT.z, 90, 9], [LIFT.x, LIFT.z, 90, 4]]), back = road([[LIFT.x, LIFT.z, -90, 4], [LIFT.x - 8, LIFT.z, -90, 4], ...into(q, b, -1, upright)])
      leg(r.at[1], [{ road: down, marks: run(0.045, 0.325) }, { road: back, marks: run(0.67, 0.93) }], [...spin(0.02, 0.08), { a: 0.35, b: 0.64, by: -Math.PI }, { a: 0.88, b: 0.975, by: round(back.to, b.turn) }], [[0.006, 0.05], [0.955, 0.99]], RIDE)
      continue
    }
    const one = out(r, a, side, upright), whole = road([...one, ...into(q, b, side, upright).slice(1)])
    leg(r.at[1], [{ road: whole, marks: upright ? (side > 0 ? [[0.05, 0], [0.22, 0.24], [0.46, 0.66], [0.87, 1]] : [[0.06, 0], [0.3, 0.27], [0.62, 0.74], [0.95, 1]]) : [[0.07, 0], [side > 0 ? 0.47 : 0.38, road(one).long / whole.long], [0.87, 1]] }], [...spin(0.02, 0.12), { a: upright && side < 0 ? 0.85 : 0.8, b: 0.975, by: round(whole.to, b.turn) }], [[0.008, 0.075], [0.93, 0.985]])
  }

  // Out of the building, while the page moves on to the drawings.
  const r = ROOMS.at(-1), last = spots.at(-1), away = road([...out(r, last, -1, upright), [OUT.left - 60, LANE, -90, 20]])
  leg(r.at[1], [{ road: away, marks: [[0.03, 0], [0.27, 0.4], [0.5, 1]] }], upright ? [{ a: 0.015, b: 0.09, by: round(last.turn, -90 * DEG) }] : [], [[0.004, 0.035], null])
  return legs
}

/** Where it is after `u` stops, and `leave` of the way out of the picture. `turn` and `dist` add up over the whole way, so the wheels never jump. */
function find(legs, u, leave, to) {
  const k = leave > 0 ? legs.length - 1 : clamp(Math.floor(u), 0, legs.length - 2), f = leave > 0 ? leave : clamp(u - k), { drives, turns, rest, fall, y, turn, dist } = legs[k]
  to.turn = turn; to.dist = dist; to.y = fall ? y * (1 - ease(span(f, ...fall))) : y
  for (const d of drives) {
    if (d !== drives[0] && f < d.marks[0][0]) break
    const s = d.s(f), p = d.road.at(s)
    to.x = p.x; to.z = p.z; to.turn += p.turn - d.road.from; to.dist += s
  }
  for (const t of turns) to.turn += t.by * ease(span(f, t.a, t.b))
  to.parked = f < 0.5 ? (rest[0] ? 1 - span(f, ...rest[0]) : 0) : rest[1] ? span(f, ...rest[1]) : 0
  return to
}

/* ---------- the robot on it ---------- */

/**
 * Back: `object`, `hit`, `update(st)`, `tap(st)`, and for whoever rides on it or waits for it:
 * `seat`: the middle of the closed lid, moving with the body; +z is ahead, 1 unit is 10 cm as everywhere in the hall.
 * `parked`: 0 while it is under way, 1 when it stands in its place in a room. From the scroll position alone. Outside, before the first room, it is still 0. The lid only opens above 0.6.
 * `cabin`: how high the floor of the lift is.
 */
export async function createRobot(ctx) {
  await startWalls(ctx)
  const object = new THREE.Group(), robot = await buildRobot(ctx), now = {}, next = {}
  robot.object.scale.setScalar(SIZE); robot.seat.scale.setScalar(1 / SIZE)
  const under = softDark(1); under.put(0, { x: 0, y: 0, z: 0, w: 5.2, d: 8, dark: 0.58, soft: 1.2 }); object.add(robot.object, under.mesh)
  let legs = null, key = '', u = -1, left = 0
  /** Its place in every room, for this window. */
  function lay(st) {
    const size = [st.w, st.h, ...STOPS.flatMap(s => st.card?.(s.id) ?? [])].join()
    if (size === key) return false
    key = size
    legs = plan(ROOMS.map(r => {
      const eye = standAt(STOPS[r.n + 1], st), [cw, ch] = st.card?.(STOPS[r.n + 1].id) ?? [0, 0]
      let [x, z] = st.portrait ? PLACE.upright : PLACE.wide
      const face = () => Math.atan2(eye.position.x - r.at[0] - x, eye.position.z - z) + 14 * DEG // to the visitor, and a little to what stands in the room
      if (!st.portrait) for (z = -10; z > -18.4; z -= 0.25) { // as near as the card lets it
        const c = Math.cos(face()), s = Math.sin(face()), low = [-3, 3].map(k => onScreen(r, x + 3.6 * s + k * c, 0, z + 3.6 * c - k * s, st))
        if (low.every(([px, py]) => py < st.h - ch - 6 || px > cw + 8)) break
      }
      const turn = face()
      return { x: r.at[0] + x, z, turn, deg: turn / DEG }
    }), st.portrait)
    return true
  }
  await ctx.turn(); lay(ctx.first)
  const api = {
    object, hit: robot.hit, seat: robot.seat, parked: 0, cabin: ROOMS[0].at[1],
    /** Where it is at any other time: { x, y, z, turn, parked }. */
    where: (u, leave = 0) => (legs ? find(legs, u, leave, {}) : null),
    update(st) {
      const fresh = lay(st), leave = calm ? 0 : st.leave, moved = fresh || st.u !== u || leave !== left, dir = Math.sign(st.u - u || leave - left) || 1
      if (moved) {
        find(legs, st.u, leave, now)
        const ahead = leave > 0 ? find(legs, st.u, clamp(leave + dir * 0.03, 0.0001, 1), next) : find(legs, clamp(st.u + dir * 0.05, 0, ROOMS.length), 0, next) // it looks where it is about to turn
        now.look = ahead.turn - now.turn
        object.position.set(now.x, now.y, now.z); object.rotation.y = here.turn = now.turn; here.at.copy(object.position)
        api.cabin = st.u < LAST ? ROOMS[0].at[1] : st.u > LAST + 1 ? 0 : now.y
        u = st.u; left = leave
      }
      api.parked = now.parked
      const busy = robot.update(now, st); here.speed = robot.speed * SIZE
      const walls = updateWalls(st)
      return moved || busy || walls
    },
    tap: st => robot.tap(st),
  }
  return api
}
